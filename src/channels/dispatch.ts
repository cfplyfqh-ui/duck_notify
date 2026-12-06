import type { BarkConfig, ChanifyConfig, GotifyConfig, OutboundMessage, TelegramConfig } from '../validators';
import type { ChannelType } from '../types';
import { sendBark } from './bark';
import { sendChanify } from './chanify';
import { sendGotify } from './gotify';
import { sendTelegram } from './telegram';
import type { SendResult } from './types';

export async function sendChannel(
  type: ChannelType,
  config: BarkConfig | TelegramConfig | ChanifyConfig | GotifyConfig,
  message: OutboundMessage,
): Promise<SendResult> {
  switch (type) {
    case 'bark':
      return sendBark(config as BarkConfig, message);
    case 'telegram':
      return sendTelegram(config as TelegramConfig, message);
    case 'chanify':
      return sendChanify(config as ChanifyConfig, message);
    case 'gotify':
      return sendGotify(config as GotifyConfig, message);
    default:
      return { ok: false, error: '未知渠道类型', durationMs: 0 };
  }
}
