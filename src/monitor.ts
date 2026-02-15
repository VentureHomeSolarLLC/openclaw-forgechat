import type { ForgeChatConfig } from "./types.js";
import { ForgeChatApi } from "./api.js";
import { getForgeChatRuntime } from "./runtime.js";
import { dispatchInbound } from "./inbound.js";
import { snapshotConversations, pollOnce, startPollingLoop } from "./polling.js";

export interface ForgeChatMonitorOptions {
  config: ForgeChatConfig;
  fullConfig: any; // OpenClawConfig
  abortSignal?: AbortSignal;
  statusSink?: (patch: { lastInboundAt?: number; lastOutboundAt?: number }) => void;
  log?: (msg: string) => void;
  error?: (msg: string) => void;
}

/**
 * Polling monitor for ForgeChat.
 * Polls conversations for new messages and dispatches them to the OpenClaw session system.
 */
export async function startForgeChatMonitor(opts: ForgeChatMonitorOptions): Promise<() => void> {
  const core = getForgeChatRuntime();
  const api = new ForgeChatApi(opts.config);
  const log = opts.log ?? (() => {});
  const error = opts.error ?? (() => {});

  // Authenticate
  try {
    const auth = await api.authenticate();
    log(`[forgechat] Authenticated as ${auth.user.name} (${auth.user.id})`);
  } catch (err) {
    error(`[forgechat] Auth failed: ${err}`);
    throw err;
  }

  const myUserId = api.authenticatedUserId!;
  const pollInterval = opts.config.pollIntervalMs ?? 15000;

  // Track last seen message timestamps per conversation
  const lastSeenMap = new Map<string, string>();

  // Initial snapshot: mark all existing messages as seen
  await snapshotConversations(api, lastSeenMap, { log, error });

  const callbacks = {
    onMessage: async (msg: any, conv: any) => {
      await dispatchInbound(core, msg, conv, {
        fullConfig: opts.fullConfig,
        log: opts.log,
        error: opts.error,
        statusSink: opts.statusSink,
      }, (convId, text) => api.sendMessage(convId, text));
      opts.statusSink?.({ lastInboundAt: Date.now() });
    },
    log,
    error,
  };

  // Do first poll immediately
  await pollOnce(api, myUserId, lastSeenMap, callbacks);

  // Start polling loop
  const { stop } = startPollingLoop(api, myUserId, lastSeenMap, callbacks, pollInterval, opts.abortSignal);

  return stop;
}
