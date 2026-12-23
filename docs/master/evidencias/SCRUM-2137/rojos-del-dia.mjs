// SCRUM-2137 · Qué ficheros de test tumbaron «build + tests» en los runs de CI del 23-dic-2026 (en cualquier estado:
// un run cancelado también puede traer el job caído).  node rojos-del-dia.mjs <carpeta FUERA del árbol para los logs>
import { execFile } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const GH=process.env.GH_EXE||'gh', REPO='repos/lwislg99/cobroflash-backend', OUT=process.argv[2];
const gh=(u)=>new Promise((ok,ko)=>execFile(GH,['api','--allow-escape-sequences',u],{maxBuffer:1<<29,encoding:'utf8'},(e,o,s)=>e?ko(new Error(u+' '+s.slice(0,200))):ok(o)));
const lotes=async(xs,n,f)=>{const r=[];let i=0;await Promise.all(Array.from({length:n},async()=>{while(i<xs.length){const k=i++;r[k]=await f(xs[k]);}}));return r;};
let runs=[],total;for(let p=1;p<11;p++){const j=JSON.parse(await gh(`${REPO}/actions/workflows/ci.yml/runs?created=${encodeURIComponent('>=2026-12-23T00:00:00Z')}&per_page=100&page=${p}`));total=j.total_count;runs.push(...j.workflow_runs);if(j.workflow_runs.length<100)break;}
const jobs=(await lotes(runs,8,async r=>{const j=JSON.parse(await gh(`${REPO}/actions/runs/${r.id}/jobs?filter=all&per_page=100`));return j.jobs.map(x=>({run:r.id,rama:r.head_branch,sha:r.head_sha,job:x.id,nombre:x.name,c:x.conclusion,fin:x.completed_at}));})).flat();
const bt=jobs.filter(j=>/^build \+ tests/.test(j.nombre)); const rojos=bt.filter(j=>j.c==='failure');
console.log('runs de CI',runs.length,'de',total,'· jobs build+tests',bt.length,'· por conclusion',JSON.stringify(bt.reduce((a,j)=>(a[j.c]=(a[j.c]||0)+1,a),{})));
if(!bt.length) console.log('nombres',[...new Set(jobs.map(j=>j.nombre))].slice(0,20));
const cuenta={};
await lotes(rojos,5,async j=>{try{const l=(await gh(`${REPO}/actions/jobs/${j.job}/logs`)).replace(/\x1b\[[0-9;]*m/g,'');fs.writeFileSync(path.join(OUT,`job-${j.job}.log`),l);j.f=[...new Set([...l.matchAll(/test at (tests\/[\w.\-]+?\.test\.mjs)/g)].map(m=>path.basename(m[1])))];}catch(e){j.f=['SIN-LOG '+e.message.slice(0,80)];}});
for(const j of rojos.sort((a,b)=>a.fin<b.fin?-1:1)){console.log(j.run,j.job,j.rama.slice(0,45),j.sha.slice(0,9),j.fin,'|',j.f.map(x=>x.slice(0,34)).join(', ')||'(ningun test at)');for(const f of j.f)(cuenta[f]??=new Set()).add(j.run);}
console.log('--- por fichero (runs)');for(const [f,s] of Object.entries(cuenta).sort((a,b)=>b[1].size-a[1].size))console.log(s.size,f);

