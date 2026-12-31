// 1回だけ確認して終わる。30分おきに動かすのはWindowsのタスク スケジューラ（setup.cmd で登録）
import { findNew } from './checker.js';
import { buildMessages } from './message.js';
import { fetchNews } from './site.js';
import { load, save } from './store.js';
import { send } from './webhook.js';

async function main() {
    const webhook = process.env.DISCORD_WEBHOOK_URL?.trim();
    if (!webhook) throw new Error('DiscordのURLが登録されていません。setup.cmd を開いてください');

    const news = await fetchNews();
    const seen = await load();
    const { updates, next } = findNew(seen ?? {}, news);

    if (!seen) {
        console.log(`初回なので、今あるお知らせ${news.length}件を記録します`);
        await send(webhook, { content: `レスコン公式サイトのお知らせをここに送ります。準備できました。\n今の最新: ${news[0].title}` });
    } else {
        console.log(updates.length ? `新しいお知らせ${updates.length}件: ${updates.map((u) => u.title).join(' / ')}` : '新しいお知らせはありません');
        for (const m of buildMessages(updates)) await send(webhook, m);
    }
    // 送れたあとに保存する。送信に失敗したら次の回にもう一度送る
    await save(next);
}

main().catch((e) => {
    console.error(`失敗しました: ${e.message}`);
    process.exitCode = 1;
});
