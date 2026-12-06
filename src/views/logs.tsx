/** @jsxImportSource hono/jsx */
import { CHANNEL_LABEL, type ChannelType } from '../types';
import { formatTime } from '../time';
import type { ChannelOption, GroupOption } from '../db';
import type { LogRow } from '../types';
import { Csrf, Layout, Pill } from './layout';

function clip(text: string, max: number): string {
  const chars = Array.from(text);
  if (chars.length <= max) return text;
  return `${chars.slice(0, max).join('')}…`;
}

export function LogsPage(props: {
  csrf: string;
  notice?: string | null;
  error?: string | null;
  groups: GroupOption[];
  channels: ChannelOption[];
  rows: LogRow[];
  total: number;
  page: number;
  pageSize: number;
  filters: {
    groupId: string;
    channelId: string;
    status: string;
    from: string;
    to: string;
  };
  pageHref: (page: number) => string;
}) {
  const pages = Math.max(1, Math.ceil(props.total / props.pageSize));
  return (
    <Layout title="日志" active="logs" csrf={props.csrf} notice={props.notice} error={props.error}>
      <div class="page-head">
        <div>
          <h1>日志</h1>
          <p class="muted">每次发送按渠道各记一条。可以按分组、渠道、状态和日期查看。</p>
        </div>
      </div>
      <form class="panel filters" method="get" action="/admin/logs">
        <label>
          分组
          <select name="group_id">
            <option value="">全部</option>
            {props.groups.map((group) => (
              <option value={group.id} selected={props.filters.groupId === group.id}>
                {group.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          渠道
          <select name="channel_id">
            <option value="">全部</option>
            {props.channels.map((channel) => (
              <option value={channel.id} selected={props.filters.channelId === channel.id}>
                {channel.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          状态
          <select name="status">
            <option value="" selected={props.filters.status === ''}>
              全部
            </option>
            <option value="success" selected={props.filters.status === 'success'}>
              成功
            </option>
            <option value="failed" selected={props.filters.status === 'failed'}>
              失败
            </option>
          </select>
        </label>
        <label>
          开始日期
          <input type="date" name="from" value={props.filters.from} />
        </label>
        <label>
          结束日期
          <input type="date" name="to" value={props.filters.to} />
        </label>
        <button class="secondary" type="submit">
          筛选
        </button>
      </form>
      <section class="panel">
        {props.rows.length === 0 ? (
          <p class="muted">没有符合条件的日志。</p>
        ) : (
          <div class="table-wrap">
            <table class="logs">
              <thead>
                <tr>
                  <th>时间</th>
                  <th>来源</th>
                  <th>分组</th>
                  <th>渠道</th>
                  <th>内容</th>
                  <th>结果</th>
                  <th>耗时</th>
                </tr>
              </thead>
              <tbody>
                {props.rows.map((row) => (
                  <tr>
                    <td class="small nowrap">{formatTime(row.created_at)}</td>
                    <td class="nowrap">{row.source === 'test' ? '测试' : '接口'}</td>
                    <td class="nowrap">{row.group_name || '—'}</td>
                    <td class="nowrap">
                      {row.channel_name || '—'}
                      {row.channel_type && row.channel_type in CHANNEL_LABEL
                        ? ` · ${CHANNEL_LABEL[row.channel_type as ChannelType]}`
                        : ''}
                    </td>
                    <td class="wrap">
                      <div>{row.title}</div>
                      <div class="muted small" title={row.body}>
                        {clip(row.body, 80)}
                      </div>
                    </td>
                    <td class="wrap">
                      <Pill on={row.status === 'success'} onText="成功" offText="失败" />
                      {row.http_status ? <div class="small muted">HTTP {row.http_status}</div> : null}
                      {row.error ? (
                        <div class="small" title={row.error}>
                          {clip(row.error, 160)}
                        </div>
                      ) : null}
                    </td>
                    <td class="small nowrap">{row.duration_ms ?? 0} ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div class="pager">
          {props.page > 1 ? <a href={props.pageHref(props.page - 1)}>上一页</a> : <span class="muted">上一页</span>}
          <span class="muted">
            第 {props.page} / {pages} 页，共 {props.total} 条
          </span>
          {props.page < pages ? <a href={props.pageHref(props.page + 1)}>下一页</a> : <span class="muted">下一页</span>}
        </div>
      </section>
      <form class="panel fields" method="post" action="/admin/logs/purge" data-confirm="将删除符合天数条件的日志，此操作不能撤销。">
        <h2>清理日志</h2>
        <p class="muted">删除早于指定天数的记录。填 0 会清空全部日志。</p>
        <Csrf token={props.csrf} />
        <label>
          保留最近多少天
          <input type="number" name="days" min="0" max="3650" value="30" required />
        </label>
        <label class="check">
          <input type="checkbox" name="confirm" value="yes" />
          我确认删除这些日志
        </label>
        <button class="danger" type="submit">
          删除日志
        </button>
      </form>
    </Layout>
  );
}
