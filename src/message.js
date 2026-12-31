// Discordに送るメッセージを組み立てる
const SITE = 'https://www.rescue-robot-contest.org/';
const DIFF_LIMIT = 900;
const MAX_UPDATES = 15;
const PER_MESSAGE = 3; // 1メッセージ合計6000字の制限に収める

const cut = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const time = (gmt, style = 'f') => `<t:${Math.floor(Date.parse(`${gmt}Z`) / 1000)}:${style}>`;

function diffBlock(diff) {
    const lines = diff.replaceAll('```', "'''").replaceAll(`<${SITE}`, '</').split('\n').map((l) => cut(l, 200));
    let body = '';
    let used = 0;
    for (const line of lines) {
        if (body.length + line.length + 1 > DIFF_LIMIT) break;
        body += `${line}\n`;
        used++;
    }
    const rest = lines.length - used;
    return `\`\`\`diff\n${body}\`\`\`${rest ? `\nほか${rest}行の変更があります` : ''}`;
}

function toEmbed(u) {
    const kind = u.type === 'posts' ? 'お知らせ' : 'ページ';
    const parts = [];
    if (u.oldTitle) parts.push(`旧タイトル: ${cut(u.oldTitle, 200)}`);
    if (u.summary) parts.push(cut(u.summary, 400));
    if (u.isNew) { if (!u.summary) parts.push(cut(u.text, 300)); }
    else if (u.diff) parts.push(diffBlock(u.diff));
    parts.push(time(u.isNew ? u.date : u.modified));
    return {
        color: u.isNew ? 0xd9480f : 0x6e4c19,
        author: { name: `${kind}が${u.isNew ? '公開' : '更新'}されました` },
        title: cut(u.title, 250),
        url: u.url,
        description: parts.filter(Boolean).join('\n'),
        footer: { text: `レスコン公式サイト更新お知らせbot（非公式）${u.summary ? ' / 要約: Claude' : ''}` },
    };
}

export function buildMessages(updates) {
    const embeds = updates.slice(0, MAX_UPDATES).map(toEmbed);
    const messages = [];
    for (let i = 0; i < embeds.length; i += PER_MESSAGE) messages.push({ embeds: embeds.slice(i, i + PER_MESSAGE) });
    const rest = updates.length - embeds.length;
    if (rest > 0) messages.push({ content: `ほかにも${rest}件の更新があります。 <${SITE}>` });
    return messages;
}
