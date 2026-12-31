// どのお知らせまで見たかをJSONで保存する。場所は src/local.js が決める
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const FILE = path.join(process.env.RRCHP_DATA_DIR, 'records.json');

export async function load() {
    try {
        return JSON.parse(await readFile(FILE, 'utf8'));
    } catch (e) {
        if (e.code === 'ENOENT') return null;
        throw e;
    }
}

export const save = (records) => writeFile(FILE, JSON.stringify(records, null, 1));
