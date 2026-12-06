import type { BarkConfig, OutboundMessage } from '../validators';
import { postJson } from './http';
import type { SendResult } from './types';

export async function sendBark(config: BarkConfig, message: OutboundMessage): Promise<SendResult> {
  if (!config.server || !config.device_key) {
    return { ok: false, error: 'Bark 配置不完整', durationMs: 0 };
  }
  const server = config.server.replace(/\/+$/, '');
  const url = `${server}/${encodeURIComponent(config.device_key)}`;
  const body: Record<string, string> = { title: message.title, body: message.body };
  if (config.sound) body.sound = config.sound;
  if (config.group) body.group = config.group;
  if (config.icon) body.icon = config.icon;
  if (message.url) body.url = message.url;
  return postJson({
    url,
    body,
    secrets: [config.device_key],
    okBody: (text) => {
      if (!text.trim()) return true;
      try {
        const data = JSON.parse(text) as { code?: unknown };
        if (typeof data.code === 'number') return data.code === 200;
        return true;
      } catch {
        return true;
      }
    },
  });
}
