// tests/scrum2070-margen-contra-el-defecto.test.mjs — SCRUM-2070
//
// EL DEFECTO (medido por jv-j6hk en SCRUM-1890, registro `docs/master/SCRUM-1890.md`):
// la tanda real del 30-nov-2026 corrió con GATED_CHILD_TIMEOUT_MS=10800000. El hijo QA tardó
// 3.669.468 ms y el recibo guardó el margen contra el límite EFECTIVO (el override): 34 %.
// Contra su límite POR DEFECTO de entonces (45 min) iba al 136 %: sin el override habría muerto
// por tiempo. El recibo solo guardaba `{ durMs, limiteMs }`, así que el detector de crecimiento
// de SCRUM-265 callaba justo cuando alguien sube el override porque el defecto se quedó corto.
//
// Lo que este test exige:
//   1. el margen guarda también `limitePorDefectoMs`, y de él sale un segundo porcentaje;
//   2. la consola del runner imprime los dos cuando difieren;
//   3. quien LEE el recibo (`scripts/verificar-evidencia-tanda.mjs`) avisa cuando la duración
//      supera el defecto aunque el efectivo la cubra, y con un recibo viejo lo dice en vez de callar.
//
// NO lanza ninguna tanda ni toca base alguna: importa solo piezas puras. El runner
// (`scripts/staging-gated.mjs`) es un script que se ejecuta al importarlo, así que de él solo se
// lee el TEXTO, igual que hace `tests/scrum265-margen-en-recibo.test.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../scripts/_margen-tanda.mjs';
import { HEAVY_MS, LIGHT_MS, limiteDe } from '../scripts/_timeouts-tanda.mjs';
import { leerFuente } from './_guard-texto.mjs';

const RUNNER = 'scripts/staging-gated.mjs';
const LECTOR = 'scripts/verificar-evidencia-tanda.mjs';

// El recibo del 30-nov-2026, fabricado con sus tres números (del ticket, no inventados).
const QA_30NOV = { durMs: 3_669_468, limiteMs: 10_800_000, limitePorDefectoMs: 2_700_000 };

function piezas() {
  assert.equal(typeof M.porcentajeDelDefecto, 'function',
    '🔴 _margen-tanda.mjs no exporta porcentajeDelDefecto: el recibo solo sabe medir contra el límite efectivo');
  assert.equal(typeof M.informeDeMargenes, 'function',
    '🔴 _margen-tanda.mjs no exporta informeDeMargenes: nadie lee los márgenes del recibo');
  return M;
}

test('SCRUM-2070 · el recibo del 30-nov: 34 % del efectivo, pero 136 % del defecto, y quien lo lee AVISA', () => {
  const { porcentajeDeLimite, porcentajeDelDefecto, textoDeMargen, informeDeMargenes } = piezas();
  assert.equal(porcentajeDeLimite(QA_30NOV), 34);
  assert.equal(porcentajeDelDefecto(QA_30NOV), 136);
  assert.equal(textoDeMargen(QA_30NOV), ' · 34% del límite · 136% del límite por defecto');

  const informe = informeDeMargenes({ margenes: { qa: QA_30NOV, bot: null } });
  assert.match(informe, /qa: 3669 s · 34% del límite · 136% del límite por defecto/);
  assert.match(informe, /AVISO qa/, '🔴 la duración superó el defecto y el lector calla');
  assert.match(informe, /2700 s/, 'el aviso tiene que decir contra qué límite');
  assert.match(informe, /bot: no se lanzó/);
});

test('SCRUM-2070 · medirMargen escribe el defecto SOLO si se lo pasan (los que llaman con dos o tres no cambian)', () => {
  const con = M.medirMargen(1_000, 10_800_000, 1_000 + 3_669_468, 2_700_000);
  assert.deepEqual(con, QA_30NOV);
  const sin = M.medirMargen(1_000, 10_800_000, 1_000 + 3_669_468);
  assert.deepEqual(sin, { durMs: 3_669_468, limiteMs: 10_800_000 });
  assert.equal('limitePorDefectoMs' in sin, false);
  assert.equal('limitePorDefectoMs' in con, true);
});

test('SCRUM-2070 · un recibo VIEJO (sin el campo) da null declarado y el lector lo dice: ni 0 ni el efectivo disfrazado', () => {
  const { porcentajeDelDefecto, textoDeMargen, informeDeMargenes } = piezas();
  const viejo = { durMs: 3_669_468, limiteMs: 10_800_000 };
  assert.equal(porcentajeDelDefecto(viejo), null);
  assert.equal(porcentajeDelDefecto(null), null);
  assert.equal(porcentajeDelDefecto({ ...QA_30NOV, limitePorDefectoMs: 0 }), null);
  assert.equal(textoDeMargen(viejo), ' · 34% del límite');

  const informeViejo = informeDeMargenes({ margenes: { qa: viejo } });
  const informeNuevo = informeDeMargenes({ margenes: { qa: QA_30NOV } });
  assert.match(informeViejo, /qa: 3669 s · 34% del límite · sin límite por defecto en el recibo/);
  assert.doesNotMatch(informeNuevo, /sin límite por defecto en el recibo/);
  // Sin el dato no se puede avisar, y el informe no finge que lo miró.
  assert.doesNotMatch(informeViejo, /AVISO qa/);
  assert.match(informeNuevo, /AVISO qa/);
});

test('SCRUM-2070 · recibos sin márgenes o sin recibo: el lector lo dice, no calla', () => {
  const { informeDeMargenes } = piezas();
  assert.match(informeDeMargenes(null), /sin recibo que leer/);
  assert.match(informeDeMargenes({ commit: 'x' }), /el recibo no trae márgenes/);
  assert.match(informeDeMargenes({ margenes: { qa: QA_30NOV } }), /1 hijo/);
});

test('SCRUM-2070 · sin override (efectivo = defecto) se imprime un solo porcentaje y no hay aviso por debajo', () => {
  const { textoDeMargen, informeDeMargenes } = piezas();
  const defecto = limiteDe({ pesado: true }, 0);
  const sinOverride = { durMs: 1_200_000, limiteMs: defecto, limitePorDefectoMs: defecto };
  const pct = Math.round((1_200_000 / defecto) * 100);
  assert.equal(textoDeMargen(sinOverride), ` · ${pct}% del límite`);
  assert.doesNotMatch(informeDeMargenes({ margenes: { qa: sinOverride } }), /AVISO qa/);
  assert.match(informeDeMargenes({ margenes: { qa: QA_30NOV } }), /AVISO qa/);
});

test('SCRUM-2070 · contra el HEAVY_MS de HOY el mismo hijo cabe: el porcentaje se deriva del límite importado', () => {
  const { porcentajeDelDefecto, informeDeMargenes } = piezas();
  assert.equal(limiteDe({ pesado: true }, 0), HEAVY_MS, 'limiteDe(hijo, 0) es el límite por defecto del pesado');
  assert.equal(limiteDe({ pesado: false }, 0), LIGHT_MS, 'limiteDe(hijo, 0) es el límite por defecto del ligero');
  const hoy = { ...QA_30NOV, limitePorDefectoMs: limiteDe({ pesado: true }, 0) };
  assert.equal(porcentajeDelDefecto(hoy), Math.round((QA_30NOV.durMs / HEAVY_MS) * 100));
  assert.ok(QA_30NOV.durMs < HEAVY_MS, 'precondición: el HEAVY_MS de hoy cubre el peor caso conocido');
  assert.doesNotMatch(informeDeMargenes({ margenes: { qa: hoy } }), /AVISO qa/);
  assert.match(informeDeMargenes({ margenes: { qa: QA_30NOV } }), /AVISO qa/);
});

test('SCRUM-2070 · el runner le pasa a medirMargen el límite por defecto del hijo (limiteDe(h, 0))', () => {
  const fuente = leerFuente(RUNNER, { ancla: 'margenes[h.clave] = margen;' });
  assert.match(fuente, /medirMargen\(t0, timeoutMs, Date\.now\(\), limiteDe\(h, 0\)\)/,
    '🔴 el runner no guarda el límite por defecto en el recibo');
  assert.match(fuente, /import \{[^}]*\blimiteDe\b[^}]*\} from '\.\/_timeouts-tanda\.mjs'/,
    'limiteDe se importa de la fuente única de los límites, no se reescribe');
});

test('SCRUM-2070 · el lector del recibo imprime el informe de márgenes en una pasada normal', () => {
  const fuente = leerFuente(LECTOR, { ancla: 'process.stdout.write(mensajeVeredicto(' });
  assert.match(fuente, /process\.stdout\.write\(informeDeMargenes\(/,
    '🔴 verificar-evidencia-tanda no imprime los márgenes: el aviso solo existiría para quien lo busque');
  assert.match(fuente, /informeDeMargenes[^\n]*\} from '\.\/_margen-tanda\.mjs'|from '\.\/_margen-tanda\.mjs'/);
});
