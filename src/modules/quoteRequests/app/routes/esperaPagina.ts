// src/modules/quoteRequests/app/routes/esperaPagina.ts — SCRUM-2063 paso ④ · la PANTALLA de `/espera/:token`.
//
// Lo que ve el cliente que espera visita: su aviso, la fecha aproximada, sus fotos y la urgencia. La pinta el
// SERVIDOR (como la firma del parte, `albaranPublic.routes.ts`), y el guion (`esperaNavegador.ts`) solo
// añade lo que pasa al tocar: subir fotos y guardar la urgencia.
//
// 🔴 LAS TRES REGLAS DE ESTA PÁGINA:
//   1 · Textos: SOLO los firmados (P1-P29 de `docs/microcopy/2026-12-21-SCRUM-2063-lista-de-espera.md`,
//       SCRUM-1656 c.23793). Viven aquí y en `MENSAJES_DE_ESPERA`; el guion no lleva ninguno, le llegan en
//       el bloque de datos.
//   2 · CSP `script-src 'self'` y `style-src 'self'`: ni guion en línea ni un `style=`. El JS y el CSS se
//       sirven desde `/espera/js/…` y `/espera/css/…` con huella.
//   3 · El pie lleva SOLO el enlace «Privacidad» a `/privacidad`, como `precios.html`: lo decidió el fundador
//       (tarjeta `rgpd-pagina-espera-21dic`, 23-dic-2026). Una frase propia sería texto legal nuevo: a firma.
//
// Lo que NO enseña, a propósito: el puesto en la cola (SCRUM-2111), precios, ni el nombre o el teléfono
// del cliente. Y YaQu no envía nada: el botón de WhatsApp lo abre el cliente, sin texto escrito (P26).
import { esc } from '../../../../core/utils/utils';
import type { VistaDelCliente } from '../../domain/listaDeEspera';
import { SRC_ESPERA_JS } from './esperaNavegador';
import { HREF_ESPERA_CSS } from './esperaEstilo';

/**
 * Los textos de la página. Firmados por el orquestador por delegación del fundador, SCRUM-1656 comentario
 * 23793. `{…}` es un hueco que rellena el código. Los rechazos (P14-P16, P25, P27-P29) son los del
 * servidor (`MENSAJES_DE_ESPERA` en `esperaPublic.routes.ts`): un texto, un sitio.
 */
export const TEXTOS_DE_LA_PAGINA = {
  titulo: 'Tu aviso · {Negocio}', // P1
  titular: 'Tu aviso está anotado', // P2
  bajoTitular: '{Negocio} lo tiene en su lista de espera.', // P3
  rotuloDescripcion: 'Lo que pediste', // P4
  ventana: 'Visita aproximada: entre el {desde} y el {hasta}', // P5
  unDia: 'Visita aproximada: el {dia}', // P6
  aproximada: 'Es una fecha aproximada; {Negocio} te confirmará el día.', // P7
  sinFecha: 'Aún sin fecha. {Negocio} te avisará.', // P8
  actualizada: 'Fecha actualizada el {fecha}.', // P9
  tituloFotos: 'Fotos de la avería', // P10
  botonFotos: 'Añadir fotos', // P11
  ayudaFotos: 'Solo de la avería, sin personas.', // P12
  subiendo: 'Subiendo…', // P13
  altFoto: 'Foto {n} de la avería', // P17
  casillaUrgente: 'Es urgente', // P18
  rotuloMotivo: '¿Por qué?', // P19
  ejemploMotivo: 'Por ejemplo: sale agua', // P20
  contador: '{n}/280', // P21
  guardar: 'Guardar', // P22
  guardando: 'Guardando…', // P23
  guardado: '✓ Guardado.', // P24
  escribir: 'Escribir a {Negocio}', // P26
  privacidad: 'Privacidad', // el pie (tarjeta `rgpd-pagina-espera-21dic`)
} as const;

/** Lado largo de la foto que sube el navegador (decisión del orquestador, 21-dic: 1600 px, JPEG). */
export const LADO_MAX_FOTO = 1600;
/** Calidad del JPEG del lienzo: una foto de 1600 px queda muy por debajo del techo técnico de 5 MB. */
export const CALIDAD_JPEG = 0.85;
/** Id del bloque de datos. Un solo sitio lo define: el HTML lo pinta y el guion lo lee. */
export const ID_DATOS_ESPERA = 'espera-datos';

/** Los mensajes de rechazo que el guion necesita sin preguntar al servidor (P14, P15, P16, P25). */
export interface RechazosDeLaPagina { noSeSubio: string; tope: string; soloFotos: string; noSeGuardo: string }

const hueco = (plantilla: string, valores: Record<string, string | number>) =>
  plantilla.replace(/\{(\w+)\}/g, (todo, k) => (k in valores ? String(valores[k]) : todo));

// ── La fecha en palabras ─────────────────────────────────────────────────────────────────────────────
// `Intl` en `es-ES` da los nombres («martes», «enero») y el « de » entre día y mes: aquí no se escribe
// ningún nombre de día o de mes. Las fechas de la ventana son columnas `DATE` (medianoche UTC), así que se
// leen en UTC; la de «actualizada» es un instante y se lee en la zona del negocio.

function partes(fecha: Date, opciones: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat('es-ES', opciones).formatToParts(fecha);
}

/** «martes 12» o «martes 12 de enero». */
function diaDeLaSemana(diaISO: string, conMes: boolean): string {
  const p = partes(new Date(`${diaISO}T00:00:00.000Z`), { weekday: 'long', day: 'numeric', ...(conMes ? { month: 'long' } : {}), timeZone: 'UTC' });
  const valor = (tipo: string) => p.find((x) => x.type === tipo)?.value ?? '';
  const base = `${valor('weekday')} ${valor('day')}`;
  if (!conMes) return base;
  const iDia = p.findIndex((x) => x.type === 'day');
  const iMes = p.findIndex((x) => x.type === 'month');
  return base + p.slice(iDia + 1, iMes).map((x) => x.value).join('') + valor('month');
}

/** P5 o P6: la ventana en palabras. El mes una vez si coincide, dos si no (firma, P5). */
export function ventanaEnPalabras(visita: { desde: string; hasta: string }): string {
  if (visita.desde === visita.hasta) return hueco(TEXTOS_DE_LA_PAGINA.unDia, { dia: diaDeLaSemana(visita.desde, true) });
  const mismoMes = visita.desde.slice(0, 7) === visita.hasta.slice(0, 7);
  return hueco(TEXTOS_DE_LA_PAGINA.ventana, { desde: diaDeLaSemana(visita.desde, !mismoMes), hasta: diaDeLaSemana(visita.hasta, true) });
}

/** P9: «Fecha actualizada el 12 de enero.», con el día del negocio. */
export function fechaActualizada(instanteISO: string, zona: string): string {
  const p = partes(new Date(instanteISO), { day: 'numeric', month: 'long', timeZone: zona });
  return hueco(TEXTOS_DE_LA_PAGINA.actualizada, { fecha: p.map((x) => x.value).join('') });
}

/** Los datos, listos para un `<script type="application/json">`: un «</script>» en un texto no lo cierra. */
function datosParaLaPagina(datos: unknown): string {
  return JSON.stringify(datos).replace(/</g, '\\u003c');
}

/** Las miniaturas, por POSICIÓN (`/fotos/1` es la más antigua): nunca por id de adjunto. */
function miniaturas(llave: string, cuantas: number): string {
  let out = '';
  for (let n = 1; n <= cuantas; n++) {
    const src = `/espera/${llave}/fotos/${n}`;
    out += `<li><a class="espera-foto" href="${src}" target="_blank" rel="noopener"><img src="${src}" alt="${esc(hueco(TEXTOS_DE_LA_PAGINA.altFoto, { n }))}" loading="lazy" width="160" height="160"/></a></li>`;
  }
  return out;
}

/**
 * La página entera. `vista` es la MISMA que devuelve `GET /espera/:token/datos` (`vistaDelCliente`): lo que
 * no está ahí no se pinta. `rechazos` son los mensajes firmados del servidor; `zona`, la del negocio.
 */
export function paginaDeEspera(llave: string, vista: VistaDelCliente, rechazos: RechazosDeLaPagina & { yaAtendido: string }, zona: string): string {
  const T = TEXTOS_DE_LA_PAGINA;
  const negocio = vista.negocio.nombre;
  const N = { Negocio: negocio };
  const enTope = vista.fotos >= vista.fotosMax;

  const cabecera = vista.negocio.logoUrl
    ? `<img class="espera-logo" src="${esc(vista.negocio.logoUrl)}" alt=""/>`
    : `<span class="espera-inicial" aria-hidden="true">${esc((negocio || '?').charAt(0).toUpperCase())}</span>`;

  const visita = vista.visita
    ? `<p class="espera-fecha">${esc(ventanaEnPalabras(vista.visita))}</p>`
      + `<p class="espera-nota">${esc(hueco(T.aproximada, N))}</p>`
    : `<p class="espera-fecha espera-fecha--sin">${esc(hueco(T.sinFecha, N))}</p>`;
  const actualizada = vista.visitaActualizadaAt
    ? `<p class="espera-nota">${esc(fechaActualizada(vista.visitaActualizadaAt, zona))}</p>` : '';

  const subir = vista.cerrada ? '' : `
      <input class="espera-archivo" type="file" id="espera-archivo" accept="image/*" multiple hidden/>
      <button class="espera-boton espera-boton--principal" type="button" id="espera-anadir"${enTope ? ' disabled' : ''}>${esc(T.botonFotos)}</button>
      <p class="espera-ayuda">${esc(T.ayudaFotos)}</p>
      <p class="espera-estado" id="espera-fotos-estado" role="status" aria-live="polite">${enTope ? esc(rechazos.tope) : ''}</p>`;

  const urgencia = vista.cerrada ? '' : `
    <section class="espera-tarjeta">
      <form class="espera-urgencia" id="espera-urgencia" novalidate>
        <label class="espera-interruptor">
          <input type="checkbox" role="switch" id="espera-urgente"${vista.urgente ? ' checked' : ''}/>
          <span>${esc(T.casillaUrgente)}</span>
        </label>
        <div class="espera-motivo" id="espera-motivo-caja"${vista.urgente ? '' : ' hidden'}>
          <label class="espera-rotulo" for="espera-motivo">${esc(T.rotuloMotivo)}</label>
          <textarea id="espera-motivo" rows="3" maxlength="280" placeholder="${esc(T.ejemploMotivo)}">${esc(vista.motivo || '')}</textarea>
          <p class="espera-contador" id="espera-contador">${esc(hueco(T.contador, { n: (vista.motivo || '').length }))}</p>
        </div>
        <button class="espera-boton" type="submit" id="espera-guardar">${esc(T.guardar)}</button>
        <p class="espera-estado" id="espera-urgencia-estado" role="status" aria-live="polite"></p>
      </form>
    </section>`;

  const whatsapp = vista.negocio.whatsapp ? String(vista.negocio.whatsapp).replace(/\D/g, '') : '';
  const escribir = whatsapp
    ? `<a class="espera-boton espera-boton--wa" href="https://wa.me/${whatsapp}" target="_blank" rel="noopener noreferrer">${esc(hueco(T.escribir, N))}</a>` : '';

  const datos = {
    urls: { datos: `/espera/${llave}/datos`, fotos: `/espera/${llave}/fotos`, urgente: `/espera/${llave}/urgente`, foto: `/espera/${llave}/fotos/` },
    fotos: vista.fotos,
    fotosMax: vista.fotosMax,
    ladoMax: LADO_MAX_FOTO,
    calidad: CALIDAD_JPEG,
    textos: {
      botonFotos: T.botonFotos, subiendo: T.subiendo, altFoto: T.altFoto, contador: T.contador,
      guardar: T.guardar, guardando: T.guardando, guardado: T.guardado,
      noSeSubio: rechazos.noSeSubio, tope: rechazos.tope, soloFotos: rechazos.soloFotos, noSeGuardo: rechazos.noSeGuardo,
    },
  };

  return `<!doctype html>
<html lang="es"><head>
<meta charset="utf-8"/><title>${esc(hueco(T.titulo, N))}</title>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<meta name="theme-color" content="#16a34a"/>
<meta name="robots" content="noindex, nofollow"/>
<meta name="referrer" content="no-referrer"/>
<link rel="stylesheet" href="/fonts/inter.css"/>
<link rel="stylesheet" href="${HREF_ESPERA_CSS}"/>
</head>
<body>
<main class="espera">
  <header class="espera-negocio">${cabecera}<p class="espera-negocio-nombre">${esc(negocio)}</p></header>
  <section class="espera-tarjeta">
    <h1 class="espera-titular">${esc(T.titular)}</h1>
    <p class="espera-sub">${esc(hueco(T.bajoTitular, N))}</p>
    ${vista.cerrada ? `<p class="espera-atendido" role="status">${esc(rechazos.yaAtendido)}</p>` : ''}
    <div class="espera-visita">${visita}${actualizada}</div>
    <h2 class="espera-rotulo">${esc(T.rotuloDescripcion)}</h2>
    <p class="espera-descripcion">${esc(vista.descripcion)}</p>
  </section>
  <section class="espera-tarjeta" aria-labelledby="espera-fotos-titulo">
    <h2 class="espera-seccion" id="espera-fotos-titulo">${esc(T.tituloFotos)}</h2>
    <ul class="espera-fotos" id="espera-fotos">${miniaturas(llave, vista.fotos)}</ul>${subir}
  </section>${urgencia}
  ${escribir}
  <footer class="espera-pie" id="espera-pie"><a href="/privacidad">${esc(T.privacidad)}</a></footer>
</main>
<script type="application/json" id="${ID_DATOS_ESPERA}">${datosParaLaPagina(datos)}</script>
<script src="${SRC_ESPERA_JS}"></script>
</body></html>`;
}
