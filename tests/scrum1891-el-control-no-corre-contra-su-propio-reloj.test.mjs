// tests/scrum1891-el-control-no-corre-contra-su-propio-reloj.test.mjs — SCRUM-1891
//
// El control positivo de `scripts/_arbol-quieto.mjs` crea un fichero viejo, hace la foto y crea y borra la sonda. Si las dos
// escrituras caen en el MISMO paso del reloj del sistema de ficheros, el `mtime` del directorio no cambia entre las dos
// fotos y, con `fs.watch` mudo, la sonda no se ve: «fs.watch MUDO» de scrum754 caía a ratos. El reloj de Windows va por
// defecto a pasos de 15,625 ms, y a 1 ms si algún programa lo pide: por eso dependía de la máquina y del momento.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { controlPositivoDeVigilancia } from '../scripts/_arbol-quieto.mjs';

const PASO_DE_WINDOWS = 15.625;
const watchMudo = () => ({ close() {} });
const espera = (ms) => new Promise((s) => setTimeout(s, ms));

/** Corre `f` viendo cada `mtime` a pasos de `paso` ms, como lo da un sistema de ficheros con ese reloj. */
async function conRelojAPasos(paso, f) {
  const real = fs.statSync;
  fs.statSync = (...a) => {
    const s = real(...a);
    if (s) s.mtimeMs = Math.floor(s.mtimeMs / paso) * paso;
    return s;
  };
  try { return await f(); } finally { fs.statSync = real; }
}

const conRaiz = async (f) => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'scrum1891-'));
  fs.mkdirSync(path.join(raiz, 'tests'));
  try { return await f(raiz); } finally { fs.rmSync(raiz, { recursive: true, force: true }); }
};

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'scripts/_arbol-quieto.mjs',
    de: '    await new Promise((s) => setTimeout(s, MARGEN_MS)); // SCRUM-1891',
    a: '    // SCRUM-1891',
    cae: 'SCRUM-1891 · con `fs.watch` mudo y el reloj de Windows, el control positivo ve su sonda SIEMPRE',
  },
];

test('SCRUM-1891 · CONTROL: con el reloj a pasos, dos escrituras seguidas dejan el MISMO mtime en el directorio', async () => {
  const iguales = await conRelojAPasos(PASO_DE_WINDOWS, async () => {
    let n = 0;
    for (let i = 0; i < 20; i++) {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scrum1891-'));
      try {
        fs.writeFileSync(path.join(dir, 'uno'), 'x');
        const antes = fs.statSync(dir).mtimeMs;
        fs.writeFileSync(path.join(dir, 'dos'), 'x');
        if (fs.statSync(dir).mtimeMs === antes) n++;
      } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    }
    return n;
  });
  assert.ok(iguales > 0, '🔴 el reloj a pasos no reproduce la coincidencia: el caso de abajo pasaría sin mirar nada.');
});

test('SCRUM-1891 · con `fs.watch` mudo y el reloj de Windows, el control positivo ve su sonda SIEMPRE', async () => {
  const PASADAS = 12;
  const r = await conRelojAPasos(PASO_DE_WINDOWS, async () => {
    const en = [];
    for (let i = 0; i < PASADAS; i++) {
      en.push(conRaiz((raiz) => controlPositivoDeVigilancia(raiz, ['tests'], watchMudo)));
      await espera(7); // para que no empiecen todas en el mismo punto del paso
    }
    return Promise.all(en);
  });
  const caidas = r.filter((x) => !x.ok);
  assert.equal(r.length, PASADAS);
  assert.equal(caidas.length, 0, `🔴 ${caidas.length} de ${PASADAS} pasadas no ven la sonda: ${caidas[0]?.motivo}`);
});
