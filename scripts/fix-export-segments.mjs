// 静态导出后补一份「点号写法」的分段预取文件：node scripts/fix-export-segments.mjs（npm run build 后自动执行）
//
// Next 16 的客户端预取子页面时请求的是 /lock/__next.lock.__PAGE__.txt，
// 但静态导出写出来的是 /lock/__next.lock/__PAGE__.txt（目录写法），纯静态托管上会 404，
// 预取落空，点导航时还得现取整页数据。这里把目录里的文件按点号写法各复制一份，原文件不动。
import { copyFile, readdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = resolve(fileURLToPath(import.meta.url), '../../out');

/** 把 __next.xxx/ 目录下的所有文件，平铺成 __next.xxx.<子路径用点连接> */
async function flatten(dir, prefix, target) {
  let count = 0;
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) count += await flatten(full, `${prefix}.${entry.name}`, target);
    else if (entry.isFile()) { await copyFile(full, join(target, `${prefix}.${entry.name}`)); count += 1; }
  }
  return count;
}

async function walk(dir) {
  let count = 0;
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === '_next') continue;
    const full = join(dir, entry.name);
    if (entry.name.startsWith('__next.')) count += await flatten(full, entry.name, dir);
    else count += await walk(full);
  }
  return count;
}

try {
  await stat(out);
} catch {
  console.log('fix-export-segments: 没有 out/，跳过');
  process.exit(0);
}
console.log(`fix-export-segments: 补了 ${await walk(out)} 个分段预取文件`);
