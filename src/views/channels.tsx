/** @jsxImportSource hono/jsx */
import { CHANNEL_LABEL, type ChannelType } from '../types';
import { formatTime } from '../time';
import type { ChannelFormValues } from '../validators';
import type { ChannelOption } from '../db';
import type { LogRow } from '../types';
import { Csrf, Layout, Pill, TestBanner } from './layout';

export function ChannelListPage(props: { csrf: string; notice?: string | null; error?: string | null; channels: ChannelOption[] }) {
  return (
    <Layout title="渠道" active="channels" csrf={props.csrf} notice={props.notice} error={props.error}>
      <div class="page-head">
        <div>
          <h1>渠道</h1>
          <p class="muted">Bark、Telegram、Chanify、iGotify 在这里单独维护。同一个渠道可以被多个分组引用。</p>
        </div>
        <a class="button" href="/admin/channels/new">
          新增渠道
        </a>
      </div>
      <section class="panel">
        {props.channels.length === 0 ? (
          <p class="muted">还没有通知渠道。先添加一个，再把它放进通知组。</p>
        ) : (
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>名称</th>
                  <th>类型</th>
                  <th>状态</th>
                  <th>引用分组</th>
                  <th>更新时间</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {props.channels.map((channel) => (
                  <tr>
                    <td>{channel.name}</td>
                    <td>{CHANNEL_LABEL[channel.type]}</td>
                    <td>
                      <Pill on={channel.enabled === 1} />
                    </td>
                    <td>{channel.group_count}</td>
                    <td class="small">{formatTime(channel.updated_at)}</td>
                    <td>
                      <a href={`/admin/channels/${channel.id}/edit`}>编辑</a>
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

function SecretHint(props: { hint: string | null; type: ChannelType; current: ChannelType | null }) {
  if (!props.hint || props.current !== props.type) return null;
  return <p class="hint muted small">{props.hint}。留空表示不修改。</p>;
}

function TypeSection(props: { type: ChannelType; current: ChannelType; children: any }) {
  const active = props.current === props.type;
  return (
    <fieldset class="channel-fields" data-for={props.type} hidden={!active} disabled={!active}>
      <div class="fields">{props.children}</div>
    </fieldset>
  );
}

function TypeFields(props: { values: ChannelFormValues; secretHint: string | null; secretType: ChannelType | null }) {
  const values = props.values;
  return (
    <>
      <TypeSection type="bark" current={values.type}>
        <label>
          Bark 服务器
          <input type="url" name="bark_server" value={values.bark_server} />
        </label>
        <p class="hint muted small">生产环境由 Cloudflare 访问该地址，需要公网可到达。官方服务保持默认即可。</p>
        <label>
          设备密钥
          <input type="text" name="device_key" value={values.device_key} autocomplete="off" spellcheck={false} />
        </label>
        <SecretHint hint={props.secretHint} type="bark" current={props.secretType} />
        <label>
          提示音（可选）
          <input type="text" name="sound" value={values.sound} />
        </label>
        <label>
          分组（可选）
          <input type="text" name="bark_group" value={values.bark_group} />
        </label>
        <label>
          图标（可选）
          <input type="text" name="icon" value={values.icon} />
        </label>
      </TypeSection>
      <TypeSection type="telegram" current={values.type}>
        <label>
          机器人 Token
          <input type="text" name="bot_token" value={values.bot_token} autocomplete="off" spellcheck={false} />
        </label>
        <SecretHint hint={props.secretHint} type="telegram" current={props.secretType} />
        <label>
          聊天 ID
          <input type="text" name="chat_id" value={values.chat_id} />
        </label>
        <p class="hint muted small">数字 ID，或 @ 开头的用户名。给机器人发过消息后，可以用 getUpdates 查看。</p>
        <label>
          文本格式
          <select name="parse_mode">
            <option value="" selected={values.parse_mode === ''}>
              纯文本
            </option>
            <option value="HTML" selected={values.parse_mode === 'HTML'}>
              HTML
            </option>
            <option value="Markdown" selected={values.parse_mode === 'Markdown'}>
              Markdown
            </option>
          </select>
        </label>
        <label>
          话题 ID（可选）
          <input type="text" name="message_thread_id" value={values.message_thread_id} />
        </label>
      </TypeSection>
      <TypeSection type="chanify" current={values.type}>
        <label>
          Chanify 服务器
          <input type="url" name="chanify_server" value={values.chanify_server} />
        </label>
        <p class="hint muted small">自建服务填你的服务器地址，不要带 /v1。官方服务保持默认。</p>
        <label>
          Token
          <input type="text" name="chanify_token" value={values.chanify_token} autocomplete="off" spellcheck={false} />
        </label>
        <SecretHint hint={props.secretHint} type="chanify" current={props.secretType} />
      </TypeSection>
      <TypeSection type="gotify" current={values.type}>
        <label>
          Gotify 服务器
          <input type="url" name="gotify_server" value={values.gotify_server} placeholder="https://gotify.example.com" />
        </label>
        <p class="hint muted small">iGotify 连到同一台 Gotify 就能收到。填写服务器地址和应用令牌。</p>
        <label>
          应用令牌
          <input type="text" name="gotify_token" value={values.gotify_token} autocomplete="off" spellcheck={false} />
        </label>
        <SecretHint hint={props.secretHint} type="gotify" current={props.secretType} />
        <label>
          优先级（0-10）
          <input type="number" name="priority" min="0" max="10" value={values.priority} />
        </label>
      </TypeSection>
    </>
  );
}

export function ChannelFormPage(props: {
  csrf: string;
  mode: 'create' | 'edit';
  action: string;
  values: ChannelFormValues;
  secretHint: string | null;
  secretType: ChannelType | null;
  error?: string | null;
  notice?: string | null;
  testRows?: LogRow[];
  channelId?: string;
}) {
  const title = props.mode === 'create' ? '新增渠道' : '编辑渠道';
  return (
    <Layout title={title} active="channels" csrf={props.csrf} notice={props.notice} error={props.error}>
      <div class="page-head">
        <div>
          <h1>{title}</h1>
          <p class="muted">密钥留在服务器上。编辑时密钥留空，表示继续用原来的。</p>
        </div>
      </div>
      {props.testRows ? <TestBanner rows={props.testRows} /> : null}
      <form class="panel fields" method="post" action={props.action} data-channel-form data-type={props.values.type}>
        <Csrf token={props.csrf} />
        <label>
          类型
          <select name="type">
            {(Object.keys(CHANNEL_LABEL) as ChannelType[]).map((type) => (
              <option value={type} selected={props.values.type === type}>
                {CHANNEL_LABEL[type]}
              </option>
            ))}
          </select>
        </label>
        <p class="hint muted small">先选择渠道类型。下面只显示这种渠道需要填写的内容。</p>
        <label>
          名称
          <input type="text" name="name" value={props.values.name} required maxlength={50} />
        </label>
        <TypeFields values={props.values} secretHint={props.secretHint} secretType={props.secretType} />
        <label class="check">
          <input type="checkbox" name="enabled" value="1" checked={props.values.enabled} />
          启用
        </label>
        <div class="buttons">
          <button type="submit">保存</button>
          <a class="button secondary" href="/admin/channels">
            返回
          </a>
        </div>
      </form>
      {props.mode === 'edit' && props.channelId ? (
        <>
          <form class="panel fields" id="test" method="post" action={`/admin/channels/${props.channelId}/test`}>
            <h2>发送测试</h2>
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
            action={`/admin/channels/${props.channelId}/delete`}
            data-confirm="删除后不可恢复。若仍被分组引用，删除会被拒绝。"
          >
            <h2>删除渠道</h2>
            <p class="muted">如果还有分组在用它，需要先从那些分组里去掉。</p>
            <Csrf token={props.csrf} />
            <button class="danger" type="submit">
              删除
            </button>
          </form>
        </>
      ) : null}
    </Layout>
  );
}
