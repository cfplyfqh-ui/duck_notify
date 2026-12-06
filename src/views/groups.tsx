/** @jsxImportSource hono/jsx */
import { CHANNEL_LABEL } from '../types';
import { formatTime } from '../time';
import type { ChannelOption, GroupOption } from '../db';
import type { LogRow } from '../types';
import { Csrf, Layout, Pill, TestBanner } from './layout';

export function GroupListPage(props: { csrf: string; notice?: string | null; groups: GroupOption[] }) {
  return (
    <Layout title="分组" active="groups" csrf={props.csrf} notice={props.notice}>
      <div class="page-head">
        <div>
          <h1>分组</h1>
          <p class="muted">一个项目对应一个分组令牌。分组决定这条通知要发到哪些渠道。</p>
        </div>
        <a class="button" href="/admin/groups/new">
          新增分组
        </a>
      </div>
      <section class="panel">
        {props.groups.length === 0 ? (
          <p class="muted">还没有通知组。创建后把渠道勾进去，再把对接说明发给对应项目。</p>
        ) : (
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>名称</th>
                  <th>状态</th>
                  <th>渠道数</th>
                  <th>更新时间</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {props.groups.map((group) => (
                  <tr>
                    <td>{group.name}</td>
                    <td>
                      <Pill on={group.enabled === 1} />
                    </td>
                    <td>{group.channel_count}</td>
                    <td class="small">{formatTime(group.updated_at)}</td>
                    <td>
                      <a href={`/admin/groups/${group.id}`}>管理</a>
                    </td>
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

export function GroupFormPage(props: {
  csrf: string;
  mode: 'create' | 'edit';
  action: string;
  name: string;
  enabled: boolean;
  channels: ChannelOption[];
  selected: string[];
  guide?: string | null;
  error?: string | null;
  notice?: string | null;
  testRows?: LogRow[];
  groupId?: string;
}) {
  const title = props.mode === 'create' ? '新增分组' : props.name || '分组';
  const selected = new Set(props.selected);
  return (
    <Layout title={title} active="groups" csrf={props.csrf} notice={props.notice} error={props.error}>
      <div class="page-head">
        <div>
          <h1>{props.mode === 'create' ? '新增分组' : '分组'}</h1>
          <p class="muted">勾选的渠道都会收到这个分组的通知。渠道停用后会暂时跳过。</p>
        </div>
      </div>
      {props.testRows ? <TestBanner rows={props.testRows} /> : null}
      {props.guide ? (
        <section class="panel">
          <div class="split">
            <h2>对接说明</h2>
            <button class="secondary" type="button" data-copy-target="integration">
              复制对接说明
            </button>
          </div>
          <p class="muted">把下面这段发给对应项目。令牌只在登录后的这个页面可见。</p>
          <textarea id="integration" class="code" readonly>
            {props.guide}
          </textarea>
        </section>
      ) : null}
      <form class="panel stack" method="post" action={props.action}>
        <h2>分组和渠道</h2>
        <Csrf token={props.csrf} />
        <div class="fields">
          <label>
            名称
            <input type="text" name="name" value={props.name} required maxlength={50} />
          </label>
          <label class="check">
            <input type="checkbox" name="enabled" value="1" checked={props.enabled} />
            启用
          </label>
        </div>
        <div class="channels">
          {props.channels.length === 0 ? (
            <p class="muted">
              还没有渠道。可以先保存分组，再到<a href="/admin/channels/new">渠道页</a>添加。
            </p>
          ) : (
            props.channels.map((channel) => (
              <label class="check">
                <input type="checkbox" name="channel_ids" value={channel.id} checked={selected.has(channel.id)} />
                <span>
                  {channel.name} · {CHANNEL_LABEL[channel.type]}
                  {channel.enabled === 1 ? '' : ' · 已停用'}
                </span>
              </label>
            ))
          )}
        </div>
        <div class="buttons">
          <button type="submit">保存</button>
          <a class="button secondary" href="/admin/groups">
            返回
          </a>
        </div>
      </form>
      {props.mode === 'edit' && props.groupId ? (
        <>
          <form
            class="panel"
            method="post"
            action={`/admin/groups/${props.groupId}/token`}
            data-confirm="重置后，旧令牌立即失效。使用旧令牌的项目需要改成新令牌。"
          >
            <h2>重置令牌</h2>
            <p class="muted">只在令牌泄露时重置。修改渠道机器人 token 不需要重置分组令牌。</p>
            <Csrf token={props.csrf} />
            <button class="secondary" type="submit">
              重置令牌
            </button>
          </form>
          <form class="panel fields" id="test" method="post" action={`/admin/groups/${props.groupId}/test`}>
            <h2>向这个分组发送测试</h2>
            <Csrf token={props.csrf} />
            <label>
              标题
              <input type="text" name="title" value="测试通知" />
            </label>
            <label>
              正文
              <textarea name="body">这是来自通知网关的测试消息</textarea>
            </label>
            <label>
              链接
              <input type="url" name="url" placeholder="https://example.com" />
            </label>
            <button type="submit">发送测试</button>
          </form>
          <form
            class="panel"
            method="post"
            action={`/admin/groups/${props.groupId}/delete`}
            data-confirm="删除分组后，对应项目的令牌会立即失效。"
          >
            <h2>删除分组</h2>
            <Csrf token={props.csrf} />
            <button class="danger" type="submit">
              删除分组
            </button>
          </form>
        </>
      ) : null}
    </Layout>
  );
}
