export const NOTIFY_PATH = '/api/v1/notify';

export const LIMITS = {
  title: 200,
  body: 3500,
  url: 1000,
  rawBytes: 4096,
  name: 50,
  purgeDays: 3650,
  channelsPerGroup: 100,
} as const;

export const CHANNEL_TIMEOUT_MS = 8000;
