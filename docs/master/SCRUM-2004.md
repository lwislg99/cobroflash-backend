# SCRUM-2004 · Vigilantes de la página de consultoría (S3)

**Medido contra:** `origin/main` = `32b42b80d796957cbc8ac5ec67f6a6f848d14524` · 2026-12-24T02:39:59Z
**Estado: A MEDIAS, en local y sin empujar.** Rama `scrum-2004-guards-consultoria-hoy`. Sustituye a la del 10-dic
(`scrum-2004-guards-consultoria` @ 2b8b51420), que vigilaba la v1 y no se borra.
A9: comprobación → `scripts/guard-consultoria-sin-movimiento.mjs`
(Daba por vacíos dos lienzos decorativos: miraba `aria-hidden` en el propio lienzo y no en el bloque que lo contiene.)

## Qué cambia respecto a la rama vieja

- **La copia firmada** es la página entera (HTML, JS y CSS) de `870a435d0`, el commit del GO del fundador (SCRUM-2149).
  Parte del texto lo pintan `casos.js` y `consultoria.js`, así que comparar solo `index.html` no bastaba.
- **Los topes** son los firmados en c.23341: 400 KB en total y 250 KB de escena. La escena de hoy es `particulas.js` y la
  imagen del cerebro; si ningún fichero casa con ella, el guard dice «no supe medir» en vez de dar 0.
- **Ningún tercero declarado:** la página ya no pide nada fuera.
- **El contraste** usa el medidor de `guard-contraste.mjs`, leído de ese fichero y sin moverlo (`scrum2084` exige que siga allí).

## Medido hoy (en la máquina de Luis)

| guard | salida | segundos | qué dice |
|---|---|---|---|
| texto | 0 | 95 | 415 bloques y 20 atributos, todos firmados |
| pantalla | **1** | 93 | a 390 px, `a.erp-nombre` «YaQu ERP» recibe el toque en 43,6 px y el mínimo es 44. Lo demás, bien |
| sin-movimiento | ver abajo | 103 | 4 rojos que eran del guard (los lienzos decorativos) |
| peso | 0 | 55 | 223,5 KB a 390 y 328,1 KB a 1440; escena 70,6 y 175,3 KB |

**sin-movimiento, corregido y vuelto a correr:** salida 0 en 74 s.

## Falta para poder subirlo

1. **La página:** «YaQu ERP» a 44 px en móvil. Es de S2; el guard no se relaja (regla 41).
2. **El tiempo:** los cuatro suman unos 346 s. El job de navegador del CI ya gasta unos 870 s de sus 1.200: no caben.
3. **Verlos caer en rojo:** NO HECHO sobre la página de hoy. `docs/master/evidencias/SCRUM-2004/mutar.mjs` sigue escrito para
   la v1: hay que cambiar sus textos de partida y copiar también `webs-publicas.css`.
4. `npm run guards:entrada` y `npm run pre-push`: NO CORRIDOS.

**Límite del guard de texto:** pulsa una vez cada botón que hay al cargar. Un texto que solo salga tras una segunda pulsación
dentro de una demo no se lee. Tampoco se mira `/consultoria/qa-autonomo/`.
