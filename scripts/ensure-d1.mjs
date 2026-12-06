import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const name = 'duck-notify';
const location = 'apac';

function wrangler(args) {
  return execFileSync('npx', ['wrangler', ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
    env: process.env,
  });
}

function parseJson(text) {
  const start = text.search(/[[{]/);
  if (start < 0) throw new Error(text);
  return JSON.parse(text.slice(start));
}

const databases = parseJson(wrangler(['d1', 'list', '--json']));
let database = databases.find((item) => item.name === name);

if (!database) {
  const created = wrangler(['d1', 'create', name, '--location', location]);
  const match = created.match(/database_id = "([0-9a-f-]{36})"/i);
  if (!match) {
    throw new Error(`创建数据库后没有读到 ID。\n${created}`);
  }
  database = { uuid: match[1], name };
  console.log(`已创建 D1 数据库 ${name}，区域 ${location}，ID ${database.uuid}`);
} else {
  console.log(`D1 数据库 ${name} 已存在，ID ${database.uuid}`);
}

const file = 'wrangler.toml';
const before = readFileSync(file, 'utf8');
const after = before.replace(/database_id = "[^"]*"/, `database_id = "${database.uuid}"`);
if (after === before) {
  throw new Error('wrangler.toml 里没有 database_id，无法写入');
}
writeFileSync(file, after);
