import fs from 'node:fs'; import {spawnSync} from 'node:child_process'; import {pathToFileURL} from 'node:url'; import ts from 'file:///D:/yaqu-wt/orq-3799/node_modules/typescript/lib/typescript.js';
const [,, f, build]=process.argv; const src=fs.readFileSync(f,'utf8');
const consts=[...src.matchAll(/^const (T_\w+) = .*$/gm)].map(m=>m[0]).join('\n');
const m=/export const MUTACIONES_QUE_ME_TUMBAN = (\[[\s\S]*?\n\]);/.exec(src)[1];
const muts=new Function(consts+'\nreturn '+m)();
const env={...process.env};delete env.FORCE_COLOR;delete env.NODE_TEST_CONTEXT;
const run=()=>{ if(build){const b=spawnSync(process.execPath,['node_modules/typescript/bin/tsc'],{encoding:'utf8'}); if(b.status)return{b:b.stdout}} const r=spawnSync(process.execPath,['--test','--test-reporter=tap',f],{encoding:'utf8',env});return{s:r.status,caen:[...r.stdout.matchAll(/^not ok \d+ - (.*)$/gm)].map(x=>x[1].replace(/\\#/g,'#'))}};
const base=run();console.log('BASE',JSON.stringify(base)); if(base.s!==0)process.exit(2);
let mal=0;
for(const x of muts){const o=fs.readFileSync(x.fichero);const t=o.toString('utf8');if(t.split(x.de).length!==2){console.log('CIEGA',t.split(x.de).length-1,x.de);mal++;continue}
 fs.writeFileSync(x.fichero,t.replace(x.de,()=>x.a));let r;try{r=run()}finally{fs.writeFileSync(x.fichero,o)}
 const ok=r.caen?.includes(x.cae);if(!ok)mal++;console.log(ok?'CAE  ':'VIVE ',x.de.slice(0,60).replace(/\n/g,'⏎'),r.b?r.b.slice(0,200):'',ok?'':JSON.stringify(r.caen))}
if(build)run();console.log('mal',mal,'de',muts.length);
