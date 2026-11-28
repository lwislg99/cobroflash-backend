// SCRUM-804f · UNA RAMA `scrum-<n>` SIN SLUG ES DEL TICKET <n>. No se pierde.
//
// Sin gate: `agruparRamas` y `numeroDeRama` con poblaciones fabricadas, más los refs que `git` ya
// tiene en local. Ni BD, ni red.
//
// EL DEFECTO, medido el 17-sep-2026 sobre 2be8fe16: `main` salió ROJO en el check obligatorio
// (run 35226536503) por «SCRUM-804 · CONTROL POSITIVO DERIVADO: la agrupación no pierde ni inventa
// ramas». La rama remota `scrum-904` (PR #1423) no lleva slug, y las dos reglas no decían lo mismo:
//
//   · el test de 804 la considera canónica ........... /^scrum-(\d+)[a-z]?(?:-|$)/  → 904
//   · el instrumento (`numeroDeRama`) la descartaba ... /^scrum-0*(\d+)[a-z]?-/     → null
//
// Resultado: el censo decía SIN RASTRO sobre un ticket con rama viva, y la puerta de `main` se
// cerró para todos los PR. Si la rama se renombra, el rojo se va solo; la SIGUIENTE rama sin slug
// lo volvería a traer. Esto lo cierra en la regla, no en la rama.
//
// Por qué el guion final era obligatorio (SCRUM-738) y por qué ya no hace falta: evitaba que
// `scrum-72` casara con el principio de `scrum-727-x`. Eso lo garantiza igual el fin de cadena
// (`$`): `\d+` es voraz, así que `scrum-727-x` sigue siendo 727 y `scrum-72` es 72. Medido sobre
// los 831 nombres de rama de hoy (remotos + locales): cambia de número EXACTAMENTE 1, `scrum-904`.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { agruparRamas } from '../scripts/_censo-reparto.mjs';
import { numeroDeRama } from '../scripts/_numero-de-rama.mjs';

const RAIZ = path.join(import.meta.dirname, '..');

test('SCRUM-804f · 🔴 una rama `scrum-<n>` sin slug se agrupa bajo SU ticket, no se pierde', () => {
  const agrupadas = agruparRamas([
    'aaa\trefs/heads/scrum-904',
    'bbb\trefs/heads/scrum-300-con-slug',
    'ccc\trefs/heads/scrum-905b',
  ], () => false);
  // SUELO: la rama con slug se agrupa como siempre; si no, lo de abajo no mediría nada.
  assert.deepEqual(agrupadas.porTicket.get(300)?.map((r) => r.nombre), ['scrum-300-con-slug'],
    '🔴 NO PUDE MIRAR: ni siquiera la rama con slug se agrupa');

  assert.deepEqual(agrupadas.porTicket.get(904)?.map((r) => r.nombre), ['scrum-904'],
    '🔴 `scrum-904` no está bajo SCRUM-904: el censo dirá SIN RASTRO de un ticket con rama viva, '
    + 'y el control de 804 cerrará `main`');
  assert.deepEqual(agrupadas.porTicket.get(905)?.map((r) => r.nombre), ['scrum-905b'],
    '🔴 una fase sin slug (`scrum-905b`) no está bajo su ticket');
  assert.deepEqual(agrupadas.sinNumero, [], '🔴 hay ramas de ticket en «sin número»');
});

test('SCRUM-804f · ✅ NEGATIVO: una rama SIN NÚMERO no se atribuye a ningún ticket, y se declara', () => {
  // El límite, fijado por el orquestador (17-sep): el número lo leen las máquinas; tolerar su falta
  // sería INVENTAR a qué ticket pertenece. `scrum-paso0-dinero` existe hoy en el remoto (medido por
  // Javier sobre 150 ramas vivas).
  assert.equal(numeroDeRama('scrum-paso0-dinero'), null, '🔴 una rama sin número se ha atribuido a un ticket');
  assert.equal(numeroDeRama('scrum-'), null);
  assert.equal(numeroDeRama('scrum'), null);
  const agrupadas = agruparRamas(['aaa\trefs/heads/scrum-paso0-dinero', 'bbb\trefs/heads/scrum-904'], () => false);
  assert.deepEqual(agrupadas.sinNumero.map((r) => r.nombre), ['scrum-paso0-dinero'],
    '🔴 la rama sin número no queda DECLARADA en «sin número»: o se ha atribuido a un ticket o se ha descartado en silencio');
  assert.equal(agrupadas.total, 2, '🔴 el total no cuenta la rama sin número: se está perdiendo en silencio');
  assert.equal([...agrupadas.porTicket.values()].flat().some((r) => r.nombre === 'scrum-paso0-dinero'), false);
});

test('SCRUM-804f · ⛔ la identidad no se afloja: 72 ≠ 727, anclada, y un revert sigue sin ticket', () => {
  assert.equal(numeroDeRama('scrum-72'), 72);
  assert.equal(numeroDeRama('scrum-727'), 727, '🔴 `scrum-727` se está leyendo como 72');
  assert.equal(numeroDeRama('scrum-727-x'), 727);
  assert.equal(numeroDeRama('scrum-72b'), 72, 'la letra de fase es del mismo ticket');
  // SCRUM-1884 (28-nov-2026, SCRUM-1656 «registro nº21»): la firma sustituye «dos letras no son
  // una fase». Dos letras son tramo del mismo ticket; tres siguen sin serlo.
  assert.equal(numeroDeRama('scrum-72bb'), 72, '🔴 dos letras de tramo son del mismo ticket (registro nº21)');
  assert.equal(numeroDeRama('scrum-72bbb'), null, '🔴 tres letras no son un tramo');
  assert.equal(numeroDeRama('scrum-72.1'), null, '🔴 un punto tras el número no es un delimitador');
  assert.equal(numeroDeRama('feature/scrum-72'), null, '🔴 ha dejado de estar anclada al principio');
  assert.equal(numeroDeRama('revert-1192-scrum-824b'), null, '🔴 un revert vuelve a atribuirse al ticket (SCRUM-829)');
});

test('SCRUM-804f · ✅ POSITIVO sobre los refs de hoy: sólo cambian de número las ramas sin slug', () => {
  // La regla ANTERIOR, copiada aquí a propósito como referencia de lo retirado (no se usa en ningún
  // otro sitio): lo que este control mide es que el cambio no mueva a NADIE más.
  const anterior = (s) => { const m = /^scrum-0*(\d+)[a-z]?-/.exec(String(s).trim()); return m ? Number(m[1]) : null; };
  const nombres = [...new Set(
    execFileSync('git', ['for-each-ref', '--format=%(refname:short)', 'refs/remotes/origin/', 'refs/heads/'],
      { cwd: RAIZ, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
      .split('\n').map((l) => l.trim().replace(/^origin\//, '')).filter(Boolean),
  )];
  // SUELO: sin población, «no se mueve nadie» sería cierto por no mirar.
  assert.ok(nombres.filter((n) => anterior(n) !== null).length > 0,
    '🔴 NO PUDE MIRAR: `git for-each-ref` no trae ninguna rama `scrum-<n>-…`');

  const movidas = nombres.filter((n) => anterior(n) !== numeroDeRama(n));

  // 🔴 SCRUM-804h (20-sep-2026) · ESTA LISTA LA ABRIÓ UN SEGUNDO ENSANCHE, Y SE DICE AQUÍ.
  // Este control compara la regla PRE-804f con la regla VIVA, así que no mide el delta de 804f:
  // mide la suma de todos los ensanches que haya habido desde entonces. Con un solo ensanche eso
  // no se notaba. Al llegar el segundo —`scrum-915e1-…`, la fase con corte— el control se puso
  // rojo señalando ramas cuyo rescate es DELIBERADO, que es un control acusando a lo que vigila.
  // Se abre en lista, con el ticket de cada forma delante. Una forma nueva se AÑADE con el suyo;
  // esta lista no se borra ni se sustituye por un patrón cómodo que las cubra todas.
  const RESCATADAS_A_PROPOSITO = [
    /^scrum-\d+[a-z]?$/i,          // SCRUM-804f · sin slug           (`scrum-904`)
    /^scrum-\d+[a-z]\d+(?:-|$)/i,  // SCRUM-804h · fase con corte     (`scrum-915e1-documento-vivo`)
    /^scrum-\d+[a-z]{2}\d*(?:-|$)/i, // SCRUM-1884 · tramo de dos letras (`scrum-1502aa-…`, registro nº21)
  ];
  const noPrevistas = movidas.filter((n) => !RESCATADAS_A_PROPOSITO.some((re) => re.test(n)));
  assert.deepEqual(noPrevistas, [],
    '🔴 el cambio de regla ha movido de número ramas que SÍ llevan slug (o que no son de ticket):\n   · '
    + noPrevistas.map((n) => `${n}: ${anterior(n)} → ${numeroDeRama(n)}`).join('\n   · '));

  // 🔴 Y LA MITAD QUE NO CADUCA, que es la que de verdad protege el reparto: una lista de formas
  // permitidas se alarga con cada ensanche y acaba permitiéndolo todo; esto no. Da igual qué forma
  // se rescate, quien YA tenía número tiene que seguir teniendo EL MISMO. Lo contrario —mover una
  // rama viva de un ticket a otro— es repartirle el trabajo a otra persona sin que nadie lo vea.
  const reatribuidas = movidas.filter((n) => anterior(n) !== null);
  assert.deepEqual(reatribuidas, [],
    '🔴 una rama que YA tenía ticket ha cambiado de ticket:\n   · '
    + reatribuidas.map((n) => `${n}: ${anterior(n)} → ${numeroDeRama(n)}`).join('\n   · '));
});
