// レスコン公式サイトが配信しているRSS（お知らせの新着10件）を読む
import { XMLParser } from 'fast-xml-parser';

const FEED = 'https://www.rescue-robot-contest.org/contest/feed/';

export async function fetchNews(fetcher = fetch) {
    const res = await fetcher(FEED, {
        headers: { 'User-Agent': 'RRCHP-notice-bot/1.0 (unofficial update notifier)' },
        signal: AbortSignal.timeout(60_000),
    });
    if (res.status === 403) throw new Error('公式サイトがこの場所からのアクセスを断っています (403)');
    if (!res.ok) throw new Error(`公式サイトの応答が ${res.status} でした`);
    const news = parseFeed(await res.text());
    if (!news.length) throw new Error('RSSにお知らせが1件もありませんでした');
    return news;
}

export function parseFeed(xml) {
    const parser = new XMLParser({ isArray: (name) => name === 'item', parseTagValue: false, htmlEntities: true });
    const items = parser.parse(xml)?.rss?.channel?.item ?? [];
    return items.map((i) => ({
        id: String(i.guid?.['#text'] ?? i.guid ?? i.link),
        url: i.link,
        title: toText(i.title) || '(無題)',
        date: new Date(i.pubDate).toISOString(),
        text: toText(i['content:encoded'] || i.description),
    }));
}

function toText(html = '') {
    return String(html)
        .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
        .replace(/<(br|\/p|\/li|\/h\d|\/div|\/tr)\b[^>]*>/gi, '\n')
        .replace(/<[^>]+>/g, '')
        .replace(/&nbsp;|&#160;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
        .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n)).replace(/&amp;/g, '&')
        .split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
}
