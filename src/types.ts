export type SessionData = {
  exp: number;
  csrf: string;
};

export type AppEnv = {
  Bindings: {
    DB: D1Database;
    ADMIN_PASSWORD: string;
    SESSION_SECRET: string;
    ENCRYPTION_KEY: string;
  };
  Variables: {
    session: SessionData;
    form: FormData;
  };
};

export type ChannelType = 'bark' | 'telegram' | 'chanify' | 'gotify';

export const CHANNEL_TYPES: ChannelType[] = ['bark', 'telegram', 'chanify', 'gotify'];

export const CHANNEL_LABEL: Record<ChannelType, string> = {
  bark: 'Bark',
  telegram: 'Telegram',
  chanify: 'Chanify',
  gotify: 'iGotify',
};

export function isChannelType(value: string): value is ChannelType {
  return (CHANNEL_TYPES as string[]).includes(value);
}

export type LogRow = {
  id: string;
  request_id: string;
  group_id: string | null;
  group_name: string | null;
  channel_id: string | null;
  channel_name: string | null;
  channel_type: string | null;
  title: string;
  body: string;
  url: string | null;
  status: string;
  http_status: number | null;
  error: string | null;
  duration_ms: number | null;
  source: string;
  created_at: number;
};
