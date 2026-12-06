# 通知网关

项目只保存网关地址和分组令牌。通知发到该分组下全部已启用的渠道。Bark、Telegram、Chanify、iGotify 的凭证集中在后台修改，引用这些渠道的项目不用跟着改。

## 本地运行

需要 Node.js 20 或更新版本。

```bash
npm ci
cp .dev.vars.example .dev.vars
```

编辑 `.dev.vars`，填入下面三项。这三项不要提交到仓库。

- `ADMIN_PASSWORD`：本地后台登录密码。
- `SESSION_SECRET`：给登录会话签名，防止别人伪造“已登录”的 Cookie。
- `ENCRYPTION_KEY`：写入数据库前，用它加密渠道凭证和分组令牌。

```bash
npm run db:migrate:local
npm run dev
```

打开 <http://127.0.0.1:8787/admin>，用 `.dev.vars` 里的 `ADMIN_PASSWORD` 登录。

## 后台

- 渠道：单独新增、编辑、停用和删除 Bark、Telegram、Chanify、iGotify。删除前如果仍被分组引用，会要求先从分组移除。编辑时密钥留空表示不修改。
- 分组：勾选要接收通知的渠道。同一个渠道可以放进多个分组。分组页面可以复制带真实令牌的对接说明，也可以重置令牌、向该分组发送测试。
- 日志：按分组、渠道、状态和日期查看。清理时填写天数，删除早于该天数的记录；填 0 并确认后清空全部。
- API 文档：只描述项目对接用的发送接口，含 curl、JavaScript 和 Python 示例。

iGotify 按 Gotify 服务端协议对接：填写 Gotify 服务器地址和应用令牌。iGotify 客户端连到同一台 Gotify 即可收到消息。

## 项目如何调用

```bash
curl -X POST "$GATEWAY/api/v1/notify" \
  -H "Authorization: Bearer <分组令牌>" \
  -H "Content-Type: application/json" \
  -d '{"title":"部署完成","body":"项目 A 已发布","url":"https://example.com"}'
```

分组令牌在对应分组页面的对接说明里。全部成功返回 200，部分失败返回 207，全部失败返回 502。响应里的 `results` 按渠道给出结果。

## 在 GitHub 上配置并部署

推送到 `main` 后，Actions 会做类型检查、远程数据库迁移、部署 Worker，并把下面的密钥写到 Cloudflare。仓库页面也可以手动运行 **Deploy**。

这些值只放在 GitHub Secrets 里，不要写进仓库，也不要提交 `.dev.vars`。

### 1. 准备 Cloudflare 账号 ID 和 API Token

账号 ID（下面的 `CLOUDFLARE_ACCOUNT_ID`）：

1. 打开 [Cloudflare 控制台](https://dash.cloudflare.com/)。
2. 进入 **Workers 和 Pages**。
3. 右侧 **Account ID** 就是账号 ID。复制整段。

API Token（下面的 `CLOUDFLARE_API_TOKEN`，也就是访问密钥）：

1. 打开 [API Tokens](https://dash.cloudflare.com/profile/api-tokens)。
2. 选 **Create Token**。
3. 使用模板 **Edit Cloudflare Workers**。
4. 再加一条权限：**Account → D1 → Edit**。账号范围选你的这个账号。
5. 创建后立刻复制 Token。这个值只显示一次。

不用在自己电脑上执行 `npx wrangler login` 或 `npx wrangler d1 create`。第一次 Deploy 时，Actions 会用这个 Token 在 Cloudflare 创建名为 `duck-notify` 的 D1 数据库（主区域为亚太 `apac`）。库已经存在时会直接沿用，不会再建一个。

### 2. 在 GitHub 仓库里添加 Secrets

打开仓库 → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**。

名称必须和下面完全一致，一共 5 个：

| Secret 名称 | 填什么 |
| --- | --- |
| `CLOUDFLARE_ACCOUNT_ID` | 上一步复制的 Account ID |
| `CLOUDFLARE_API_TOKEN` | 上一步创建的 API Token |
| `ADMIN_PASSWORD` | 后台登录密码，自己设定一串足够长的密码 |
| `SESSION_SECRET` | 登录会话的签名密钥。执行一次 `openssl rand -base64 32`，把输出贴进去 |
| `ENCRYPTION_KEY` | 渠道凭证和分组令牌的加密密钥。再执行一次上面的命令，和 `SESSION_SECRET` 不要相同 |

这三项和 Cloudflare 无关，是应用自己的密钥：

- `ADMIN_PASSWORD`：打开 `/admin` 时输入的密码。
- `SESSION_SECRET`：登录成功后，用它给 Cookie 签名。没有这把密钥，别人就可以伪造登录状态。
- `ENCRYPTION_KEY`：Bark、Telegram 等凭证和分组令牌写入数据库之前先加密。数据库导出里不会直接出现机器人 token。

改 `ADMIN_PASSWORD` 之后，再跑一次 Deploy，线上密码才会换成新的。`ENCRYPTION_KEY` 一旦更换，已经保存的渠道凭证和分组令牌都无法解密，需要重新填写。

### 3. 推送到 main

把代码推到 `main`。Actions 里的 **Deploy** 成功后，用 Worker 的地址打开 `/admin`，用 `ADMIN_PASSWORD` 登录。

渠道服务器必须能从 Cloudflare 的公网访问。本地 `wrangler dev` 则从你这台机器发出请求。
