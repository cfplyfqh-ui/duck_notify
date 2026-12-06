import type { Context, Hono } from 'hono';
import { NOTIFY_PATH, LIMITS } from '../constants';
import { sha256Hex } from '../crypto';
import { deliver } from '../deliver';
import { enabledChannelsForGroup, getGroupByTokenHash } from '../db';
import { decryptString } from '../crypto';
import { sendChannel } from '../channels/dispatch';
import { readStoredConfig, validateMessage } from '../validators';
import type { AppEnv } from '../types';
import type { ChannelRow } from '../db';
import type { OutboundMessage } from '../validators';
import type { ReadyTarget } from '../channels/types';

const UNAUTHORIZED = { ok: false, error: '分组令牌无效或分组已停用' };

async function targetsFor(env: AppEnv['Bindings'], rows: ChannelRow[], message: OutboundMessage): Promise<ReadyTarget[]> {
  return Promise.all(
    rows.map(async (row) => {
      try {
        const json = await decryptString(env.ENCRYPTION_KEY, row.config_encrypted);
        const stored = readStoredConfig(row.type, json);
        if (!stored) throw new Error('bad config');
        return {
          id: row.id,
          name: row.name,
          type: row.type,
          send: () => sendChannel(stored.type, stored.config, message),
        };
      } catch {
        return {
          id: row.id,
          name: row.name,
          type: row.type,
          send: async () => ({ ok: false, error: '渠道凭证无法读取', durationMs: 0 }),
        };
      }
    }),
  );
}

export function registerNotify(app: Hono<AppEnv>) {
  app.get(NOTIFY_PATH, (c) =>
    c.json({ ok: false, error: '请使用 POST 发送通知，说明见管理后台的 API 文档。' }, 405),
  );

  app.post(NOTIFY_PATH, async (c) => {
    if (!c.env.ENCRYPTION_KEY) return c.json({ ok: false, error: '服务未完成配置' }, 500);

    const header = c.req.header('authorization') ?? '';
    const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
    if (!match || match[1].length > 200) return c.json(UNAUTHORIZED, 401);

    const contentType = (c.req.header('content-type') ?? '').toLowerCase();
    if (!contentType.includes('application/json')) {
      return c.json({ ok: false, error: 'Content-Type 需要是 application/json' }, 400);
    }

    const raw = await c.req.text();
    if (new TextEncoder().encode(raw).byteLength > LIMITS.rawBytes) {
      return c.json({ ok: false, error: '请求体不能超过 4KB' }, 400);
    }

    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch {
      return c.json({ ok: false, error: '请求体不是合法的 JSON' }, 400);
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return c.json({ ok: false, error: '请求体需要是 JSON 对象' }, 400);
    }

    const record = data as Record<string, unknown>;
    const parsed = validateMessage({ title: record.title, body: record.body, url: record.url });
    if (!parsed.ok) return c.json({ ok: false, error: parsed.error }, 400);

    const group = await getGroupByTokenHash(c.env.DB, await sha256Hex(match[1]));
    if (!group || group.enabled !== 1) return c.json(UNAUTHORIZED, 401);

    const channels = await enabledChannelsForGroup(c.env.DB, group.id);
    const report = await deliver(c.env.DB, {
      group: { id: group.id, name: group.name },
      source: 'api',
      message: parsed.message,
      targets: await targetsFor(c.env, channels, parsed.message),
    });
    return c.json(report.body, report.httpStatus);
  });
}

export async function sendRows(
  c: Context<AppEnv>,
  group: { id: string; name: string } | null,
  rows: ChannelRow[],
  message: OutboundMessage,
) {
  return deliver(c.env.DB, {
    group,
    source: 'test',
    message,
    targets: await targetsFor(c.env, rows, message),
  });
}
