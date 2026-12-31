// レスコン公式サイト（WordPress）のAPIを読む
import { parse } from 'node-html-parser';

const API = 'https://www.rescue-robot-contest.org/contest/wp-json/wp/v2';
const LIGHT = 'id,link,title,date_gmt,modified_gmt';
const FULL = `${LIGHT},content`;
export const TYPES = ['posts', 'pages']; // posts = お知らせ記事, pages = 固定ページ

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(type, params) {
    const url = `${API}/${type}?${new URLSearchParams(params)}`;
    const res = await fetch(url, {
        headers: { 'User-Agent': 'RRCHP-notice-bot/1.0 (unofficial update notifier)' },
        signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) throw new Error(`公式サイトの応答が ${res.status} でした: ${url}`);
    const items = await res.json();
    if (!Array.isArray(items)) throw new Error(`想定外の応答でした: ${url}`);
    return { items: items.map(normalize), totalPages: Number(res.headers.get('x-wp-totalpages')) || 1 };
}

function normalize(raw) {
    const item = {
        id: raw.id,
        url: raw.link,
        title: parse(raw.title.rendered).text.replace(/\s+/g, ' ').trim() || '(無題)',
        date: raw.date_gmt,
        modified: raw.modified_gmt,
    };
    if (raw.content) item.text = htmlToText(raw.content.rendered);
    return item;
}

/** 新しい順に一覧を取る（本文なし）。orderby は 'modified' か 'date' */
export const fetchRecent = async (type, orderby, page = 1, perPage = 20) =>
    (await get(type, { per_page: perPage, page, orderby, order: 'desc', _fields: LIGHT })).items;

/** IDを指定して本文つきで取る */
export async function fetchByIds(type, ids) {
    const items = [];
    for (let i = 0; i < ids.length; i += 50) {
        const include = ids.slice(i, i + 50).join(',');
        items.push(...(await get(type, { include, per_page: 50, _fields: FULL })).items);
    }
    return items;
}

/** 全件を本文つきで取る。初回起動のときだけ使う */
export async function fetchAll(type) {
    const all = [];
    for (let page = 1, total = 1; page <= total; page++) {
        const res = await get(type, { per_page: 100, page, orderby: 'id', order: 'asc', _fields: FULL });
        all.push(...res.items);
        total = res.totalPages;
        await sleep(1000); // サイトに負荷をかけないように間をあける
    }
    return all;
}

const BLOCKS = new Set(('ADDRESS ARTICLE BLOCKQUOTE BR DD DIV DL DT FIGCAPTION FIGURE H1 H2 H3 H4 H5 H6 ' +
    'HR LI OL P PRE SECTION TABLE TR UL').split(' '));

function readableUrl(url) {
    try { return decodeURI(url); } catch { return url; }
}

/** 本文HTMLを、差分をとりやすい1行ごとのテキストにする。リンク先と画像の差し替えも拾う */
export function htmlToText(html) {
    const root = parse(html, { blockTextElements: { script: false, style: false, noscript: false, pre: true } });
    root.querySelectorAll('script, style, noscript, #ez-toc-container').forEach((el) => el.remove());

    let out = '';
    const walk = (node) => {
        if (node.nodeType === 3) { out += node.text.replace(/\s+/g, ' '); return; }
        const tag = node.tagName;
        if (tag === 'IMG') {
            const src = node.getAttribute('data-src') || node.getAttribute('src') || '';
            if (src && !src.startsWith('data:')) out += `[画像 ${readableUrl(src).split('?')[0].split('/').pop()}]`;
            return;
        }
        if (BLOCKS.has(tag)) out += '\n';
        node.childNodes.forEach(walk);
        const href = tag === 'A' ? node.getAttribute('href') : tag === 'IFRAME' ? node.getAttribute('src') : '';
        if (href && !href.startsWith('#')) out += ` <${readableUrl(href)}>`;
        if (tag === 'TD' || tag === 'TH') out += ' | ';
        if (BLOCKS.has(tag)) out += '\n';
    };
    walk(root);
    return out.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter((l) => l && !/^[|\s]+$/.test(l)).join('\n');
}
