// 1回だけ確認して終わる。定期実行は .github/workflows/check.yml が受け持つ
import { check, createBaseline } from './checker.js';
import { buildMessages } from './message.js';
import { load, save, touchMonthly } from './store.js';
import { summarize } from './summary.js';
import { send } from './webhook.js';

const webhook = process.env.DISCORD_WEBHOOK_URL?.trim();
const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
if (!webhook) throw new Error('DISCORD_WEBHOOK_URL が設定されていません（READMEの手順2と3）');

const records = await load();
if (!records) {
    console.log('初回なので、今のサイトの内容を記録します');
    const baseline = await createBaseline();
    await send(webhook, { content: 'レスコン公式サイトの更新をここにお知らせします。準備できました。' });
    await save(baseline);
} else {
    const { updates, next, changed } = await check(records);
    console.log(updates.length ? `${updates.length}件の更新: ${updates.map((u) => u.title).join(' / ')}` : '更新なし');
    for (const u of updates.slice(0, 15)) u.summary = await summarize(u, apiKey);
    for (const m of buildMessages(updates)) await send(webhook, m);
    // 送れたあとに保存する。送信に失敗したら次の回にもう一度送る
    if (changed) await save(next);
}
await touchMonthly();
