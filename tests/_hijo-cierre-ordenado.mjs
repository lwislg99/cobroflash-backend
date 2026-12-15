// tests/_hijo-cierre-ordenado.mjs — SCRUM-2073: el proceso HIJO de `scrum2073-cierre-ordenado.test.mjs`.
//
// Un servidor HTTP de verdad con el cierre ordenado de `dist/core/http/cierreOrdenado.js` instalado. Rutas:
//   /rapido   contesta al momento;
//   /lento    contesta «ok» a los 600 ms (la petición EN VUELO cuando llega la señal);
//   /colgado  no contesta nunca (lo que solo se cierra al llegar al tope).
// Avisa al padre por IPC con el puerto. En Windows no hay SIGTERM entregable a un proceso node: el padre manda
// 'SIGTERM' por IPC y aquí se emite la señal en el propio proceso (los manejadores son los mismos). En Linux (el
// CI), el padre manda la señal DE VERDAD.
import http from 'node:http';
import { createRequire } from 'node:module';

const requiere = createRequire(import.meta.url);
const { instalarCierreOrdenado } = requiere('../dist/core/http/cierreOrdenado.js');

const server = http.createServer((req, res) => {
  if (req.url === '/lento') { setTimeout(() => res.end('ok'), 600); return; }
  if (req.url === '/colgado') return;
  res.end('rapido');
});
instalarCierreOrdenado({
  server,
  topeMs: Number(process.env.TOPE_MS || 5000),
  alCerrar: [() => { console.log('ALCERRAR'); }],
});
server.listen(0, '127.0.0.1', () => process.send({ puerto: server.address().port }));
process.on('message', (m) => { if (m === 'SIGTERM') process.emit('SIGTERM', 'SIGTERM'); });
