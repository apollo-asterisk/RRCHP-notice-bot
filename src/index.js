// 1回だけ確認して終わる。定期実行は .github/workflows/check.yml が受け持つ
import { findNew } from './checker.js';
import { buildMessages } from './message.js';
import { fetchNews } from './site.js';
import { load, save, touchMonthly } from './store.js';
import { summarize } from './summary.js';
import { send } from './webhook.js';

async function main() {
    const webhook = process.env.DISCORD_WEBHOOK_URL?.trim();
    const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
    if (!webhook) throw new Error('DISCORD_WEBHOOK_URL が設定されていません。GitHubのSecretsに登録してください');

    const seen = await load();
    const news = await fetchNews();
    const { updates, next } = findNew(seen ?? {}, news);

    if (!seen) {
        console.log(`初回なので、今あるお知らせ${news.length}件を記録します`);
        await send(webhook, { content: `レスコン公式サイトのお知らせをここに送ります。準備できました。\n今の最新: ${news[0].title}` });
    } else {
        console.log(updates.length ? `新しいお知らせ${updates.length}件: ${updates.map((u) => u.title).join(' / ')}` : '新しいお知らせはありません');
        for (const u of updates) u.summary = await summarize(u, apiKey);
        for (const m of buildMessages(updates)) await send(webhook, m);
    }
    // 送れたあとに保存する。送信に失敗したら次の回にもう一度送る
    await save(next);
    await touchMonthly();
}

main().catch((e) => {
    console.error(`失敗しました: ${e.message}`);
    process.exitCode = 1;
});
