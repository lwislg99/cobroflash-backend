// SCRUM-1422 · ESPERAR A QUE PASE, CON TOPE, en las pruebas de la firma.
//
// Un tiempo fijo y la máquina cargada: el plazo vence antes que la lectura de la cola que hay entre el toque en «Firmar» y el
// pad. Aquí el tope no da veredicto ni lanza: si no pasa, lo dice el aserto que va detrás, con su mensaje de siempre. Quien
// quiera que el tope lance tiene `esperarCondicion` en `_espera-quieta.mjs`.
//
// 🔴 No vale para «esto NO pasa»: eso no es una condición. Esas esperas siguen siendo de tiempo fijo.
export const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

export async function hastaQue(pase, tope = 10_000) {
  const fin = Date.now() + tope;
  while (!(await pase()) && Date.now() < fin) await esperar(1);
}
