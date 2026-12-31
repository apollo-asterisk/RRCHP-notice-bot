// PCで動かすときの入口。設定・記録・ログは、OneDriveやGitに入らない場所に置く
import { appendFileSync, existsSync, mkdirSync, renameSync, statSync } from 'node:fs';
import path from 'node:path';

const dir = path.join(process.env.LOCALAPPDATA, 'RRCHP-notice-bot');
mkdirSync(dir, { recursive: true });
process.env.RRCHP_DATA_DIR = dir;

const logFile = path.join(dir, 'log.txt');
if (existsSync(logFile) && statSync(logFile).size > 500_000) renameSync(logFile, path.join(dir, 'log-old.txt'));
for (const name of ['log', 'warn', 'error']) {
    const print = console[name].bind(console);
    console[name] = (...args) => {
        print(...args);
        appendFileSync(logFile, `${new Date().toLocaleString('ja-JP')} ${args.join(' ')}\n`);
    };
}

const envFile = path.join(dir, 'settings.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);
await import('./index.js');
