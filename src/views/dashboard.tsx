/** @jsxImportSource hono/jsx */
import type { LogRow } from '../types';
import { formatTime } from '../time';
import { Layout } from './layout';

export function DashboardPage(props: {
  csrf: string;
  notice?: string | null;
  stats: {
    channels: number;
    groups: number;
    requests: number;
    deliveries: number;
    failed: number;
    recent: LogRow[];
  };
}) {
  const stats = props.stats;
  return (
    <Layout title="概览" active="home" csrf={props.csrf} notice={props.notice}>
      <div class="page-head">
        <div>
          <h1>概览</h1>
          <p class="muted">每个项目向自己的分组提交通知。机器人换了，只改对应渠道。</p>
        </div>
      </div>
      <div class="cards">
        <div class="card">
          <span class="muted">渠道</span>
          <b>{stats.channels}</b>
        </div>
        <div class="card">
          <span class="muted">分组</span>
          <b>{stats.groups}</b>
        </div>
        <div class="card">
          <span class="muted">今日请求</span>
          <b>{stats.requests}</b>
        </div>
        <div class="card">
          <span class="muted">今日失败投递</span>
          <b>{stats.failed}</b>
        </div>
      </div>
      <section class="panel">
        <div class="split">
          <h2>最近失败</h2>
          <a href="/admin/logs?status=failed">查看全部日志</a>
        </div>
        {stats.recent.length === 0 ? (
          <p class="muted">今天还没有失败记录。今日投递 {stats.deliveries} 条。</p>
        ) : (
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>时间</th>
                  <th>分组</th>
                  <th>渠道</th>
                  <th>标题</th>
                  <th>错误</th>
                </tr>
              </thead>
              <tbody>
                {stats.recent.map((row) => (
                  <tr>
                    <td class="small">{formatTime(row.created_at)}</td>
                    <td>{row.group_name || '—'}</td>
                    <td>{row.channel_name || '—'}</td>
                    <td>{row.title}</td>
                    <td>{row.error || '发送失败'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </Layout>
  );
}
