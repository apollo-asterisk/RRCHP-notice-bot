// 前回の記録と比べて、更新された記事・ページを見つける
import { diffLines } from 'diff';
import * as site from './site.js';

const PER_PAGE = 20;
const MAX_LIST_PAGES = 10;

/** 初回用。今の状態を全部記録する（通知はしない） */
export async function createBaseline(api = site) {
    const records = {};
    for (const type of site.TYPES) {
        records[type] = {};
        for (const item of await api.fetchAll(type)) records[type][item.id] = toRecord(item);
    }
    return records;
}

/**
 * 更新を探す。recordsは書き換えず、新しい記録を next で返す
 * @returns {Promise<{updates: object[], next: object, changed: boolean}>}
 */
export async function check(records, api = site) {
    const next = {};
    const updates = [];
    let changed = false;

    for (const type of site.TYPES) {
        next[type] = { ...records[type] };
        const ids = await findChangedIds(type, records[type], api);
        if (!ids.length) continue;

        for (const item of await api.fetchByIds(type, ids)) {
            const old = records[type][item.id];
            next[type][item.id] = toRecord(item);
            changed = true;
            // 保存し直しただけで、見える中身が同じなら知らせない
            if (old && old.text === item.text && old.title === item.title) continue;
            updates.push({
                ...item,
                type,
                isNew: !old,
                oldTitle: old && old.title !== item.title ? old.title : null,
                diff: old ? makeDiff(old.text, item.text) : null,
            });
        }
    }
    updates.sort((a, b) => a.modified.localeCompare(b.modified));
    return { updates, next, changed };
}

async function findChangedIds(type, known, api) {
    const ids = new Set();
    // 予約投稿は公開時に更新日時が変わらないことがあるので、公開日順でも見る
    for (const orderby of ['modified', 'date']) {
        for (let page = 1; page <= MAX_LIST_PAGES; page++) {
            const items = await api.fetchRecent(type, orderby, page, PER_PAGE);
            const hits = items.filter((i) => known[i.id]?.modified !== i.modified);
            hits.forEach((i) => ids.add(i.id));
            // 1ページ丸ごと更新されていたら、続きにもあるかもしれない
            if (items.length < PER_PAGE || hits.length < items.length) break;
        }
    }
    return [...ids];
}

const toRecord = ({ title, modified, text }) => ({ title, modified, text });

export function makeDiff(before, after) {
    const out = [];
    let removed = [];
    const flush = () => { out.push(...removed.map((l) => `- ${l}`)); removed = []; };
    for (const part of diffLines(`${before}\n`, `${after}\n`)) {
        const lines = part.value.split('\n').filter(Boolean);
        if (part.removed) { flush(); removed = lines; continue; }
        if (!part.added) { flush(); continue; }
        // 行数が同じなら書き換えとみなし、長い行は変わったところの手前から見せる
        const paired = removed.length === lines.length;
        const pairs = lines.map((l, i) => (paired ? trimSame(removed[i], l) : [removed[i], l]));
        out.push(...(paired ? pairs.map((p) => p[0]) : removed).map((l) => `- ${l}`));
        out.push(...pairs.map((p) => `+ ${p[1]}`));
        removed = [];
    }
    flush();
    return out.join('\n');
}

function trimSame(a, b) {
    let same = 0;
    while (same < a.length && a[same] === b[same]) same++;
    const start = same - 40;
    return start < 60 ? [a, b] : [`…${a.slice(start)}`, `…${b.slice(start)}`];
}
