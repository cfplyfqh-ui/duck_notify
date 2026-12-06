import { LIMITS } from './constants';
import type { ChannelType, LogRow } from './types';

export type ChannelRow = {
  id: string;
  name: string;
  type: ChannelType;
  config_encrypted: string;
  enabled: number;
  created_at: number;
  updated_at: number;
};

export type ChannelOption = {
  id: string;
  name: string;
  type: ChannelType;
  enabled: number;
  updated_at: number;
  group_count: number;
};

export type GroupRow = {
  id: string;
  name: string;
  token_hash: string;
  token_encrypted: string;
  enabled: number;
  created_at: number;
  updated_at: number;
};

export type GroupOption = {
  id: string;
  name: string;
  enabled: number;
  updated_at: number;
  channel_count: number;
};

export type LogInsert = {
  id: string;
  requestId: string;
  groupId: string | null;
  groupName: string | null;
  channelId: string | null;
  channelName: string | null;
  channelType: string | null;
  title: string;
  body: string;
  url: string | null;
  status: 'success' | 'failed';
  httpStatus: number | null;
  error: string | null;
  durationMs: number;
  source: 'api' | 'test';
  createdAt: number;
};

export type LogFilter = {
  groupId?: string;
  channelId?: string;
  status?: 'success' | 'failed';
  from?: number;
  to?: number;
  page: number;
};

async function count(db: D1Database, sql: string, binds: Array<string | number> = []): Promise<number> {
  const row = await db
    .prepare(sql)
    .bind(...binds)
    .first<{ n: number }>();
  return row ? Number(row.n) : 0;
}

export async function dashboardStats(db: D1Database, todayStart: number) {
  const [channels, groups, requests, deliveries, failed, recent] = await Promise.all([
    count(db, 'SELECT COUNT(*) AS n FROM channels'),
    count(db, 'SELECT COUNT(*) AS n FROM groups'),
    count(db, 'SELECT COUNT(DISTINCT request_id) AS n FROM notification_logs WHERE created_at >= ?', [todayStart]),
    count(db, 'SELECT COUNT(*) AS n FROM notification_logs WHERE created_at >= ?', [todayStart]),
    count(db, "SELECT COUNT(*) AS n FROM notification_logs WHERE created_at >= ? AND status = 'failed'", [todayStart]),
    db
      .prepare(
        "SELECT * FROM notification_logs WHERE status = 'failed' ORDER BY created_at DESC LIMIT 8",
      )
      .all<LogRow>(),
  ]);
  return {
    channels,
    groups,
    requests,
    deliveries,
    failed,
    recent: recent.results ?? [],
  };
}

export async function listChannels(db: D1Database): Promise<ChannelOption[]> {
  const rows = await db
    .prepare(
      `SELECT id, name, type, enabled, updated_at,
        (SELECT COUNT(*) FROM group_channels gc WHERE gc.channel_id = channels.id) AS group_count
       FROM channels
       ORDER BY updated_at DESC, name ASC`,
    )
    .all<ChannelOption>();
  return rows.results ?? [];
}

export async function getChannel(db: D1Database, id: string): Promise<ChannelRow | null> {
  return db.prepare('SELECT * FROM channels WHERE id = ?').bind(id).first<ChannelRow>();
}

export async function insertChannel(
  db: D1Database,
  row: {
    id: string;
    name: string;
    type: ChannelType;
    configEncrypted: string;
    enabled: number;
    now: number;
  },
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO channels (id, name, type, config_encrypted, enabled, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(row.id, row.name, row.type, row.configEncrypted, row.enabled, row.now, row.now)
    .run();
}

export async function updateChannel(
  db: D1Database,
  row: {
    id: string;
    name: string;
    type: ChannelType;
    configEncrypted: string;
    enabled: number;
    now: number;
  },
): Promise<void> {
  await db
    .prepare(
      `UPDATE channels
       SET name = ?, type = ?, config_encrypted = ?, enabled = ?, updated_at = ?
       WHERE id = ?`,
    )
    .bind(row.name, row.type, row.configEncrypted, row.enabled, row.now, row.id)
    .run();
}

export async function channelUsage(db: D1Database, id: string): Promise<number> {
  return count(db, 'SELECT COUNT(*) AS n FROM group_channels WHERE channel_id = ?', [id]);
}

export async function deleteChannel(db: D1Database, id: string): Promise<void> {
  await db.prepare('DELETE FROM channels WHERE id = ?').bind(id).run();
}

export async function listGroups(db: D1Database): Promise<GroupOption[]> {
  const rows = await db
    .prepare(
      `SELECT id, name, enabled, updated_at,
        (SELECT COUNT(*) FROM group_channels gc WHERE gc.group_id = groups.id) AS channel_count
       FROM groups
       ORDER BY updated_at DESC, name ASC`,
    )
    .all<GroupOption>();
  return rows.results ?? [];
}

export async function getGroup(db: D1Database, id: string): Promise<GroupRow | null> {
  return db.prepare('SELECT * FROM groups WHERE id = ?').bind(id).first<GroupRow>();
}

export async function getGroupByTokenHash(db: D1Database, tokenHash: string): Promise<GroupRow | null> {
  return db.prepare('SELECT * FROM groups WHERE token_hash = ?').bind(tokenHash).first<GroupRow>();
}

export async function groupChannelIds(db: D1Database, groupId: string): Promise<string[]> {
  const rows = await db
    .prepare('SELECT channel_id FROM group_channels WHERE group_id = ?')
    .bind(groupId)
    .all<{ channel_id: string }>();
  return (rows.results ?? []).map((row) => row.channel_id);
}

export async function enabledChannelsForGroup(db: D1Database, groupId: string): Promise<ChannelRow[]> {
  const rows = await db
    .prepare(
      `SELECT c.* FROM channels c
       JOIN group_channels gc ON gc.channel_id = c.id
       WHERE gc.group_id = ? AND c.enabled = 1
       ORDER BY c.name ASC`,
    )
    .bind(groupId)
    .all<ChannelRow>();
  return rows.results ?? [];
}

export async function missingChannelIds(db: D1Database, ids: string[]): Promise<string[]> {
  if (ids.length === 0) return [];
  const unique = [...new Set(ids)];
  const placeholders = unique.map(() => '?').join(', ');
  const rows = await db
    .prepare(`SELECT id FROM channels WHERE id IN (${placeholders})`)
    .bind(...unique)
    .all<{ id: string }>();
  const found = new Set((rows.results ?? []).map((row) => row.id));
  return unique.filter((id) => !found.has(id));
}

export async function insertGroup(
  db: D1Database,
  row: {
    id: string;
    name: string;
    tokenHash: string;
    tokenEncrypted: string;
    enabled: number;
    channelIds: string[];
    now: number;
  },
): Promise<void> {
  const statements = [
    db
      .prepare(
        `INSERT INTO groups (id, name, token_hash, token_encrypted, enabled, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(row.id, row.name, row.tokenHash, row.tokenEncrypted, row.enabled, row.now, row.now),
    ...row.channelIds.map((channelId) =>
      db
        .prepare('INSERT INTO group_channels (group_id, channel_id, created_at) VALUES (?, ?, ?)')
        .bind(row.id, channelId, row.now),
    ),
  ];
  await db.batch(statements);
}

export async function updateGroup(
  db: D1Database,
  row: { id: string; name: string; enabled: number; channelIds: string[]; now: number },
): Promise<void> {
  const statements = [
    db
      .prepare('UPDATE groups SET name = ?, enabled = ?, updated_at = ? WHERE id = ?')
      .bind(row.name, row.enabled, row.now, row.id),
    db.prepare('DELETE FROM group_channels WHERE group_id = ?').bind(row.id),
    ...row.channelIds.map((channelId) =>
      db
        .prepare('INSERT INTO group_channels (group_id, channel_id, created_at) VALUES (?, ?, ?)')
        .bind(row.id, channelId, row.now),
    ),
  ];
  await db.batch(statements);
}

export async function rotateGroupToken(
  db: D1Database,
  row: { id: string; tokenHash: string; tokenEncrypted: string; now: number },
): Promise<void> {
  await db
    .prepare('UPDATE groups SET token_hash = ?, token_encrypted = ?, updated_at = ? WHERE id = ?')
    .bind(row.tokenHash, row.tokenEncrypted, row.now, row.id)
    .run();
}

export async function deleteGroup(db: D1Database, id: string): Promise<void> {
  await db.batch([
    db.prepare('DELETE FROM group_channels WHERE group_id = ?').bind(id),
    db.prepare('DELETE FROM groups WHERE id = ?').bind(id),
  ]);
}

export async function insertLogs(db: D1Database, rows: LogInsert[]): Promise<void> {
  if (rows.length === 0) return;
  await db.batch(
    rows.map((row) =>
      db
        .prepare(
          `INSERT INTO notification_logs (
            id, request_id, group_id, group_name, channel_id, channel_name, channel_type,
            title, body, url, status, http_status, error, duration_ms, source, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          row.id,
          row.requestId,
          row.groupId,
          row.groupName,
          row.channelId,
          row.channelName,
          row.channelType,
          row.title,
          row.body,
          row.url,
          row.status,
          row.httpStatus,
          row.error,
          row.durationMs,
          row.source,
          row.createdAt,
        ),
    ),
  );
}

export async function logsByRequest(db: D1Database, requestId: string): Promise<LogRow[]> {
  const rows = await db
    .prepare('SELECT * FROM notification_logs WHERE request_id = ? ORDER BY channel_name ASC')
    .bind(requestId)
    .all<LogRow>();
  return rows.results ?? [];
}

const PAGE_SIZE = 50;

export async function queryLogs(
  db: D1Database,
  filter: LogFilter,
): Promise<{ rows: LogRow[]; total: number; pageSize: number }> {
  const where: string[] = [];
  const binds: Array<string | number> = [];
  if (filter.groupId) {
    where.push('group_id = ?');
    binds.push(filter.groupId);
  }
  if (filter.channelId) {
    where.push('channel_id = ?');
    binds.push(filter.channelId);
  }
  if (filter.status) {
    where.push('status = ?');
    binds.push(filter.status);
  }
  if (filter.from !== undefined) {
    where.push('created_at >= ?');
    binds.push(filter.from);
  }
  if (filter.to !== undefined) {
    where.push('created_at < ?');
    binds.push(filter.to);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = await count(db, `SELECT COUNT(*) AS n FROM notification_logs ${clause}`, binds);
  const page = Math.max(1, filter.page);
  const rows = await db
    .prepare(
      `SELECT * FROM notification_logs ${clause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
    )
    .bind(...binds, PAGE_SIZE, (page - 1) * PAGE_SIZE)
    .all<LogRow>();
  return { rows: rows.results ?? [], total, pageSize: PAGE_SIZE };
}

export async function purgeLogs(db: D1Database, days: number): Promise<number> {
  if (days === 0) {
    const result = await db.prepare('DELETE FROM notification_logs').run();
    return result.meta.changes ?? 0;
  }
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  const result = await db.prepare('DELETE FROM notification_logs WHERE created_at < ?').bind(cutoff).run();
  return result.meta.changes ?? 0;
}

export { LIMITS, PAGE_SIZE };
