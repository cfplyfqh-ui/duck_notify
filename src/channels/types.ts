import type { BarkConfig, ChanifyConfig, GotifyConfig, OutboundMessage, TelegramConfig } from '../validators';

export type { OutboundMessage };

export type SendResult = {
  ok: boolean;
  httpStatus?: number;
  error?: string;
  durationMs: number;
};

export type ReadyTarget = {
  id: string | null;
  name: string | null;
  type: string | null;
  send: () => Promise<SendResult>;
};

export type { BarkConfig, ChanifyConfig, GotifyConfig, TelegramConfig };
