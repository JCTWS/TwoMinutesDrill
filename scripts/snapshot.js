// Gera um HTML único com dados de hoje e logos embutidos (bom para testar no celular sem servidor).
import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { compute } from '../src/model.js';
const d = await compute();
const data = { status: d.status, playoffs: d.playoffs, upcoming: d.upcoming, leaders: d.leaders };
const dir = new URL('../public/logos/', import.meta.url);
const logos = {};
for (const f of await readdir(dir)) if (f.endsWith('.webp'))
  logos[f.slice(0, -5)] = 'data:image/webp;base64,' + (await readFile(new URL(f, dir))).toString('base64');
let html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
const A = "const api = p => fetch('/api/'+p).then(r=>r.json());";
const B = "const logoSrc=t=>'/logos/'+(t==='ARI'?'AZ':t)+'.webp';";
if (!html.includes(A) || !html.includes(B)) throw new Error('âncoras do index.html mudaram');
html = html.replace(A, `const DATA=${JSON.stringify(data)};\nconst api = p => Promise.resolve(DATA[p]);`)
           .replace(B, `const LOGOS=${JSON.stringify(logos)};const logoSrc=t=>LOGOS[t==='ARI'?'AZ':t];`);
const out = process.argv[2] ?? 'snapshot.html';
await mkdir(dirname(out), { recursive: true });
await writeFile(out, html);
console.log('snapshot gerado');
