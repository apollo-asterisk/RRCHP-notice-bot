/**
 * 前回までに見たお知らせ（id → 公開日）と比べて、新しいものを古い順に返す。
 * 記事が消されると、押し出されていた古い記事がRSSに戻ってくるので、記録より古いものは知らせない
 */
export function findNew(seen, news) {
    const oldest = Object.values(seen).sort()[0] ?? '';
    return {
        updates: news.filter((n) => !(n.id in seen) && n.date > oldest).sort((a, b) => a.date.localeCompare(b.date)),
        next: { ...seen, ...Object.fromEntries(news.map((n) => [n.id, n.date])) },
    };
}
