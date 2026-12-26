// SCRUM-2093 (S1) · LA MEJOR RESPUESTA POSIBLE, buscada conociendo la solución: lo que sacaría un modelo PERFECTO.
//
// Sube de una columna en una (y de dos en dos cuando ya no mejora con una) desde dos salidas: lo que propuso
// el motor y todo en «ignorar». Es la mejor ENCONTRADA: el techo de verdad podría ser algo más alto, nunca más bajo.
const puntos = (n) => n.ok - 8 * n.sobrantes;

export function mejorMapeo(evalua, m0, roles, titulos) {
  let mejor = { mapeo: m0, nota: evalua(m0) };
  for (const filaCabecera of titulos) {
    for (const salida of [m0.columnas, m0.columnas.map(() => 'ignorar')]) {
      let x = { mapeo: { ...m0, filaCabecera, columnas: salida } };
      x.nota = evalua(x.mapeo);
      const prueba = (columnas) => {
        const mapeo = { ...x.mapeo, columnas }, nota = evalua(mapeo);
        return puntos(nota) > puntos(x.nota) ? { mapeo, nota } : null;
      };
      for (let sigue = true; sigue;) {
        sigue = false;
        const n = x.mapeo.columnas.length;
        for (let j = 0; j < n; j++) for (const r of roles) {
          const y = prueba(x.mapeo.columnas.map((c, k) => (k === j ? r : c)));
          if (y) { x = y; sigue = true; }
        }
        // De dos en dos: cambiar el papel entre dos columnas.
        for (let i = 0; !sigue && i < n; i++) for (let j = i + 1; !sigue && j < n; j++) {
          const c = [...x.mapeo.columnas]; [c[i], c[j]] = [c[j], c[i]];
          const y = prueba(c); if (y) { x = y; sigue = true; }
        }
      }
      if (puntos(x.nota) > puntos(mejor.nota)) mejor = x;
    }
  }
  return mejor;
}
