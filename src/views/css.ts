export const css = `
:root {
  color-scheme: light;
  --ink: #1d2420;
  --muted: #667068;
  --line: #e3e6e1;
  --paper: #f4f6f3;
  --card: #ffffff;
  --nav: #1a2b24;
  --nav-muted: #b7c7be;
  --accent: #0d6a4f;
  --accent-soft: #e5f4ee;
  --danger: #9d2c2c;
  --danger-soft: #fdeeee;
  --warn: #8a5a12;
  --warn-soft: #fff5e6;
  --ok-soft: #e7f6ef;
  --shadow: 0 1px 2px rgba(29, 36, 32, 0.04);
  font-family: "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", sans-serif;
}
* { box-sizing: border-box; }
body { margin: 0; color: var(--ink); background: var(--paper); }
a { color: var(--accent); }
button, input, select, textarea { font: inherit; color: inherit; }
.shell { min-height: 100vh; display: grid; grid-template-columns: 232px 1fr; }
.nav { background: var(--nav); color: white; padding: 22px 16px; display: flex; flex-direction: column; gap: 18px; }
.brand { display: grid; gap: 4px; padding: 0 8px; }
.brand strong { font-size: 18px; letter-spacing: 0.01em; }
.brand span { color: var(--nav-muted); font-size: 13px; line-height: 1.4; }
.nav a, .nav button.link {
  display: block; width: 100%; text-align: left; color: white; text-decoration: none;
  background: transparent; border: 0; border-radius: 8px; padding: 9px 10px; cursor: pointer;
}
.nav a[aria-current="page"] { background: rgba(255,255,255,0.12); }
.nav form { margin-top: auto; }
.main { padding: 28px 32px 48px; max-width: 1080px; }
.page-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; margin-bottom: 18px; }
h1 { font-size: 26px; line-height: 1.2; margin: 0; font-weight: 650; }
h2 { font-size: 18px; margin: 0 0 12px; }
p { line-height: 1.6; }
.muted { color: var(--muted); }
.small { font-size: 13px; }
.stack { display: grid; gap: 16px; }
.cards { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.card, .panel { background: var(--card); border: 1px solid var(--line); border-radius: 12px; box-shadow: var(--shadow); }
.card { padding: 16px; display: grid; gap: 6px; }
.card b { font-size: 28px; line-height: 1; }
.panel { padding: 18px; }
.banner { border-radius: 10px; padding: 12px 14px; line-height: 1.5; }
.banner.ok { background: var(--ok-soft); color: #0d5b40; }
.banner.error { background: var(--danger-soft); color: var(--danger); }
.banner.warn { background: var(--warn-soft); color: var(--warn); }
.banner ul { margin: 8px 0 0; padding-left: 18px; }
.row-actions, .buttons { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
table { width: 100%; border-collapse: collapse; }
th, td { text-align: left; padding: 10px 8px; border-bottom: 1px solid var(--line); vertical-align: top; }
th { font-size: 13px; color: var(--muted); font-weight: 600; }
.table-wrap { overflow-x: auto; }
.table-wrap table { min-width: 720px; }
.table-wrap th, .table-wrap td { white-space: nowrap; }
table.logs { min-width: 880px; }
.table-wrap td.wrap { white-space: normal; min-width: 180px; }
.pill { display: inline-block; border-radius: 999px; padding: 2px 8px; font-size: 12px; }
.pill.ok { background: var(--ok-soft); color: #0d5b40; }
.pill.off { background: #eef0ee; color: #5c665f; }
.pill.bad { background: var(--danger-soft); color: var(--danger); }
label { display: grid; gap: 6px; font-size: 14px; }
.fields { display: grid; gap: 14px; max-width: 560px; }
input[type="text"], input[type="password"], input[type="url"], input[type="number"], input[type="date"], select, textarea {
  width: 100%; border: 1px solid #d5dbd6; border-radius: 8px; background: white; padding: 8px 10px; min-height: 38px;
}
textarea { min-height: 88px; resize: vertical; }
textarea.code { min-height: 180px; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13px; line-height: 1.5; }
input:focus, select:focus, textarea:focus { outline: 2px solid var(--accent); border-color: var(--accent); }
.check { display: flex; align-items: center; gap: 8px; }
.check input { width: auto; min-height: 0; }
button, .button {
  display: inline-flex; align-items: center; justify-content: center; min-height: 36px; padding: 0 14px;
  border-radius: 8px; border: 1px solid transparent; background: var(--accent); color: white;
  text-decoration: none; cursor: pointer;
}
.button.secondary, button.secondary { background: white; color: var(--ink); border-color: #d5dbd6; }
.button.danger, button.danger { background: white; color: var(--danger); border-color: #efc4c4; }
.filters { display: flex; flex-wrap: wrap; gap: 10px; align-items: end; }
.filters label { min-width: 160px; }
.login-wrap { min-height: 100vh; display: grid; place-items: center; padding: 24px; }
.login { width: min(420px, 100%); display: grid; gap: 16px; }
.hint { margin: 0; }
.channels { display: grid; gap: 8px; }
.pager { display: flex; gap: 12px; align-items: center; }
[hidden] { display: none !important; }
fieldset.channel-fields { border: 0; margin: 0; padding: 0; min-inline-size: 0; }
form[data-type=bark] [data-for]:not([data-for=bark]),
form[data-type=telegram] [data-for]:not([data-for=telegram]),
form[data-type=chanify] [data-for]:not([data-for=chanify]),
form[data-type=gotify] [data-for]:not([data-for=gotify]) { display: none; }
.doc h2 { margin-top: 8px; }
.doc pre, .doc .code { white-space: pre-wrap; word-break: break-word; }
.split { display: flex; justify-content: space-between; gap: 12px; align-items: center; margin-bottom: 8px; }
@media (max-width: 860px) {
  .shell { display: block; }
  .nav { gap: 10px; }
  .nav nav { display: flex; gap: 4px; overflow: auto; }
  .nav a { white-space: nowrap; }
  .nav form { margin-top: 0; }
  .main { padding: 18px 14px 36px; }
  .cards { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .page-head { align-items: stretch; flex-direction: column; }
}
`;
