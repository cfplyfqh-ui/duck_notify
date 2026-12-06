import type { GotifyConfig, OutboundMessage } from '../validators';
import { postJson } from './http';
import type { SendResult } from './types';

export async function sendGotify(config: GotifyConfig, message: OutboundMessage): Promise<SendResult> {
  if (!config.server || !config.token) {
    return { ok: false, error: 'iGotify 配置不完整', durationMs: 0 };
  }
  const server = config.server.replace(/\/+$/, '');
  const text = message.url ? `${message.body}\n\n${message.url}` : message.body;
  const priority = Number.isInteger(config.priority) ? config.priority : 5;
  return postJson({
    url: `${server}/message`,
    headers: { 'X-Gotify-Key': config.token },
    body: { title: message.title, message: text, priority },
    secrets: [config.token],
  });
}
