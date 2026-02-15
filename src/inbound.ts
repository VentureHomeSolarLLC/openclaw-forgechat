/**
 * Inbound message processing for ForgeChat.
 * Builds context payloads from ForgeChat messages and dispatches them.
 */

import type { ForgeMessage } from "./types.js";
import { checkGroupPolicy } from "./groups.js";
import {
  buildInboundContextPayload,
  resolveConversationLabel,
  type InboundConversation,
  type InboundDispatchOptions,
  type RuntimeCore,
} from "./routing.js";

export {
  buildInboundContextPayload,
  resolveConversationLabel,
  type InboundConversation,
  type InboundDispatchOptions,
  type RuntimeCore,
};

/**
 * Check DM policy to determine if a message should be processed.
 * Returns true if the message is allowed, false if it should be skipped.
 */
export function checkDmPolicy(
  msg: ForgeMessage,
  conv: InboundConversation,
  config: any,
  log?: (msg: string) => void,
  pairedSenders?: Set<string>,
): boolean {
  // Only enforce DM policy on direct messages
  if (conv.type !== "dm") return true;

  const dmConfig = config?.channels?.forgechat?.dm;
  const policy: string = dmConfig?.policy ?? "open";

  if (policy === "open") return true;

  if (policy === "allowlist") {
    const allowFrom: string[] = dmConfig?.allowFrom ?? [];
    const senderId = msg.sender_id;
    const senderName = msg.sender_name || "";
    const allowed = allowFrom.some(
      (entry) => entry === senderId || entry === senderName,
    );
    if (!allowed) {
      log?.(
        `[forgechat] DM rejected by allowlist policy: sender=${senderName} (${senderId})`,
      );
      return false;
    }
    return true;
  }

  if (policy === "pairing") {
    const senderId = msg.sender_id;
    if (pairedSenders && pairedSenders.has(senderId)) return true;
    log?.(
      `[forgechat] DM rejected by pairing policy: no prior outbound to sender=${msg.sender_name || ""} (${senderId})`,
    );
    return false;
  }

  // Unknown policy — treat as open
  return true;
}

/**
 * Dispatch an inbound ForgeChat message to the agent session system.
 */
export async function dispatchInbound(
  core: RuntimeCore,
  msg: ForgeMessage,
  conv: InboundConversation,
  opts: InboundDispatchOptions,
  sendMessage: (conversationId: string, text: string) => Promise<any>,
  pairedSenders?: Set<string>,
  agentName?: string,
): Promise<void> {
  // Check DM policy before processing
  if (!checkDmPolicy(msg, conv, opts.fullConfig, opts.log, pairedSenders)) {
    return;
  }

  // Check group policy before processing
  const resolvedConfig = opts.fullConfig?.channels?.forgechat ?? {};
  const groupResult = checkGroupPolicy(msg, conv, resolvedConfig, agentName);
  if (!groupResult.allowed) {
    opts.log?.(`[forgechat] Group message skipped: ${groupResult.reason}`);
    return;
  }

  const { ctxPayload, route, storePath } = buildInboundContextPayload(core, msg, conv, opts);

  void core.channel.session
    .recordSessionMetaFromInbound({
      storePath,
      sessionKey: ctxPayload.SessionKey ?? route.sessionKey,
      ctx: ctxPayload,
    })
    .catch(() => {});

  await core.channel.reply.dispatchReplyWithBufferedBlockDispatcher({
    ctx: ctxPayload,
    cfg: opts.fullConfig,
    dispatcherOptions: {
      deliver: async (payload: { text?: string }) => {
        if (payload.text) {
          await sendMessage(conv.id, payload.text);
          opts.statusSink?.({ lastOutboundAt: Date.now() });
        }
      },
      onError: (err: any) => {
        opts.error?.(`[forgechat] reply delivery error: ${err}`);
      },
    },
  });
}
