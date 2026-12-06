import type { ChanifyConfig, OutboundMessage } from '../validators';
import { postJson } from './http';
import type { SendResult } from './types';

export async function sendChanify(config: ChanifyConfig, message: OutboundMessage): Promise<SendResult> {
  if (!config.server || !config.token) {
    return { ok: false, error: 'Chanify 配置不完整', durationMs: 0 };
  }
  const server = config.server.replace(/\/+$/, '').replace(/\/v1$/, '');
  const body: Record<string, string> = { title: message.title, text: message.body };
  if (message.url) body.link = message.url;
  return postJson({
    url: `${server}/v1/sender/${encodeURIComponent(config.token)}`,
    body,
    secrets: [config.token],
  });
}
