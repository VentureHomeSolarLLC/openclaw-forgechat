import type { ForgeChatConfig } from "./types.js";

export class ForgeChatConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ForgeChatConfigError";
  }
}

/**
 * Resolve and validate ForgeChat config from OpenClaw config object.
 * Applies env var fallbacks and defaults, then validates required fields.
 */
export function resolveForgeChatConfig(cfg: any): ForgeChatConfig {
  const section = cfg?.channels?.forgechat ?? {};

  const email = section.email ?? process.env.FORGECHAT_EMAIL;
  const password = section.password ?? process.env.FORGECHAT_PASSWORD;
  const baseUrl = section.baseUrl ?? process.env.FORGECHAT_BASE_URL ?? "https://forge.venturehome.com";
  const pollIntervalMs = section.pollIntervalMs ?? 15000;

  // Validate required fields
  if (!email || typeof email !== "string") {
    throw new ForgeChatConfigError(
      "ForgeChat config error: 'email' is required. Set channels.forgechat.email in config or FORGECHAT_EMAIL env var."
    );
  }
  if (!password || typeof password !== "string") {
    throw new ForgeChatConfigError(
      "ForgeChat config error: 'password' is required. Set channels.forgechat.password in config or FORGECHAT_PASSWORD env var."
    );
  }

  // Validate types
  if (typeof baseUrl !== "string") {
    throw new ForgeChatConfigError("ForgeChat config error: 'baseUrl' must be a string.");
  }
  if (typeof pollIntervalMs !== "number" || pollIntervalMs < 1000) {
    throw new ForgeChatConfigError("ForgeChat config error: 'pollIntervalMs' must be a number >= 1000.");
  }

  if (section.conversations !== undefined && !Array.isArray(section.conversations)) {
    throw new ForgeChatConfigError("ForgeChat config error: 'conversations' must be an array of strings.");
  }

  if (section.dm !== undefined) {
    if (typeof section.dm !== "object" || section.dm === null) {
      throw new ForgeChatConfigError("ForgeChat config error: 'dm' must be an object.");
    }
    if (section.dm.policy && !["open", "allowlist", "pairing"].includes(section.dm.policy)) {
      throw new ForgeChatConfigError("ForgeChat config error: 'dm.policy' must be 'open', 'allowlist', or 'pairing'.");
    }
    if (section.dm.allowFrom !== undefined && !Array.isArray(section.dm.allowFrom)) {
      throw new ForgeChatConfigError("ForgeChat config error: 'dm.allowFrom' must be an array of strings.");
    }
  }

  if (section.groups !== undefined) {
    if (typeof section.groups !== "object" || section.groups === null || Array.isArray(section.groups)) {
      throw new ForgeChatConfigError("ForgeChat config error: 'groups' must be an object mapping group names to config.");
    }
  }

  return {
    enabled: section.enabled !== false,
    email,
    password,
    baseUrl,
    pollIntervalMs,
    conversations: section.conversations,
    dm: section.dm,
    groups: section.groups,
  };
}
