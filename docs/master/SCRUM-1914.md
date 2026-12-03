# SCRUM-1914 · La precarga del albarán metía partes YA FACTURADOS (S1)

**Medido contra:** `origin/main` = `d5ae6d6b7b41e2c1afd8021b406adc72c32d9fee` · 2026-12-02T17:52:55Z

Versión: Hotfix del piloto (SCRUM-1893)

A9: comprobación → `tests/scrum1914-precarga-sin-partes-facturados.test.mjs`

Mutaciones: catálogo → `tests/scrum1914-precarga-sin-partes-facturados.test.mjs`

Puesto S1, encargo del orquestador. Va antes que 1897 por orden del fundador (1900 c.23099: la protección antes que el flujo). Rama `scrum-1914-precarga-sin-partes-facturados`.

## Qué pasaba

`POST /admin/jobs/:id/albaranes` (SCRUM-1740) lee el último parte del trabajo con `select: { id, numero, estado, lineas }` (`jobs.routes.ts`). «Facturado» es `invoiceId` no nulo: el parte facturado sigue `firmado` (B1, SCRUM-1780). Así que `precargaDelParte` no podía saberlo. El comentario de cabecera del módulo ya lo prohibía («`facturado` no cuenta… es el camino a cobrar dos veces»), pero miraba un ESTADO que no existe. Y `Albaran.parteId`, columna presente en las tres bases (SCRUM-1876b), no la escribía nadie.

## Lo que se hizo

- ① `precargaDelParte` salta el parte con `invoiceId` no nulo: el albarán nace vacío y la respuesta dice `precargaDelParte: null`, igual que sin parte. Es un salto **sin aviso**: no se escribe texto nuevo. Si hiciera falta un aviso visible, el literal lo firma el fundador (regla 39).
- `invoiceId` es **obligatorio** en `UltimoParte`. Control: sin `invoiceId` en el select, `tsc` falla con TS2345. Opcional, un lector que no lo pidiera compilaría y volvería a precargar.
- ② El albarán precargado escribe `parteId: precarga.parteId`. Sin precarga (líneas propias o sin parte firmado), `null`.
- `scrum419`: el caso con banco entra en el inventario (1).

## Medido (banco desechable, Postgres 16 en 127.0.0.1, esquema de `main`)

- **Rojo:** 0/2. ① `precargaDelParte` devolvía las líneas del parte con `invoiceId` 77. ② Por la ruta real, el albarán nacía con las líneas del parte facturado.
- **Verde:** 2/2.
  - Parte facturado: el albarán nace con `{ lineas: [], parteId: null }`.
  - Parte firmado sin facturar: sus líneas y `parteId` (control ③).
  - Con líneas propias: `parteId` null.
- **Mutaciones:** catálogo de 2, las 2 mueren y se restauran byte a byte. Sin el salto, caen ① y ②; sin escribir `parteId`, cae ②.
- **Regresión dirigida:** 193 ficheros que nombran el alta, la precarga, `/albaranes` o `parteId`: 1.603/1.605 en verde, 0 rojos, 2 saltados.

**Error mío, confesado:** dos ediciones del módulo fallaron porque lo había leído en el árbol de 1897 y no en el de 1914. El arnés las rechazó; me di cuenta porque el verde salió rojo, no por mirar dónde editaba. Y la primera versión dejaba `invoiceId` OPCIONAL en el tipo, que dejaba abierto el mismo defecto: lo corregí y lo comprobé con `tsc`.

## ④ Segundo commit: el parte cuyo ALBARÁN ya se facturó

Lo propuse yo y lo decidió el orquestador (registrado en el ticket): la regla es una sola, «lo ya facturado no se precarga». Un parte firmado SIN `invoiceId` cuyo albarán ya se facturó tampoco precarga: la factura sale del albarán y el parte no se entera.

- **Medido antes de construir:** `convertir-en-factura` NO escribe `Albaran.invoiceId`; apunta en el libro `albaranLineaFacturada`, por línea y también en parcial. `Albaran.invoiceId` lo escribe la recapitulativa, y lo limpia la anulación. Así que «albarán facturado» son las dos cosas. Con solo `invoiceId`, como decía el encargo, `convertir-en-factura` —el camino normal— se habría quedado fuera.
- `UltimoParte.albaranFacturado` es **obligatorio**: el alta no compila si no lo calcula, y `tsc` dio TS2345 hasta que lo calculé. El alta mira los albaranes con `parteId` = este parte, del comercio. Están facturados si alguno tiene `invoiceId`, o si alguno tiene apuntes en el libro. Solo lo pregunta cuando el parte iba a precargar.
- Un albarán del parte SIN facturar no frena: el segundo nace precargado, igual que hoy (control).
- **Rojo:** 1/3. ④ puro, y por la ruta por el libro. **Verde:** 3/3.
- **Mutaciones:** catálogo de 5; las 5 mueren y los ficheros se restauran byte a byte. Las tres de ④: sin el salto, sin mirar `Albaran.invoiceId` (la recapitulativa) y sin mirar el libro.

🔴 **LIMITACIÓN, DECLARADA:** ④ solo ve los albaranes que tienen `parteId`, y `parteId` se escribe desde este ticket. Los albaranes anteriores tienen `parteId` NULL: no se sabe de qué parte salieron. La protección completa es **solo hacia adelante**. Un parte cuyo albarán (de antes de este cambio) ya se facturó sigue precargando.

**No medido:** yaqu.app (hasta el merge). El destino de staging del test.

## Reparación del 3-dic (relevo S1)

- Meta-guard CIEGO: tres mutaciones caían sobre el caso con banco. La consulta «¿algún albarán del parte ya facturado?» pasa de la ruta al dominio (`algunAlbaranDelParteFacturado` en `albaranDesdeParte.ts`, con cliente inyectable) y el catálogo apunta a dos casos deterministas nuevos: el helper con un cliente de mentira y un AST de `parteId: precarga ? precarga.parteId : null` en el alta. El caso con banco, verde contra un banco desechable tras el cambio.
- Main fusionado en la rama (merge, no rebase).

