/** @jsxImportSource hono/jsx */
import { Hono } from 'hono';
import { registerAdmin } from './routes/admin';
import { registerNotify } from './routes/notify';
import type { AppEnv } from './types';
import { SimplePage } from './views/layout';

const app = new Hono<AppEnv>();

app.use('*', async (c, next) => {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('Referrer-Policy', 'same-origin');
  c.header('X-Frame-Options', 'DENY');
  c.header('X-Robots-Tag', 'noindex');
});

app.get('/health', async (c) => {
  try {
    await c.env.DB.prepare('SELECT 1 AS ok').first();
    return c.json({ ok: true });
  } catch {
    return c.json({ ok: false, error: '数据库不可用' }, 500);
  }
});

app.get('/', (c) => c.redirect('/admin', 302));

registerNotify(app);
registerAdmin(app);

app.notFound((c) => {
  if (c.req.path.startsWith('/api/')) return c.json({ ok: false, error: '接口不存在' }, 404);
  return c.html(<SimplePage title="未找到" text="没有这个页面。" />, 404);
});

app.onError((err, c) => {
  console.error(err);
  if (c.req.path.startsWith('/api/')) return c.json({ ok: false, error: '服务器内部错误' }, 500);
  return c.html(<SimplePage title="出错了" text="服务器内部错误。" />, 500);
});

export default app;
