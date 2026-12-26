# SCRUM-2198 — Revisiones de alarmas

## 2198e · Las listas anual y trimestral de fábrica, y su validación (módulo puro)

**Puesto:** S1 · **Rama:** `scrum-2198e-listas-de-alarmas` · 26-dic-2026
**Medido contra:** `origin/main` = `f1cca02e151499d69f9de4e2fb8a287ff7395157` · 2026-12-26T23:00:59Z
A9: sin fallo que generalice — es una pieza nueva, no un defecto.
Mutaciones: catálogo → `tests/scrum2198e-listas-de-alarmas.test.mjs`

`src/modules/jobs/domain/listasDeAlarmas.ts`. Nadie lo llama todavía: sin rutas, sin base y sin pantalla.

### La norma, leída en el BOE consolidado el 26-dic-2026

| Norma | Qué se usa | Vigente desde |
|---|---|---|
| [Orden INT/316/2011](https://www.boe.es/buscar/act.php?id=BOE-A-2011-3170) | art. 5, anexos II y III | 18-ago-2011 (última actualización de la orden, 9-sep-2020: no toca ni el artículo ni los anexos) |
| [RD 2364/1994](https://www.boe.es/buscar/act.php?id=BOE-A-1995-608) | art. 43 | 11-mar-2010 |
| RD 2364/1994 | art. 135 | 13-dic-2001 |
| [Orden INT/314/2011](https://www.boe.es/buscar/act.php?id=BOE-A-2011-3168) | art. 14.3 | 18-ago-2011 |

Las tres constan en el BOE sin derogar. La disposición transitoria tercera de la Orden INT/316/2011 deja vigentes los anexos II y III «hasta el
momento de la entrada en vigor de la Norma EN ó UNE, en la que se desarrollen los procedimientos para la realización de estas revisiones».

| Lista | Cada | Máximo entre dos | Artículo |
|---|---|---|---|
| Anual | 12 meses | 14 meses | 43.2 |
| Trimestral | 3 meses | 4 meses | 43.1 |

### Lista anual, punto a punto

| Punto | De dónde sale |
|---|---|
| La central receptora ha puesto el sistema en pruebas | anexo II, «Situación de pruebas» |
| Registro de incidencias sacado (últimos 15 días, si caben) | anexo II, «Situación de pruebas» |
| El registro no muestra fallos de alimentación | anexo II, «Alimentación del sistema» |
| Llega corriente de la red | anexo II, «Alimentación del sistema» |
| Toma de tierra correcta | anexo II, «Alimentación del sistema» |
| Salidas auxiliares con red: unos 13,8 V (±5 %) | anexo II, «Alimentación del sistema» |
| Salidas auxiliares solo con batería: unos 12 V (±5 %) | anexo II, «Alimentación del sistema» |
| Carga de la batería: unos 13,8 V (±5 %) | anexo II, «Alimentación del sistema» |
| La batería no pasa de 6 años (si pasa, cámbiala) | anexo II, «Alimentación del sistema» |
| Corte de red de 1 minuto: el fallo y la vuelta salen en el teclado y llegan a la central receptora | anexo II, «Alimentación del sistema» |
| Batería quitada 1 minuto: el fallo y la vuelta salen en el teclado y llegan a la central receptora | anexo II, «Alimentación del sistema» |
| El tamper funciona (grados 2 y 3) | anexo II, «CIE o Central» |
| El antidespegue funciona, si lo lleva (grado 3) | anexo II, «CIE o Central» |
| Tornillos, bisagras y cerradura de la caja, bien | anexo II, «CIE o Central» |
| Cables y conexiones por dentro, bien | anexo II, «CIE o Central» |
| Los usuarios no tienen problemas al usarla (pregúntales) | anexo II, «ACE(s) o teclado(s)» |
| Pantalla, teclas, luces y zumbador funcionan | anexo II, «ACE(s) o teclado(s)» |
| El tamper del teclado funciona (grados 2 y 3) | anexo II, «ACE(s) o teclado(s)» |
| El antidespegue del teclado funciona (grado 3) | anexo II, «ACE(s) o teclado(s)» |
| Probado y funciona | anexo II, «Detectores y actuadores manuales» |
| Cubren su zona: no los tapan muebles, cajas ni carteles | anexo II, «Detectores y actuadores manuales» |
| Pulsadores de atraco y otros avisos manuales funcionan | anexo II, «Detectores y actuadores manuales» |
| Tamper de varios detectores, al azar: llega a la central receptora (grados 2 y 3) | anexo II, «Detectores y actuadores manuales» |
| Al tapar los volumétricos antienmascaramiento, llega el aviso a la central receptora (grado 3) | anexo II, «Detectores y actuadores manuales» |
| Las pruebas de los detectores salen en el registro | anexo II, «Detectores y actuadores manuales» |
| Un usuario la conecta con su código, partición a partición | anexo II, «Operativa habitual» |
| El tiempo de salida es correcto | anexo II, «Operativa habitual» |
| Con una alarma de robo suenan las sirenas | anexo II, «Operativa habitual» |
| El grabador de vídeo responde a robo y a atraco | anexo II, «Operativa habitual» |
| La alarma llega a tiempo a la central receptora: unos 20 s por línea fija o GSM, casi al momento por IP o GPRS | anexo II, «Comunicaciones» |
| Responde a una llamada entrante, aunque comparta línea | anexo II, «Comunicaciones» |
| Con dos vías: al cortar la principal, avisa por la otra en 1 minuto más o menos | anexo II, «Comunicaciones» |
| Con dos vías: al quitar la antena GSM y perder cobertura, avisa por la línea fija | anexo II, «Comunicaciones» |
| Con dos vías: sin la principal, las alarmas llegan por la otra | anexo II, «Comunicaciones» |
| Con dos vías: la principal está conectada otra vez | anexo II, «Comunicaciones» |
| La central receptora entra a distancia por todas las vías y puede manejar el sistema | anexo II, «Contacto bidireccional» |
| Las señales de test automático salen enviadas en el registro | anexo III, «Funciones automáticas de test» |
| La central receptora confirma que le han llegado todas las señales | anexo II, «Situación de pruebas» |
| Registro final sacado: están todas las pruebas | anexo II, «Registro final» |
| La central receptora ha quitado el modo de pruebas | **práctica habitual** |

### Lista trimestral, punto a punto

| Punto | De dónde sale |
|---|---|
| La central receptora ha puesto el sistema en pruebas | **práctica habitual** |
| Llega corriente de la red | anexo III, «Objetivos» |
| La batería funciona | anexo III, «Objetivos» |
| Un fallo de red llega a la central receptora (puede tardar) | anexo III, «Funciones automáticas de test» |
| Un fallo de batería llega a la central receptora | anexo III, «Funciones automáticas de test» |
| Probado y funciona | anexo III, «Objetivos» |
| Pulsadores de atraco y otros avisos manuales funcionan | anexo III, «Objetivos» |
| Las sirenas suenan | anexo III, «Objetivos» |
| Los avisos llegan a la central receptora por todas las vías | anexo III, «Objetivos» |
| Las señales de test automático salen enviadas en el registro | anexo III, «Funciones automáticas de test» |
| Registro de incidencias sacado y revisado | anexo III, «Funciones automáticas de test» |
| Los usuarios no tienen problemas al usarla (pregúntales) | anexo III, «Objetivos» |
| La empresa que la instaló certificó las funciones de test | anexo III, «Alternativa automatizada y bidireccional» |
| La conexión a distancia se ha probado cada mes, por todas las vías | anexo III, «Alternativa automatizada y bidireccional» |
| El cliente, por teléfono, ha activado el atraco y los detectores | anexo III, «Alternativa automatizada y bidireccional» |
| La central receptora ha quitado el modo de pruebas | **práctica habitual** |

### Decisiones

- Un punto «por elemento» en una instalación sin elementos apuntados se contesta una vez. Si no, saldría completa sin probar un detector.
- «Completa» es nada sin contestar. Un «mal» cuenta solo con su nota (SCRUM-2198 c.25086): sin ella se guarda a medias y sigue pendiente. Una
  nota o una foto sin resultado tampoco cuenta.
- La anual lleva un punto del anexo III (las señales de test automático): con él mira todo lo de la trimestral, salvo lo de hacerla a
  distancia. Lo comprueba la prueba ③. Que una visita valga por las dos **no lo dice la norma**: es una lectura.
- La validación devuelve códigos, no frases.

### Límites

- 🟠 Ningún abogado ha revisado las listas ni los plazos. Son datos que el profesional puede editar.
- 🟠 No se ha comprobado si ya hay una norma UNE que sustituya a los anexos: el catálogo de UNE no está en el BOE.
- 🔴 `tests/scrum411-exports-inalcanzables.test.mjs` cae: nadie llama aún al módulo (5 inalcanzables, tope 4). No se ha subido el tope: baja solo
  cuando la segunda mitad de la tarea lo use desde sus rutas.
- 🟠 La copia firmada que hay que dar al usuario no es un punto: se entrega después de firmar, y la lista se cierra al firmar.

Textos: `docs/microcopy/2026-12-26-SCRUM-2198-listas-de-alarmas.md`, firmados en SCRUM-2198 comentario 25086.

| Aceptación | Dónde se ve |
|---|---|
| Las dos plantillas, con plazos, norma y fecha del texto | `PLANTILLAS_DE_ALARMA`; pruebas ① y ② |
| Validación cerrada de los puntos y de lo contestado | pruebas ④, ⑥, ⑦ y ⑨ |
| «¿Está completa?» = nada sin contestar | pruebas ⑤, ⑧ y ⑩ |
| Editar una lista sube su versión; otro comercio no la ve | NO HECHO → segunda mitad de la tarea, con las rutas |
| Comprobado en yaqu.app | NO HECHO → nada lo usa todavía |
