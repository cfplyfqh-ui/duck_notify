import { LIMITS } from './constants';
import type { ChannelType } from './types';
import { isChannelType } from './types';

export type OutboundMessage = {
  title: string;
  body: string;
  url?: string;
};

export type BarkConfig = {
  server: string;
  device_key: string;
  sound?: string;
  group?: string;
  icon?: string;
};

export type TelegramConfig = {
  bot_token: string;
  chat_id: string;
  parse_mode?: '' | 'HTML' | 'Markdown';
  message_thread_id?: string;
};

export type ChanifyConfig = {
  server: string;
  token: string;
};

export type GotifyConfig = {
  server: string;
  token: string;
  priority: number;
};

export type ChannelConfig = BarkConfig | TelegramConfig | ChanifyConfig | GotifyConfig;

export type ChannelFormValues = {
  name: string;
  type: ChannelType;
  enabled: boolean;
  bark_server: string;
  device_key: string;
  sound: string;
  bark_group: string;
  icon: string;
  bot_token: string;
  chat_id: string;
  parse_mode: string;
  message_thread_id: string;
  chanify_server: string;
  chanify_token: string;
  gotify_server: string;
  gotify_token: string;
  priority: string;
};

export type StoredChannel = {
  type: ChannelType;
  config: ChannelConfig;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

export function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim() : '';
}

// Chanify / Gotify tokens are a single credential. Copying them often inserts a line break,
// a non-breaking space, or a zero-width character that the input does not visibly show.
function compactCredential(value: string): string {
  return value.replace(/[\s\u200b-\u200d\u2060\ufeff\u180e]/g, '');
}

export function missingSecrets(env: {
  ADMIN_PASSWORD?: string;
  SESSION_SECRET?: string;
  ENCRYPTION_KEY?: string;
}): string[] {
  const names = ['ADMIN_PASSWORD', 'SESSION_SECRET', 'ENCRYPTION_KEY'] as const;
  return names.filter((name) => !env[name] || !String(env[name]).trim());
}

function cleanName(value: string): string | null {
  const name = value.trim();
  if (name.length < 1 || name.length > LIMITS.name) return null;
  if (/[\u0000-\u001f\u007f]/.test(name)) return null;
  return name;
}

export function parseHttpUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > LIMITS.url || /\s/.test(trimmed)) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (url.username || url.password || !url.host) return null;
    return trimmed;
  } catch {
    return null;
  }
}

export function parseServerUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > 300) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (url.username || url.password || url.search || url.hash || !url.host) return null;
    const path = url.pathname.replace(/\/+$/, '');
    return path ? url.origin + path : url.origin;
  } catch {
    return null;
  }
}

export function validateMessage(input: {
  title: unknown;
  body: unknown;
  url: unknown;
}): { ok: true; message: OutboundMessage } | { ok: false; error: string } {
  if (typeof input.title !== 'string') return { ok: false, error: 'title 必须是字符串' };
  if (typeof input.body !== 'string') return { ok: false, error: 'body 必须是字符串' };
  const title = input.title.trim();
  const body = input.body.trim();
  if (!title) return { ok: false, error: '标题不能为空' };
  if (title.length > LIMITS.title) return { ok: false, error: `标题不能超过 ${LIMITS.title} 个字符` };
  if (!body) return { ok: false, error: '正文不能为空' };
  if (body.length > LIMITS.body) return { ok: false, error: `正文不能超过 ${LIMITS.body} 个字符` };
  if (/[\u0000]/.test(title) || /[\u0000]/.test(body)) return { ok: false, error: '标题和正文不能包含空字符' };

  let url: string | undefined;
  if (input.url !== undefined && input.url !== null && input.url !== '') {
    if (typeof input.url !== 'string') return { ok: false, error: 'url 必须是字符串' };
    const parsed = parseHttpUrl(input.url);
    if (!parsed) return { ok: false, error: 'url 需要是 http 或 https 链接' };
    url = parsed;
  }

  const bytes = new TextEncoder().encode(`${title}\n${body}\n${url ?? ''}`).byteLength;
  if (bytes > LIMITS.rawBytes) return { ok: false, error: '标题、正文和链接合计不能超过 4KB' };
  return { ok: true, message: url ? { title, body, url } : { title, body } };
}

export function parseMessageForm(form: FormData) {
  return validateMessage({
    title: field(form, 'title'),
    body: field(form, 'body'),
    url: field(form, 'url'),
  });
}

function optionalText(value: string, label: string, max = 64): string | { error: string } {
  if (!value) return '';
  if (value.length > max || /[\u0000-\u001f\u007f]/.test(value)) {
    return { error: `${label}不能超过 ${max} 个字符，且不能包含换行` };
  }
  return value;
}

function blankValues(partial: Partial<ChannelFormValues>): ChannelFormValues {
  return {
    name: '',
    type: 'bark',
    enabled: true,
    bark_server: 'https://api.day.app',
    device_key: '',
    sound: '',
    bark_group: '',
    icon: '',
    bot_token: '',
    chat_id: '',
    parse_mode: '',
    message_thread_id: '',
    chanify_server: 'https://api.chanify.net',
    chanify_token: '',
    gotify_server: '',
    gotify_token: '',
    priority: '5',
    ...partial,
  };
}

export function valuesFromForm(form: FormData): ChannelFormValues {
  const typeValue = field(form, 'type');
  return blankValues({
    name: field(form, 'name'),
    type: isChannelType(typeValue) ? typeValue : 'bark',
    enabled: form.get('enabled') === '1',
    bark_server: field(form, 'bark_server') || 'https://api.day.app',
    device_key: field(form, 'device_key'),
    sound: field(form, 'sound'),
    bark_group: field(form, 'bark_group'),
    icon: field(form, 'icon'),
    bot_token: field(form, 'bot_token'),
    chat_id: field(form, 'chat_id'),
    parse_mode: field(form, 'parse_mode'),
    message_thread_id: field(form, 'message_thread_id'),
    chanify_server: field(form, 'chanify_server') || 'https://api.chanify.net',
    chanify_token: compactCredential(field(form, 'chanify_token')),
    gotify_server: field(form, 'gotify_server'),
    gotify_token: compactCredential(field(form, 'gotify_token')),
    priority: field(form, 'priority') || '5',
  });
}

export function valuesFromStored(name: string, enabled: boolean, stored: StoredChannel | null): ChannelFormValues {
  const base = blankValues({ name, enabled, type: stored?.type ?? 'bark' });
  if (!stored) return base;
  if (stored.type === 'bark') {
    const config = stored.config as BarkConfig;
    return {
      ...base,
      type: 'bark',
      bark_server: config.server || base.bark_server,
      sound: config.sound ?? '',
      bark_group: config.group ?? '',
      icon: config.icon ?? '',
    };
  }
  if (stored.type === 'telegram') {
    const config = stored.config as TelegramConfig;
    return {
      ...base,
      type: 'telegram',
      chat_id: config.chat_id ?? '',
      parse_mode: config.parse_mode ?? '',
      message_thread_id: config.message_thread_id ?? '',
    };
  }
  if (stored.type === 'chanify') {
    const config = stored.config as ChanifyConfig;
    return { ...base, type: 'chanify', chanify_server: config.server || base.chanify_server };
  }
  const config = stored.config as GotifyConfig;
  return {
    ...base,
    type: 'gotify',
    gotify_server: config.server ?? '',
    priority: String(config.priority ?? 5),
  };
}

export function secretHint(stored: StoredChannel | null): string | null {
  if (!stored) return null;
  const secret =
    stored.type === 'bark'
      ? (stored.config as BarkConfig).device_key
      : stored.type === 'telegram'
        ? (stored.config as TelegramConfig).bot_token
        : stored.type === 'chanify'
          ? (stored.config as ChanifyConfig).token
          : (stored.config as GotifyConfig).token;
  if (!secret) return null;
  if (secret.length <= 4) return '当前密钥已保存';
  return `当前密钥已保存，末四位 ${secret.slice(-4)}`;
}

function keepSecret(typed: string, previous: string | undefined, sameType: boolean): string | { error: string } {
  if (typed) return typed;
  if (sameType && previous) return previous;
  return { error: '请填写密钥' };
}

export function parseChannelForm(
  form: FormData,
  previous: StoredChannel | null,
):
  | { ok: true; name: string; type: ChannelType; enabled: boolean; config: ChannelConfig; values: ChannelFormValues }
  | { ok: false; error: string; values: ChannelFormValues } {
  const values = valuesFromForm(form);
  const name = cleanName(values.name);
  if (!name) {
    return { ok: false, error: `名称需要 1 到 ${LIMITS.name} 个字符，且不能包含换行`, values };
  }
  if (!isChannelType(values.type)) return { ok: false, error: '不支持的渠道类型', values };
  const sameType = previous?.type === values.type;

  if (values.type === 'bark') {
    const server = parseServerUrl(values.bark_server);
    if (!server) return { ok: false, error: 'Bark 服务器需要是 http 或 https 地址', values };
    const deviceKey = keepSecret(
      values.device_key,
      sameType ? (previous?.config as BarkConfig).device_key : undefined,
      sameType,
    );
    if (typeof deviceKey !== 'string') return { ok: false, error: '请填写 Bark device key', values };
    if (deviceKey.length > 128 || /[\s/]/.test(deviceKey)) {
      return { ok: false, error: 'Bark device key 不能包含空格或斜杠', values };
    }
    const sound = optionalText(values.sound, 'sound');
    if (typeof sound !== 'string') return { ok: false, error: sound.error, values };
    const group = optionalText(values.bark_group, 'group');
    if (typeof group !== 'string') return { ok: false, error: group.error, values };
    const icon = optionalText(values.icon, 'icon', 300);
    if (typeof icon !== 'string') return { ok: false, error: icon.error, values };
    const config: BarkConfig = { server, device_key: deviceKey };
    if (sound) config.sound = sound;
    if (group) config.group = group;
    if (icon) config.icon = icon;
    return { ok: true, name, type: 'bark', enabled: values.enabled, config, values: { ...values, name } };
  }

  if (values.type === 'telegram') {
    const token = keepSecret(
      values.bot_token,
      sameType ? (previous?.config as TelegramConfig).bot_token : undefined,
      sameType,
    );
    if (typeof token !== 'string') return { ok: false, error: '请填写 Telegram bot token', values };
    if (token.length < 20 || token.length > 200 || /[\s/]/.test(token)) {
      return { ok: false, error: 'Telegram bot token 格式不正确', values };
    }
    if (!values.chat_id || values.chat_id.length > 64) {
      return { ok: false, error: '请填写 Telegram chat id', values };
    }
    if (!/^-?\d{1,20}$/.test(values.chat_id) && !/^@[A-Za-z][A-Za-z0-9_]{3,}$/.test(values.chat_id)) {
      return { ok: false, error: 'chat id 需要是数字，或 @ 开头的用户名', values };
    }
    if (values.parse_mode && values.parse_mode !== 'HTML' && values.parse_mode !== 'Markdown') {
      return { ok: false, error: 'parse_mode 只能是纯文本、HTML 或 Markdown', values };
    }
    if (values.message_thread_id && !/^\d{1,15}$/.test(values.message_thread_id)) {
      return { ok: false, error: 'message_thread_id 需要是正整数', values };
    }
    const config: TelegramConfig = { bot_token: token, chat_id: values.chat_id };
    if (values.parse_mode === 'HTML' || values.parse_mode === 'Markdown') config.parse_mode = values.parse_mode;
    if (values.message_thread_id) config.message_thread_id = values.message_thread_id;
    return { ok: true, name, type: 'telegram', enabled: values.enabled, config, values: { ...values, name } };
  }

  if (values.type === 'chanify') {
    const server = parseServerUrl(values.chanify_server);
    if (!server) return { ok: false, error: 'Chanify 服务器需要是 http 或 https 地址', values };
    const token = keepSecret(
      values.chanify_token,
      sameType ? (previous?.config as ChanifyConfig).token : undefined,
      sameType,
    );
    if (typeof token !== 'string') return { ok: false, error: '请填写 Chanify token', values };
    if (token.length > 1024) return { ok: false, error: 'Chanify token 过长', values };
    return {
      ok: true,
      name,
      type: 'chanify',
      enabled: values.enabled,
      config: { server, token },
      values: { ...values, name },
    };
  }

  const server = parseServerUrl(values.gotify_server);
  if (!server) return { ok: false, error: 'iGotify 服务器需要是 http 或 https 地址', values };
  const token = keepSecret(
    values.gotify_token,
    sameType ? (previous?.config as GotifyConfig).token : undefined,
    sameType,
  );
  if (typeof token !== 'string') return { ok: false, error: '请填写 Gotify App Token', values };
  if (token.length > 1024) return { ok: false, error: 'Gotify App Token 过长', values };
  if (!/^\d+$/.test(values.priority)) return { ok: false, error: 'priority 需要是 0 到 10 的整数', values };
  const priority = Number(values.priority);
  if (priority > 10) return { ok: false, error: 'priority 需要是 0 到 10 的整数', values };
  return {
    ok: true,
    name,
    type: 'gotify',
    enabled: values.enabled,
    config: { server, token, priority },
    values: { ...values, name },
  };
}

export function readStoredConfig(type: ChannelType, json: string): StoredChannel | null {
  try {
    const config = JSON.parse(json) as ChannelConfig;
    if (!config || typeof config !== 'object') return null;
    return { type, config };
  } catch {
    return null;
  }
}

export function parseGroupForm(form: FormData):
  | { ok: true; name: string; enabled: boolean; channelIds: string[] }
  | { ok: false; error: string; name: string; enabled: boolean; channelIds: string[] } {
  const nameValue = field(form, 'name');
  const enabled = form.get('enabled') === '1';
  const channelIds = [
    ...new Set(
      form
        .getAll('channel_ids')
        .filter((value): value is string => typeof value === 'string' && isUuid(value)),
    ),
  ];
  const name = cleanName(nameValue);
  if (!name) {
    return {
      ok: false,
      error: `名称需要 1 到 ${LIMITS.name} 个字符，且不能包含换行`,
      name: nameValue,
      enabled,
      channelIds,
    };
  }
  if (channelIds.length > LIMITS.channelsPerGroup) {
    return { ok: false, error: `一个分组最多选择 ${LIMITS.channelsPerGroup} 个渠道`, name, enabled, channelIds };
  }
  const rawCount = form.getAll('channel_ids').length;
  if (rawCount !== channelIds.length) {
    return { ok: false, error: '包含无效的渠道', name, enabled, channelIds };
  }
  return { ok: true, name, enabled, channelIds };
}

export function parseDays(value: string): { ok: true; days: number } | { ok: false; error: string } {
  if (!/^\d+$/.test(value)) return { ok: false, error: `天数需要是 0 到 ${LIMITS.purgeDays} 的整数` };
  const days = Number(value);
  if (days > LIMITS.purgeDays) return { ok: false, error: `天数不能超过 ${LIMITS.purgeDays}` };
  return { ok: true, days };
}
