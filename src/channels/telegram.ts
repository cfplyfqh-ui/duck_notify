import type { OutboundMessage, TelegramConfig } from '../validators';
import { postJson } from './http';
import type { SendResult } from './types';

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeAttr(value: string): string {
  return escapeHtml(value).replace(/"/g, '&quot;');
}

function buildText(config: TelegramConfig, message: OutboundMessage): string {
  if (config.parse_mode === 'HTML') {
    const parts = [`<b>${escapeHtml(message.title)}</b>`, escapeHtml(message.body)];
    if (message.url) parts.push(`<a href="${escapeAttr(message.url)}">${escapeHtml(message.url)}</a>`);
    return parts.join('\n\n');
  }
  const parts = [message.title, message.body];
  if (message.url) parts.push(message.url);
  return parts.join('\n\n');
}

export async function sendTelegram(config: TelegramConfig, message: OutboundMessage): Promise<SendResult> {
  if (!config.bot_token || !config.chat_id) {
    return { ok: false, error: 'Telegram 配置不完整', durationMs: 0 };
  }
  const payload: Record<string, string | number> = {
    chat_id: config.chat_id,
    text: buildText(config, message),
  };
  if (config.parse_mode) payload.parse_mode = config.parse_mode;
  if (config.message_thread_id) payload.message_thread_id = Number(config.message_thread_id);
  return postJson({
    url: `https://api.telegram.org/bot${config.bot_token}/sendMessage`,
    body: payload,
    secrets: [config.bot_token],
    okBody: (text) => {
      if (!text.trim()) return true;
      try {
        const data = JSON.parse(text) as { ok?: unknown };
        if (typeof data.ok === 'boolean') return data.ok;
        return true;
      } catch {
        return true;
      }
    },
  });
}
