// Discordに送るメッセージを組み立てる
const PER_MESSAGE = 5; // 1メッセージ合計6000字の制限に収める

const cut = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

const toEmbed = (n) => ({
    color: 0xd9480f,
    author: { name: '公式サイトに新しいお知らせが出ました' },
    title: cut(n.title, 250),
    url: n.url,
    description: `${cut(n.summary || n.text, 500)}\n<t:${Math.floor(Date.parse(n.date) / 1000)}:f>`.trim(),
    footer: { text: `レスコン公式サイト更新お知らせbot（非公式）${n.summary ? ' / 要約: Claude' : ''}` },
});

export function buildMessages(news) {
    const messages = [];
    for (let i = 0; i < news.length; i += PER_MESSAGE) messages.push({ embeds: news.slice(i, i + PER_MESSAGE).map(toEmbed) });
    return messages;
}
