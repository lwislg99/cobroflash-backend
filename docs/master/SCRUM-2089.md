# SCRUM-2089 · el censo de tickets lee más de 1 MiB de historia (S5) · rama `scrum-2089-tope-de-lectura-del-censo`

**Medido contra:** `origin/main` = `198af42dc36be951019b7b546541d5dc3ebb681a` · 2026-12-17T19:03:45Z (cabecera `Date:` de GitHub).

> S5, 17-dic-2026. Encargo urgente del orquestador de Luis: la tanda caía en todos los PR.

A9: comprobación → `tests/scrum2089-el-censo-lee-mas-de-un-mega.test.mjs`

## El defecto

`git()` de `tests/_censo-tickets.mjs` llamaba a `execFileSync` sin `maxBuffer`, y Node corta en 1 MiB
(1.048.576 bytes). `git log origin/main … --grep=SCRUM-1 -i` ya escribe más que eso, así que el tercer caso de
`tests/scrum388-centinela-main.test.mjs` caía con «spawnSync git ENOBUFS» en cualquier rama. No es un hallazgo
sobre ningún ticket: es la historia, que ha crecido.

Reproducido en local sobre el commit de arriba: 2 de 3, y el que cae tarda 331 s, porque el diagnóstico lanza un
`git fsck` sobre un repositorio que está sano.

## El arreglo

- `TOPE_DE_LECTURA` = 64 MiB para esa `git()`.
- Desde la mitad del tope, avisa por stderr con la cifra y con qué hay que subir.
- Si aun así se pasa, el rojo dice que la salida no cabe, sin el `fsck`.

No cambia qué se mide ni ningún umbral.

## Tests

`tests/scrum2089-el-censo-lee-mas-de-un-mega.test.mjs` fabrica un repositorio con 1,5 MiB de historial y llama a
`censarTicket`. Antes del arreglo, ENOBUFS; después, el commit sale con su asunto entero. Y el aviso: calla por
debajo de la mitad y da la cifra desde la mitad. `scrum388`: 3 de 3.

Mutaciones: catálogo → `tests/scrum2089-el-censo-lee-mas-de-un-mega.test.mjs`

Las 2 corridas: las 2 caen donde declaran.

## Esta rama lleva también SCRUM-2087

Por orden del orquestador trae, con merge, la rama de S2 (`6bf624cde`): `main` tenía dos rojos, y cada arreglo por
separado caía por el del otro. Lo de S2 está en `docs/master/SCRUM-2087.md`.
