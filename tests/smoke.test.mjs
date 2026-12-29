import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

const BOOK_IDS = ['cet4', 'cet6', 'ielts', 'kaoyan', 'peppa'];
const BOOKS = (() => {
  const win = {};
  for (const id of BOOK_IDS) runInNewContext(read(`data/${id}.js`), { window: win });
  return win.__BOOKS || {};
})();

test('五本词库齐全且元信息完整', () => {
  assert.deepEqual(Object.keys(BOOKS).sort(), [...BOOK_IDS].sort());
  for (const id of BOOK_IDS) {
    const b = BOOKS[id];
    assert.equal(b.id, id);
    for (const k of ['name', 'en', 'desc']) assert.ok(typeof b[k] === 'string' && b[k].trim(), `${id}.${k}`);
  }
});

test('总词量不少于 12000', () => {
  const total = BOOK_IDS.reduce((a, id) => a + BOOKS[id].words.length, 0);
  assert.ok(total >= 12000, `total=${total}`);
});

test('每本词库至少 1000 词', () => {
  for (const id of BOOK_IDS) assert.ok(BOOKS[id].words.length >= 1000, `${id}=${BOOKS[id].words.length}`);
});

test('词条结构统一：[单词, 释义, 音标]', () => {
  for (const id of BOOK_IDS) {
    for (const row of BOOKS[id].words) {
      assert.ok(Array.isArray(row) && row.length >= 3, `${id}:${row}`);
      assert.ok(typeof row[0] === 'string' && row[0].trim(), `${id}:${row}`);
      assert.ok(typeof row[1] === 'string' && row[1].trim(), `${id}:${row}`);
      assert.equal(typeof row[2], 'string', `${id}:${row}`);  // 短语可能没有音标，但字段须存在
    }
  }
});

test('同一本词库内无重复单词（大小写不敏感）', () => {
  for (const id of BOOK_IDS) {
    const seen = new Set();
    for (const [w] of BOOKS[id].words) {
      const key = w.trim().toLowerCase();
      assert.equal(seen.has(key), false, `${id} 重复：${w}`);
      seen.add(key);
    }
  }
});

test('词条不含 HTML 标签（避免静态页注入）', () => {
  const bad = /<\s*\/?\s*(script|img|iframe|style|svg|a|div|p)\b/i;
  for (const id of BOOK_IDS) {
    for (const row of BOOKS[id].words) {
      assert.equal(bad.test(row.join(' ')), false, `${id}:${row[0]}`);
    }
  }
});

test('单词仅含合法拉丁字符与常见连字符/空格', () => {
  const ok = /^[A-Za-z][A-Za-z\s'’\-.]*$/;
  for (const id of BOOK_IDS) {
    for (const [w] of BOOKS[id].words) assert.ok(ok.test(w.trim()), `${id}:${w}`);
  }
});

test('首屏 HTML 含视口与标题，无外链脚本', () => {
  const h = read('index.html');
  assert.match(h, /<!doctype html>/i);
  assert.match(h, /name="viewport"/);
  assert.match(h, /<title>[^<]+<\/title>/);
  assert.equal(/<script[^>]+src=["']https?:\/\//i.test(h), false);
});

test('首页引用的本地脚本与样式均存在', () => {
  const h = read('index.html');
  const srcs = [...h.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1])
    .concat([...h.matchAll(/<link[^>]+href=["']([^"']+\.css)["']/gi)].map((m) => m[1]));
  assert.ok(srcs.length >= 2);
  for (const s of srcs) {
    if (/^https?:\/\//.test(s)) continue;
    if (s === 'config.js') continue;  // 可选云同步配置，由 .gitignore 忽略；缺失时应用保持纯本地模式
    assert.ok(existsSync(join(ROOT, s)), `缺失本地资源：${s}`);
  }
});

test('云同步示例不含密钥，config.js 被忽略', () => {
  const cfg = read('config.example.js');
  assert.match(cfg, /supabaseUrl:\s*""\s*,/);
  assert.match(cfg, /supabaseAnonKey:\s*""\s*,/);
  assert.equal(/gh[pousr]_|github_pat_|eyJ[A-Za-z0-9_-]{20,}/.test(cfg), false);
  assert.match(read('.gitignore'), /config\.js/);
});

test('云同步与静态服务脚本语法合法', () => {
  assert.doesNotThrow(() => new Function(read('js/cloud.js')));
  for (const f of ['js/cloud.js', 'scripts/serve.mjs', 'scripts/gen-config.mjs', 'scripts/build-books.mjs']) {
    assert.doesNotThrow(() => execFileSync(process.execPath, ['--check', join(ROOT, f)]), f);
  }
});

test('文档与安全策略齐备', () => {
  for (const f of ['README.md', 'LICENSE', 'SECURITY.md', 'guide.html']) {
    assert.ok(existsSync(join(ROOT, f)), f);
  }
  assert.match(read('SECURITY.md'), /报告漏洞/);
  assert.match(read('SECURITY.md'), /行级安全|RLS/);
});
