# SCRUM-2003 · 1.9 · El formulario de la consultoría tiene a dónde llegar: `POST /public/consultoria`

**Medido contra:** `origin/main` = `b0cb7aecb0406dccf0b0b409675b6de5db4ccbf4` · 2026-12-10T17:09:16Z

Versión: 1.9 (consultoría, SCRUM-1957)

A9: aviso → A10 «Un escape de separador de línea Unicode que escribe la herramienta Write llega al disco como el carácter CRUDO, y dentro de una regex rompe el build: los controles se escriben con `\x` y lo demás se corrige desde PowerShell y se cuenta con un recorrido de caracteres.» — no se pudo comprobar: ningún guard del árbol mira U+2028/U+2029 crudos (scrum942 cuenta solo bytes de control C0); el fallo, abajo en «A9, en detalle».
Mutaciones: una vez → `docs/master/evidencias/SCRUM-2003/mutar.ps1`


### A9, en detalle

Escribí los controles de las regex con escapes `\u` (A22 pide `\x`) y la herramienta Write convirtió los escapes de los separadores de línea Unicode en los caracteres crudos: el build cayó con «Unterminated regular expression literal». Volvió a pasar al escribir este mismo registro. Corregido desde PowerShell y contado con un recorrido de caracteres: 0 crudos en `src/`, en el test y aquí.

## PASO 0 — el defecto existe hoy

`dist/app.js` de `origin/main` levantado en un puerto efímero: `POST /public/consultoria` → **404**.
`public/consultoria/consultoria.js:271` intercepta el envío y solo enseña un aviso; en `src/` no había
ninguna ruta de consultoría.

## Qué hay (carril S1, solo servidor)

| pieza | dónde |
|---|---|
| validación estricta, lista CERRADA de campos y topes | `src/modules/consultoria/domain/solicitud.ts` |
| la entrega elegida por el fundador (LISTA): `entregarSolicitud`, una fila en `consultoria_solicitudes`; **sin el modelo en el cliente, falla cerrada** | `src/modules/consultoria/domain/entrega.ts` |
| la ruta: límite por IP → parser de 16 KB → trampa → validación → tope global → entrega | `src/modules/consultoria/app/routes/consultoriaPublic.routes.ts` |
| montaje antes del parser global, y declaración pública (SCRUM-98) | `src/app.ts` · `src/core/http/publicAccessDeclarations.ts` |
| los dos textos de error, **PROPUESTA SIN FIRMA** | `src/modules/consultoria/domain/textos.ts` |
| 18 casos (los 18 campos malos van en uno), sin gate, sin base y sin red (la escritura, con cliente espía) | `tests/scrum2003-formulario-consultoria.test.mjs` |

### El contrato (para S2, que lo cablea en `scrum-2002-consultoria-v2`)

`POST /public/consultoria`, `Content-Type: application/json`, cuerpo ≤ 16 KB:

| campo | obligatorio | regla |
|---|---|---|
| `nombre` | sí | 2–80 caracteres tras recortar, una línea, sin controles |
| `empresa` | sí | 2–120, ídem |
| `contacto` | sí | 5–120; correo (`x@y.z`) o teléfono (`+`, cifras, espacio, `().-`; 9–15 cifras) |
| `personas` | sí | exactamente `1-5`, `6-20`, `21-50` o `Más de 50` |
| `texto` | no | ≤ 2000 tras recortar; admite saltos de línea; vacío = `null` |
| `web` | no | **campo trampa**: oculto, siempre vacío |

Cualquier otra clave → 400 `desconocido`.

| respuesta | cuándo |
|---|---|
| `200 {ok:true}` | entregada — **y también si el campo trampa viene relleno** (no se entrega nada; el robot no debe distinguirlo) |
| `400 {ok:false, error:'peticion_invalida', campo, motivo, message}` | `motivo` ∈ `falta`·`formato`·`corto`·`largo`·`desconocido`·`cuerpo` (no es JSON/objeto) |
| `413 {… motivo:'cuerpo_grande', message}` | más de 16 KB |
| `429 {error:'too_many_requests', message}` | más de 5 peticiones/hora por IP (válidas o no), o más de 30 entregas/hora sumando todas las IP |
| `503 {ok:false, error:'no_entregada', message}` | no se guardó: la base falló, o el modelo aún no está en el esquema (**hoy, siempre**: ver abajo) |

### Freno anti-abuso, y por qué hay DOS topes

`requestIpForLimit` toma la primera IP de `X-Forwarded-For`, que el cliente puede inventarse. El tope
por IP (el `rateLimit` de la casa) para al visitante normal; el tope GLOBAL de entregas impide que
rotando esa cabecera se inunde la entrega. El freno vive en memoria: **no guarda nada en ninguna tabla**.

### 🔴 Ningún dato del formulario al log

La única línea que escribe la ruta es `[consultoria] {"evento":"no_entregada","motivo":…}`. La
excepción de la entrega no se registra (su mensaje podría llevar los datos), y el error de `JSON.parse`
no se devuelve (el `jsonError` global haría eco de trozos del cuerpo). Lo vigila el último caso del
test, con un espía de `console.*` y su control positivo.

## Lo que NO está, y de quién es

- **El modelo en `prisma/schema.prisma`.** La entrega por correo (`enviarCorreo`) chocaba con el guard
  de SCRUM-508 —todo envío deja fila con `merchantId`, y un visitante no tiene— y con J6/regla 28; el
  orquestador NO firmó la excepción y el fundador eligió **LISTA** (botón «consultoria-entrega», 10-dic
  17:10Z, recibido por el orquestador). Tabla aditiva `consultoria_solicitudes`, DDL sacado con
  `node scripts/preview-migracion.mjs --desde <schema de main>` (veredicto ✔ aditiva):

  ```sql
  CREATE TABLE "consultoria_solicitudes" (
      "id" SERIAL NOT NULL,
      "nombre" TEXT NOT NULL,
      "empresa" TEXT NOT NULL,
      "contacto" TEXT NOT NULL,
      "personas" TEXT NOT NULL,
      "texto" TEXT,
      "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "consultoria_solicitudes_pkey" PRIMARY KEY ("id")
  );
  ```

  Dev y staging las aplica S5 (SCRUM-2005); producción, el fundador o la fase 2 de S5. **El modelo entra
  en el esquema cuando S5 confirme** (A7: nada de `schema.prisma` sin ALTER aplicado), en un commit aparte
  de esta rama, junto con un test contra Postgres. Hasta entonces la ruta contesta 503 en todos los
  entornos: el caso 2 del test lo fija, y ese caso CAMBIA el día que entre el modelo.
- **La vista en admin** para leer las solicitudes: otra pieza (orden del orquestador).
- **El freno** es por proceso (memoria): con más de una instancia de Railway, cada una lleva su cuenta.
- **Los textos** de error (`textos.ts`), el de «enviado» y la línea de protección de datos: firma NOMINAL
  del fundador.
- **La pantalla** (④ del ticket): S2, en `scrum-2002-consultoria-v2`. Cuando la conecte, mueve la
  `ruta · POST /public/consultoria` de `declaradas` a `retiradas` en `scripts/_sin-consumir-declarados.json`.
- **Empujar**: solo con el GO nominal del fundador, junto con la v2.
