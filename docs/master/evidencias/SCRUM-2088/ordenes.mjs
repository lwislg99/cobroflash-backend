import { spawnSync } from 'node:child_process';
const D='scripts/_entorno-prestado-declarados.json', F='tests/scrum928-x.test.mjs';
const sha=(c,a)=>spawnSync('git',a,{cwd:c,encoding:'utf8'}).stdout.trim();
for (const [n,cwd] of [['compartido','D:/yaqu-wt/s5-17dic-2088'],['clon nuevo',process.argv[2]]]) {
  const viejo=sha(cwd,['log','--reverse','--format=%H','--',D]).split('\n')[0];
  const base=sha(cwd,['rev-parse','HEAD']); const comun=['log','--first-parent','--topo-order','--diff-merges=first-parent','--no-color','--since-as-filter=2026-09-22T23:59:59Z'];
  const O={ 'log -S lista':['log','-1','--format=%h %s','-S"tests/nunca.mjs"','--',D], 'log ultimo fichero':['log','-1','--no-merges','--format=%h %s','--','tests/scrum976-guards-entrada-con-techo.test.mjs'],
   'prDe (ancestry-path) desde el nacimiento':['log','--merges','--ancestry-path','--reverse','--format=%s',viejo+'..HEAD'], 'cat-file HEAD':['cat-file','--batch-check'], 'cat-file INEXISTENTE':['cat-file','--batch-check'],
   '811c nombres':[...comun,'--name-only','--format=%x01%H%x09%cI',base], '811c parches':[...comun,'-U0','-p','--format=%x01%H',base,'--','docs/master'] };
  for (const [k,a] of Object.entries(O)){const ts=[];for(let i=0;i<3;i++){const t=performance.now();spawnSync('git',a,{cwd,input:k.includes('INEX')?'0'.repeat(39)+'1\n':k.includes('cat')?base+'\n':undefined,maxBuffer:1<<29});ts.push(Math.round(performance.now()-t));}console.log(n.padEnd(11),k.padEnd(42),ts.join(' / ')+' ms');}
}