/** @jsxImportSource hono/jsx */
import { NOTIFY_PATH } from '../constants';
import {
  NOTIFY_FIELDS,
  NOTIFY_STATUSES,
  RESPONSE_EXAMPLE,
  buildOpenApi,
  exampleCurl,
  exampleJavaScript,
  examplePython,
} from '../openapi';
import { Layout } from './layout';

function CodeBlock(props: { id: string; code: string }) {
  return (
    <div>
      <div class="split">
        <span class="muted small">示例</span>
        <button class="secondary" type="button" data-copy-target={props.id}>
          复制
        </button>
      </div>
      <textarea id={props.id} class="code" readonly>
        {props.code}
      </textarea>
    </div>
  );
}

export function DocsPage(props: { csrf: string; origin: string }) {
  const spec = JSON.stringify(buildOpenApi(props.origin), null, 2);
  return (
    <Layout title="API 文档" active="docs" csrf={props.csrf}>
      <div class="page-head">
        <div>
          <h1>API 文档</h1>
          <p class="muted">这页只描述项目对接用的发送接口。每个分组的真实令牌在分组页面复制。</p>
        </div>
        <a class="button secondary" href="/admin/openapi.json">
          下载 OpenAPI
        </a>
      </div>
      <article class="panel stack doc">
        <section>
          <h2>做什么</h2>
          <p>
            项目不保存 Bark、Telegram、Chanify 或 iGotify 的凭证。项目请求 <code>{NOTIFY_PATH}</code>
            ，网关按分组令牌找到分组，再把同一条通知发到该分组下全部已启用的渠道。
          </p>
        </section>
        <section>
          <h2>请求</h2>
          <p>
            <code>POST {props.origin}{NOTIFY_PATH}</code>
          </p>
          <p>
            请求头 <code>Authorization: Bearer &lt;分组令牌&gt;</code>，<code>Content-Type: application/json</code>
            。请求体不超过 4KB。
          </p>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>字段</th>
                  <th>类型</th>
                  <th>必填</th>
                  <th>说明</th>
                </tr>
              </thead>
              <tbody>
                {NOTIFY_FIELDS.map((item) => (
                  <tr>
                    <td>
                      <code>{item.name}</code>
                    </td>
                    <td>{item.type}</td>
                    <td>{item.required ? '是' : '否'}</td>
                    <td>{item.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section>
          <h2>状态码</h2>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>状态</th>
                  <th>含义</th>
                </tr>
              </thead>
              <tbody>
                {NOTIFY_STATUSES.map((item) => (
                  <tr>
                    <td>{item.code}</td>
                    <td>{item.meaning}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p class="muted">下面是部分失败时的响应。全部成功时 <code>ok</code> 为 true，并且每条 result 的 ok 都是 true。</p>
          <CodeBlock id="response-example" code={RESPONSE_EXAMPLE} />
        </section>
        <section>
          <h2>curl</h2>
          <CodeBlock id="ex-curl" code={exampleCurl(props.origin)} />
        </section>
        <section>
          <h2>JavaScript</h2>
          <CodeBlock id="ex-js" code={exampleJavaScript(props.origin)} />
        </section>
        <section>
          <h2>Python</h2>
          <CodeBlock id="ex-py" code={examplePython(props.origin)} />
        </section>
        <section>
          <h2>OpenAPI</h2>
          <p class="muted">机器可读的描述与上面的字段、状态码来自同一份定义。</p>
          <CodeBlock id="ex-openapi" code={spec} />
        </section>
      </article>
    </Layout>
  );
}
