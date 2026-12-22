import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import type { ClientUser, User } from "discord.js";

export async function applyBranding(user: ClientUser): Promise<void> {
  const [avatar, banner] = await Promise.all(
    ["logo", "banner"].map((name) =>
      readFile(new URL(`../assets/branding/${name}.png`, import.meta.url)),
    ),
  );
  const revision = createHash("sha256").update(avatar).update(banner).digest("hex");
  const marker = new URL("../data/discord-branding.json", import.meta.url);
  const current = await user.fetch(true);
  const snapshot = (profile: User) =>
    JSON.stringify([profile.id, revision, profile.avatar, profile.banner]);

  const saved = await readFile(marker, "utf8").catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
    return undefined;
  });
  if (saved === snapshot(current)) return;

  await mkdir(new URL(".", marker), { recursive: true });
  const updated = await user.edit({ avatar, banner });
  await writeFile(marker, snapshot(updated));
}
