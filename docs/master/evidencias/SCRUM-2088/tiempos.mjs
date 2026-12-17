import { spawnSync } from 'node:child_process'; import os from 'node:os'; import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const R='D:/yaqu-wt/s5-17dic-2088/'; process.chdir(R);
const { GUARDS }=await import(pathToFileURL(R+'scripts/guards-entrada.mjs')); const { extraSinRepetir }=await import(pathToFileURL(R+'scripts/pre-push.mjs'));
const CAND=fs.readdirSync('tests').filter(f=>/^scrum(411|1325b?|846c)-.*\.test\.mjs$/.test(f)).map(f=>'tests/'+f);
const env={...process.env}; delete env.FORCE_COLOR; delete env.NODE_OPTIONS; delete env.NODE_TEST_CONTEXT;
const cpu=()=>os.cpus().reduce((a,c)=>{const t=Object.values(c.times).reduce((x,y)=>x+y);return [a[0]+c.times.idle,a[1]+t];},[0,0]);
const filas=[]; const a=cpu();
for(const [paso,l] of [['1',GUARDS.map(g=>g.fichero)],['2',extraSinRepetir().map(g=>g.fichero)],['cand',CAND]]) for(const f of l){const t=Date.now();const r=spawnSync(process.execPath,['--test',f],{cwd:R,encoding:'utf8',env,maxBuffer:1<<28});filas.push([paso,f,Date.now()-t,r.status,(r.stdout.match(/ℹ tests (\d+)/)||[])[1],(r.stdout.match(/ℹ skipped (\d+)/)||[])[1]]);}
const b=cpu(); console.log('nucleos',os.cpus().length,'· ocupacion media de la maquina',Math.round(100*(1-(b[0]-a[0])/(b[1]-a[1])))+'%','· libre',Math.round(os.freemem()/1e9*10)/10,'GB');
for(const p of ['1','2','cand']){const s=filas.filter(x=>x[0]===p);console.log(`paso ${p}: ${s.length} ficheros · suma en serie ${(s.reduce((x,y)=>x+y[2],0)/1000).toFixed(1)} s`);for(const x of s.sort((m,n)=>n[2]-m[2]).slice(0,p==='cand'?9:9))console.log('  ',(x[2]/1000).toFixed(1)+' s',x[1],'exit',x[3],'tests',x[4],'skip',x[5]);}