/**
 * Pure polling logic for ForgeChat monitor.
 * Extracted for testability — no .js imports.
 */

export interface PollConversation {
  id: string;
  last_message_at: string | null;
}

export interface PollMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  created_at: string;
}

export interface PollApi {
  listConversations(): Promise<PollConversation[]>;
  getMessages(conversationId: string, limit: number): Promise<PollMessage[]>;
}

export interface PollCallbacks {
  onMessage(msg: PollMessage, conv: PollConversation): Promise<void>;
  log(msg: string): void;
  error(msg: string): void;
}

/**
 * Snapshot all existing conversations into the lastSeenMap.
 * Returns the number of conversations snapshotted.
 */
export async function snapshotConversations(
  api: PollApi,
  lastSeenMap: Map<string, string>,
  callbacks: Pick<PollCallbacks, "log" | "error">,
): Promise<number> {
  try {
    const conversations = await api.listConversations();
    for (const conv of conversations) {
      if (conv.last_message_at) {
        lastSeenMap.set(conv.id, conv.last_message_at);
      }
    }
    callbacks.log(`[forgechat] Monitoring ${conversations.length} conversations`);
    return conversations.length;
  } catch (err) {
    callbacks.error(`[forgechat] Initial fetch failed: ${err}`);
    return 0;
  }
}

/**
 * Execute one poll cycle: check for new messages and dispatch them.
 */
export async function pollOnce(
  api: PollApi,
  myUserId: string,
  lastSeenMap: Map<string, string>,
  callbacks: PollCallbacks,
): Promise<void> {
  try {
    const conversations = await api.listConversations();
    for (const conv of conversations) {
      const lastSeen = lastSeenMap.get(conv.id);
      if (!conv.last_message_at) continue;

      if (!lastSeen || conv.last_message_at > lastSeen) {
        const messages = await api.getMessages(conv.id, 20);
        const newMessages = messages.filter((msg) => {
          if (msg.sender_id === myUserId) return false;
          if (!lastSeen) return false; // first discovery — skip
          return msg.created_at > lastSeen;
        });

        for (const msg of newMessages) {
          try {
            await callbacks.onMessage(msg, conv);
          } catch (err) {
            callbacks.error(`[forgechat] dispatch error: ${err}`);
          }
        }

        lastSeenMap.set(conv.id, conv.last_message_at);
      }
    }
  } catch (err) {
    callbacks.error(`[forgechat] poll error: ${err}`);
  }
}

/**
 * Start the polling loop. Returns a stop function.
 */
export function startPollingLoop(
  api: PollApi,
  myUserId: string,
  lastSeenMap: Map<string, string>,
  callbacks: PollCallbacks,
  intervalMs: number,
  abortSignal?: AbortSignal,
): { stop: () => void; stopped: () => boolean } {
  let _stopped = false;

  const intervalId = setInterval(async () => {
    if (_stopped) return;
    await pollOnce(api, myUserId, lastSeenMap, callbacks);
  }, intervalMs);

  const stop = () => {
    _stopped = true;
    clearInterval(intervalId);
  };

  abortSignal?.addEventListener("abort", stop);

  return { stop, stopped: () => _stopped };
}
