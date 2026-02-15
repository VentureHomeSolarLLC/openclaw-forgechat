/**
 * Group conversation filtering and mention detection for ForgeChat.
 * Filters group messages based on config: enabled, requireMention, users allowlist.
 */

import type { ForgeChatConfig, ForgeMessage } from "./types.js";
import type { InboundConversation } from "./inbound.js";

export interface GroupFilterResult {
  allowed: boolean;
  reason?: string;
}

/**
 * Check if a group message should be processed based on group config.
 * Returns { allowed, reason } indicating whether the message passes filtering.
 *
 * @param msg - The incoming ForgeChat message
 * @param conv - The conversation the message belongs to
 * @param config - The resolved ForgeChatConfig
 * @param agentName - The authenticated agent's display name (for mention detection)
 */
export function checkGroupPolicy(
  msg: ForgeMessage,
  conv: InboundConversation,
  config: ForgeChatConfig,
  agentName?: string,
): GroupFilterResult {
  // Only apply group filtering to group conversations
  if (conv.type !== "group") {
    return { allowed: true };
  }

  const groups = config.groups;

  // No groups configured at all — skip all group messages
  if (!groups) {
    return { allowed: false, reason: "no groups configured" };
  }

  const groupConfig = groups[conv.id];

  // Group not in config — skip
  if (!groupConfig) {
    return { allowed: false, reason: `group ${conv.id} not configured` };
  }

  // Group explicitly disabled
  if (groupConfig.enabled === false) {
    return { allowed: false, reason: `group ${conv.id} is disabled` };
  }

  // Check per-group user allowlist
  if (groupConfig.users && groupConfig.users.length > 0) {
    const senderId = msg.sender_id;
    const senderName = msg.sender_name || "";
    const allowed = groupConfig.users.some(
      (entry) => entry === senderId || entry === senderName,
    );
    if (!allowed) {
      return {
        allowed: false,
        reason: `sender ${senderName} (${senderId}) not in group ${conv.id} user allowlist`,
      };
    }
  }

  // Check mention requirement
  if (groupConfig.requireMention) {
    if (!agentName) {
      return {
        allowed: false,
        reason: `requireMention is true but agent name is unknown`,
      };
    }
    const contentLower = msg.content.toLowerCase();
    const nameLower = agentName.toLowerCase();
    // Check for @name or just name in the message
    if (!contentLower.includes(nameLower)) {
      return {
        allowed: false,
        reason: `message does not mention agent "${agentName}"`,
      };
    }
  }

  return { allowed: true };
}
