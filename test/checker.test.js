import test from 'node:test';
import assert from 'node:assert/strict';
import { findNew } from '../src/checker.js';
import { buildMessages } from '../src/message.js';
import { fetchNews, parseFeed } from '../src/site.js';
import { summarize } from '../src/summary.js';
import { send } from '../src/webhook.js';

const n = (id, date) => ({ id, date, title: id, text: 'x', url: 'https://example.com' });

test('新しいお知らせだけを古い順に返す', () => {
    const { updates, next } = findNew({ a: '2026-02' }, [n('c', '2026-04'), n('b', '2026-03'), n('a', '2026-02')]);
    assert.deepEqual(updates.map((u) => u.id), ['b', 'c']);
    assert.equal(findNew(next, [n('c', '2026-04')]).updates.length, 0);
});

test('RSSに戻ってきた古い記事は知らせない', () => {
    assert.equal(findNew({ a: '2026-02' }, [n('old', '2026-01')]).updates.length, 0);
});

test('RSSを読める（1件だけでも、記号入りでも）', () => {
    const xml = '<rss><channel><item><title>規定 A&amp;B &#8211; 更新</title><link>https://e.com/1</link><guid isPermaLink="false">g1</guid>'
        + '<pubDate>Wed, 30 Dec 2026 03:39:11 +0000</pubDate><content:encoded><![CDATA[<p>一行目<br />二行目</p>]]></content:encoded></item></channel></rss>';
    assert.deepEqual(parseFeed(xml), [{ id: 'g1', url: 'https://e.com/1', title: '規定 A&B – 更新', date: '2026-12-30T03:39:11.000Z', text: '一行目\n二行目' }]);
});

test('断られたときと空のときは失敗にする', async () => {
    await assert.rejects(fetchNews(async () => new Response('', { status: 403 })), /403/);
    await assert.rejects(fetchNews(async () => new Response('<rss><channel></channel></rss>')), /1件も/);
});

test('Discordの制限に収まる', () => {
    const long = Array.from({ length: 10 }, () => ({ ...n('あ'.repeat(400), '2026-01-01T00:00:00Z'), text: 'い'.repeat(3000) }));
    for (const m of buildMessages(long)) assert.ok(JSON.stringify(m.embeds).length <= 6000);
});

test('要約はキーがなければ使わず、失敗してもお知らせを止めない', async () => {
    const u = { title: 't', text: 'あ'.repeat(300) };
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
