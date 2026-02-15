import { ForgeChatApi } from "./api.js";
import { resolveForgeChatConfig } from "./config.js";
import { getGatewayStatusSink } from "./runtime.js";

/**
 * Resolve the target conversation for outbound messages.
 * Tries explicit 'to', falls back to allowFrom list.
 */
export function resolveTarget({ to, allowFrom }: { to?: string; allowFrom?: string[]; mode?: string }): { ok: true; to: string } | { ok: false; error: string } {
  const trimmed = to?.trim() ?? "";
  if (trimmed) {
    return { ok: true, to: trimmed };
  }
  const allowList = (allowFrom ?? []).map((e: any) => String(e).trim()).filter(Boolean);
  if (allowList.length > 0) {
    return { ok: true, to: allowList[0] };
  }
  return {
    ok: false,
    error: "ForgeChat target required. Provide a conversation UUID or configure channels.forgechat.dm.allowFrom.",
  };
}

/**
 * Send a text message to a ForgeChat conversation.
 */
export async function sendText({ cfg, to, text }: { cfg: any; to: string; text: string }): Promise<{ channel: string; messageId: string; chatId: string }> {
  const config = resolveForgeChatConfig(cfg);
  const api = new ForgeChatApi(config);
  const result = await api.sendMessage(to, text);
  const sink = getGatewayStatusSink();
  sink?.({ lastOutboundAt: Date.now() });
  return {
    channel: "forgechat",
    messageId: result.id,
    chatId: to,
  };
}
