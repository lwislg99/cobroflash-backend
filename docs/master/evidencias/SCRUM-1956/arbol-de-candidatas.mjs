import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const NPM = path.join(path.dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js');
for (const c of ['xlsx@0.18.5', 'unpdf@3.1.0', 'pdfjs-dist@6.5.438', 'mammoth@1.13.1', 'word-extractor@1.0.4', 'tesseract.js@7.0.0']) {
  const d = path.join(import.meta.dirname, c.replace(/[@/]/g, '_')); fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, 'package.json'), '{"name":"medida","version":"1.0.0","private":true}');
  try { execFileSync(process.execPath, [NPM, 'install', c, '--package-lock-only', '--ignore-scripts', '--omit=optional', '--no-audit', '--no-fund'], { cwd: d, stdio: 'pipe' }); } catch (e) { console.log(c, 'NO PUDE', String(e.stderr).slice(0, 200)); continue; }
  const pk = Object.entries(JSON.parse(fs.readFileSync(path.join(d, 'package-lock.json'))).packages).filter(([k, v]) => k && !v.optional);
  let t = 0, sin = 0; const av = {}; const lic = new Set(); let node = '';
  for (const [k, v] of pk) { const n = k.replace(/^.*node_modules\//, ''); (av[n] ??= []).push(v.version); lic.add(v.license ?? '¿?'); if (c.startsWith(n + '@')) node = v.engines?.node ?? '-';
    const m = await (await fetch(`https://registry.npmjs.org/${n.replace('/', '%2f')}/${v.version}`)).json(); if (m.dist?.unpackedSize) t += m.dist.unpackedSize; else sin++; }
  const r = await fetch('https://registry.npmjs.org/-/npm/v1/security/advisories/bulk', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(av) });
  const avisos = r.ok ? Object.entries(await r.json()).flatMap(([n, l]) => l.map((x) => `${n}: ${x.severity} · ${x.title} · afecta ${x.vulnerable_versions}`)) : [`NO PUDE MIRAR (${r.status})`];
  console.log(`${c} · ${pk.length} paquetes · ${(t / 1048576).toFixed(2)} MB${sin ? ` (${sin} sin tamaño declarado)` : ''} · licencias ${[...lic].join(', ')} · node ${node} · scripts de instalación: ${pk.filter(([, v]) => v.hasInstallScript).map(([k]) => k.replace(/^.*node_modules\//, '')).join(',') || 'ninguno'}`);
  console.log(avisos.length ? avisos.map((a) => '   AVISO ' + a).join('\n') : '   sin avisos');
}
const ctl = await (await fetch('https://registry.npmjs.org/-/npm/v1/security/advisories/bulk', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"lodash":["4.17.4"]}' })).json();
console.log('control (lodash 4.17.4 tiene avisos):', ctl.lodash?.length ?? 0);