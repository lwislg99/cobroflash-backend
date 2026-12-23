// SCRUM-2010g · una mutación por prueba tocada: cada una tiene que seguir cayendo por lo suyo.
// Uso, desde la raíz del repo: node docs/master/evidencias/SCRUM-2010/mutaciones-2010g.mjs
// Muta public/dashboard/js/jobsView.js y lo RESTAURA al acabar (también si revienta). ~5 min.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
const D = process.cwd();
const P=D+'/public/dashboard/js/jobsView.js'; const base=fs.readFileSync(P,'utf8');
const T=(...f)=>['--test','--test-force-exit','--test-reporter=spec',...f.map(x=>`tests/${x}.test.mjs`)];
const VIEJO=["const JOBS_ESTADO_POR_HACER = ['pendiente_agendar', 'agendado'];","const JOBS_ESTADO_POR_HACER = ['pendiente_agendar', 'agendado', 'en_curso'];"];
const M=[
 ['1562d: «Ver detalle» no abre la ficha en la fila EN CURSO',"    if (window.renderAppView) window.renderAppView('jobs-detail', { jobId: j.id });\n  });\n  // ── SCRUM-1739","    if (j.status !== 'en_curso' && window.renderAppView) window.renderAppView('jobs-detail', { jobId: j.id });\n  });\n  // ── SCRUM-1739",T('scrum1562d-trabajos-con-teclado')],
 ['1562f: «Ver detalle» dentro de .jobs-acciones en la fila EN CURSO',"  celda.appendChild(bDetalle);","  (j.status === 'en_curso' ? caja : celda).appendChild(bDetalle);",T('scrum1562f-ver-detalle-fuera-de-acciones')],
 ['1725j: el albarán vuelve a la fila EN CURSO',"  if (escaleraAlMenu) menu.push(escaleraAlMenu);","  if (escaleraAlMenu) caja.appendChild(escaleraAlMenu);",T('scrum1725j-lista-lavado')],
 ['1751: el fallo del alta desde la LISTA no se dice',"{ boton: bParte, avisarDelFallo }","{ boton: bParte, avisarDelFallo: () => {} }",T('scrum1751-aviso-de-visita-nueva')],
 ['regla vieja: 1725, 2009, 2010, 2010g',...VIEJO,T('scrum1725-lista-operario-sin-cobro','scrum2009-trabajos-por-hacer','scrum2010-cuatro-estados-b1','scrum2010g-por-hacer-solo-lo-no-empezado')],
 ['guard-lista-trabajos: marcar una casilla navega',"  if (e.target.closest('[data-fila-no-navega]')) return;","",['scripts/guard-lista-trabajos.mjs']],
 ['guard 917: regla vieja',...VIEJO,['scripts/guard-lista-trabajos-917.mjs']],
];
const nl=base.includes('\r\n');
try {
for(const [n,a,b,cmd] of M){ let s=base.replaceAll('\r\n','\n');const k=s.split(a).length-1; if(k!==1){console.log('CIEGO',n,k,'veces');continue}
 fs.writeFileSync(P,nl?s.replace(a,()=>b).replaceAll('\n','\r\n'):s.replace(a,()=>b));
 const r=spawnSync(process.execPath,cmd,{cwd:D,encoding:'utf8',maxBuffer:1e8,timeout:200000});
 console.log(`\n■ ${n} · salida ${r.status}`); const L=((r.stdout||'')+(r.stderr||'')).split('\n'); const i=L.findIndex(x=>x.startsWith('✖ failing'));
 console.log((i>=0?L.slice(i+1).filter(x=>/^✖|🔴/.test(x)):L.filter(x=>/🔴|veredicto|población/.test(x))).map(x=>'  '+x.trim().slice(0,170)).slice(0,18).join('\n'));}
}finally{fs.writeFileSync(P,base);}
