import { insertLogs, type LogInsert } from './db';
import type { OutboundMessage } from './validators';
import type { ReadyTarget, SendResult } from './channels/types';

export type DeliveryBody = {
  ok: boolean;
  request_id: string;
  error?: string;
  results: Array<{ channel: string; ok: boolean; error?: string }>;
};

export type DeliveryReport = {
  requestId: string;
  httpStatus: 200 | 207 | 422 | 502;
  body: DeliveryBody;
};

const EMPTY_GROUP_ERROR = '该分组没有已启用的通知渠道';

export async function deliver(
  db: D1Database,
  input: {
    group: { id: string; name: string } | null;
    source: 'api' | 'test';
    message: OutboundMessage;
    targets: ReadyTarget[];
  },
): Promise<DeliveryReport> {
  const requestId = crypto.randomUUID();
  const createdAt = Date.now();
  const base = {
    groupId: input.group?.id ?? null,
    groupName: input.group?.name ?? null,
    title: input.message.title,
    body: input.message.body,
    url: input.message.url ?? null,
    source: input.source,
    createdAt,
    requestId,
  };

  if (input.targets.length === 0) {
    await insertLogs(db, [
      {
        ...base,
        id: crypto.randomUUID(),
        channelId: null,
        channelName: null,
        channelType: null,
        status: 'failed',
        httpStatus: null,
        error: EMPTY_GROUP_ERROR,
        durationMs: 0,
      },
    ]);
    return {
      requestId,
      httpStatus: 422,
      body: { ok: false, request_id: requestId, error: EMPTY_GROUP_ERROR, results: [] },
    };
  }

  const settled = await Promise.allSettled(
    input.targets.map(async (target) => {
      try {
        return await target.send();
      } catch {
        return { ok: false, error: '发送失败', durationMs: 0 } satisfies SendResult;
      }
    }),
  );

  const paired = settled.map((item, index) => {
    const sent: SendResult =
      item.status === 'fulfilled' ? item.value : { ok: false, error: '发送失败', durationMs: 0 };
    return { target: input.targets[index], sent };
  });

  const rows: LogInsert[] = paired.map(({ target, sent }) => ({
    ...base,
    id: crypto.randomUUID(),
    channelId: target.id,
    channelName: target.name,
    channelType: target.type,
    status: sent.ok ? 'success' : 'failed',
    httpStatus: sent.httpStatus ?? null,
    error: sent.ok ? null : sent.error || '发送失败',
    durationMs: sent.durationMs,
  }));

  try {
    await insertLogs(db, rows);
  } catch (err) {
    console.error('写入通知日志失败', err);
  }

  const failed = paired.filter((item) => !item.sent.ok).length;
  const httpStatus: 200 | 207 | 502 = failed === 0 ? 200 : failed === paired.length ? 502 : 207;
  return {
    requestId,
    httpStatus,
    body: {
      ok: failed === 0,
      request_id: requestId,
      results: paired.map(({ target, sent }) =>
        sent.ok
          ? { channel: target.name || '未命名渠道', ok: true }
          : { channel: target.name || '未命名渠道', ok: false, error: sent.error || '发送失败' },
      ),
    },
  };
}
