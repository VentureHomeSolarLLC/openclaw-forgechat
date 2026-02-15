/**
 * US-009: Multi-agent routing logic for ForgeChat.
 * Extracted from inbound.ts to avoid transitive dependency on groups.js
 * which causes issues with --experimental-strip-types in tests.
 */

import type { ForgeMessage } from "./types.ts";

export interface InboundConversation {
  id: string;
  type: "dm" | "group" | string;
  name: string | null;
  participant_name: string;
}

export interface InboundDispatchOptions {
  fullConfig: any;
  log?: (msg: string) => void;
  error?: (msg: string) => void;
  statusSink?: (patch: { lastInboundAt?: number; lastOutboundAt?: number }) => void;
}

export interface RuntimeCore {
  channel: {
    routing: {
      resolveAgentRoute: (args: any) => { agentId: string; accountId: string; sessionKey: string };
    };
    session: {
      resolveStorePath: (storeCfg: any, opts: any) => string;
      readSessionUpdatedAt: (args: any) => number | null;
      recordSessionMetaFromInbound: (args: any) => Promise<void>;
    };
    reply: {
      resolveEnvelopeFormatOptions: (cfg: any) => any;
      formatAgentEnvelope: (args: any) => string;
      finalizeInboundContext: (ctx: any) => any;
      dispatchReplyWithBufferedBlockDispatcher: (args: any) => Promise<void>;
    };
  };
}

/**
 * Resolve conversation label from a ForgeChat conversation.
 */
export function resolveConversationLabel(conv: InboundConversation): string {
  const isGroup = conv.type === "group";
  return isGroup
    ? (conv.name || `group:${conv.id}`)
    : (conv.participant_name || `dm:${conv.id}`);
}

/**
 * Build the inbound context payload from a ForgeChat message.
 * Uses core.channel.routing.resolveAgentRoute to determine which agent
 * handles this conversation, producing unique session keys per agent+conversation.
 */
export function buildInboundContextPayload(
  core: RuntimeCore,
  msg: ForgeMessage,
  conv: InboundConversation,
  opts: InboundDispatchOptions,
): any {
  const isGroup = conv.type === "group";
  const senderName = msg.sender_name || "Unknown";
  const conversationId = conv.id;
  const conversationLabel = resolveConversationLabel(conv);

  const route = core.channel.routing.resolveAgentRoute({
    cfg: opts.fullConfig,
    channel: "forgechat",
    accountId: "default",
    peer: {
      kind: isGroup ? "group" : "direct",
      id: conversationId,
    },
  });

  const storePath = core.channel.session.resolveStorePath(opts.fullConfig.session?.store, {
    agentId: route.agentId,
  });
  const envelopeOptions = core.channel.reply.resolveEnvelopeFormatOptions(opts.fullConfig);
  const previousTimestamp = core.channel.session.readSessionUpdatedAt({
    storePath,
    sessionKey: route.sessionKey,
  });

  const body = core.channel.reply.formatAgentEnvelope({
    channel: "ForgeChat",
    from: `${senderName} (${conversationLabel})`,
    timestamp: Date.parse(msg.created_at),
    previousTimestamp,
    envelope: envelopeOptions,
    body: msg.content,
  });

  const ctxPayload = core.channel.reply.finalizeInboundContext({
    Body: body,
    BodyForAgent: msg.content,
    RawBody: msg.content,
    CommandBody: msg.content,
    From: `forgechat:${msg.sender_id}`,
    To: `forgechat:${conversationId}`,
    SessionKey: route.sessionKey,
    AccountId: route.accountId,
    ChatType: isGroup ? "channel" : "direct",
    ConversationLabel: conversationLabel,
    SenderName: senderName,
    SenderId: msg.sender_id,
    Provider: "forgechat",
    Surface: "forgechat",
    MessageSid: msg.id,
    MessageSidFull: msg.id,
    OriginatingChannel: "forgechat",
    OriginatingTo: `forgechat:${conversationId}`,
  });

  return { ctxPayload, route, storePath };
}
