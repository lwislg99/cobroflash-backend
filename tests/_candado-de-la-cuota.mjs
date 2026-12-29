// SCRUM-2198an · ABRE EL CANDADO DE LA FACTURA DE LA CUOTA, solo dentro de una prueba.
//
// `LOS_RECORDATORIOS_LAS_EXCLUYEN` es una constante sin puerta: ni el entorno, ni la empresa, ni la petición la mueven, y así tiene que
// seguir. Para probar la emisión, aquí se carga el fichero compilado con esa constante a `true` antes de que nadie lo pida. En el disco
// no cambia nada. Quien mira que siga cerrada es `scrum2198an-candado-recordatorios`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire, Module } from 'node:module';
import path from 'node:path';

const requiere = createRequire(import.meta.url);
const CERRADO = 'const LOS_RECORDATORIOS_LAS_EXCLUYEN = false;';

/** Antes de cargar las rutas, y después de poner la base que vayan a usar. */
export function abrirElCandado() {
  const fichero = requiere.resolve('../dist/modules/invoicing/domain/facturaDeLaCuota.js');
  if (requiere.cache[fichero]?.abierto) return;
  assert.equal(requiere.cache[fichero], undefined, '🔴 el fichero ya estaba cargado con el candado cerrado');
  const partes = fs.readFileSync(fichero, 'utf8').split(CERRADO);
  assert.equal(partes.length, 2, '🔴 CIEGO: no encuentra el candado');
  const m = Object.assign(new Module(fichero), { filename: fichero, paths: Module._nodeModulePaths(path.dirname(fichero)), abierto: true });
  requiere.cache[fichero] = m;
  m._compile(partes.join(CERRADO.replace('false', 'true')), fichero);
  m.loaded = true;
}
