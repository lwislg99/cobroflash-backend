# SCRUM-2147 · máster: tres planes como la web, portada oscura, gestorías con enlace propio, precios del albarán solo del jefe e Inicio con lo aceptado (S0) · rama `scrum-2147-master-decisiones-del-fundador`

**Medido contra:** `origin/main` = `9efcb5bf8f2fb05a6c0d2a5ccdda143e9c863cc2` · 2026-12-23T13:07:29Z

**Firma (citas literales de `eventos.log` del panel).** El botón `si` se lee con el texto que tenía en su tarjeta:

- Línea 709: `{"item":"master-tres-planes-23dic","respuesta":"si",…,"cuando":"2026-12-23T12:12:41.546Z"}`. Botón: «Sí, que diga lo mismo que la web». La tarjeta preguntaba «¿Cambio el plan maestro para que diga lo mismo que la web?» y añadía: «De paso corrijo dos frases viejas: la que describe la portada como clara (ahora es oscura), y añado las gestorías a los enlaces propios de tiendas y asociaciones».
- Línea 708: `{"item":"decisiones-23dic-tarde",…,"texto":"la 5 me gusta lo de mandar el parte por wasap … dale lod e ams loq ue em recomiendas",…,"cuando":"2026-12-23T12:12:09.498Z"}`. El punto 4 de la tarjeta: «Ya firmaste que solo el jefe escribe los precios. Falta apuntarlo en el plan maestro […]. Recomiendo: sí». La regla es del 12-nov (SCRUM-1712 c.21706, «firmo lo que dices»).
- Línea 715: `{"item":"inicio-aceptado-23dic","respuesta":"si",…,"cuando":"2026-12-23T12:23:25.868Z"}`. Botón: «Sí, que el Inicio lo sume».

A9: sin fallo que generalice — es un cambio de máster firmado, no la cura de un defecto de código.

**Qué cambia en `docs/YAQU_MASTER.md`** (8 líneas; no se añade ni se quita ninguna, para no mover las citas `YAQU_MASTER.md:<n>`; lo viejo queda tachado, salvo la fórmula de la 178, que se amplía):

| línea | antes | después |
|---|---|---|
| 31, 59, 212, 1700 (W1) | un solo plan público; Equipo a 59 € sin publicar; tercer plan «nunca antes de 300 pagantes» | tres planes públicos, IVA incluido: Autónomo 19,90 €, Equipo 39 €, Empresa 79 € al mes. Los fundadores siguen en 9,90 €/mes |
| 178 (Parte E) | en juego = pendiente de aceptar + pendiente de cobrar | se suma «aceptado sin facturar» |
| 444 (A22) | «Secciones alternadas blanco/verde-suave» | tachado: describía la portada clara |
| 678 (Parte S, S1) | no decía nada | los precios del albarán solo los escribe el jefe |
| 1760 (Y2) | tiendas y asociaciones | tiendas, asociaciones y gestorías |

**Qué NO cambia:** ningún precio ni cobro, ni código, ni páginas públicas. La cifra del Inicio la construye su propio ticket.

**Lo que ninguna tarjeta nombra y por eso NO se ha tocado:** el precio anual de Equipo y Empresa (390 € y 790 € en la web) y sus topes de personas (5 y 15); «Sin add-ons hasta F3» de W1, frente al soporte y la puesta en marcha que vende la web; W2/W3 y las líneas 64, 1018, 1029 y 1804, que aún hablan de Equipo «manual» o de precio único.

**Relación con SCRUM-2108:** aplica su propuesta de los tres planes en lo que cubre la firma.

---

## SCRUM-2147 b · los cuatro choques que quedaban con la web (S0) · rama `scrum-2147b-master-choques-de-precios`

**Medido contra:** `origin/main` = `4942b9dfdcc8684ba9905f87c0439473de0819d7` · 2026-12-23T14:44:12Z

**Firma.** El fundador, tarjeta `master-choques-precios-23dic` del panel, 23-dic-2026 14:12:41Z, botón «Sí, lo que recomiendas», a los cuatro choques de SCRUM-2147 c.24144. Lo recoge c.24181.

A9: sin fallo que generalice — es un cambio de máster firmado, no la cura de un defecto de código.

**Qué cambia en `docs/YAQU_MASTER.md`** (8 líneas; no se añade ni se quita ninguna; lo viejo queda tachado):

| choque | línea | antes | después |
|---|---|---|---|
| ① anual y personas | 1700 (W1) | Equipo 39 €/mes · Empresa 79 €/mes | Equipo, también 390 €/año, hasta 5 personas · Empresa, también 790 €/año, hasta 15 |
| ② extras | 1700 (W1) | «Sin add-ons hasta F3» | salvo el soporte y la puesta en marcha, que se venden aparte |
| ② extras | 1701 (W2) | soporte incluido, y prioritario en Equipo | el soporte se vende aparte |
| ③ restos | 64 | «Plan Equipo (manual) para instaladoras de 3-10 técnicos» | Equipo, hasta 5 personas, o Empresa, hasta 15 |
| ③ restos | 1018 | «precio Equipo NO listado» | tachado |
| ③ restos | 1029 | «UNA tarjeta»; EQUIPO «no listado» | los tres planes de W1 |
| ③ restos | 1702 (W3) | 1 Pro / 5 Equipo manual | 1 Autónomo / 5 Equipo / 15 Empresa |
| ③ restos | 1804 (STEL Order) | «precio único plano» | «precio plano por plan» |
| ③ restos | 1909 | «precio único (W1)» | «los tres planes (W1)» |
| ④ demo de 60 s | 1700 (W1) | «19,90 al mes todo incluido» | «desde 19,90 € al mes» |

**Dos líneas que NO estaban en la lista del c.24144** y entran con el visto bueno del orquestador (23-dic-2026):

- **1701:** daba por incluido el soporte. La web lo vende aparte (`public/index.html:675`, `public/precios.html:88`), así que dejarla contradecía el choque ②.
- **1909:** decía «precio único», que es el choque ③.

**Qué NO cambia:** la web, los precios del código y Stripe. `src/core/entitlements.ts` sigue con 5 personas en Equipo y sin plan Empresa: el máster dice 15 y el código todavía no; está pedido en la tarjeta `precios-planes-21dic`. «A tu medida, desde 149 €/mes», que la web ofrece y el máster no nombra, tampoco se toca.
