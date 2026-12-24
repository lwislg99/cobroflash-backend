# SCRUM-2174 — «Cobrar el resto» de la lista vuelve a decir lo que hace cuando falla

**Puesto:** S4 · **Rama:** `scrum-2174-boton-cobrar-el-resto` · 23-dic-2026
**Skill UI:** cargada
**Medido contra:** `origin/main` = `56788778e531ebb19818452b6bd420cd7ae48309` · 2026-12-23T20:01:42Z
A9: comprobación → `tests/scrum2174-boton-cobrar-el-resto.test.mjs`
Mutaciones: catálogo → `tests/scrum2174-boton-cobrar-el-resto.test.mjs`

La rama sale de la de SCRUM-2169, que toca el mismo manejador y aún no estaba en `main`.

En la lista de Trabajos, si «Cobrar el resto» fallaba, el botón se encendía otra vez pero seguía diciendo «Enviando…»:
parecía que aún cobraba y no se leía el importe. `public/dashboard/js/jobsView.js` guarda el rótulo antes de cambiarlo y
lo devuelve en el `catch`. Ningún texto nuevo. La ruta `collect-rest`, los importes y lo que se envía no se tocan.

| aceptación | dónde se ve |
|---|---|
| Tras un fallo (500, 409 o sin red) vuelve el rótulo con su importe y se puede pulsar | caso 1 del test |
| El aviso de error es el de hoy | `tests/scrum1205-cobrar-resto-lista-modo.test.mjs`, sin cambios |
| Mientras se envía, apagado y en «Enviando…» | caso 2 del test |
| Visto en yaqu.app | NO HECHO → QA de S3 tras el despliegue: solo que la lista carga |
