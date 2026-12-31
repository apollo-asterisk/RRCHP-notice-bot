// Discordのウェブフックに送る
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function send(url, message, fetcher = fetch) {
    for (let attempt = 1; ; attempt++) {
        const res = await fetcher(url, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ ...message, allowed_mentions: { parse: [] } }),
            signal: AbortSignal.timeout(30_000),
        });
        if (res.ok) return;
        if (attempt < 4 && (res.status === 429 || res.status >= 500)) {
            await sleep((Number(res.headers.get('retry-after')) || 2) * 1000);
            continue;
        }
        throw new Error(`Discordに送れませんでした (${res.status})。ウェブフックのURLを確認してください`);
    }
}
