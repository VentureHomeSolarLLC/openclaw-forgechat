import type {
  ForgeAuthResponse,
  ForgeConversation,
  ForgeMessage,
  ForgeChatConfig,
} from "./types.js";

const DEFAULT_BASE_URL = "https://forge.venturehome.com";
const DEFAULT_TIMEOUT_MS = 30_000;
const MAX_429_RETRIES = 3;

export class ForgeChatApiError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(status: number, body: string, message?: string) {
    super(message ?? `ForgeChat API ${status}: ${body}`);
    this.name = "ForgeChatApiError";
    this.status = status;
    this.body = body;
  }
}

export class ForgeChatApi {
  private token: string | null = null;
  private userId: string | null = null;
  private userName: string | null = null;
  private baseUrl: string;
  private email: string;
  private password: string;
  private timeoutMs: number;

  constructor(config: ForgeChatConfig) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
    this.email = config.email ?? "";
    this.password = config.password ?? "";
    this.timeoutMs = DEFAULT_TIMEOUT_MS;
  }

  get authenticatedUserId(): string | null {
    return this.userId;
  }

  get authenticatedUserName(): string | null {
    return this.userName;
  }

  private fetchWithTimeout(url: string, init?: RequestInit): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    return fetch(url, { ...init, signal: controller.signal }).finally(() =>
      clearTimeout(timer),
    );
  }

  async authenticate(): Promise<ForgeAuthResponse> {
    const res = await this.fetchWithTimeout(`${this.baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: this.email, password: this.password }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new ForgeChatApiError(res.status, text, `ForgeChat auth failed ${res.status}: ${text}`);
    }
    const data = (await res.json()) as ForgeAuthResponse;
    this.token = data.token;
    this.userId = data.user.id;
    this.userName = data.user.name;
    return data;
  }

  private async fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
    if (!this.token) {
      await this.authenticate();
    }

    const url = `${this.baseUrl}${path}`;
    const makeHeaders = () => ({
      "Content-Type": "application/json",
      Authorization: `Bearer ${this.token}`,
      ...(init?.headers as Record<string, string> ?? {}),
    });

    let res = await this.fetchWithTimeout(url, { ...init, headers: makeHeaders() });

    // Handle 401 — token expired, re-auth and retry once
    if (res.status === 401) {
      await this.authenticate();
      res = await this.fetchWithTimeout(url, { ...init, headers: makeHeaders() });
    }

    // Handle 429 — rate limited, back off and retry
    for (let attempt = 0; res.status === 429 && attempt < MAX_429_RETRIES; attempt++) {
      const retryAfter = res.headers.get("retry-after");
      const delayMs = retryAfter ? Number(retryAfter) * 1000 : 1000 * (attempt + 1);
      await new Promise((r) => setTimeout(r, delayMs));
      res = await this.fetchWithTimeout(url, { ...init, headers: makeHeaders() });
    }

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new ForgeChatApiError(res.status, text);
    }
    return (await res.json()) as T;
  }

  async listConversations(): Promise<ForgeConversation[]> {
    return this.fetchJson<ForgeConversation[]>("/api/v1/chat/conversations");
  }

  async getMessages(conversationId: string, limit = 50): Promise<ForgeMessage[]> {
    return this.fetchJson<ForgeMessage[]>(
      `/api/v1/chat/conversations/${conversationId}/messages?limit=${limit}`,
    );
  }

  async sendMessage(conversationId: string, content: string): Promise<ForgeMessage> {
    return this.fetchJson<ForgeMessage>(
      `/api/v1/chat/conversations/${conversationId}/messages`,
      {
        method: "POST",
        body: JSON.stringify({ content }),
      },
    );
  }

  async getConversation(conversationId: string): Promise<ForgeConversation> {
    return this.fetchJson<ForgeConversation>(
      `/api/v1/chat/conversations/${conversationId}`,
    );
  }
}
