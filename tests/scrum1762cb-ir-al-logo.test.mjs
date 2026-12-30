// SCRUM-1762cb · Inicio → «Añade tu logo» → «Ir»: el logo guarda su valor en un campo oculto, y llevar la vista a algo oculto no hace nada. Se va a su
// botón. Vale para todos los pasos de esa lista. Lo que NO mide: dónde cae en la pantalla (medido en navegador, `docs/master/SCRUM-1762.md`).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { cargarDashboard } from './_banco-vistas.mjs';
import { datosDelCenso } from '../scripts/_datos-del-censo.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/homeView.js', de: "oculto ? dato.closest('.field').querySelector('button') : dato", a: 'dato', cae: 'SCRUM-1762cb · «Ir» lleva siempre a algo que se ve: el logo, a su botón' },
  { fichero: 'public/dashboard/js/homeView.js', de: "const oculto = dato && dato.type === 'hidden';", a: 'const oculto = !!dato;', cae: 'SCRUM-1762cb · «Ir» lleva siempre a algo que se ve: el logo, a su botón' },
];

test('SCRUM-1762cb · «Ir» lleva siempre a algo que se ve: el logo, a su botón', () => {
  const campos = [...fs.readFileSync(RAIZ + 'public/dashboard/js/homeView.js', 'utf8').matchAll(/\bcampo: '(\w+)'/g)].map((x) => x[1]);
  assert.ok(campos.includes('logoUrl') && campos.length >= 3, `SUELO: los pasos con campo: ${campos}`);
  const banco = cargarDashboard(RAIZ, { rol: 'admin', datos: datosDelCenso().datos });
  const doc = banco.ctx.document;
  const pantalla = doc.createElement('div');
  doc.body.appendChild(pantalla);
  banco.ctx.renderSettingsView(pantalla);
  const vistos = {};
  for (const c of campos) {
    banco.ctx.tenerALaVista = (n) => { vistos[c] = n; };
    banco.ctx.abrirPestanaDelCampo(c);
    assert.ok(vistos[c] && vistos[c].type !== 'hidden', `🔴 «Ir» a ${c} se queda arriba: va a algo que no se ve`);
    if (c !== 'logoUrl') assert.equal(vistos[c].name, c, `🔴 «Ir» a ${c} ya no va a su campo`);
  }
  assert.deepEqual([vistos.logoUrl.tagName, vistos.logoUrl.textContent], ['BUTTON', '⬆ Subir logo']);
});
