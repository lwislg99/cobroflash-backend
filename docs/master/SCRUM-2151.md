# SCRUM-2151 — Cada empresa usa su IA: el cifrado de la clave y la capa de proveedor

**Puesto:** S1 · **Rama:** `scrum-2151-conexiones-ia-servidor` · 23-dic-2026
**Medido contra:** `origin/main` = `1981f0c61af7085b35806090ed1cbf7ea06ce895` · 2026-12-23T13:24:08Z (cabecera `Date:` de `gh api -i zen`)
A9: comprobación → `tests/scrum2151-cada-empresa-su-ia.test.mjs`
Mutaciones: catálogo → `tests/scrum2151-cada-empresa-su-ia.test.mjs`

Decisión del fundador, 23-dic: cada empresa conecta su propia IA pegando su clave, o usa una incluida por nosotros. Aquí
va sólo la pieza que no necesita tablas. **Ninguna función de YaQu la llama todavía: en producción no cambia nada.**

## Lo que hay

- `src/core/conexiones/cifradoDeClaves.ts`: AES-256-GCM. La clave va atada a su empresa y a su proveedor, y la maestra vive
  fuera de la base. Se puede cambiar la maestra sin perder las claves guardadas.
- `src/core/conexiones/proveedorIa.ts` y `proveedorGemini.ts`: la interfaz y Gemini por HTTP, sin dependencia nueva. La
  clave va en la cabecera. Un error lleva sólo nuestro código, nunca el texto del proveedor.
- `src/core/conexiones/iaDeLaEmpresa.ts`: qué IA tiene una empresa. Si la suya falla, se apaga y lo dice; no cae en la
  incluida ni en la de otra.

`PUERTA_GEMINI` sigue cerrada y no se toca. La clave gratuita `GEMINI_API_KEY` no se usa aquí.

## Lo que falta, por orden

1. Aplicar el ALTER (`conexiones_ia`, `usos_ia`) en las tres bases (A5). El sí del fundador es del 23-dic, 13:22Z.
2. El almacén y el libro sobre la base, con el tope contado bajo un cerrojo por empresa; las dos variables de la maestra;
   las rutas para conectar y borrar, sólo para el administrador; y `GET /admin/ia/disponible`.
3. Encender cada función, de una en una. Condición del orquestador (23-dic): siempre revisa una persona antes de guardar, y
   cada función se mide con datos inventados antes de abrirla.

Decidido por el fundador (tarjeta `conexiones-boceto-23dic`, 23-dic, 13:22Z): la incluida va dentro del precio, con 200 usos
al mes por empresa, y un uso fallido no cuenta; el dueño confirma con una casilla que su clave es de pago, y se apaga si
Google responde que es gratuita. Sigue abierto: el texto de protección de datos y la clave maestra en Railway.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| Test rojo-primero: la empresa A nunca usa ni ve la clave de la B | `tests/scrum2151-cada-empresa-su-ia.test.mjs`, bloque ①, con dos mutaciones |
| La clave no aparece en ninguna respuesta, registro ni error, con su mutación | el mismo fichero, bloque ②, con dos mutaciones. Las rutas aún no existen: su respuesta se prueba en el paso 2 |
| Clave borrada o no válida: la función se apaga y lo dice; no cae en la clave de otro | el mismo fichero, bloque ③ |
| Comprobado en yaqu.app con +qa | NO HECHO → el orquestador, cuando haya tablas y rutas |

## Lo que no está probado

- Nada ha hablado con Google: las respuestas son dobles. Que un 429 de la cuota gratuita traiga `FreeTier` sale de los
  casos recogidos en SCRUM-912, no de su documentación.
- El almacén y el libro del test viven en memoria. El cerrojo del tope hay que probarlo contra una base real.
