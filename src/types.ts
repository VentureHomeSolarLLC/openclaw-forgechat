// ForgeChat API types

export interface ForgeUser {
  id: string;
  name: string;
  email: string;
  role: string;
  avatar_color: string;
  user_type: "human" | "ai";
}

export interface ForgeAuthResponse {
  token: string;
  user: ForgeUser;
}

export interface ForgeParticipant {
  id: string;
  name: string;
  avatar_color: string;
  user_type: "human" | "ai";
}

export interface ForgeConversation {
  id: string;
  type: "dm" | "group";
  name: string | null;
  project_id: string | null;
  task_id: string | null;
  created_at: string;
  project_title: string | null;
  task_title: string | null;
  last_message: string | null;
  last_message_at: string | null;
  last_message_sender: string | null;
  unread_count: number;
  participant_id: string | null;
  participant_name: string;
  participant_avatar_color: string;
  participant_user_type: string;
  participants: ForgeParticipant[];
}

export interface ForgeMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  message_type: "text" | string;
  created_at: string;
  updated_at: string;
  is_edited: number;
  is_deleted: number;
  sender_name: string;
  sender_avatar_color: string;
  sender_user_type: "human" | "ai";
}

export interface ForgeChatConfig {
  enabled?: boolean;
  email?: string;
  password?: string;
  baseUrl?: string;
  pollIntervalMs?: number;
  /** Conversation IDs or names to monitor. "*" = all. */
  conversations?: string[];
  dm?: {
    policy?: "open" | "allowlist" | "pairing";
    allowFrom?: string[];
  };
  groups?: Record<string, {
    enabled?: boolean;
    requireMention?: boolean;
    users?: string[];
    systemPrompt?: string;
  }>;
}
