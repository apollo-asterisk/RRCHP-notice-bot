import test from 'node:test';
import assert from 'node:assert/strict';
import { check, makeDiff } from '../src/checker.js';
import { htmlToText } from '../src/site.js';
import { buildMessages } from '../src/message.js';
import { summarize } from '../src/summary.js';
import { send } from '../src/webhook.js';

const item = (id, modified, text, title = `t${id}`) =>
    ({ id, modified, date: modified, text, title, url: `https://example.com/${id}` });

const fake = (pages, posts = []) => {
    const db = { pages, posts };
    return {
        fetchRecent: async (type, by, page, n) => [...db[type]]
            .sort((a, b) => b[by].localeCompare(a[by])).slice((page - 1) * n, page * n),
        fetchByIds: async (type, ids) => db[type].filter((i) => ids.includes(i.id)),
    };
};
const T1 = '2026-01-01T00:00:00';
const T2 = '2026-02-01T00:00:00';
const rec = (items) => ({ posts: {}, pages: Object.fromEntries(items.map((i) => [i.id, i])) });

test('変化がなければ何もしない', async () => {
    const r = await check(rec([item(1, T1, 'a')]), fake([item(1, T1, 'a')]));
    assert.deepEqual([r.updates.length, r.changed], [0, false]);
});

test('更新は差分つきで見つかり、次の回には出ない', async () => {
    const api = fake([item(1, T2, 'a\nc')]);
    const r = await check(rec([item(1, T1, 'a\nb')]), api);
    assert.equal(r.updates[0].diff, '- b\n+ c');
    assert.equal((await check(r.next, api)).updates.length, 0);
});

test('保存し直しただけなら知らせない', async () => {
    const r = await check(rec([item(1, T1, 'a')]), fake([item(1, T2, 'a')]));
    assert.deepEqual([r.updates.length, r.changed], [0, true]);
});

test('更新日時が古い予約投稿も見つかる', async () => {
    const known = Array.from({ length: 30 }, (_, i) => item(i + 1, T2, 'x'));
    const late = { ...item(99, T1, 'new'), date: '2026-03-01T00:00:00' };
    const r = await check(rec(known), fake([...known, late]));
    assert.deepEqual(r.updates.map((u) => [u.id, u.isNew]), [[99, true]]);
});

test('一度に大量に更新されても全部見つけ、Discordの制限に収まる', async () => {
    const known = Array.from({ length: 60 }, (_, i) => item(i + 1, T1, 'x'));
    const long = Array.from({ length: 100 }, (_, i) => `${i}`.padEnd(300, 'あ')).join('\n');
    const now = known.map((k, i) => (i < 45 ? { ...k, modified: T2, text: long, title: 'た'.repeat(400) } : k));
    const r = await check(rec(known), fake(now));
    assert.equal(r.updates.length, 45);
    r.updates.forEach((u) => { u.summary = '約'.repeat(500); });
    const messages = buildMessages(r.updates);
    assert.match(messages.at(-1).content, /30件/);
    for (const m of messages.slice(0, -1)) {
        const n = m.embeds
            .reduce((s, e) => s + e.title.length + e.description.length + e.author.name.length + e.footer.text.length, 0);
        assert.ok(n <= 6000, `${n}`);
    }
});

test('PDFのリンク先と画像も本文として残す', () => {
    const html = '<div id="ez-toc-container">目次</div><p>規定 <a href="https://e.com/v2.pdf">PDF</a></p><img src="/a/poster.jpg"><script>x</script>';
    assert.equal(htmlToText(html), '規定 PDF <https://e.com/v2.pdf>\n[画像 poster.jpg]');
});

test('長い段落は変わったところが見えるように切り出す', () => {
    const head = 'あ'.repeat(500);
    const [minus, plus] = makeDiff(`${head}締切1月`, `${head}締切2月`).split('\n');
    assert.ok(minus.endsWith('締切1月') && plus.endsWith('締切2月') && plus.length < 60);
    assert.equal(makeDiff('a\nb\nc', 'a\nc\nd'), '- b\n+ d');
});

test('要約はキーがなければ使わず、失敗してもお知らせを止めない', async () => {
    const u = { title: 't', diff: '+ a'.repeat(100) };
    const reply = { content: [{ type: 'thinking', thinking: 'x' }, { type: 'text', text: '・変更' }] };
    assert.equal(await summarize(u, '', () => assert.fail()), null);
    assert.equal(await summarize(u, 'k', async () => new Response('no', { status: 401 })), null);
    assert.equal(await summarize(u, 'k', async () => Response.json(reply)), '・変更');
});

test('Discordに待つよう言われたら送り直し、URLが無効なら失敗にする', async () => {
    const replies = [new Response('', { status: 429, headers: { 'retry-after': '0.01' } }), new Response(null, { status: 204 })];
    await send('x', {}, async () => replies.shift());
    assert.equal(replies.length, 0);
    await assert.rejects(send('x', {}, async () => new Response('', { status: 404 })), /404/);
});
