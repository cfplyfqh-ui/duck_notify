CREATE TABLE channels (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('bark', 'telegram', 'chanify', 'gotify')),
  config_encrypted TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE groups (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  token_encrypted TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE group_channels (
  group_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (group_id, channel_id),
  FOREIGN KEY (group_id) REFERENCES groups (id) ON DELETE CASCADE,
  FOREIGN KEY (channel_id) REFERENCES channels (id) ON DELETE RESTRICT
);

CREATE TABLE notification_logs (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL,
  group_id TEXT,
  group_name TEXT,
  channel_id TEXT,
  channel_name TEXT,
  channel_type TEXT,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  url TEXT,
  status TEXT NOT NULL CHECK (status IN ('success', 'failed')),
  http_status INTEGER,
  error TEXT,
  duration_ms INTEGER,
  source TEXT NOT NULL CHECK (source IN ('api', 'test')),
  created_at INTEGER NOT NULL
);

CREATE INDEX idx_logs_created_at ON notification_logs (created_at DESC);
CREATE INDEX idx_logs_group_id ON notification_logs (group_id);
CREATE INDEX idx_logs_channel_id ON notification_logs (channel_id);
CREATE INDEX idx_logs_status ON notification_logs (status);
CREATE INDEX idx_logs_request_id ON notification_logs (request_id);
CREATE INDEX idx_group_channels_channel ON group_channels (channel_id);
