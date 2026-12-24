# SCRUM-1591 · El aviso «no se pudo registrar» dice dónde consta su firma

**Puesto:** S1 · **Rama:** `scrum-1591-procedencia-del-aviso` · 24-dic-2026
**Medido contra:** `origin/main` = `5d961faea3dc062d712c11bca036562fc12b9f70` · 2026-12-24T05:43:42Z
A9: comprobación → `tests/scrum921c-firma-con-respaldo-en-codigo.test.mjs`
Mutaciones: catálogo → `tests/scrum921c-firma-con-respaldo-en-codigo.test.mjs`

Permiso de Luis, escrito en la ventana del orquestador (2026-12-24T03:45:00.456Z, uuid
66690631-2aab-4ecb-acb9-eaf15cdb1ed5): «haz el 1535 y el 1591, y cambia esas listas de pruebas» (SCRUM-1656 c.24643).

- `quotesAdmin.routes.ts` gana una línea de comentario debajo de su marca: el texto del aviso consta en SCRUM-1502
  comentario 20514, punto 1. El texto y el código que emite no cambian.
- Con eso bajan las listas de marcas sin procedencia: `scrum921c` de 6 a 5 y `scrum387` de 5 a 4.
- Por la misma marca baja también `SIN_PROCEDENCIA` de `scrum921`, de 15 a 14. Lo cubre la misma frase de Luis: es una
  lista de pruebas de este mismo arreglo y solo se vuelve más exigente (aprobado por el orquestador el 24-dic).
- `scrum921c` usaba ese hueco como ejemplo de que un código de error no respalda una firma. Ahora lo prueba un caso
  sembrado, que no depende del árbol. Con el fallo original puesto, cae.

| aceptación | dónde se ve |
|---|---|
| La marca dice dónde consta | `src/modules/system/app/routes/quotesAdmin.routes.ts` |
| Un código de error sigue sin respaldar | `tests/scrum921c-firma-con-respaldo-en-codigo.test.mjs`, caso SEMBRADO |
