# Importador de clientes: la duda del NIF que se descarta

**Aprobado por el orquestador por delegación del fundador** el 2026-12-10 — SCRUM-1656 comentario 23373.

Sobre la propuesta de S1 en SCRUM-1956b (`docs/master/SCRUM-1956.md`, «Lo que NO está hecho»): con el motor
curado, un NIF/CIF que no vale ya no tumba la fila; se descarta y el motor deja una duda `nif_no_valido`.
Sin este texto, la vista previa no la pintaba y el NIF se perdía sin que la persona lo viera. No es firma
del fundador: es del orquestador, por su delegación permanente.

`{valor}` es el hueco que rellena la pantalla con el NIF/CIF tal como venía en el archivo; el resto es literal.

## Texto aprobado, literal

Filas (duda de una fila que SÍ se importa, junto a las de SCRUM-1905):

> Revisa: NIF/CIF no válido, se importa sin él ({valor})

## Qué cambió

Nada de lo que había: es una línea nueva en `textoDuda`, detrás de la de `cp_no_valido`. La entrada
`nif_no_valido: 'El NIF/CIF no es válido'` del mapa de motivos de FILA (SCRUM-1905) no se toca.

## Dónde se pinta

- `public/dashboard/js/importadorVistaPrevia.js`, función `textoDuda`, en la lista «Fila a fila» de la
  vista previa (`window.abrirImportadorVistaPrevia`).
- Lo mide `tests/scrum1956c-vista-previa-duda-nif.test.mjs` (motor real de `dist/` + pantalla real).
