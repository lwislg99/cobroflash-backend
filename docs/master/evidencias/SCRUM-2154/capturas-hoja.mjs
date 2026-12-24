// Capturas de la hoja de cobro (SCRUM-2154b). node fotos2154b.mjs <publicAntes> <destino>. Servidor de mentira en loopback; no toca BD ni red.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { pathToFileURL } from 'node:url'; import { createRequire } from 'node:module';
const RAIZ=process.cwd(),[ANTES,DEST]=process.argv.slice(2);
const {default:puppeteer}=await import(pathToFileURL(createRequire(path.join(RAIZ,'package.json')).resolve('puppeteer-core')).href);
const {lanzarNavegador}=await import(pathToFileURL(path.join(RAIZ,'scripts/_navegador.mjs')).href);
fs.mkdirSync(DEST,{recursive:true});
const TIPOS={'.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.woff2':'font/woff2'};
const MET=[{valor:'bizum_manual',rotulo:'Bizum'},{valor:'transfer_manual',rotulo:'transferencia'},{valor:'cash',rotulo:'efectivo'}];
const factura=(tax)=>({id:7,number:'F260001',status:'pending',type:'F1',total:1350.9,currency:'EUR',createdAt:'2026-12-10T10:00:00.000Z',customer:{id:1,name:'Cliente de Prueba'},lines:[{concept:'Obra',qty:1,price:tax===0.1?1228.09:1116.45,tax}],rectifiedBy:[],quotes:[],tags:[],asignados:[],metodosConAvisoIvaAlDiez:['cash']});
const CASOS={igual:{},distinto:{importe:'1000,50'},'no-valido':{importe:'abc'},'iva-10':{tax:0.1,metodo:'cash'},'error-servidor':{falla:true,guardar:true}};
const servir=(pub,caso)=>new Promise((ok)=>{const s=http.createServer((q,r)=>{const j=(o,c=200)=>{r.writeHead(c,{'content-type':'application/json'});r.end(JSON.stringify(o))};const u=q.url.split('?')[0];
if(q.method!=='GET'&&u.startsWith('/admin/invoices/'))return caso.falla?j({message:'La fecha no puede ser futura.'},400):j({ok:true,message:'Importe distinto anotado. La factura sigue pendiente.'});
if(u==='/admin/me')return j({id:1,email:'demo@yaqu.app',name:'Ejemplo',plan:'pro',role:'admin',onboardingCompleted:true,subscriptionStatus:'active',modoEmision:'fiscal',metodosDeclarables:MET});
if(u==='/admin/merchant')return j({id:1,name:'Ejemplo',defaultCurrency:'EUR'});if(u==='/admin/invoices/7')return j(factura(caso.tax||0.21));
if(u.startsWith('/admin/'))return j({items:[],rows:[],data:[],members:[]});const f=path.join(pub,u.replace(/^\//,''));
if(!f.startsWith(path.resolve(pub))||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);return r.end('no')}r.writeHead(200,{'content-type':TIPOS[path.extname(f)]||'text/html; charset=utf-8'});r.end(fs.readFileSync(f))});s.listen(0,'127.0.0.1',()=>ok(s))});
const nav=await lanzarNavegador(puppeteer,{});
for(const [momento,pub] of [['antes',path.resolve(ANTES)],['despues',path.join(RAIZ,'public')]])for(const [n,c] of Object.entries(CASOS).filter(([n])=>!process.env.SOLO||n===process.env.SOLO)){const s=await servir(pub,c);
for(const ancho of [390,1280]){const p=await nav.newPage();const err=[];p.on('pageerror',e=>err.push(e.message));let dlg=null;p.on('dialog',async d=>{dlg=d.message();await d.accept(c.importe??d.defaultValue())});
await p.setBypassServiceWorker(true);await p.setViewport({width:ancho,height:844});await p.goto(`http://127.0.0.1:${s.address().port}/dashboard/index.html#invoice-detail/7`,{waitUntil:'networkidle0'});
const esp=()=>new Promise(r=>setTimeout(r,450));
const elegir=async()=>{if(c.metodo)await p.select('#metodo-cobro-factura',c.metodo)};
const click=()=>p.evaluate(()=>{const b=[...document.querySelectorAll('.detail-next button')].find(x=>x.textContent.trim()==='Marcar como cobrada');if(!b)return false;b.click();return true});
let pulsado;if(momento==='antes'){await elegir();pulsado=(n==='igual'||n==='iva-10')?'no hace falta':await click()}else{pulsado=await click();await elegir();if(c.importe)await p.$eval('#hoja-cobro-importe',(e,v)=>{e=document.querySelector('input#hoja-cobro-importe');e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))},c.importe).catch(e=>err.push('importe: '+e.message));if(c.guardar){await esp();await p.click('#hoja-cobro-guardar')}}
await esp();const m=await p.evaluate(()=>{const h=document.querySelector('#hoja-cobro .modal');return{desborda:document.documentElement.scrollWidth-innerWidth,hoja:h?[Math.round(h.getBoundingClientRect().height),h.scrollHeight-h.clientHeight]:null,ids:document.querySelectorAll('[id="hoja-cobro-importe"]').length,texto:h?h.innerText.replace(/\s+/g,' ').slice(0,420):null}});
await p.screenshot({path:path.join(DEST,`${momento}-${n}-${ancho}.png`)});console.log(momento,n,ancho,'pulsado',pulsado,'dialogo',dlg?1:0,'errores',err.length,err[0]||'',JSON.stringify(m));await p.close()}s.close()}
await nav.close();
