// data/ にJSONで保存する。GitHub Actionsがこのファイルをコミットして次の回に引き継ぐ
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const DIR = path.resolve(import.meta.dirname, '../data');
const FILE = path.join(DIR, 'records.json');

export async function load() {
    try {
        return JSON.parse(await readFile(FILE, 'utf8'));
    } catch (e) {
        if (e.code === 'ENOENT') return null;
        throw e;
    }
}

export async function save(records) {
    await mkdir(DIR, { recursive: true });
    await writeFile(FILE, JSON.stringify(records, null, 1));
}

/** 公開リポジトリは60日動きがないと定期実行が止まるので、月に1回は中身が変わるようにする */
export async function touchMonthly() {
    await mkdir(DIR, { recursive: true });
    await writeFile(path.join(DIR, 'last-month.txt'), `${new Date().toISOString().slice(0, 7)}\n`);
}
