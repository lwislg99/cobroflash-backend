// tests/scrum2022d-la-base-es-el-main-que-llevas-dentro.test.mjs — SCRUM-2022d
//
// El check de dependencias comparaba el PR con la PUNTA de `main`. Si `main` arreglaba un aviso entre la fusión
// que prepara GitHub y el job, el aviso arreglado salía como «nuevo» en un PR que no tocaba el lockfile: los dos
// rojos del 23 y 24-dic-2026. Aquí se monta ese caso con git de verdad; solo se finge la respuesta de `npm audit`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { examinar } from '../scripts/auditoria-dependencias.mjs';

/** Finge `npm audit`: un aviso por cada paquete «malo-…» del lockfile de la carpeta. */
const auditar = (dir) => {
  const lock = JSON.parse(fs.readFileSync(path.join(dir, 'package-lock.json'), 'utf8'));
  const vulnerabilities = {};
  for (const n of lock.deps.filter((d) => d.startsWith('malo-'))) {
    vulnerabilities[n] = { name: n, severity: 'high', isDirect: true, via: [{ source: n, name: n, title: `fallo en ${n}`, severity: 'high' }] };
  }
  return JSON.stringify({ auditReportVersion: 2, vulnerabilities, metadata: { vulnerabilities: {}, dependencies: { prod: 231 } } });
};

/** Un repo con `tronco` (hace de main) y una rama `pr`; `cuerpo` recibe las órdenes para moverlos. */
function conRepo(cuerpo) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scrum2022d-'));
  const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const autor = ['-c', 'user.name=t', '-c', 'user.email=t@t.invalid'];
  const commit = (nombre, contenido) => {
    fs.writeFileSync(path.join(dir, nombre), contenido);
    git('add', '-A');
    git(...autor, 'commit', '-q', '-m', nombre);
  };
  const lock = (...deps) => commit('package-lock.json', JSON.stringify({ deps }));
  /** La fusión que GitHub prepara: `main` de primer padre, el PR de segundo, y el job encima de ella. */
  const fusionar = () => {
    git('switch', '-q', '--detach', 'tronco');
    git(...autor, 'merge', '-q', '--no-ff', '-m', 'fusion', 'pr');
    return git('rev-parse', 'HEAD');
  };
  try {
    git('init', '-q', '-b', 'tronco');
    commit('package.json', '{}');
    lock('bueno', 'malo-viejo');
    git('branch', 'pr');
    return cuerpo({ dir, git, commit, lock, fusionar });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('SCRUM-2022d · se arregla un aviso en el tronco DESPUÉS de la fusión: el PR que no tocó nada sale verde', () => {
  conRepo(({ dir, git, commit, lock, fusionar }) => {
    git('switch', '-q', 'pr');
    commit('pantalla.js', 'x');
    const fusion = fusionar();
    git('switch', '-q', 'tronco');
    lock('bueno');
    git('switch', '-q', '--detach', fusion);
    const r = examinar({ raiz: dir, refBase: 'fusion', auditar });
    assert.equal(r.codigo, 0, r.md);
    assert.match(r.md, /1 aviso\(s\) \(no tiñe este PR\)/, 'el aviso viejo tiene que seguir saliendo como deuda');
    // En local no hay fusión: la rama atrasada se mide contra su punto común con main, y tampoco se la culpa.
    git('switch', '-q', 'pr');
    assert.equal(examinar({ raiz: dir, refBase: 'tronco', auditar }).codigo, 0);
  });
});

test('SCRUM-2022d · un PR que SÍ mete un paquete con aviso sigue cayendo, y se nombra', () => {
  conRepo(({ dir, git, lock, fusionar }) => {
    git('switch', '-q', 'pr');
    lock('bueno', 'malo-viejo', 'malo-nuevo');
    fusionar();
    for (const refBase of ['fusion', 'tronco']) {
      const r = examinar({ raiz: dir, refBase, auditar });
      assert.equal(r.codigo, 1, `${refBase}: ${r.md}`);
      assert.match(r.md, /trae 1 aviso\(s\) NUEVO/);
      assert.match(r.md, /malo-nuevo/);
    }
  });
});

test('SCRUM-2022d · un aviso que metió el tronco después de bifurcar no se le carga al PR', () => {
  conRepo(({ dir, git, commit, lock, fusionar }) => {
    git('switch', '-q', 'pr');
    commit('pantalla.js', 'x');
    git('switch', '-q', 'tronco');
    lock('bueno', 'malo-viejo', 'malo-del-tronco');
    fusionar();
    const r = examinar({ raiz: dir, refBase: 'fusion', auditar });
    assert.equal(r.codigo, 0, r.md);
    assert.match(r.md, /malo-del-tronco/, 'se lista como deuda');
  });
});

test('SCRUM-2022d · sin fusión a la vista no se inventa una base: sale 2, no verde', () => {
  conRepo(({ dir, git }) => {
    git('switch', '-q', 'pr');
    const r = examinar({ raiz: dir, refBase: 'fusion', auditar });
    assert.equal(r.codigo, 2, r.md);
    assert.match(r.md, /fetch-depth 2/);
  });
});

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // la base pasa a ser la propia rama: ya no se ve nada de lo que mete
    fichero: 'scripts/auditoria-dependencias.mjs',
    de: 'return padres[0];',
    a: 'return padres[1];',
    cae: 'SCRUM-2022d · un PR que SÍ mete un paquete con aviso sigue cayendo, y se nombra',
  },
  {
    // en local se vuelve a comparar con la punta
    fichero: 'scripts/auditoria-dependencias.mjs',
    de: "return git('merge-base', 'HEAD', refBase);",
    a: "return git('rev-parse', refBase);",
    cae: 'SCRUM-2022d · se arregla un aviso en el tronco DESPUÉS de la fusión: el PR que no tocó nada sale verde',
  },
];
