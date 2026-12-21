// src/modules/quoteRequests/app/routes/esperaNavegador.ts — SCRUM-2063 paso ④ · el guion de `/espera/:token`.
//
// Lo que pasa al TOCAR en la página del cliente: subir fotos (reducidas antes en el navegador) y guardar la
// urgencia. Todo lo demás lo pinta el servidor (`esperaPagina.ts`).
//
// ⚠️ LAS REGLAS DE ESTE FICHERO (las de la firma del parte, `albaranFirmaNavegador.ts`, SCRUM-1646):
//   1 · NI UN DATO DENTRO DEL CÓDIGO. Es una cadena CONSTANTE (`String.raw` sin sustituciones): rutas,
//       topes y TODOS los textos llegan en el bloque `<script type="application/json" id="espera-datos">`.
//   2 · NINGÚN TEXTO VISIBLE AQUÍ, y nada se pinta con `innerHTML`: todo nodo nace de `createElement` y todo
//       texto entra por `textContent`. Lo que dice el servidor en un rechazo (P14-P16, P25, P27, P28) se
//       enseña TAL CUAL (`message`).
//   3 · Sin `el.style`: lo que se esconde se esconde con `hidden`, y el aspecto va en clases.
//
// 🔴 LA FOTO SE REDUCE AQUÍ (decisión del orquestador, 21-dic): lado largo `D.ladoMax` (1600 px), JPEG, sobre
// fondo blanco (un PNG transparente no sale negro). Pasar por el lienzo también quita los metadatos de la
// foto (la ubicación GPS de un móvil incluida). El servidor sigue guardando su techo técnico de 5 MB y
// comprueba los BYTES (`esImagenDeVerdad`): el navegador no es quien decide qué es una imagen.
//
// 🔴 El código va en ES2020 llano (`async`, sin módulos), como el de la firma del parte.
import { huellaDeContenido, CACHE_CON_HUELLA } from '../../../../core/http/huellaEstaticos';

export const ESPERA_JS = String.raw`(function(){
'use strict';
var nodo=document.getElementById('espera-datos');
if(!nodo)return;
var D;try{D=JSON.parse(nodo.textContent||'');}catch(_){return;}
var T=D.textos||{};
function $(id){return document.getElementById(id);}
function hueco(t,v){return String(t||'').replace(/\{(\w+)\}/g,function(todo,k){return Object.prototype.hasOwnProperty.call(v,k)?String(v[k]):todo;});}
function decir(el,texto,error){
  if(!el)return;
  el.textContent=texto||'';
  if(el.classList){if(error)el.classList.add('es-error');else el.classList.remove('es-error');}
}
async function leer(r){try{return (await r.json())||{};}catch(_){return {};}}
function enviar(url,cuerpo){return fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(cuerpo)});}

var lista=$('espera-fotos'),boton=$('espera-anadir'),archivo=$('espera-archivo'),estadoFotos=$('espera-fotos-estado');
var casilla=$('espera-urgente'),caja=$('espera-motivo-caja'),motivo=$('espera-motivo'),contador=$('espera-contador');
var guardar=$('espera-guardar'),form=$('espera-urgencia'),estadoUrgencia=$('espera-urgencia-estado');
var fotos=Number(D.fotos)||0,max=Number(D.fotosMax)||0,pintadas=fotos,ocupado=false,cerrada=false;

// La solicitud se atendió con la página abierta: lo dice el servidor (P27) donde se tocó, y los controles
// se DESHABILITAN, no se esconden, porque hay un texto firmado que explica por qué.
function cerrar(){
  cerrada=true;
  [archivo,boton,casilla,motivo,guardar].forEach(function(c){if(c)c.disabled=true;});
}

// ── Fotos ──────────────────────────────────────────────────────────────────────────────────────────
function pintarFotos(){
  if(!lista)return;
  for(var n=pintadas+1;n<=fotos;n++){
    var src=D.urls.foto+n;
    var li=document.createElement('li');
    var a=document.createElement('a');a.className='espera-foto';a.href=src;a.target='_blank';a.rel='noopener';
    var img=document.createElement('img');img.src=src;img.alt=hueco(T.altFoto,{n:n});img.loading='lazy';img.width=160;img.height=160;
    a.appendChild(img);li.appendChild(a);lista.appendChild(li);
  }
  if(fotos>pintadas)pintadas=fotos;
}
function alTope(){
  if(!boton||cerrada)return;
  boton.disabled=fotos>=max;
  if(fotos>=max)decir(estadoFotos,T.tope,false);
}
function reducir(f){
  return new Promise(function(ok,mal){
    var url=URL.createObjectURL(f);var img=new Image();
    img.onload=function(){
      try{
        var w=img.naturalWidth,h=img.naturalHeight;
        if(!w||!h)throw new Error('0');
        var k=Math.min(1,D.ladoMax/Math.max(w,h));
        var lienzo=document.createElement('canvas');
        lienzo.width=Math.max(1,Math.round(w*k));lienzo.height=Math.max(1,Math.round(h*k));
        var g=lienzo.getContext('2d');
        g.fillStyle='#fff';g.fillRect(0,0,lienzo.width,lienzo.height);
        g.drawImage(img,0,0,lienzo.width,lienzo.height);
        URL.revokeObjectURL(url);
        ok(lienzo.toDataURL('image/jpeg',D.calidad));
      }catch(e){URL.revokeObjectURL(url);mal(e);}
    };
    img.onerror=function(){URL.revokeObjectURL(url);mal(new Error('0'));};
    img.src=url;
  });
}
// Lo que hay de verdad, después de subir: la repetida no suma y el bot puede haber mandado otra.
async function refrescar(){
  try{
    var r=await fetch(D.urls.datos,{headers:{'Accept':'application/json'}});
    if(!r.ok)return;
    var v=await leer(r);
    if(typeof v.fotos==='number'&&v.fotos>fotos){fotos=v.fotos;pintarFotos();}
  }catch(_){}
}
// Lo que se elige con una subida en marcha ESPERA su turno en la cola: no se tira sin decir nada.
var cola=[];
async function subir(elegidas){
  Array.prototype.push.apply(cola,elegidas||[]);
  if(ocupado||cerrada)return;
  ocupado=true;decir(estadoFotos,'');
  var subio=false;
  try{
    while(cola.length&&!cerrada){
      var f=cola.shift();
      if(fotos>=max){cola=[];break;}
      if(!f||(f.type&&!/^image\//.test(f.type))){decir(estadoFotos,T.soloFotos,true);continue;}
      if(boton){boton.disabled=true;boton.textContent=T.subiendo;}
      var data;
      try{data=await reducir(f);}catch(_){decir(estadoFotos,T.noSeSubio,true);continue;}
      try{
        var r=await enviar(D.urls.fotos,{mime:'image/jpeg',data:data});
        var d=await leer(r);
        if(r.ok){if(typeof d.fotos==='number')fotos=d.fotos;subio=true;pintarFotos();continue;}
        decir(estadoFotos,d.message||T.noSeSubio,true);
        if(d.error==='solicitud_cerrada'){cola=[];cerrar();break;}
        if(d.error==='tope_de_fotos'){cola=[];fotos=max;break;}
        if(r.status===429){cola=[];break;}
      }catch(_){decir(estadoFotos,T.noSeSubio,true);}
    }
    if(subio)await refrescar();
  }finally{
    ocupado=false;
    if(boton){boton.textContent=T.botonFotos;if(!cerrada)boton.disabled=false;}
    alTope();
  }
  // Lo que entró en la cola mientras se refrescaba la cuenta, también sube.
  if(cola.length&&!cerrada)return subir([]);
}
if(boton&&archivo)boton.addEventListener('click',function(){archivo.click();});
if(archivo)archivo.addEventListener('change',function(){
  var elegidas=Array.prototype.slice.call(archivo.files||[]);
  archivo.value='';
  subir(elegidas);
});

// ── Urgencia ───────────────────────────────────────────────────────────────────────────────────────
function verMotivo(){if(caja&&casilla)caja.hidden=!casilla.checked;}
function contar(){if(contador&&motivo)contador.textContent=hueco(T.contador,{n:String(motivo.value||'').length});}
if(casilla)casilla.addEventListener('change',function(){
  verMotivo();decir(estadoUrgencia,'');
  if(casilla.checked&&motivo&&motivo.focus)motivo.focus();
});
if(motivo)motivo.addEventListener('input',function(){contar();decir(estadoUrgencia,'');});
verMotivo();contar();
if(form)form.addEventListener('submit',async function(e){
  if(e&&e.preventDefault)e.preventDefault();
  if(!guardar||guardar.disabled||cerrada)return;
  guardar.disabled=true;guardar.textContent=T.guardando;decir(estadoUrgencia,'');
  var urgente=!!(casilla&&casilla.checked);
  try{
    var r=await enviar(D.urls.urgente,{urgente:urgente,motivo:urgente&&motivo?motivo.value:null});
    var d=await leer(r);
    if(r.ok){
      if(casilla)casilla.checked=d.urgente===true;
      if(motivo)motivo.value=d.motivo||'';
      verMotivo();contar();decir(estadoUrgencia,T.guardado,false);
    }else{
      decir(estadoUrgencia,d.message||T.noSeGuardo,true);
      if(d.error==='solicitud_cerrada')cerrar();
    }
  }catch(_){decir(estadoUrgencia,T.noSeGuardo,true);}
  finally{guardar.textContent=T.guardar;if(!cerrada)guardar.disabled=false;}
});
})();
`;

/** Huella del guion: cambia si y sólo si cambia el contenido. */
export const HUELLA_ESPERA_JS = huellaDeContenido(ESPERA_JS);

/** La `src` que pinta la página. Relativa al propio servidor: `script-src 'self'`. */
export const SRC_ESPERA_JS = `/espera/js/espera.js?v=${HUELLA_ESPERA_JS}`;

/** `Cache-Control` según la huella pedida: `immutable` sólo si cuadra; si no, revalidar siempre. */
export function cacheDelGuionDeEspera(pedida: unknown): string {
  return pedida === HUELLA_ESPERA_JS ? CACHE_CON_HUELLA : 'no-cache';
}
