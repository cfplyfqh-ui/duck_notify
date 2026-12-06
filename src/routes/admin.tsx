/** @jsxImportSource hono/jsx */
import type { Context, Hono } from 'hono';
import { decryptString, encryptString, randomToken, sha256Hex, timingSafeEqual } from '../crypto';
import {
  channelUsage,
  dashboardStats,
  deleteChannel,
  deleteGroup,
  enabledChannelsForGroup,
  getChannel,
  getGroup,
  groupChannelIds,
  insertChannel,
  insertGroup,
  listChannels,
  listGroups,
  logsByRequest,
  missingChannelIds,
  purgeLogs,
  queryLogs,
  rotateGroupToken,
  updateChannel,
  updateGroup,
} from '../db';
import type { ChannelRow } from '../db';
import { buildOpenApi, integrationGuide } from '../openapi';
import { clearSession, readSession, writeSession } from '../session';
import { parseShanghaiDate, startOfTodayShanghai } from '../time';
import type { AppEnv } from '../types';
import {
  field,
  isUuid,
  missingSecrets,
  parseChannelForm,
  parseDays,
  parseGroupForm,
  parseMessageForm,
  readStoredConfig,
  secretHint,
  valuesFromForm,
  valuesFromStored,
} from '../validators';
import { sendRows } from './notify';
import { ChannelFormPage, ChannelListPage } from '../views/channels';
import { DashboardPage } from '../views/dashboard';
import { DocsPage } from '../views/docs';
import { GroupFormPage, GroupListPage } from '../views/groups';
import { Layout, LoginPage, SimplePage } from '../views/layout';
import { LogsPage } from '../views/logs';

function originOf(c: Context<AppEnv>): string {
  return new URL(c.req.url).origin;
}

function noticeOf(c: Context<AppEnv>): string | null {
  const key = c.req.query('notice');
  if (key === 'saved') return '已保存';
  if (key === 'deleted') return '已删除';
  if (key === 'reset') return '已重置令牌，旧令牌立即失效';
  if (key === 'purged') {
    const count = Number(c.req.query('n'));
    if (Number.isInteger(count) && count >= 0 && count <= 1_000_000) return `已删除 ${count} 条日志`;
  }
  return null;
}

async function storedOf(env: AppEnv['Bindings'], row: ChannelRow) {
  try {
    const json = await decryptString(env.ENCRYPTION_KEY, row.config_encrypted);
    return readStoredConfig(row.type, json);
  } catch {
    return null;
  }
}

async function renderChannelForm(
  c: Context<AppEnv>,
  input: {
    mode: 'create' | 'edit';
    action: string;
    channel?: ChannelRow | null;
    error?: string | null;
    values?: ReturnType<typeof valuesFromForm>;
  },
) {
  const stored = input.channel ? await storedOf(c.env, input.channel) : null;
  const values =
    input.values ??
    (input.channel ? valuesFromStored(input.channel.name, input.channel.enabled === 1, stored) : valuesFromForm(new FormData()));
  let error = input.error ?? null;
  if (input.channel && c.req.query('error') === 'in_use') {
    const count = await channelUsage(c.env.DB, input.channel.id);
    if (count > 0) error = `该渠道仍被 ${count} 个分组使用，请先从分组中移除。`;
  }
  if (input.channel && !stored && !error) error = '原凭证无法读取，请重新填写密钥';
  const tested = c.req.query('tested');
  const testRows = tested && isUuid(tested) ? await logsByRequest(c.env.DB, tested) : [];
  return c.html(
    <ChannelFormPage
      csrf={c.get('session').csrf}
      mode={input.mode}
      action={input.action}
      values={values}
      secretHint={secretHint(stored)}
      secretType={stored?.type ?? null}
      error={error}
      notice={error ? null : noticeOf(c)}
      testRows={input.mode === 'edit' ? testRows : undefined}
      channelId={input.channel?.id}
    />,
    error ? 400 : 200,
  );
}

async function groupGuide(c: Context<AppEnv>, group: { name: string; token_encrypted: string }): Promise<string | null> {
  const token = await decryptString(c.env.ENCRYPTION_KEY, group.token_encrypted);
  return integrationGuide(originOf(c), group.name, token);
}

export function registerAdmin(app: Hono<AppEnv>) {
  const guard = async (c: Context<AppEnv>, next: () => Promise<void>) => {
    c.header('Cache-Control', 'no-store');
    if (c.req.path === '/admin/login') return next();

    const session = await readSession(c);
    if (!session) return c.redirect('/admin/login', 303);
    c.set('session', session);

    if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
      const form = await c.req.formData();
      const token = form.get('csrf');
      if (typeof token !== 'string' || !timingSafeEqual(token, session.csrf)) {
        return c.html(
          <Layout title="请求无效" active="home" csrf={session.csrf} error="请求已失效，请刷新页面后重试。">
            <h1>请求无效</h1>
          </Layout>,
          403,
        );
      }
      c.set('form', form);
    }
    return next();
  };
  app.use('/admin', guard);
  app.use('/admin/*', guard);

  app.get('/admin/login', async (c) => {
    const missing = missingSecrets(c.env);
    if (missing.length === 0 && (await readSession(c))) return c.redirect('/admin', 303);
    return c.html(<LoginPage missing={missing} />);
  });

  app.post('/admin/login', async (c) => {
    const missing = missingSecrets(c.env);
    if (missing.length > 0) return c.html(<LoginPage missing={missing} />, 500);
    const form = await c.req.formData();
    const password = field(form, 'password');
    if (!password) return c.html(<LoginPage error="请输入密码" />, 400);
    const [given, expected] = await Promise.all([sha256Hex(password), sha256Hex(c.env.ADMIN_PASSWORD)]);
    if (!timingSafeEqual(given, expected)) return c.html(<LoginPage error="密码不正确" />, 401);
    await writeSession(c);
    return c.redirect('/admin', 303);
  });

  app.post('/admin/logout', (c) => {
    clearSession(c);
    return c.redirect('/admin/login', 303);
  });

  app.get('/admin', async (c) => {
    const stats = await dashboardStats(c.env.DB, startOfTodayShanghai());
    return c.html(<DashboardPage csrf={c.get('session').csrf} notice={noticeOf(c)} stats={stats} />);
  });

  app.get('/admin/channels', async (c) => {
    return c.html(
      <ChannelListPage
        csrf={c.get('session').csrf}
        notice={noticeOf(c)}
        channels={await listChannels(c.env.DB)}
      />,
    );
  });

  app.get('/admin/channels/new', (c) =>
    renderChannelForm(c, { mode: 'create', action: '/admin/channels' }),
  );

  app.post('/admin/channels', async (c) => {
    const form = c.get('form');
    const parsed = parseChannelForm(form, null);
    if (!parsed.ok) {
      return renderChannelForm(c, { mode: 'create', action: '/admin/channels', error: parsed.error, values: parsed.values });
    }
    const now = Date.now();
    await insertChannel(c.env.DB, {
      id: crypto.randomUUID(),
      name: parsed.name,
      type: parsed.type,
      configEncrypted: await encryptString(c.env.ENCRYPTION_KEY, JSON.stringify(parsed.config)),
      enabled: parsed.enabled ? 1 : 0,
      now,
    });
    return c.redirect('/admin/channels?notice=saved', 303);
  });

  app.get('/admin/channels/:id/edit', async (c) => {
    const id = c.req.param('id');
    if (!isUuid(id)) return c.html(<SimplePage title="未找到" text="没有这个渠道。" />, 404);
    const channel = await getChannel(c.env.DB, id);
    if (!channel) return c.html(<SimplePage title="未找到" text="没有这个渠道。" />, 404);
    return renderChannelForm(c, { mode: 'edit', action: `/admin/channels/${id}`, channel });
  });

  app.post('/admin/channels/:id', async (c) => {
    const id = c.req.param('id');
    const channel = isUuid(id) ? await getChannel(c.env.DB, id) : null;
    if (!channel) return c.html(<SimplePage title="未找到" text="没有这个渠道。" />, 404);
    const previous = await storedOf(c.env, channel);
    const parsed = parseChannelForm(c.get('form'), previous);
    if (!parsed.ok) {
      return renderChannelForm(c, {
        mode: 'edit',
        action: `/admin/channels/${id}`,
        channel,
        error: parsed.error,
        values: parsed.values,
      });
    }
    await updateChannel(c.env.DB, {
      id,
      name: parsed.name,
      type: parsed.type,
      configEncrypted: await encryptString(c.env.ENCRYPTION_KEY, JSON.stringify(parsed.config)),
      enabled: parsed.enabled ? 1 : 0,
      now: Date.now(),
    });
    return c.redirect(`/admin/channels/${id}/edit?notice=saved`, 303);
  });

  app.post('/admin/channels/:id/delete', async (c) => {
    const id = c.req.param('id');
    if (!isUuid(id) || !(await getChannel(c.env.DB, id))) {
      return c.html(<SimplePage title="未找到" text="没有这个渠道。" />, 404);
    }
    const count = await channelUsage(c.env.DB, id);
    if (count > 0) return c.redirect(`/admin/channels/${id}/edit?error=in_use`, 303);
    try {
      await deleteChannel(c.env.DB, id);
    } catch {
      return c.redirect(`/admin/channels/${id}/edit?error=in_use`, 303);
    }
    return c.redirect('/admin/channels?notice=deleted', 303);
  });

  app.post('/admin/channels/:id/test', async (c) => {
    const id = c.req.param('id');
    const channel = isUuid(id) ? await getChannel(c.env.DB, id) : null;
    if (!channel) return c.html(<SimplePage title="未找到" text="没有这个渠道。" />, 404);
    const parsed = parseMessageForm(c.get('form'));
    if (!parsed.ok) {
      return renderChannelForm(c, {
        mode: 'edit',
        action: `/admin/channels/${id}`,
        channel,
        error: parsed.error,
      });
    }
    const report = await sendRows(c, null, [channel], parsed.message);
    return c.redirect(`/admin/channels/${id}/edit?tested=${report.requestId}`, 303);
  });

  app.get('/admin/groups', async (c) => {
    return c.html(
      <GroupListPage csrf={c.get('session').csrf} notice={noticeOf(c)} groups={await listGroups(c.env.DB)} />,
    );
  });

  app.get('/admin/groups/new', async (c) => {
    return c.html(
      <GroupFormPage
        csrf={c.get('session').csrf}
        mode="create"
        action="/admin/groups"
        name=""
        enabled
        channels={await listChannels(c.env.DB)}
        selected={[]}
      />,
    );
  });

  app.post('/admin/groups', async (c) => {
    const parsed = parseGroupForm(c.get('form'));
    const channels = await listChannels(c.env.DB);
    if (!parsed.ok) {
      return c.html(
        <GroupFormPage
          csrf={c.get('session').csrf}
          mode="create"
          action="/admin/groups"
          name={parsed.name}
          enabled={parsed.enabled}
          channels={channels}
          selected={parsed.channelIds}
          error={parsed.error}
        />,
        400,
      );
    }
    if ((await missingChannelIds(c.env.DB, parsed.channelIds)).length > 0) {
      return c.html(
        <GroupFormPage
          csrf={c.get('session').csrf}
          mode="create"
          action="/admin/groups"
          name={parsed.name}
          enabled={parsed.enabled}
          channels={channels}
          selected={parsed.channelIds}
          error="包含不存在的渠道"
        />,
        400,
      );
    }
    const id = crypto.randomUUID();
    const token = randomToken();
    const now = Date.now();
    await insertGroup(c.env.DB, {
      id,
      name: parsed.name,
      tokenHash: await sha256Hex(token),
      tokenEncrypted: await encryptString(c.env.ENCRYPTION_KEY, token),
      enabled: parsed.enabled ? 1 : 0,
      channelIds: parsed.channelIds,
      now,
    });
    return c.redirect(`/admin/groups/${id}?notice=saved`, 303);
  });

  app.get('/admin/groups/:id', async (c) => {
    const group = await loadGroup(c);
    if (!group) return c.html(<SimplePage title="未找到" text="没有这个分组。" />, 404);
    return renderGroup(c, group, null);
  });

  app.post('/admin/groups/:id', async (c) => {
    const group = await loadGroup(c);
    if (!group) return c.html(<SimplePage title="未找到" text="没有这个分组。" />, 404);
    const parsed = parseGroupForm(c.get('form'));
    if (!parsed.ok) return renderGroup(c, group, parsed.error, parsed);
    if ((await missingChannelIds(c.env.DB, parsed.channelIds)).length > 0) {
      return renderGroup(c, group, '包含不存在的渠道', parsed);
    }
    await updateGroup(c.env.DB, {
      id: group.id,
      name: parsed.name,
      enabled: parsed.enabled ? 1 : 0,
      channelIds: parsed.channelIds,
      now: Date.now(),
    });
    return c.redirect(`/admin/groups/${group.id}?notice=saved`, 303);
  });

  app.post('/admin/groups/:id/token', async (c) => {
    const group = await loadGroup(c);
    if (!group) return c.html(<SimplePage title="未找到" text="没有这个分组。" />, 404);
    const token = randomToken();
    await rotateGroupToken(c.env.DB, {
      id: group.id,
      tokenHash: await sha256Hex(token),
      tokenEncrypted: await encryptString(c.env.ENCRYPTION_KEY, token),
      now: Date.now(),
    });
    return c.redirect(`/admin/groups/${group.id}?notice=reset`, 303);
  });

  app.post('/admin/groups/:id/delete', async (c) => {
    const group = await loadGroup(c);
    if (!group) return c.html(<SimplePage title="未找到" text="没有这个分组。" />, 404);
    await deleteGroup(c.env.DB, group.id);
    return c.redirect('/admin/groups?notice=deleted', 303);
  });

  app.post('/admin/groups/:id/test', async (c) => {
    const group = await loadGroup(c);
    if (!group) return c.html(<SimplePage title="未找到" text="没有这个分组。" />, 404);
    const parsed = parseMessageForm(c.get('form'));
    if (!parsed.ok) return renderGroup(c, group, parsed.error);
    const channels = await enabledChannelsForGroup(c.env.DB, group.id);
    const report = await sendRows(c, { id: group.id, name: group.name }, channels, parsed.message);
    return c.redirect(`/admin/groups/${group.id}?tested=${report.requestId}`, 303);
  });

  app.get('/admin/logs', async (c) => {
    const filters = readLogFilters(c);
    const result = await queryLogs(c.env.DB, {
      groupId: filters.groupId || undefined,
      channelId: filters.channelId || undefined,
      status: filters.status === 'success' || filters.status === 'failed' ? filters.status : undefined,
      from: filters.from ? (parseShanghaiDate(filters.from) ?? undefined) : undefined,
      to: filters.to ? (parseShanghaiDate(filters.to) ?? 0) + 24 * 60 * 60 * 1000 : undefined,
      page: filters.page,
    });
    const [groups, channels] = await Promise.all([listGroups(c.env.DB), listChannels(c.env.DB)]);
    return c.html(
      <LogsPage
        csrf={c.get('session').csrf}
        notice={noticeOf(c)}
        groups={groups}
        channels={channels}
        rows={result.rows}
        total={result.total}
        page={filters.page}
        pageSize={result.pageSize}
        filters={filters}
        pageHref={(page) => logsHref(filters, page)}
        error={logListError(c)}
      />,
    );
  });

  app.post('/admin/logs/purge', async (c) => {
    const form = c.get('form');
    if (form.get('confirm') !== 'yes') {
      return c.redirect('/admin/logs?error=confirm', 303);
    }
    const parsed = parseDays(field(form, 'days'));
    if (!parsed.ok) return c.redirect('/admin/logs?error=days', 303);
    const deleted = await purgeLogs(c.env.DB, parsed.days);
    return c.redirect(`/admin/logs?notice=purged&n=${deleted}`, 303);
  });

  app.get('/admin/docs', (c) => {
    return c.html(<DocsPage csrf={c.get('session').csrf} origin={originOf(c)} />);
  });

  app.get('/admin/openapi.json', (c) => c.json(buildOpenApi(originOf(c))));
}

async function loadGroup(c: Context<AppEnv>) {
  const id = c.req.param('id') ?? '';
  if (!isUuid(id)) return null;
  return getGroup(c.env.DB, id);
}

async function renderGroup(
  c: Context<AppEnv>,
  group: NonNullable<Awaited<ReturnType<typeof getGroup>>>,
  error: string | null,
  draft?: { name: string; enabled: boolean; channelIds: string[] },
) {
  let guide: string | null = null;
  let guideError: string | null = null;
  try {
    guide = await groupGuide(c, group);
  } catch {
    guideError = '无法读取分组令牌，请重置令牌。';
  }
  const tested = c.req.query('tested');
  const testRows = tested && isUuid(tested) ? await logsByRequest(c.env.DB, tested) : [];
  const selected = draft?.channelIds ?? (await groupChannelIds(c.env.DB, group.id));
  return c.html(
    <GroupFormPage
      csrf={c.get('session').csrf}
      mode="edit"
      action={`/admin/groups/${group.id}`}
      name={draft?.name ?? group.name}
      enabled={draft?.enabled ?? group.enabled === 1}
      channels={await listChannels(c.env.DB)}
      selected={selected}
      guide={guide}
      error={error ?? guideError}
      notice={error ? null : noticeOf(c)}
      testRows={testRows}
      groupId={group.id}
    />,
    error || guideError ? 400 : 200,
  );
}

function readLogFilters(c: Context<AppEnv>) {
  const status = c.req.query('status') ?? '';
  const from = c.req.query('from') ?? '';
  const to = c.req.query('to') ?? '';
  const page = Number(c.req.query('page') ?? '1');
  return {
    groupId: isUuid(c.req.query('group_id') ?? '') ? c.req.query('group_id') ?? '' : '',
    channelId: isUuid(c.req.query('channel_id') ?? '') ? c.req.query('channel_id') ?? '' : '',
    status: status === 'success' || status === 'failed' ? status : '',
    from: parseShanghaiDate(from) === null ? '' : from,
    to: parseShanghaiDate(to) === null ? '' : to,
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

function logsHref(filters: ReturnType<typeof readLogFilters>, page: number): string {
  const params = new URLSearchParams();
  if (filters.groupId) params.set('group_id', filters.groupId);
  if (filters.channelId) params.set('channel_id', filters.channelId);
  if (filters.status) params.set('status', filters.status);
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  params.set('page', String(page));
  return `/admin/logs?${params.toString()}`;
}

export function logListError(c: Context<AppEnv>): string | null {
  if (c.req.query('error') === 'confirm') return '请勾选确认后再删除';
  if (c.req.query('error') === 'days') return '天数需要是 0 到 3650 的整数';
  return null;
}
