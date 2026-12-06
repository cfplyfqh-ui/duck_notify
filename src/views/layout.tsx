/** @jsxImportSource hono/jsx */
import { clientScript } from './client';
import { css } from './css';
import type { LogRow } from '../types';

const NAV = [
  ['home', '/admin', '概览'],
  ['channels', '/admin/channels', '渠道'],
  ['groups', '/admin/groups', '分组'],
  ['logs', '/admin/logs', '日志'],
  ['docs', '/admin/docs', 'API 文档'],
] as const;

export function Csrf(props: { token: string }) {
  return <input type="hidden" name="csrf" value={props.token} />;
}

export function Banner(props: { kind: 'ok' | 'error' | 'warn'; text?: string | null }) {
  if (!props.text) return null;
  return (
    <div class={`banner ${props.kind}`} role={props.kind === 'ok' ? 'status' : 'alert'}>
      {props.text}
    </div>
  );
}

export function Pill(props: { on: boolean; onText?: string; offText?: string }) {
  return <span class={props.on ? 'pill ok' : 'pill off'}>{props.on ? props.onText ?? '启用' : props.offText ?? '停用'}</span>;
}

export function TestBanner(props: { rows: LogRow[] }) {
  if (props.rows.length === 0) return null;
  const failed = props.rows.some((row) => row.status !== 'success');
  return (
    <div class={failed ? 'banner warn' : 'banner ok'} role="status">
      <strong>测试结果</strong>
      <ul>
        {props.rows.map((row) => (
          <li>
            {row.channel_name ?? '分组'}：{row.status === 'success' ? '已发送' : row.error || '发送失败'}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Document(props: { title: string; children: any }) {
  return (
    <html lang="zh-CN">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex" />
        <title>{props.title} · 通知网关</title>
        <style dangerouslySetInnerHTML={{ __html: css }} />
      </head>
      <body>
        {props.children}
        <script dangerouslySetInnerHTML={{ __html: clientScript }} />
      </body>
    </html>
  );
}

export function Layout(props: {
  title: string;
  active: (typeof NAV)[number][0];
  csrf: string;
  notice?: string | null;
  error?: string | null;
  children: any;
}) {
  return (
    <Document title={props.title}>
      <div class="shell">
        <aside class="nav">
          <div class="brand">
            <strong>通知网关</strong>
            <span>渠道凭证集中在这里改，项目只对接分组。</span>
          </div>
          <nav>
            {NAV.map(([id, href, label]) => (
              <a href={href} aria-current={props.active === id ? 'page' : undefined}>
                {label}
              </a>
            ))}
          </nav>
          <form method="post" action="/admin/logout">
            <Csrf token={props.csrf} />
            <button class="link" type="submit">
              退出
            </button>
          </form>
        </aside>
        <main class="main">
          <div class="stack">
            <Banner kind="ok" text={props.notice} />
            <Banner kind="error" text={props.error} />
            {props.children}
          </div>
        </main>
      </div>
    </Document>
  );
}

export function LoginPage(props: { error?: string | null; missing?: string[] }) {
  return (
    <Document title="登录">
      <div class="login-wrap">
        <form class="panel login" method="post" action="/admin/login">
          <div>
            <h1>通知网关</h1>
            <p class="muted">登录后管理渠道、分组和发送记录。</p>
          </div>
          {props.missing && props.missing.length > 0 ? (
            <Banner kind="error" text={`服务还没配好，缺少 ${props.missing.join('、')}`} />
          ) : null}
          <Banner kind="error" text={props.error} />
          <label>
            管理员密码
            <input type="password" name="password" autocomplete="current-password" required />
          </label>
          <button type="submit" disabled={!!props.missing?.length}>
            登录
          </button>
        </form>
      </div>
    </Document>
  );
}

export function SimplePage(props: { title: string; text: string }) {
  return (
    <Document title={props.title}>
      <div class="login-wrap">
        <div class="panel">
          <h1>{props.title}</h1>
          <p>{props.text}</p>
          <a class="button secondary" href="/admin">
            返回后台
          </a>
        </div>
      </div>
    </Document>
  );
}
