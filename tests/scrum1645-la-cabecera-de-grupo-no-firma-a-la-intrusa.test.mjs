// SCRUM-1645 · UNA CABECERA DE GRUPO NO FIRMA LA CLAVE QUE NADIE HA NOMBRADO.
//
// `COBROS_COPY` lleva encima «Las seis cabeceras se aprobaron…», y el censo de SCRUM-1157 reparte
// ese «seis» entre las seis primeras claves que encuentra. Una clave nueva, sin firma de nadie,
// metida entre ellas salía de clase APROBADO, y la sexta de verdad (`vacioPorFiltro`) salía acusada
// en su lugar. Desde SCRUM-1215g el trinquete ya se ponía rojo, pero la CLASE seguía mintiendo: quien
// preguntaba «¿está firmado?» recibía un sí.
//
// La cura: la firma de grupo alcanza a las claves que «porGrupo» del JSON de declarados NOMBRA. La
// que no está nombrada sale acusada y no gasta el hueco de ninguna otra.
//
//   ① la intrusa, delante de CUALQUIERA de las seis → acusada, y las seis siguen APROBADAS;
//   ② dentro de un objeto anidado bajo firma de grupo → acusada también;
//   ③ CONTROL: sin mutar, las seis salen APROBADAS y el árbol entero cuadra con lo declarado;
//   ④ la CUENTA sigue mandando: si la cabecera pasa a decir «cinco», la sexta cae aunque esté nombrada;
//   ⑤ sin «porGrupo» en el JSON no se da por firmada ninguna de grupo.
//
// Población: `public/` entera leída del árbol; las mutaciones son EN MEMORIA, aquí no se escribe nada.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  RAIZ, CARPETA, censar, compararConDeclarados, leerDeclarados, queHacer, QUE_HACER_NUEVA_GRUPO,
} from '../scripts/_censo-convenio-microcopy.mjs';
import { temporal } from './_temporal.mjs';

// El catálogo del meta-guard (`scripts/meta-guard-mutaciones.mjs`, SCRUM-1387).
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Vuelve el defecto: lo que cae bajo una firma de grupo sale aprobado sin mirar si está nombrado.
    fichero: 'scripts/_censo-convenio-microcopy.mjs',
    de: "const sinNombrar = porGrupo && !nombrada(id);",
    a: "const sinNombrar = false;",
    cae: 'SCRUM-1645 ① ·',
  },
  {
    // La intrusa vuelve a gastar un hueco de la cuenta y le quita la firma a la sexta.
    fichero: 'scripts/_censo-convenio-microcopy.mjs',
    de: "else if (!esIntrusa) restantes--;",
    a: "else restantes--;",
    cae: 'SCRUM-1645 ① ·',
  },
  {
    // La cuenta deja de mandar sobre las nombradas.
    fichero: 'scripts/_censo-convenio-microcopy.mjs',
    de: "if (restantes <= 0) actual = null;",
    a: "if (false) actual = null;",
    cae: 'SCRUM-1645 ④ ·',
  },
  {
    // Un JSON sin la lista vuelve a leerse como «no hace falta nombrar».
    fichero: 'scripts/_censo-convenio-microcopy.mjs',
    de: "porGrupo = declarados.porGrupo || {};",
    a: "porGrupo = declarados.porGrupo || null;",
    cae: 'SCRUM-1645 ⑤ ·',
  },
];

const REL = 'public/dashboard/js/cobrosView.js';
const LAS_SEIS = ['titulo', 'filtroTodos', 'filtroSinMetodo', 'errorCarga', 'vacioSinCobros', 'vacioPorFiltro'];
const NUEVA = 'claveQueNadieHaFirmado';
const id = (clave) => `${REL} · COBROS_COPY.${clave}`;

const REALES = (() => {
  const out = new Map();
  (function anda(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) anda(p);
      else if (e.name.endsWith('.js')) out.set(path.relative(RAIZ, p).split(path.sep).join('/'), fs.readFileSync(p, 'utf8'));
    }
  })(path.join(RAIZ, CARPETA));
  return out;
})();
const FUENTE = REALES.get(REL) || '';
const EOL = FUENTE.includes('\r\n') ? '\r\n' : '\n';

/** El censo del árbol real con `cobrosView.js` cambiado por `fuente`. */
function censarCon(fuente) {
  const r = censar({ textos: new Map(REALES).set(REL, fuente) });
  assert.equal(r.estado, 'OK', '🔴 CIEGO: ' + JSON.stringify(r.ciegos));
  return r;
}
const claseDe = (r, clave) => r.hojas.find((h) => h.id === id(clave))?.clase;

/** `cobrosView.js` con `linea` metida justo antes de la línea de `clave`. Si no la encuentra, cae. */
function conLineaAntesDe(clave, linea) {
  const lineas = FUENTE.split(EOL);
  const i = lineas.findIndex((l) => l.startsWith(`  ${clave}: `));
  assert.ok(i >= 0, `🔴 CIEGO: no encuentro la línea de \`${clave}\` en ${REL}`);
  lineas.splice(i, 0, linea);
  return lineas.join(EOL);
}

test('SCRUM-1645 ③ · CONTROL: sin mutar, las seis de Cobros salen APROBADAS y el árbol cuadra con lo declarado', () => {
  const r = censarCon(FUENTE);
  assert.equal(r.poblacion.ficheros, REALES.size);
  for (const clave of LAS_SEIS) assert.equal(claseDe(r, clave), 'APROBADO', `\`${clave}\` está firmada (SCRUM-285.md) y sale acusada`);
  assert.equal(claseDe(r, NUEVA), undefined, `\`${NUEVA}\` ya existe en el fuente: la cobaya no vale`);
  assert.deepEqual(compararConDeclarados(r, leerDeclarados()), { nuevas: [], sobran: [] });
});

test('SCRUM-1645 ① · una clave sin firma, delante de cualquiera de las seis, sale ACUSADA y no le quita la firma a ninguna', () => {
  for (const delante of LAS_SEIS) {
    const r = censarCon(conLineaAntesDe(delante, `  ${NUEVA}: 'Texto que nadie ha firmado',`));
    assert.notEqual(claseDe(r, NUEVA), 'APROBADO', `🔴 APROBADO FALSO: la intrusa, delante de \`${delante}\`, hereda una firma que no es suya`);
    assert.ok(r.acusadas.some((h) => h.id === id(NUEVA)), `la intrusa delante de \`${delante}\` no está entre las acusadas`);
    for (const clave of LAS_SEIS) {
      assert.equal(claseDe(r, clave), 'APROBADO', `🔴 con la intrusa delante de \`${delante}\`, \`${clave}\` pierde su firma`);
    }
    // El trinquete nombra a la intrusa, SÓLO a ella, y dice qué hacer con una firma de grupo.
    const { nuevas, sobran } = compararConDeclarados(r, leerDeclarados());
    assert.deepEqual([nuevas.map((h) => h.id), sobran], [[id(NUEVA)], []]);
    assert.equal(queHacer(nuevas[0], 'nuevas'), QUE_HACER_NUEVA_GRUPO);
  }
});

test('SCRUM-1645 ② · la intrusa dentro de un objeto anidado bajo firma de grupo sale ACUSADA', () => {
  const r = censarCon(conLineaAntesDe('  invoice', `    ${NUEVA}: 'Texto que nadie ha firmado',`));
  assert.ok(r.acusadas.some((h) => h.id === id(`correoFallido.${NUEVA}`)), '🔴 lo anidado hereda la firma del grupo sin estar nombrado');
  assert.equal(claseDe(r, 'correoFallido.invoice'), 'APROBADO');
  assert.equal(claseDe(r, 'correoFallido.justificante'), 'APROBADO');
});

test('SCRUM-1645 ④ · la cuenta sigue mandando: si la firma dice «cinco», la sexta cae aunque esté nombrada', () => {
  const cinco = FUENTE.replace('Las seis cabeceras', 'Las cinco cabeceras');
  assert.notEqual(cinco, FUENTE, '🔴 CIEGO: la cabecera de COBROS_COPY ya no dice «Las seis cabeceras»: rehaz esta mutación');
  const r = censarCon(cinco);
  assert.equal(claseDe(r, 'vacioSinCobros'), 'APROBADO');
  assert.equal(claseDe(r, 'vacioPorFiltro'), 'SIN_COMENTARIO', '🔴 estar en la lista no puede valer más que lo que dice la firma');
});

test('SCRUM-1645 ⑤ · un JSON sin «porGrupo» no aprueba a nadie por grupo', () => {
  const tmp = temporal('scrum1645-');
    fs.mkdirSync(path.join(tmp, 'scripts'));
    fs.mkdirSync(path.join(tmp, 'public'));
    fs.writeFileSync(path.join(tmp, 'scripts/_censo-convenio-microcopy-declarados.json'), JSON.stringify({ ambiguos: {}, acusadas: {} }));
    fs.writeFileSync(path.join(tmp, 'public/x.js'),
      "// Textos APROBADOS por el fundador (control del test).\nconst T = {\n  a: 'A',\n  b: 'B', // APROBADO por el fundador (control del test)\n};\n");
    const r = censar({ raiz: tmp });
    assert.equal(r.estado, 'OK', JSON.stringify(r.ciegos));
    const clases = Object.fromEntries(r.hojas.map((h) => [h.id.split(' · ')[1], h.clase]));
    assert.deepEqual(clases, { 'T.a': 'SIN_COMENTARIO', 'T.b': 'APROBADO' });
});
