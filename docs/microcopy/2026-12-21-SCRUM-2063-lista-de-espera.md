# Lista de espera: la página del cliente y el panel · SCRUM-2063 (paso ④)

**Aprobado por el orquestador por delegación del fundador** el 2026-12-21 — SCRUM-1656 comentario 23793.

Propuestos por la S4 el 2026-12-21 (P1-P61) y firmados tal cual, con un cambio: P15 dice **10** fotos, no 5.
`{…}` es un hueco que rellena el código. `{Negocio}` es el nombre del negocio, el mismo que la página del parte
(`legalName` o, si no hay, `name`).

**Cómo está escrita esta ficha.** Una línea de cita (`>`) en `docs/microcopy/` es un texto firmado que el código YA
pinta, y el guard de SCRUM-514 lo busca en el código. Este paso entra en dos PR: el del SERVIDOR pinta solo los
mensajes de rechazo de `/espera` (van abajo, en cita); el de la PANTALLA pinta el resto, que mientras tanto sigue en
tabla, firmado pero sin aplicar. Al aplicarse, cada uno pasa de la tabla a la cita en el mismo PR que lo pinta.

## Las dos decisiones que acompañan a la firma

**1 · El puesto en la cola.** Este MVP enseña **solo la fecha**, que es el valor por defecto que fijó el fundador
(tarjeta `espera-puesto-cola`, 14-dic 16:20:44Z: «podriamos tener las dos y que marquen lo que queiren ellos?»).
La frase «Tienes N trabajos delante» no se pinta. El ajuste «fecha y puesto», su casilla en Ajustes y sus textos
van a **SCRUM-2111** (carril de la S4). No se borra su decisión: se aplaza.

**2 · Las fotos.** No se borran. El navegador las reduce antes de subirlas (lado largo 1600 px, JPEG) y el
cliente no ve ningún límite de MB (tarjeta `mejoras-3-decidir`, 14-dic 16:16:55Z, punto 7). El servidor guarda un
techo técnico de 5 MB por foto, el del parte, que una foto ya reducida no alcanza. **10 fotos por solicitud,
contando las que llegaron por el bot.**

**Aviso de privacidad:** sin aviso RGPD en esta página. Pendiente del fundador (tarjeta `rgpd-pagina-espera-21dic`);
la página deja un hueco al pie, SIN texto, para un posible enlace «Privacidad» a `/privacidad`, como en `precios.html`.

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

## A · La página del cliente — firmados, se aplican en el PR de la pantalla

| nº | dónde | texto firmado |
|---|---|---|
| P1 | título de la pestaña | Tu aviso · {Negocio} |
| P2 | titular | Tu aviso está anotado |
| P3 | bajo el titular | {Negocio} lo tiene en su lista de espera. |
| P4 | rótulo de la descripción | Lo que pediste |
| P5 | ventana de varios días | Visita aproximada: entre el {lunes 12} y el {viernes 16 de enero} (el mes una vez si coincide, dos si no) |
| P6 | ventana de un solo día | Visita aproximada: el {lunes 12 de enero} |
| P7 | bajo la ventana | Es una fecha aproximada; {Negocio} te confirmará el día. |
| P8 | sin fecha | Aún sin fecha. {Negocio} te avisará. |
| P9 | si la fecha cambió | Fecha actualizada el {12 de enero}. |
| P10 | título de las fotos | Fotos de la avería |
| P11 | botón | Añadir fotos |
| P12 | ayuda bajo el botón | Solo de la avería, sin personas. |
| P13 | mientras sube | Subiendo… |
| P17 | texto alternativo de cada miniatura | Foto {n} de la avería |
| P18 | casilla | Es urgente |
| P19 | rótulo del motivo | ¿Por qué? |
| P20 | ejemplo dentro del campo | Por ejemplo: sale agua |
| P21 | contador del motivo | {n}/280 |
| P22 | botón | Guardar |
| P23 | mientras guarda | Guardando… |
| P24 | al guardar | ✓ Guardado. |
| P26 | botón a WhatsApp del profesional (sin texto escrito; si no hay WhatsApp, no sale) | Escribir a {Negocio} |

**Sin pintar, a propósito:** la posición en la cola (decisión 1), los precios y los datos del cliente. La página no
dice su nombre ni su teléfono: no los necesita.

## B · El panel, Solicitudes — firmados, se aplican en el PR de la pantalla

**Apuntar en espera** (modal):

| nº | dónde | texto firmado |
|---|---|---|
| P30 | botón de la cabecera | + Apuntar en espera |
| P31 | título del modal | Apuntar en espera |
| P32 | campo | Nombre del cliente |
| P33 | campo | Móvil |
| P34 | campo | Qué necesita |
| P35 | campo | Zona (opcional) |
| P36 | grupo de fechas | Visita aproximada |
| P37 | primera fecha | Desde |
| P38 | segunda fecha | Hasta |
| P39 | casilla | Aún sin fecha |
| P40 | casilla J3 del alta | Baja de WhatsApp: no enviarle más mensajes (el cliente lo pidió) |
| P41 | botón | Apuntar |
| P42 | botón | Cancelar |
| P43 | falta el nombre | Escribe el nombre del cliente. |
| P44 | falta el móvil | Escribe el móvil del cliente. |
| P45 | falta qué necesita | Escribe qué necesita. |
| P46 | una fecha sin la otra | Pon las dos fechas o marca “Aún sin fecha”. |
| P47 | fechas al revés | La segunda fecha no puede ser anterior a la primera. |
| P48 | al apuntar | Apuntado en espera. |
| P49 | el móvil ya era de un cliente | {nombre} ya era cliente: la solicitud va a su ficha. |

**La tarjeta de cada solicitud**:

| nº | dónde | texto firmado |
|---|---|---|
| P50 | marca | 🔴 Urgente |
| P51 | motivo, bajo la marca | “{motivo}” |
| P52 | fotos | 📷 {n} fotos (con 1: «📷 1 foto») |
| P53 | ventana | Visita: {12–16 ene} (un día: «Visita: {12 ene}») |
| P54 | sin ventana | Sin fecha |
| P55 | días esperando | Esperando {n} días (con 1: «Esperando 1 día»; con 0: «Esperando desde hoy») |
| P56 | botón sin fecha | Poner fecha |
| P57 | botón con fecha | Cambiar fecha |
| P58 | botón | Mandar enlace por mi WhatsApp |
| P59 | sin móvil del cliente | Copiar enlace |
| P60 | al copiar | ✓ Enlace copiado. |

**El mensaje ya escrito del botón P58** (lo manda el profesional desde SU WhatsApp; YaQu no envía nada):

| nº | texto firmado |
|---|---|
| P61 | Hola {nombre}, soy {Negocio}. Te he apuntado para la visita. Aquí ves la fecha aproximada y puedes mandarme fotos de la avería: {enlace} |

**El orden de la lista** (sin texto): en «Pendientes», primero las urgentes, luego por la fecha aproximada (las
sin fecha al final) y luego por antigüedad, la más antigua primero. «Todas» y «Completadas» siguen como hoy, la
más reciente primero: son historial, y con el tope de 50 el orden de espera dejaría fuera las últimas.

## Lo que queda sin firmar en esta pantalla, y no cambia

El subtítulo «Peticiones enviadas por clientes desde su portal.» y el vacío «Cuando un cliente pulse "Solicitar
presupuesto" en su portal, aparecerá aquí.» ya no son del todo ciertos (llegan también del bot y a mano). No se
tocan en este ticket (firma, punto 6); van como hallazgo en `docs/master/SCRUM-2063.md`.
