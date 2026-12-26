// tests/scrum2016-recalcular-cobrado.test.mjs — SCRUM-2016 punto 1 (S1), la mitad SIN base
//
// El guion de una sola vez `scripts/recalcular-cobrado-2016.mjs` recalcula el «Cobrado» de los trabajos con una
// factura suelta cobrada antes de que el cálculo las sumara (83a449201). Escribe en PRODUCCIÓN, y por eso lleva las
// condiciones del orquestador (SCRUM-1656 c.23676 y su mensaje a S1 del 15-dic), que aquí se miden sin base:
//   ① fuera de Railway se NIEGA, antes de conectar con nada;
//   ② en seco por defecto; escribir pide `--escribir` Y `--confirmar N`; lo que no conoce lo rechaza;
//   ③ la 47 queda fuera EN LA CONSULTA (y se cuenta aparte, con el mismo predicado);
//   ④ la salida lleva SOLO ids y cifras;
//   ⑤ en seco, el `job.update` de la función real se APUNTA y no se ejecuta.
// La mitad de banco (`scrum2016-recalcular-cobrado-banco.test.mjs`) mide la READ ONLY, la escritura y su AuditLog.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

/** Lo que este test tiene que tumbar (SCRUM-1387). La READ ONLY y la escritura, en la mitad de banco. */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'scripts/_recalcular-cobrado.mjs',
    de: '  if (!env.RAILWAY_REPLICA_ID) return false;\n  return Boolean(env.RAILWAY_PROJECT_ID || env.RAILWAY_ENVIRONMENT_ID);',
    a: '  return true;',
    cae: 'SCRUM-2016 · ① fuera de Railway se niega, sale 2 y no conecta',
  },
  {
    // SCRUM-2077: sin la réplica, el entorno de `railway run` (PROJECT_ID y ENVIRONMENT_ID) vuelve a pasar por dentro.
    fichero: 'scripts/_recalcular-cobrado.mjs',
    de: '  if (!env.RAILWAY_REPLICA_ID) return false;\n',
    a: '',
    cae: 'SCRUM-2077 · `railway run` no es el contenedor: con sus 7 variables sale 2 y no conecta',
  },
  {
    fichero: 'scripts/recalcular-cobrado-2016.mjs',
    de: "if (!destino || !destino.host || !destino.base) morir('el DATABASE_URL del servicio no se puede leer: no se conecta a ciegas.', 2);",
    a: '',
    cae: 'SCRUM-2016 · ① fuera de Railway se niega, sale 2 y no conecta',
  },
  {
    fichero: 'scripts/_recalcular-cobrado.mjs',
    de: "  if (escribir !== (confirmar !== null)) return { ok: false, ayuda: false, motivo: 'para escribir hacen falta --escribir Y --confirmar N, las dos' };\n",
    a: '',
    cae: 'SCRUM-2016 · ② en seco por defecto; escribir pide --escribir y --confirmar N; lo desconocido se rechaza',
  },
  {
    fichero: 'scripts/_recalcular-cobrado.mjs',
    de: '  WHERE j.merchant_id <> ${MERCHANT_EXCLUIDO}',
    a: '  WHERE j.merchant_id <> 0',
    cae: 'SCRUM-2016 · ③ la 47 queda fuera EN LA CONSULTA, y se cuenta con el mismo predicado',
  },
  {
    fichero: 'scripts/_recalcular-cobrado.mjs',
    de: 'AND a.merchant_id = j.merchant_id AND a.invoice_id IS NOT NULL)',
    a: 'AND a.merchant_id = j.merchant_id AND a.invoice_id IS NULL)',
    cae: 'SCRUM-2016 p.3 · ③b la población mira también los albaranes: los de una recapitulativa y los de una parcial',
  },
  {
    fichero: 'scripts/_recalcular-cobrado.mjs',
    de: 'FROM albaran_lineas_facturadas l JOIN',
    a: 'FROM partes_trabajo l JOIN',
    cae: 'SCRUM-2016 p.3 · ③b la población mira también los albaranes: los de una recapitulativa y los de una parcial',
  },
  {
    fichero: 'scripts/_recalcular-cobrado.mjs',
    de: '  const base = `merchant=${Number(f.merchantId)} trabajo=${Number(f.jobId)} antes=${f.antes}`;',
    a: '  const base = `merchant=${Number(f.merchantId)} trabajo=${Number(f.jobId)} antes=${f.antes}${f.nombre ? ` ${f.nombre}` : \'\'}`;',
    cae: 'SCRUM-2016 · ④ la salida lleva SOLO ids y cifras',
  },
  {
    fichero: 'scripts/_recalcular-cobrado.mjs',
    de: "      if (p === 'update') return async (args) =>",
    a: "      if (p === 'upsert') return async (args) =>",
    cae: 'SCRUM-2016 · ⑤ en seco, el job.update de la función real se apunta y no se ejecuta',
  },
];

const RAIZ = path.resolve(import.meta.dirname, '..');
const GUION = path.join(RAIZ, 'scripts', 'recalcular-cobrado-2016.mjs');
const modulo = () => import('../scripts/_recalcular-cobrado.mjs');

/** Un entorno sin NADA de Railway ni de bases: lo que trae la máquina, menos eso. */
function entornoLimpio(extra = {}) {
  const e = { ...process.env };
  for (const k of Object.keys(e)) if (/^RAILWAY_|^DATABASE_URL|^LIBRO_PG_URL$/.test(k)) delete e[k];
  return { ...e, ...extra };
}
// Una base a la que NO se puede llegar: si el guion conectara, tardaría y fallaría con otro código y otro texto.
const INALCANZABLE = 'postgresql://nadie:nada@127.0.0.1:1/no_existe_test';
const correr = (args, env) => spawnSync(process.execPath, [GUION, ...args], { cwd: RAIZ, env, encoding: 'utf8', timeout: 60000 });

// SCRUM-2077 · LOS NOMBRES MEDIDOS (solo nombres; los VALORES de aquí son inventados, ninguno es real).
// B · lo que inyecta `railway run` en el PC (medida B, SCRUM-2077 c.23718, proyecto vacío): 7 nombres.
const LISTA_B_RAILWAY_RUN = [
  'RAILWAY_PROJECT_NAME', 'RAILWAY_ENVIRONMENT_NAME', 'RAILWAY_ENVIRONMENT', 'RAILWAY_ENVIRONMENT_ID',
  'RAILWAY_SERVICE_ID', 'RAILWAY_PROJECT_ID', 'RAILWAY_SERVICE_NAME',
];
// A · lo que hay DENTRO del contenedor de producción (medida A, `railway ssh`, SCRUM-2077 c.23711): 27 nombres.
const LISTA_A_CONTENEDOR = [
  'RAILWAY_BETA_ENABLE_RUNTIME_V2', 'RAILWAY_DEPLOYMENT_DRAINING_SECONDS', 'RAILWAY_DEPLOYMENT_ID',
  'RAILWAY_ENVIRONMENT', 'RAILWAY_ENVIRONMENT_ID', 'RAILWAY_ENVIRONMENT_NAME', 'RAILWAY_GIT_AUTHOR',
  'RAILWAY_GIT_BRANCH', 'RAILWAY_GIT_COMMIT_MESSAGE', 'RAILWAY_GIT_COMMIT_SHA', 'RAILWAY_GIT_REPO_NAME',
  'RAILWAY_GIT_REPO_OWNER', 'RAILWAY_PRIVATE_DOMAIN', 'RAILWAY_PROJECT_ID', 'RAILWAY_PROJECT_NAME',
  'RAILWAY_PUBLIC_DOMAIN', 'RAILWAY_REPLICA_ID', 'RAILWAY_REPLICA_REGION', 'RAILWAY_SERVICE_COBROFLASH_BACKEND_URL',
  'RAILWAY_SERVICE_ID', 'RAILWAY_SERVICE_NAME', 'RAILWAY_SERVICE_YAQU_STAGING_URL', 'RAILWAY_SNAPSHOT_ID',
  'RAILWAY_STATIC_URL', 'RAILWAY_VOLUME_ID', 'RAILWAY_VOLUME_MOUNT_PATH', 'RAILWAY_VOLUME_NAME',
];
const inventado = (nombres) => Object.fromEntries(nombres.map((n, i) => [n, `inventado-${i}`]));
/** «Dentro de Railway» simulado: el contenedor de la medida A, con valores inventados. */
const DENTRO = inventado(LISTA_A_CONTENEDOR);

test('SCRUM-2016 · ① fuera de Railway se niega, sale 2 y no conecta', () => {
  const r = correr([], entornoLimpio({ DATABASE_URL: INALCANZABLE }));
  assert.equal(r.status, 2, `salida ${r.status}\n${r.stdout}\n${r.stderr}`);
  assert.match(r.stderr, /fuera de Railway/);
  assert.doesNotMatch(r.stdout + r.stderr, /FALLO|P1001|Can't reach/i, '🔴 ha intentado conectar fuera de Railway');
  assert.doesNotMatch(r.stdout + r.stderr, /127\.0\.0\.1:1|nadie:nada/, '🔴 ha impreso la URL');
  // CONTROL POSITIVO de la negación de arriba (SCRUM-237): DENTRO de Railway (simulado), con la misma base
  // inalcanzable, el guion SÍ intenta conectar, y entonces lo dice. Sin esto, «no dice FALLO» no probaría nada.
  const dentro = correr([], entornoLimpio({ ...DENTRO, DATABASE_URL: INALCANZABLE }));
  assert.equal(dentro.status, 1, `${dentro.stdout}\n${dentro.stderr}`);
  assert.match(dentro.stdout + dentro.stderr, /FALLO|P1001|Can't reach/i, 'el control: conectando a una base que no existe, falla y lo dice');
  assert.doesNotMatch(dentro.stdout + dentro.stderr, /nadie:nada/, '🔴 ha impreso la URL con su llave');
  assert.match(dentro.stdout, /EN SECO/, 'el control: sin argumentos es la pasada en seco');
  assert.match(dentro.stdout, /destino : [^\n]*no_existe_test/, 'dice contra qué base corre (host/base, sin llave)');
  // SCRUM-746 · dentro de Railway, una URL que no se puede LEER no conecta: sale 2 antes de intentarlo.
  const ilegible = correr([], entornoLimpio({ ...DENTRO, DATABASE_URL: 'esto no es una url' }));
  assert.equal(ilegible.status, 2, `${ilegible.stdout}\n${ilegible.stderr}`);
  assert.match(ilegible.stderr, /no se puede leer/);
  assert.doesNotMatch(ilegible.stdout + ilegible.stderr, /FALLO|P1001|Can't reach/i, '🔴 con la URL ilegible ha intentado conectar');
  // Control: la misma orden, con `--escribir --confirmar 1`, tampoco pasa de ahí.
  const w = correr(['--escribir', '--confirmar', '1'], entornoLimpio({ DATABASE_URL: INALCANZABLE }));
  assert.equal(w.status, 2);
  assert.match(w.stderr, /fuera de Railway/);
});

test('SCRUM-2077 · `railway run` no es el contenedor: con sus 7 variables sale 2 y no conecta', async () => {
  // El instrumento declara su población: si las listas no tienen el tamaño medido, el test no mide lo que dice.
  assert.equal(new Set(LISTA_B_RAILWAY_RUN).size, 7, 'la lista B medida tiene 7 nombres');
  assert.equal(new Set(LISTA_A_CONTENEDOR).size, 27, 'la lista A medida tiene 27 nombres');
  assert.ok(LISTA_B_RAILWAY_RUN.every((n) => LISTA_A_CONTENEDOR.includes(n)), 'B ⊂ A: lo de `railway run` también está dentro');
  const { dentroDeRailway } = await modulo();
  assert.equal(dentroDeRailway(inventado(LISTA_B_RAILWAY_RUN)), false, '🔴 se cree dentro de Railway con lo que inyecta `railway run`');
  assert.equal(dentroDeRailway(DENTRO), true, 'el control: con el entorno del contenedor, sí está dentro');
  // La réplica sola no basta: se exige ADEMÁS lo que ya se exigía (proyecto o entorno).
  assert.equal(dentroDeRailway({ RAILWAY_REPLICA_ID: 'inventado' }), false);
  // El guion entero, con la misma base inalcanzable: con B se niega ANTES de conectar.
  const run = correr([], entornoLimpio({ ...inventado(LISTA_B_RAILWAY_RUN), DATABASE_URL: INALCANZABLE }));
  assert.equal(run.status, 2, `🔴 con el entorno de \`railway run\` no sale 2: salida ${run.status}\n${run.stdout}\n${run.stderr}`);
  assert.match(run.stderr, /fuera de Railway/);
  assert.doesNotMatch(run.stdout + run.stderr, /FALLO|P1001|Can't reach/i, '🔴 con el entorno de `railway run` ha intentado conectar');
  assert.doesNotMatch(run.stdout + run.stderr, /127\.0\.0\.1:1|nadie:nada/, '🔴 ha impreso la URL');
  // CONTROL POSITIVO: con las 27 del contenedor, el mismo guion SÍ pasa a conectar (y falla porque la base no existe).
  const cont = correr([], entornoLimpio({ ...DENTRO, DATABASE_URL: INALCANZABLE }));
  assert.equal(cont.status, 1, `${cont.stdout}\n${cont.stderr}`);
  assert.match(cont.stdout + cont.stderr, /FALLO|P1001|Can't reach/i, 'el control: dentro del contenedor intenta conectar');
  assert.doesNotMatch(cont.stdout + cont.stderr, /nadie:nada/, '🔴 ha impreso la URL con su llave');
});

test('SCRUM-2016 · ② en seco por defecto; escribir pide --escribir y --confirmar N; lo desconocido se rechaza', async () => {
  const { leerArgumentos } = await modulo();
  assert.deepEqual(leerArgumentos([]), { ok: true, escribir: false, confirmar: null, ayuda: false });
  assert.deepEqual(leerArgumentos(['--escribir', '--confirmar', '3']), { ok: true, escribir: true, confirmar: 3, ayuda: false });
  assert.deepEqual(leerArgumentos(['--escribir', '--confirmar=3']), { ok: true, escribir: true, confirmar: 3, ayuda: false });
  for (const malo of [['--escribir'], ['--confirmar', '3'], ['--escribir', '--confirmar', 'tres'], ['--escribir', '--confirmar', '-1'],
    ['--escribir', '--confirmar', '1.5'], ['--aplicar'], ['--merchant', '47'], ['seco']]) {
    assert.equal(leerArgumentos(malo).ok, false, `🔴 acepta ${JSON.stringify(malo)}`);
  }
  // `--help` no arranca nada (cicatriz S1, 2026-10-06): dice cómo se usa y sale 0, aunque no esté en Railway.
  const h = correr(['--help'], entornoLimpio({ DATABASE_URL: INALCANZABLE }));
  assert.equal(h.status, 0, h.stderr);
  assert.match(h.stdout, /--escribir --confirmar/);
  // Dentro de Railway (simulado) con argumentos malos: sale 2 ANTES de conectar.
  const m = correr(['--escribir'], entornoLimpio({ ...DENTRO, DATABASE_URL: INALCANZABLE }));
  assert.equal(m.status, 2, `${m.stdout}\n${m.stderr}`);
  assert.doesNotMatch(m.stdout + m.stderr, /FALLO|P1001|Can't reach/i);
});

test('SCRUM-2016 · ③ la 47 queda fuera EN LA CONSULTA, y se cuenta con el mismo predicado', async () => {
  const { MERCHANT_EXCLUIDO, SQL_CANDIDATOS, SQL_EXCLUIDOS } = await modulo();
  assert.equal(MERCHANT_EXCLUIDO, 47);
  assert.match(SQL_CANDIDATOS, /WHERE j\.merchant_id <> 47\b/, '🔴 la 47 no está excluida en el WHERE de la consulta');
  assert.match(SQL_EXCLUIDOS, /WHERE j\.merchant_id = 47\b/);
  // Mismo predicado de población en las dos: lo que se cuenta como «sin mirar» es lo que se habría mirado.
  const pob = (s) => s.slice(s.indexOf('AND ('));
  assert.ok(pob(SQL_CANDIDATOS).length > 40);
  assert.equal(pob(SQL_EXCLUIDOS).replace(/\s+ORDER BY[\s\S]*$/, '').trim(), pob(SQL_CANDIDATOS).replace(/\s+ORDER BY[\s\S]*$/, '').trim());
});

test('SCRUM-2016 p.3 · ③b la población mira también los albaranes: los de una recapitulativa y los de una parcial', async () => {
  const { SQL_CANDIDATOS, SQL_EXCLUIDOS } = await modulo();
  for (const [nombre, sql] of [['candidatos', SQL_CANDIDATOS], ['la 47, contada', SQL_EXCLUIDOS]]) {
    // Control: la mitad de antes sigue. Una población que cambia unos por otros también «incluye albaranes».
    assert.match(sql, /FROM partes_trabajo p\b/, `${nombre}: se han perdido los partes`);
    assert.match(sql, /FROM expenses e\b/, `${nombre}: se han perdido los gastos`);
    assert.match(sql, /FROM albaranes a\s+WHERE a\.job_id = j\.id AND a\.merchant_id = j\.merchant_id AND a\.invoice_id IS NOT NULL/,
      `🔴 ${nombre}: no mira las recapitulativas (Albaran.invoiceId)`);
    assert.match(sql, /FROM albaran_lineas_facturadas l JOIN albaranes a ON a\.id = l\.albaran_id AND a\.merchant_id = l\.merchant_id\s+WHERE a\.job_id = j\.id AND a\.merchant_id = j\.merchant_id/,
      `🔴 ${nombre}: no mira las parciales (AlbaranLineaFacturada)`);
  }
});

test('SCRUM-2016 · ④ la salida lleva SOLO ids y cifras', async () => {
  const { lineaDeFila, resumen } = await modulo();
  const f = { merchantId: 3, jobId: 77, antes: '0.00', despues: '72.60', diferencia: '72.60', estado: 'ok' };
  assert.equal(lineaDeFila(f), 'merchant=3 trabajo=77 antes=0.00 despues=72.60 diferencia=+72.60');
  assert.equal(lineaDeFila({ ...f, despues: '10.00', diferencia: '-62.60' }), 'merchant=3 trabajo=77 antes=0.00 despues=10.00 diferencia=-62.60');
  // Una fila que trajera más campos (un nombre, un NIF) no los saca: la línea se construye por lista blanca.
  assert.equal(lineaDeFila({ ...f, nombre: 'Pepe', taxId: 'B1', email: 'a@b' }), lineaDeFila(f));
  const r = resumen({ filas: [f, { ...f, jobId: 78, antes: '5.00', despues: '5.00', diferencia: '0.00' }], excluidos: 2 }).join('\n');
  assert.match(r, /merchant 47 excluido: 2 trabajos sin mirar/);
  assert.match(r, /trabajos mirados: 2/);
  assert.match(r, /a tocar: 1/);
  assert.match(r, /diferencia total: \+72\.60/);
  assert.doesNotMatch(r, /@|[A-Z]\d{7}[A-Z0-9]/, '🔴 el resumen saca algo que no es un id ni una cifra');
});

test('SCRUM-2016 · ⑤ en seco, el job.update de la función real se apunta y no se ejecuta', async () => {
  const { clienteQueNoEscribe } = await modulo();
  const hecho = [];
  const tx = {
    job: {
      marca: 'job',
      async findUnique(a) { hecho.push(['findUnique', this.marca, a.where.id]); return { id: a.where.id }; },
      async update() { hecho.push(['update']); throw new Error('🔴 se ha ejecutado'); },
    },
    invoice: { marca: 'inv', async aggregate() { hecho.push(['aggregate', this.marca]); return { _sum: { total: 1 } }; } },
  };
  const apuntes = [];
  const c = clienteQueNoEscribe(tx, apuntes);
  await c.job.findUnique({ where: { id: 5 } });
  await c.invoice.aggregate({});
  assert.equal(await c.job.update({ where: { id: 5 }, data: { totalCobrado: '9.50' } }), null);
  assert.deepEqual(apuntes, [{ jobId: 5, totalCobrado: '9.50' }]);
  assert.deepEqual(hecho, [['findUnique', 'job', 5], ['aggregate', 'inv']], 'las lecturas pasan (con su `this`); el update no');
});
