// scripts/remision-pruebas-un-nif.mjs — SCRUM-2192 · S1-D · P4 · capa fina sobre `dispararUnNif`.
//
//   node scripts/remision-pruebas-un-nif.mjs --nif=<NIF>            mira y dice qué haría
//   node scripts/remision-pruebas-un-nif.mjs --nif=<NIF> --enviar   manda UN lote al entorno de PRUEBAS
//
// Corre DENTRO del servicio, que es donde están la base y las variables del certificado. Sale 0 si se
// ha enviado (o si, mirando, está listo) y 1 en cualquier otro caso. No imprime el certificado.
import { createRequire } from 'node:module';

const args = process.argv.slice(2);
const nif = args.find((a) => a.startsWith('--nif='))?.slice('--nif='.length).trim();
const enviar = args.includes('--enviar');
const desconocidos = args.filter((a) => a !== '--enviar' && !a.startsWith('--nif='));
if (!nif || desconocidos.length > 0) {
  console.error('Uso: node scripts/remision-pruebas-un-nif.mjs --nif=<NIF> [--enviar]');
  process.exit(1);
}

const requiere = createRequire(import.meta.url);
const { dispararUnNif } = requiere('../dist/modules/fiscal/verifactu/sif.disparo.js');
const { prisma } = requiere('../dist/core/db/prisma.js');
try {
  const r = await dispararUnNif(nif, { soloMirar: !enviar });
  console.log(JSON.stringify(r));
  process.exitCode = r.hecho === (enviar ? 'enviado' : 'listo_para_enviar') ? 0 : 1;
} finally {
  await prisma.$disconnect();
}
