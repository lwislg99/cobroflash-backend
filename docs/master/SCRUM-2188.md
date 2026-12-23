# SCRUM-2188 · Si quien falla es YaQu, Inicio no culpa a la conexión

**Medido contra:** `origin/main` = `f31f9765e7003b57b55c12522fc49ba0aa8159c0` · 2026-12-23T23:43:48Z

A9: sin fallo que generalice — el primer intento leía `navigator.onLine` en ficheros donde SCRUM-356 lo prohíbe, y su guard lo cazó antes del commit.

Mutaciones: catálogo → `tests/scrum2188-avisos-de-inicio-si-falla-yaqu.test.mjs` (5 en `MUTACIONES_QUE_ME_TUMBAN`).

**Skill UI:** cargada

## Qué pasaba

Con el móvil con red y el servidor caído, junto al «YaQu no responde ahora mismo» de SCRUM-2176, Inicio seguía diciendo
«Revisa tu conexión» y «Vuelve a entrar con cobertura».

## Qué cambia (solo el panel)

| qué falla | números | albaranes |
|---|---|---|
| YaQu, con red en el móvil (502, o no contesta) | texto nuevo | texto nuevo |
| El móvil no tiene red | el de antes | el de antes |
| YaQu contesta, pero sin la lista o sin el paquete | texto nuevo | texto nuevo |
| Guardar los albaranes en el móvil | no aplica | el de antes |

- Quién ha fallado lo dice `fallaDeYaqu` (`arranqueSinCobertura.js`), con el criterio de SCRUM-2176. Solo elige qué aviso se
  lee: si algo se ha enviado lo sigue diciendo solo una respuesta del servidor.
- `precargarAlbaranes` añade `falla: 'servidor'` a su resultado. No hay ningún reintento nuevo.

Textos: `docs/microcopy/2026-12-24-SCRUM-2188-inicio-si-falla-yaqu.md`.

## Pruebas que ya existían y cambian

- `scrum1390y` ③ y ④: esperan el texto nuevo. Montan un 500 y un 200 sin lista, con red.
- `scrum357` «sin red»: el banco decía tener red; ahora dice que no la hay. Lo que exige no cambia.
- `scrum357` «sin precargador»: `delete` desde fuera del vm no lo quitaba y se medía otra cosa; ahora se quita de verdad. Lo que
  exige no cambia.
- `scrum601`: la línea donde está anclado, 1040 → 1052.

## Visto en navegador

`node docs/master/evidencias/SCRUM-2188/capturas.mjs <carpeta>`, a 390 y 1280, con YaQu caído y sin red: sale el texto que toca, no el
otro, y nada se sale de la pantalla.

## Límite

Con una wifi sin salida el navegador dice que sí hay red, y saldrá el texto de YaQu. Es el mismo límite de SCRUM-2176.
