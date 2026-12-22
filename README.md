# Karting Oracle Bot V5

![Karting Oracle banner](assets/branding/banner.png)

On startup the bot applies its [logo](assets/branding/logo.png) and banner to its Discord profile. It records the applied artwork in the existing `data` directory to skip repeat uploads.

A Discord bot built with Node.js, TypeScript, `discord.js`, the OpenAI Responses API, and Supabase. Each server chooses one Oracle channel in Discord. V5 persists isolated per-user conversations, daily usage, structured knowledge, questions, answers, edits, votes, moderator verification, verified community knowledge, and an expiring cache of selectively retrieved public karting facts.

V5 adds:

- Conversation continuity isolated by Discord guild and user, with `/oracle reset`.
- Configurable, token-bounded recent conversation context.
- Moderator-controlled daily question limits for non-moderators.
- Per-user daily-limit overrides, including a zero-limit access block.
- An early conservative nonsense gate that avoids AI and web calls while still consuming allowance.
- Moderator-managed authoritative structured karting knowledge.
- Audited answer editing through a Discord modal.
- Karting-only topic enforcement and more comprehensive answers.
- Selective OpenAI web retrieval for current or exact karting facts, with validated source links and cost-conscious caching.

V4 keeps V3 voting behavior and adds:

- A moderator-controlled **Verify Answer** / **Unverify** button.
- Permanent verification metadata recording who verified an answer and when.
- Verified-only full-text retrieval of up to three relevant previous answers.
- A subtle `📚 Informed by verified community knowledge` note when that context materially influenced a new answer.

Unverified answers are never used as trusted knowledge, regardless of their vote totals.

## Prerequisites

- Node.js 22 or newer
- A Discord application with a bot token
- An OpenAI API key with available credit
- A Supabase project with the V3 and V4 migrations
- A Discord role whose members are allowed to verify answers

## Discord setup

1. Create an application in the [Discord Developer Portal](https://discord.com/developers/applications), then add a bot on the **Bot** page.
2. Enable the privileged **Message Content Intent**.
3. Under **OAuth2 > URL Generator**, select the `bot` and `applications.commands` scopes and grant:
   - View Channels
   - Send Messages
   - Read Message History
4. Invite the bot to your server.
5. Start the bot, then run `/oracle setup` in the server. Members with **Manage Server** or any role in `MODERATOR_ROLE_IDS` may use it.

The setup command responds ephemerally with Discord's native text-channel selector. It can be rerun at any time to refresh the available channels or change the saved Oracle channel, which is shown as the current default. Private text channels can be selected when current Discord permissions make them available, and the bot rechecks **View Channel**, **Send Messages**, and **Read Message History** before saving. If any permission is missing, setup shows an error and keeps the selector available for another attempt. After a successful selection, the dropdown is removed and replaced with `✅ Karting Oracle channel set to #channel-name`. Each setup run also logs a freshly fetched inventory containing every channel's ID, name, and Discord type to help diagnose channels omitted by Discord's native selector; this diagnostic inventory never filters the selector options.

No `ORACLE_CHANNEL_ID` environment variable is needed.

### Create and copy the moderator role IDs

1. In Discord, open **Server Settings > Roles**.
2. Create or select one or more roles whose members should be allowed to verify answers.
3. Open **User Settings > Advanced** and enable **Developer Mode**.
4. Return to **Server Settings > Roles**, right-click each moderator role, and select **Copy Role ID**.
5. Paste the numeric IDs into `MODERATOR_ROLE_IDS` in `.env`, separated by commas.

For example:

```dotenv
MODERATOR_ROLE_IDS=123456789,987654321,555555555
```

Whitespace around IDs and empty entries are ignored. A member is a moderator if they have any one of the configured roles. The verification button is visible on bot answers so moderators can use it. Permission is not based on visibility: every click is checked by the running bot against all configured role IDs before any database update occurs.

## Supabase setup and migrations

### Existing V4 project

1. Sign in at [Supabase](https://supabase.com/dashboard) and open the existing project.
2. Open **SQL Editor** and select **New query**.
3. Open [`supabase/migrations/20260827000000_add_oracle_v5_conversations_limits_knowledge_edits.sql`](supabase/migrations/20260827000000_add_oracle_v5_conversations_limits_knowledge_edits.sql).
4. Copy the entire file into the Supabase query and select **Run**.
5. Confirm these new tables exist: `conversation_messages`, `guild_question_limits`, `daily_question_usage`, `structured_knowledge`, and `answer_edit_history`.
6. Open **Table Editor > answers** and confirm `original_answer_text`, `edited_by_discord_user_id`, and `edited_at` exist.

The V5 migration is additive and safe to run again if a previous attempt was interrupted. It preserves all existing questions, answers, votes, and verification data. Daily limits reset at 00:00 UTC.

### Existing V5 project: web retrieval cache

Before deploying this web-retrieval version:

1. Open **Supabase > SQL Editor > New query**.
2. Open [`supabase/migrations/20260827010000_add_karting_web_retrieval_cache.sql`](supabase/migrations/20260827010000_add_karting_web_retrieval_cache.sql).
3. Copy the entire file into the query and select **Run**.
4. Confirm **Table Editor** contains `web_retrieval_cache`.

The cache is separate from `structured_knowledge` and verified answers. A cached public-web result never becomes trusted community knowledge automatically. Row Level Security is enabled and only the backend service role is granted table access.

### Existing V5 project: individual daily limits

Before deploying this version:

1. Open **Supabase > SQL Editor > New query**.
2. Open [`supabase/migrations/20260902000000_add_user_question_limit_overrides.sql`](supabase/migrations/20260902000000_add_user_question_limit_overrides.sql).
3. Copy the entire file into the query and select **Run**.
4. Confirm **Table Editor** contains `user_question_limit_overrides`.

This migration preserves the existing usage counters. Personal limits are stored per Discord server and user, so changing or removing an override never resets questions already used that day.

### New Supabase project

Run these files in order in the SQL Editor:

1. [`supabase/migrations/20260826000000_create_oracle_v3_schema.sql`](supabase/migrations/20260826000000_create_oracle_v3_schema.sql)
2. [`supabase/migrations/20260826010000_add_oracle_v4_verification.sql`](supabase/migrations/20260826010000_add_oracle_v4_verification.sql)
3. [`supabase/migrations/20260827000000_add_oracle_v5_conversations_limits_knowledge_edits.sql`](supabase/migrations/20260827000000_add_oracle_v5_conversations_limits_knowledge_edits.sql)
4. [`supabase/migrations/20260827010000_add_karting_web_retrieval_cache.sql`](supabase/migrations/20260827010000_add_karting_web_retrieval_cache.sql)
5. [`supabase/migrations/20260902000000_add_user_question_limit_overrides.sql`](supabase/migrations/20260902000000_add_user_question_limit_overrides.sql)

The V4 migration adds service-role-only database functions for verification and verified knowledge search. Row Level Security remains enabled, and `anon` and `authenticated` users are not granted access. Never paste the Secret/service-role key into Discord, source files, `.env.example`, screenshots, or logs.

## Environment variables

Create `.env` from the example if it does not already exist:

```powershell
Copy-Item .env.example .env
```

Fill in the five required values. The two conversation limits are optional and shown with their defaults:

```dotenv
DISCORD_TOKEN=your_discord_bot_token
OPENAI_API_KEY=your_openai_api_key
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=sb_secret_your_backend_secret_key
MODERATOR_ROLE_IDS=123456789,987654321,555555555
ORACLE_HISTORY_MAX_MESSAGES=10
ORACLE_HISTORY_TOKEN_BUDGET=1600
```

Where to find them:

- `DISCORD_TOKEN`: Discord Developer Portal, your application, **Bot > Reset Token/Copy**.
- `OPENAI_API_KEY`: OpenAI API dashboard, **API keys**.
- `SUPABASE_URL`: Supabase project **Connect** dialog or **Integrations > Data API**. The base project URL and the displayed `/rest/v1/` URL are both accepted.
- `SUPABASE_SERVICE_ROLE_KEY`: Supabase **Settings > API Keys**, backend Secret key beginning with `sb_secret_`; a legacy `service_role` key also works.
- `MODERATOR_ROLE_IDS`: one or more numeric Discord role IDs copied using Developer Mode, separated by commas.
- `ORACLE_HISTORY_MAX_MESSAGES`: maximum recent messages supplied to OpenAI for one user; allowed range 2–30, default 10.
- `ORACLE_HISTORY_TOKEN_BUDGET`: approximate maximum tokens for recent conversation context; allowed range 200–8,000, default 1,600.

For backwards compatibility, the bot still accepts the singular `MODERATOR_ROLE_ID` variable when `MODERATOR_ROLE_IDS` is missing or contains no usable IDs. New configurations should use `MODERATOR_ROLE_IDS`.

`.env` and `.env.*` are excluded by `.gitignore`; `.env.example` contains placeholders only.

## Install, check, and run

```powershell
npm install
npm run check
npm start
```

`npm run check` runs Biome linting, TypeScript compilation, and the automated tests. A successful startup prints messages similar to:

```text
Logged in as Karting Oracle#3040.
Supabase persistence is ready.
Listening in #your-channel on Your Server.
```

## How V5 conversation, limits, and knowledge work

Conversation rows are keyed and queried by both `discord_guild_id` and `discord_user_id`. Before OpenAI is called, the bot applies both configured context caps. `/oracle reset` deletes only the invoking user's history in that server.

Configured moderators can use:

```text
/oracle limit daily number:<number>
/oracle limit off
/oracle limit user user:<user> limit:<limit>
/oracle limit reset-user user:<user>
/oracle limit status user:<user>
/oracle knowledge add
/oracle knowledge edit
/oracle knowledge view
/oracle knowledge deactivate
```

Anyone can use `/oracle ignore message:<text>` inside the configured Oracle channel to post an attributed public chat message without invoking Oracle. It does not run intent classification, call OpenAI or web search, load or alter conversation context, write conversation history, or consume daily allowance. Outside the configured Oracle channel, the command returns an ephemeral explanation instead.

Daily limits apply only to non-moderators. A personal override takes precedence over the server default; `limit:0` blocks new Oracle questions until the override changes or is removed. Removing an override returns the user to the server default. A database transaction atomically reserves an allowance before OpenAI is called. The reservation is released when OpenAI fails, the request is rejected as off-topic, persistence fails, or Discord cannot receive the answer. Voting, verification, setup, reset, knowledge commands, limit-management commands, and answer editing do not consume allowance.

Every finite-limit interaction that consumes allowance ends with `⏳ Daily questions remaining: X`, including a final value of `0`. The notice is omitted for moderators, clarification replies, `/oracle ignore`, and other interactions that do not consume a question.

Every eligible message first passes through a small structured semantic-intent request using `gpt-5-mini`. It receives only the first 800 characters of the raw message, uses minimal reasoning with a 160-output-token cap, and has no tools, history, or knowledge. It classifies the message as `GENUINE_KARTING`, `NONSENSE_OR_TROLLING`, `OFF_TOPIC`, `SAFETY_SENSITIVE`, or `UNCERTAIN` before clarification handling. Clearly unserious prompts consume one reserved daily question and receive a fixed response without history, knowledge, full answer generation, or web search. Potentially real ingestion, fire/fume, or serious-injury messages receive only a short fixed urgent-safety response and also consume one question. Genuine and uncertain messages continue through the normal Oracle flow.

Structured knowledge supports discount codes, recommended gear, Brad's gear, events/schedules, links, and general karting information. Only active matching entries are supplied to OpenAI as authoritative context. The model is explicitly prohibited from inventing community-specific codes, dates, products, addresses, or URLs.

## Verified-answer retrieval

Before requesting a new OpenAI answer, the bot asks Supabase for at most three full-text matches. The database function filters to `answers.is_verified = true` before returning anything. Matching considers both the earlier question and its answer.

The selected text is supplied privately to OpenAI as trusted supporting context. The model is instructed to synthesise a fresh answer, state uncertainty, and never invent track-specific facts, rules, or regulations. Database IDs, relevance scores, verification metadata, and raw search results are not shown in Discord.

If retrieval fails, the failure is logged safely and the bot answers normally without trusted context. Other database failures produce a user-friendly message without crashing the bot or exposing credentials.

## Selective karting web retrieval

The first OpenAI response remains a karting-only topic and retrieval decision. The web tool is not available during that decision, so an off-topic question cannot trigger a general web search. A second request with one targeted `web_search` tool is made only when a karting answer needs a current or exact public fact that is missing from structured and verified knowledge.

Typical routed facts are circuit addresses and postcodes, official websites, contact details, opening hours, current fleets, current events/schedules, and current products. Ordinary racecraft, setup, and driving advice does not trigger web retrieval. Venue-location questions are specifically routed when trusted knowledge does not already contain a complete address/postcode.

The web prompt prioritises an official circuit, championship, manufacturer, organiser, or retailer source. Citation annotations and the complete web-search source list are both parsed. The selected source must match a consulted URL or its authoritative parent/subdomain; unrelated model-generated URLs are rejected. Straightforward conclusions may be drawn from authoritative specifications, such as identifying a four-stroke combustion kart as petrol rather than electric. A validated source link is included in Discord whenever web retrieval contributes the fact.

Northflank logs record whether targeted web retrieval was required, whether the cache avoided a tool call, response/tool status, action types, sanitized public source domains/URLs, source-validation success, and safe OpenAI error fields. API keys, authorization headers, URL query strings, and environment-variable values are never logged. Web responses are capped at three processed tool calls.

Results are cached by a normalized fact query. Addresses expire after 180 days, official websites after 90 days, contact information after 30 days, fleets after 7 days, opening hours/current products after 24 hours, and event schedules after 6 hours. An expired or missing cache row causes a fresh lookup; a fresh matching row avoids another paid web search. No additional API key is required because this uses the existing `OPENAI_API_KEY`.

Answer length is matched to question complexity: simple answers usually target 300–700 characters, normal answers 700–1,200, and complicated answers normally remain below 1,500. The application enforces a hard 1,800-character answer maximum, removes unnecessary follow-up offers, and condenses overlong output at complete sentence or clause boundaries while preserving the direct answer and citation. OpenAI text verbosity is set to low, with separate 2,000-token planning and 2,500-token web-response safeguards so tool reasoning is not cut off by the Discord character budget.

### Test web retrieval in Discord

1. Run the web-cache migration, restart the bot, and ask `Where is Buckmore located?`.
2. Confirm the first Discord answer includes the complete useful address/postcode and a `📎 Source:` link to the official venue source.
3. Ask the same question again. Confirm the answer still includes the source; the matching fresh cache row should be reused rather than performing another web search.
4. Ask an ordinary question such as `How should I improve my braking consistency?` and confirm it answers normally without a source line or a new cache row.
5. Ask an off-topic current-information question and confirm Karting Oracle rejects it without creating a cache row.
6. In Supabase **Table Editor > web_retrieval_cache**, inspect the relevant row and confirm `fact_type`, `fetched_at`, and `expires_at` are populated. Do not copy cache rows into verified or structured knowledge unless a moderator deliberately reviews and adds that information through the existing workflow.

## Test V5 in Discord

### Conversation isolation and reset

1. User A asks a karting comparison question and then asks `What about the other one?`; confirm the follow-up uses User A's earlier context.
2. User B asks the same follow-up without prior context; confirm User A's details do not appear.
3. User A runs `/oracle reset`, then repeats the follow-up; confirm the previous context is no longer used.
4. Restart the bot before step 2 or 3 to confirm context persists in Supabase.

### Daily question limit

1. As a configured moderator, run `/oracle limit daily number:2`.
2. As a non-moderator, ask two valid karting questions and confirm the remaining count is shown.
3. Ask a third question and confirm it is refused before OpenAI is called.
4. Restart the bot and confirm the limit and usage remain.
5. Confirm a configured moderator remains exempt, then run `/oracle limit off`.

### Individual limit overrides and nonsense gate

1. Set a server default, for example `/oracle limit daily number:20`.
2. Run `/oracle limit user user:@TestUser limit:30`, then `/oracle limit status user:@TestUser`; confirm the effective limit and remaining count reflect today's existing usage.
3. Change the override to `limit:5` after the user has used more than five questions; confirm remaining is zero and no new question is processed.
4. Set `limit:0` and confirm the user receives only the short access message, with no AI answer buttons or web lookup.
5. Run `/oracle limit reset-user user:@TestUser`; confirm status returns to the server default without resetting today's usage.
6. As a non-moderator, attempt a limit-management command and confirm it is denied ephemerally.
7. With allowance available, ask `Is a kart tyre an optimal breakfast?`; confirm the short playful response appears, the remaining count decreases by one, and no AI answer buttons or web citation appear.

### Normal chat with `/oracle ignore`

1. In the configured Oracle channel, run `/oracle ignore message:Yeah mate I'll be there Sunday`.
2. Confirm the bot publicly posts `💬 @YourName: Yeah mate I'll be there Sunday` with no remaining-question notice or answer buttons.
3. Run the same command in another channel and confirm only you receive the ephemeral channel restriction message.
4. Return to the Oracle channel and ask a context-dependent karting follow-up; confirm the ignored chat did not alter the existing Oracle conversation context.

### Structured knowledge

1. Run `/oracle knowledge add` and create a distinctive test discount code or gear item.
2. Use `/oracle knowledge view` to confirm the saved item and ID.
3. Ask a matching question and confirm the answer uses the exact stored facts without inventing extras.
4. Run `/oracle knowledge edit` and confirm the changed value is used.
5. Run `/oracle knowledge deactivate`, ask again, and confirm the inactive item is no longer authoritative context.

### Edit an answer

1. Ask a karting question and click **Edit Answer** as a configured moderator.
2. Make a small correction in the modal and save it.
3. Confirm the Discord answer updates and Supabase retains `original_answer_text` plus a row in `answer_edit_history`.
4. Confirm editing clears verification, then verify the corrected answer and ask a similar question. The corrected text must be retrieved.
5. Click **Edit Answer** as a non-moderator and confirm only that user receives a denial.

### Off-topic rejection

Ask an obviously unrelated question such as a football score, coding request, or homework problem. Confirm the bot replies briefly that it only helps with karting, creates no answer buttons, and does not consume daily allowance.

### 1. Verify an answer

1. Ensure your Discord account has at least one role listed in `MODERATOR_ROLE_IDS`.
2. Ask a distinctive karting question in the configured Oracle channel.
3. Click **Verify Answer** beneath the response.
4. Confirm only you receive the ephemeral message: `Answer verified. It can now support similar future answers.`
5. Confirm the public answer now shows `✅ Verified by a moderator` and the button changes to **Unverify**.
6. In Supabase **Table Editor > answers**, locate the answer and confirm:
   - `is_verified` is `true`.
   - `verified_by_discord_user_id` contains your Discord user ID.
   - `verified_at` contains a timestamp.

### 2. Unverify it

1. Click **Unverify** on the verified answer.
2. Confirm the ephemeral message says it will no longer be used as trusted knowledge.
3. Confirm the public verified badge disappears and the button changes back to **Verify Answer**.
4. In Supabase, confirm `is_verified` is `false` and both `verified_by_discord_user_id` and `verified_at` are cleared.

### 3. Confirm verified knowledge is used

1. Verify the original answer again.
2. Ask a new question using some of the same meaningful karting terms but different wording. For example, if the verified question discussed wet-weather tyre pressure, ask another question containing `wet`, `tyre pressure`, and the same kart class or setup topic.
3. When verified context materially informs the new answer, confirm it ends with:

   ```text
   📚 Informed by verified community knowledge
   ```

4. Unverify the original answer and ask the similar question again. It must no longer be eligible as trusted context, and that original answer alone must not cause the `📚` line to appear.

Full-text matching is deliberately simple in V4. If the first similar question does not match, repeat it with one or two distinctive terms from the verified question.

### 4. Confirm a non-moderator is denied

1. Use a second Discord account, or temporarily test with an account that has none of the configured moderator roles.
2. Click **Verify Answer**.
3. Confirm only that user sees the ephemeral denial: `Only members with a configured moderator role can verify answers.`
4. Confirm the public answer, button, and Supabase verification fields remain unchanged.

Finally, repeat the V3 voting checks: cast Helpful and Not Helpful votes, change a vote, ask multiple questions, and restart the bot. Vote totals and verification state should remain persisted and independent for every answer.

## Notes

- Normal accepted questions use one OpenAI request. A question approved for web retrieval uses one planning response plus one targeted web-enabled response; matching cached facts avoid the paid web lookup. Obvious off-topic requests are rejected locally without OpenAI.
- The bot continues to use `gpt-5-mini` and keeps replies within Discord's 2,000-character limit.
- Messages from other channels, bots, direct messages, and empty messages are ignored.
- Channel choices remain in the local ignored file `data/guild-config.json`.
- Conversations, limits, usage, structured knowledge, questions, answers, edit history, votes, verification metadata, and expiring web-cache rows live in Supabase.
