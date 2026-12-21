# SCRUM-2100 · Embudo del dueño: activos por semana, minutos hasta el primer envío, quién paga, cobro antes del inicio

**Medido contra:** `origin/main` = `603cde978d423f8e5a8a5c13221591e666b98fde` · 2026-12-21T01:13:34Z (hora del commit de S3, que midió sobre esa punta; ancla añadida por el orquestador a las 2026-12-21T01:46:06Z, cabecera `Date:` de GitHub).

A9: comprobación → `tests/scrum267-ancla-de-medicion.test.mjs`

El registro salió sin «Medido contra» y el teléfono sembrado era de rango real; los cazó el CI en el primer empuje (este guard y `tests/scrum262-telefonos-de-prueba.test.mjs`) y se arreglaron en el código. Lo mismo con 5 exports que nadie usaba fuera de su módulo (SCRUM-411): se les quitó el `export`.

Segundo empuje (punta ff5cd1cb0), siete rojos de la tanda (trozo 1), arreglados en la rama sin tocar ningún guard:
SCRUM-876e (el test importa `_staging-db.mjs` justo delante de `_banco-libro.mjs`, como los demás de banco);
SCRUM-419 (② declarado en el inventario de lo que no corre, con su motivo); SCRUM-409 (la fila `merchantId: 1`
de la base doblada ES la del demo, a propósito: lleva la marca con su porqué); SCRUM-1325 (las dos expresiones de
`embudoDelDueno.ts` declaradas `maquina` en `tests/_expresiones-de-texto.json`: miran la etiqueta `+…` y el dominio
de un correo ya en minúsculas, no texto escrito por una persona).

Carril S3 (tests y medida). Rama `scrum-2100-embudo-activos`, sobre `origin/main` 603cde978.
Antes de empezar: `git log origin/main --grep=2100` sin commits del ticket; `git ls-remote` sin rama `scrum-2100*`.

Definición FIRMADA por el fundador (21-dic-2026, 00:57Z, tarjeta decisiones-piloto-21dic):
«activo = envía al menos un presupuesto a un cliente real en la semana».

## Qué se hizo
- `src/modules/metrics/domain/embudoDelDueno.ts` (nuevo, puro): fuera del embudo, cercanía, pago, semanas, cálculo.
- `getPlatformFunnel(ahora)` (`metrics.service.ts`) añade el bloque `dueno` y, en cada fila de `merchants`:
  `fueraDelEmbudo`, `cercania`, `pago`, `minutosHastaPrimerEnvio`, `enviosEnLaVentana`, `trabajosConInicio`,
  `cobroAntesDelInicio`. Lo que ya había (`steps`, `bySource`, `paidVia`…) no cambia.
- La ruta y su puerta (`requireRole('admin')` + `isVerifiedPlatformOwner`) no se tocan. Ni pantalla, ni
  Informes del comercio, ni texto visible: sólo claves técnicas en el JSON.

## Cómo se mide (sin esquema)
- Envío = `customer_events.type = 'quote_sent'` (única huella con fecha; la escriben WhatsApp y correo).
  No cuentan el enlace copiado a mano ni un apunte fallido (SCRUM-1465).
- Semana = lunes a lunes en UTC; 12 semanas, la actual incluida.
- Quién paga: `stripe_activa` (suscripción y `active`), `stripe_impagada` (`past_due`), `plan_manual`
  (plan distinto de `trial` sin suscripción: el de SCRUM-1818), `no_paga`.
- Inicio del trabajo = primer `partes_trabajo.created_at` (abrir parte lo pasa a `en_curso`; `jobs` no guarda
  la hora). Cobro antes del inicio = `charge` pagado del presupuesto o `invoice_payment` vivo de una factura
  del presupuesto, con fecha anterior. Sin parte, el trabajo no entra en la cuenta.

## Fuera del embudo y cercanía (PROPUESTA: sin esquema)
- Fuera: demo (regla 8), cuenta dueña de la plataforma, correo con etiqueta `+qa/+test/+prueba/+demo`,
  dominio `yaqu.app` o de prueba (`example.*`, `.test`, `.invalid`, `.local`, `localhost`), y la lista
  `EMBUDO_EXCLUIDOS`. Su fila sale con el motivo; no suma en ningún agregado.
- `EMBUDO_CERCANOS` → «cercano»; el resto «desconocido». Agregados por separado.
- Las dos listas son ids por comas en variables de entorno de Railway: no se escribe en el repo (público)
  qué comercio es de un conocido. Vacías = todos «desconocido». **Ponerlas es del fundador.**

## Pruebas — `tests/scrum2100-embudo-del-dueno.test.mjs`
- ① base doblada, `getPlatformFunnel` real de `dist/`, cifras escritas a mano desde las filas (4 tests).
  **Rojo antes**: contra el código de `main` (cambios de `src` apartados), 4/4 fallan («no trae el bloque `dueno`»).
- Mutaciones sobre `dist`, las tres muerden: M1 contar envíos de cuentas fuera → 1 rojo; M2 `<`→`>` en el
  cobro antes del inicio → 1 rojo (la primera fixture era simétrica y la dejaba pasar: corregida);
  M3 no excluir la cuenta dueña → 2 rojos.
- ② la cifra de una cuenta de prueba cuadra con sus filas: banco desechable (`LIBRO_PG_URL`), `withMerchant`,
  `SELECT` crudo contra la fila del embudo, con control de que las filas sembradas no están vacías
  (`[3,1,1]`). **En local, SKIP** (aquí no había banco): lo corre la tanda de CI «con banco desechable».

## No medido / límites
- ② no se ha visto correr en local; su verde es el del CI.
- «Cliente real» dentro de una cuenta real no se distingue de un envío de prueba a uno mismo.
- Ni una fila del merchant 47 en tests ni aquí.
