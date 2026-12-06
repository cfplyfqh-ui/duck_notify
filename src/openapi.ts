import { LIMITS, NOTIFY_PATH } from './constants';

export const NOTIFY_FIELDS = [
  { name: 'title', required: true, type: 'string', description: `通知标题，1 到 ${LIMITS.title} 个字符` },
  { name: 'body', required: true, type: 'string', description: `通知正文，1 到 ${LIMITS.body} 个字符` },
  {
    name: 'url',
    required: false,
    type: 'string',
    description: '可选跳转链接，仅支持 http 或 https。渠道支持时会附在消息上',
  },
] as const;

export const NOTIFY_STATUSES = [
  { code: 200, meaning: '全部分组渠道发送成功' },
  { code: 207, meaning: '部分渠道发送失败，查看 results' },
  { code: 400, meaning: '请求体不是 JSON，或字段不符合要求' },
  { code: 401, meaning: '缺少令牌、令牌无效，或分组已停用' },
  { code: 422, meaning: '分组下没有已启用的渠道' },
  { code: 502, meaning: '全部渠道发送失败' },
] as const;

const SAMPLE_BODY = {
  title: '部署完成',
  body: '项目 A 已发布',
  url: 'https://example.com',
};

export function buildOpenApi(origin: string) {
  return {
    openapi: '3.0.3',
    info: {
      title: '通知网关',
      version: '1.0.0',
      description:
        '项目只保存网关地址和分组令牌。调用发送接口后，网关把这条通知发到该分组下全部已启用的渠道。渠道凭证在网关后台修改，项目不用跟着改。',
    },
    servers: [{ url: origin }],
    paths: {
      [NOTIFY_PATH]: {
        post: {
          operationId: 'sendNotification',
          summary: '向通知组发送一条通知',
          security: [{ groupToken: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['title', 'body'],
                  properties: Object.fromEntries(
                    NOTIFY_FIELDS.map((field) => [
                      field.name,
                      { type: field.type, description: field.description },
                    ]),
                  ),
                },
                example: SAMPLE_BODY,
              },
            },
          },
          responses: Object.fromEntries(
            NOTIFY_STATUSES.map((item) => [String(item.code), { description: item.meaning }]),
          ),
        },
      },
    },
    components: {
      securitySchemes: {
        groupToken: {
          type: 'http',
          scheme: 'bearer',
          description: '分组令牌。在后台的分组页面复制，请求头格式为 Authorization: Bearer <分组令牌>',
        },
      },
    },
  };
}

export function exampleCurl(origin: string, token = '<分组令牌>'): string {
  return [
    `curl -X POST '${origin}${NOTIFY_PATH}' \\`,
    `  -H 'Authorization: Bearer ${token}' \\`,
    `  -H 'Content-Type: application/json' \\`,
    `  -d '${JSON.stringify(SAMPLE_BODY)}'`,
  ].join('\n');
}

export function exampleJavaScript(origin: string, token = '<分组令牌>'): string {
  return `const res = await fetch(${JSON.stringify(`${origin}${NOTIFY_PATH}`)}, {
  method: 'POST',
  headers: {
    Authorization: ${JSON.stringify(`Bearer ${token}`)},
    'Content-Type': 'application/json',
  },
  body: JSON.stringify(${JSON.stringify(SAMPLE_BODY, null, 2).replace(/\n/g, '\n  ')}),
});
console.log(res.status, await res.json());`;
}

export function examplePython(origin: string, token = '<分组令牌>'): string {
  return `import json
import urllib.request

req = urllib.request.Request(
    ${JSON.stringify(`${origin}${NOTIFY_PATH}`)},
    data=json.dumps(${JSON.stringify(SAMPLE_BODY)}).encode(),
    headers={
        "Authorization": ${JSON.stringify(`Bearer ${token}`)},
        "Content-Type": "application/json",
    },
    method="POST",
)
with urllib.request.urlopen(req) as res:
    print(res.status, res.read().decode())`;
}

export function integrationGuide(origin: string, groupName: string, token: string): string {
  return [
    '通知网关对接说明',
    `分组：${groupName}`,
    `请求地址：${origin}${NOTIFY_PATH}`,
    `分组令牌：${token}`,
    '',
    '请求示例：',
    exampleCurl(origin, token),
    '',
    '把分组令牌放在 Authorization 头里。渠道凭证在网关后台修改后，项目侧不用改配置。',
    '部分渠道失败时 HTTP 状态是 207，全部失败是 502，响应里的 results 会逐个说明。',
  ].join('\n');
}

export const RESPONSE_EXAMPLE = `{
  "ok": false,
  "request_id": "8f1c2c3e-4b5a-4d6e-9f70-112233445566",
  "results": [
    { "channel": "运维 Bark", "ok": true },
    { "channel": "值班 Telegram", "ok": false, "error": "渠道返回 HTTP 401" }
  ]
}`;
