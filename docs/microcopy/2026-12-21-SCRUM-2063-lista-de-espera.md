# Lista de espera: la página del cliente y el panel · SCRUM-2063 (paso ④)

**Aprobado por el orquestador por delegación del fundador** el 2026-12-21 — SCRUM-1656 comentario 23793.

Propuestos por la S4 el 2026-12-21 (P1-P61) y firmados tal cual, con un cambio: P15 dice **10** fotos, no 5.
`{…}` es un hueco que rellena el código. `{Negocio}` es el nombre del negocio, el mismo que la página del parte
(`legalName` o, si no hay, `name`).

**Cómo está escrita esta ficha.** Una línea de cita (`>`) en `docs/microcopy/` es un texto firmado que el código YA
pinta, y el guard de SCRUM-514 lo busca en el código. Este paso entró en dos PR: el del SERVIDOR pintó los mensajes
de rechazo de `/espera`; el de la PANTALLA (rama `scrum-2063-paso4-pantalla`) pinta el resto, y con él **todos los
textos de la ficha pasan a cita**: firmados (SCRUM-1656 c.23793) y aplicados. Donde va `{…}`, la cita es una
plantilla; sus variantes sin hueco («📷 1 foto», «Esperando 1 día», «Esperando desde hoy») van en cita aparte.

## Las dos decisiones que acompañan a la firma

**1 · El puesto en la cola.** Este MVP enseña **solo la fecha**, que es el valor por defecto que fijó el fundador
(tarjeta `espera-puesto-cola`, 14-dic 16:20:44Z: «podriamos tener las dos y que marquen lo que queiren ellos?»).
La frase «Tienes N trabajos delante» no se pinta. El ajuste «fecha y puesto», su casilla en Ajustes y sus textos
van a **SCRUM-2111** (carril de la S4). No se borra su decisión: se aplaza.

**2 · Las fotos.** No se borran. El navegador las reduce antes de subirlas (lado largo 1600 px, JPEG) y el
cliente no ve ningún límite de MB (tarjeta `mejoras-3-decidir`, 14-dic 16:16:55Z, punto 7). El servidor guarda un
techo técnico de 5 MB por foto, el del parte, que una foto ya reducida no alcanza. **10 fotos por solicitud,
contando las que llegaron por el bot.**

**Aviso de privacidad:** solo el enlace al pie, a `/privacidad`, como en `precios.html`. **Lo decidió el fundador**
(tarjeta `rgpd-pagina-espera-21dic`, 2026-12-23T02:03:48Z: «lo que recomiendes»; la tarjeta recomendaba solo el enlace):

> Privacidad

## A · La página del cliente, `yaqu.app/espera/{token}` — lo que pinta el servidor

Lo que el servidor contesta en `message` y la página enseña tal cual (`esperaPublic.routes.ts`, `MENSAJES_DE_ESPERA`).

P14, la foto no se pudo subir:

> No se ha podido subir la foto. Inténtalo de nuevo.

P15, ya hay 10 fotos (contando las del bot):

> Has llegado al máximo de 10 fotos.

P16, lo que se sube no es una imagen (por su contenido, no por lo que dice ser):

> Solo se pueden subir fotos.

P25, la urgencia no se pudo guardar:

> No se pudo guardar. Inténtalo de nuevo.

P27, la solicitud ya está atendida (`done`): solo se lee, sin fotos nuevas ni urgencia:

> {Negocio} ya ha atendido este aviso.

P28, demasiadas peticiones (429): el `RESPUESTA_DEMASIADOS_INTENTOS` de `rateLimit.ts`, sin cambios:

> Demasiados intentos seguidos. Espera unos minutos y vuelve a intentarlo.

P29, un enlace que no existe (404): el titular del aviso de `publicNotFound.ts`, sin cambios:

> Este enlace no corresponde a ningún documento activo.

## A · La página del cliente — lo que pinta la pantalla

Aplicados en `src/modules/quoteRequests/app/routes/esperaPagina.ts` (`TEXTOS_DE_LA_PAGINA`); los que cambian al
tocar (P13, P21, P23, P24) llegan al guion en el bloque de datos de la página.

P1, título de la pestaña:

> Tu aviso · {Negocio}

P2, titular:

> Tu aviso está anotado

P3, bajo el titular:

> {Negocio} lo tiene en su lista de espera.

P4, rótulo de la descripción:

> Lo que pediste

P5, ventana de varios días (el mes una vez si coincide, dos si no; los nombres los da `Intl` en `es-ES`):

> Visita aproximada: entre el {lunes 12} y el {viernes 16 de enero}

P6, ventana de un solo día:

> Visita aproximada: el {lunes 12 de enero}

P7, bajo la ventana:

> Es una fecha aproximada; {Negocio} te confirmará el día.

P8, sin fecha:

> Aún sin fecha. {Negocio} te avisará.

P9, si la fecha cambió (el día en la zona del negocio):

> Fecha actualizada el {12 de enero}.

P10, título de las fotos:

> Fotos de la avería

P11, botón:

> Añadir fotos

P12, ayuda bajo el botón:

> Solo de la avería, sin personas.

P13, mientras sube:

> Subiendo…

P17, texto alternativo de cada miniatura:

> Foto {n} de la avería

P18, casilla:

> Es urgente

P19, rótulo del motivo:

> ¿Por qué?

P20, ejemplo dentro del campo:

> Por ejemplo: sale agua

P21, contador del motivo:

> {n}/280

P22, botón:

> Guardar

P23, mientras guarda:

> Guardando…

P24, al guardar:

> ✓ Guardado.

P26, botón a WhatsApp del profesional (sin texto escrito; si el negocio no tiene WhatsApp, no sale):

> Escribir a {Negocio}

**Sin pintar, a propósito:** la posición en la cola (decisión 1), los precios y los datos del cliente. La página no
dice su nombre ni su teléfono: no los necesita.

## B · El panel, Solicitudes — lo que pinta la pantalla

Aplicados en `public/dashboard/js/quoteRequestsView.js`. Apuntar, la fecha y el enlace son **solo de admin**
(firma, punto 4); el técnico ve la tarjeta igual.

**Apuntar en espera** (modal). P30, botón de la cabecera:

> + Apuntar en espera

P31, título del modal:

> Apuntar en espera

P32, P33, P34 y P35, los campos:

> Nombre del cliente

> Móvil

> Qué necesita

> Zona (opcional)

P36, el grupo de fechas (y título del modal de la fecha); P37 y P38, sus dos campos:

> Visita aproximada

> Desde

> Hasta

P39, casilla:

> Aún sin fecha

P40, la casilla J3 del alta:

> Baja de WhatsApp: no enviarle más mensajes (el cliente lo pidió)

P41 y P42, botones:

> Apuntar

> Cancelar

P43, falta el nombre:

> Escribe el nombre del cliente.

P44, falta el móvil (y también cuando la ruta lo rechaza por no válido, `movil_no_valido`):

> Escribe el móvil del cliente.

P45, falta qué necesita:

> Escribe qué necesita.

P46, una fecha sin la otra:

> Pon las dos fechas o marca “Aún sin fecha”.

P47, fechas al revés:

> La segunda fecha no puede ser anterior a la primera.

P48, al apuntar:

> Apuntado en espera.

P49, el móvil ya era de un cliente:

> {nombre} ya era cliente: la solicitud va a su ficha.

**La tarjeta de cada solicitud.** P50, la marca:

> 🔴 Urgente

P51, el motivo, bajo la marca:

> “{motivo}”

P52, las fotos (solo fotos: un audio del bot no cuenta), y con una:

> 📷 {n} fotos

> 📷 1 foto

P53, la ventana, y la de un día:

> Visita: {12–16 ene}

> Visita: {12 ene}

P54, sin ventana:

> Sin fecha

P55, días esperando; con 1 y con 0:

> Esperando {n} días

> Esperando 1 día

> Esperando desde hoy

P56 y P57, el botón de la fecha sin ella y con ella (también el botón del modal):

> Poner fecha

> Cambiar fecha

P58, el botón, cuando el cliente tiene número para WhatsApp (el móvil o, si no hay, el teléfono: la misma regla que
Clientes, `contactoDelCliente`):

> Mandar enlace por mi WhatsApp

P59, sin ningún número del cliente:

> Copiar enlace

P60, al copiar:

> ✓ Enlace copiado.

**El mensaje ya escrito del botón P58** (lo manda el profesional desde SU WhatsApp; YaQu no envía nada). P61:

> Hola {nombre}, soy {Negocio}. Te he apuntado para la visita. Aquí ves la fecha aproximada y puedes mandarme fotos de la avería: {enlace}

**El orden de la lista** (sin texto): en «Pendientes», primero las urgentes, luego por la fecha aproximada (las
sin fecha al final) y luego por antigüedad, la más antigua primero. «Todas» y «Completadas» siguen como hoy, la
más reciente primero: son historial, y con el tope de 50 el orden de espera dejaría fuera las últimas.

## Lo que queda sin firmar en esta pantalla, y no cambia

El subtítulo «Peticiones enviadas por clientes desde su portal.» y el vacío «Cuando un cliente pulse "Solicitar
presupuesto" en su portal, aparecerá aquí.» ya no son del todo ciertos (llegan también del bot y a mano). No se
tocan en este ticket (firma, punto 6); van como hallazgo en `docs/master/SCRUM-2063.md`.
