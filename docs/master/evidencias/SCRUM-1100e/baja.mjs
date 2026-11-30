// SCRUM-1100e · baja.mjs <carpeta FUERA del árbol> <id de job>… — baja logs de jobs (solo lectura; nunca relanza nada).
// Un log que ya está no se vuelve a bajar. Declara bytes: un log de 215 bytes es un job vivo, no un verde.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';
const ej = promisify(execFile);
const [dir, ...ids] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });
const cola = [...ids];
const tam = [];
let mal = 0;
async function obrero() {
  while (cola.length) {
    const id = cola.shift();
    const p = path.join(dir, `${id}.log`);
    if (!fs.existsSync(p)) {
      for (let i = 1; ; i++) {
        try {
          const { stdout } = await ej('gh', ['api', '--allow-escape-sequences', `repos/lwislg99/cobroflash-backend/actions/jobs/${id}/logs`], { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024 });
          fs.writeFileSync(p, stdout); break;
        } catch (e) { if (i >= 3) { console.log('NO BAJA', id, String(e.message).slice(0, 160)); mal++; break; } await new Promise((r) => setTimeout(r, 1500 * i)); }
      }
    }
    if (fs.existsSync(p)) tam.push(fs.statSync(p).size);
  }
}
await Promise.all(Array.from({ length: 6 }, obrero));
tam.sort((a, b) => a - b);
console.log(`pedidos ${ids.length} · en disco ${tam.length} · sin bajar ${mal} · bytes min ${tam[0]} · mediana ${tam[tam.length >> 1]} · max ${tam.at(-1)}`);
