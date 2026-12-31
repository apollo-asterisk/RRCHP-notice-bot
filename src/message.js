// Discordに送るカードを組み立てる
const SITE = 'https://www.rescue-robot-contest.org/';
const COLOR = 0xd9480f; // 左の線の色
const NAME = '[非公式]レスコンHP更新お知らせbot';
const FOOTER = 'Developed by apollo-asterisk';
const PER_CARD = 10;

const cut = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** 概要の1件分 */
const outline = (n) => `・${cut((n.text || n.title).replace(/\s+/g, ' '), 200)}`;

function codeBlock(news) {
    let body = '';
    let used = 0;
    for (const n of news) {
        const lines = `${outline(n).replaceAll('```', "'''")}\n`;
        if (body.length + lines.length > 950) break; // 1項目は1024字まで
        body += lines;
        used++;
    }
    const rest = news.length - used;
    return `\`\`\`\n${body}${rest ? `ほか${rest}件\n` : ''}\`\`\``;
}

function toCard(news) {
    const links = news.map((n) => `[${cut(n.title, 100).replace(/[[\]]/g, ' ')}](${n.url})`);
    const where = news.length === 1
        ? `詳しくは[こちら](${news[0].url})から確認できます。`
        : links.map((l) => `・${l}`).join('\n');
    return {
        color: COLOR,
        author: { name: NAME, url: SITE },
        title: 'HP更新確認',
        description: `[公式HP](${SITE})が更新されています。\n\n${where}`,
        fields: [{ name: '更新概要', value: codeBlock(news) }],
        footer: { text: FOOTER },
        timestamp: news.at(-1).date, // いちばん新しいお知らせの公開日時
    };
}

export function buildMessages(news) {
    const messages = [];
    for (let i = 0; i < news.length; i += PER_CARD) messages.push({ embeds: [toCard(news.slice(i, i + PER_CARD))] });
    return messages;
}
