import { CHANNEL_TIMEOUT_MS } from '../constants';
import type { SendResult } from './types';

export function clip(text: string, max = 300): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  const chars = Array.from(flat);
  if (chars.length <= max) return flat;
  return `${chars.slice(0, max).join('')}…`;
}

export function redact(text: string, secrets: string[]): string {
  let out = text;
  for (const secret of secrets) {
    if (!secret || secret.length < 4) continue;
    out = out.split(secret).join('***');
    const encoded = encodeURIComponent(secret);
    if (encoded !== secret) out = out.split(encoded).join('***');
  }
  return out;
}

function detailFromBody(text: string, secrets: string[]): string {
  let message = text;
  try {
    const data = JSON.parse(text) as Record<string, unknown>;
    if (typeof data.description === 'string') message = data.description;
    else if (typeof data.message === 'string') message = data.message;
    else if (typeof data.msg === 'string') message = data.msg;
  } catch {
    message = text;
  }
  return clip(redact(message, secrets));
}

function networkError(err: unknown): string {
  if (err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')) return '渠道响应超时';
  return '网络请求失败';
}

export async function postJson(options: {
  url: string;
  body: unknown;
  headers?: Record<string, string>;
  secrets: string[];
  okBody?: (text: string) => boolean;
}): Promise<SendResult> {
  const started = Date.now();
  try {
    const response = await fetch(options.url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'user-agent': 'duck-notify',
        ...options.headers,
      },
      body: JSON.stringify(options.body),
      signal: AbortSignal.timeout(CHANNEL_TIMEOUT_MS),
    });
    const text = await response.text();
    const durationMs = Date.now() - started;
    if (!response.ok) {
      const detail = text.trim() ? detailFromBody(text, options.secrets) : '';
      return {
        ok: false,
        httpStatus: response.status,
        error: detail ? `渠道返回 HTTP ${response.status}：${detail}` : `渠道返回 HTTP ${response.status}`,
        durationMs,
      };
    }
    if (options.okBody && !options.okBody(text)) {
      const detail = text.trim() ? detailFromBody(text, options.secrets) : '';
      return {
        ok: false,
        httpStatus: response.status,
        error: detail || '渠道拒绝了这条消息',
        durationMs,
      };
    }
    return { ok: true, httpStatus: response.status, durationMs };
  } catch (err) {
    return { ok: false, error: networkError(err), durationMs: Date.now() - started };
  }
}
