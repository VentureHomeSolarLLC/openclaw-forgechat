import {
  getChatChannelMeta,
  type ChannelDock,
  type ChannelPlugin,
} from "openclaw/plugin-sdk";
import { ForgeChatApi } from "./api.js";
import { startForgeChatMonitor } from "./monitor.js";
import { getForgeChatRuntime } from "./runtime.js";
import type { ForgeChatConfig } from "./types.js";
import { resolveForgeChatConfig } from "./config.js";
import { resolveTarget, sendText } from "./outbound.js";
import { setGatewayStatusSink } from "./runtime.js";

const meta = getChatChannelMeta("forgechat");

export const forgechatDock: ChannelDock = {
  id: "forgechat",
  capabilities: {
    chatTypes: ["direct", "group"],
    reactions: false,
    media: false,
    threads: false,
    blockStreaming: true,
  },
  outbound: { textChunkLimit: 4000 },
};

export const forgechatPlugin: ChannelPlugin = {
  id: "forgechat",
  meta: { ...meta },
  capabilities: {
    chatTypes: ["direct", "group"],
    media: false,
    blockStreaming: true,
  },
  reload: { configPrefixes: ["channels.forgechat"] },
  config: {
    listAccountIds: (_cfg: any) => ["default"],
    resolveAccount: (cfg: any, _accountId?: string | null) => resolveForgeChatConfig(cfg),
    defaultAccountId: (_cfg: any) => "default",
  },
  messaging: {
    normalizeTarget: (raw: string) => raw?.trim() || null,
    targetResolver: {
      looksLikeId: (raw: string) => {
        const trimmed = raw.trim();
        // UUID pattern for conversation IDs
        return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed);
      },
      hint: "<conversation-uuid>",
    },
  },
  outbound: {
    deliveryMode: "direct",
    chunker: (text: string, limit: number) => {
      const runtime = getForgeChatRuntime();
      return runtime.channel.text.chunkMarkdownText(text, limit);
    },
    chunkerMode: "markdown",
    textChunkLimit: 4000,
    resolveTarget,
    sendText,
  },
  gateway: {
    startAccount: async (ctx: any) => {
      const config = resolveForgeChatConfig(ctx.cfg);
      ctx.log?.info?.("[forgechat] starting monitor");

      const statusSink = (patch: any) => ctx.setStatus({ accountId: "default", ...patch });
      setGatewayStatusSink(statusSink);

      ctx.setStatus({
        accountId: "default",
        running: true,
        lastStartAt: Date.now(),
      });

      const stop = await startForgeChatMonitor({
        config,
        fullConfig: ctx.cfg,
        abortSignal: ctx.abortSignal,
        statusSink,
        log: (msg: string) => ctx.log?.info?.(msg),
        error: (msg: string) => ctx.log?.error?.(msg),
      });

      return () => {
        stop();
        setGatewayStatusSink(null);
        ctx.setStatus({
          accountId: "default",
          running: false,
          lastStopAt: Date.now(),
        });
      };
    },
  },
};
