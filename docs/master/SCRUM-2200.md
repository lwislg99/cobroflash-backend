# SCRUM-2200 · Hora de Madrid en el presupuesto, y lo que falta para cerrar Mercado Pago al anular

**Puesto:** S1 (hecho por un ayudante) · **Rama:** `scrum-2200-hora-local-y-anuladas` · 26-dic-2026
**Medido contra:** `origin/main` = `4f0d375ee30c52c20ce2b961b2be753292c75a9c` · 2026-12-26T22:33:56Z
**Skill UI:** cargada
A9: comprobación → `tests/scrum2200-hora-de-madrid-en-el-presupuesto.test.mjs`
Mutaciones: catálogo → `tests/scrum2200-hora-de-madrid-en-el-presupuesto.test.mjs`

## Lo que cambia

En un negocio de España **sin zona guardada**, con `zonaAlPintar` (SCRUM-2187):

- **PDF del presupuesto firmado:** el día de la firma y el «Sello temporal», que pasa a decir «(hora peninsular)».
- **Página del cliente:** «Ya aceptaste… el» y la fecha de un presupuesto rechazado.

Con zona guardada, o fuera de España, todo sale como antes. No cambia lo guardado, ni la huella, ni ningún texto.

## Lo que NO cambia, y por qué

- **«Válido hasta el…» y «caducó el…»:** el panel guarda las 23:59:59 del reloj de quien lo escribe. Sin zona guardada, UTC da el
  día elegido en la península y en Canarias; con Madrid, un canario sin zona prometería un día de más. Lo fija la prueba.
- **El resumen semanal:** su única fecha es la semana del asunto, y sale igual en UTC y en Madrid a la hora del envío (`scrum1470`
  recorre los lunes de 2026). No hay nada que arreglar.
- **La factura, su PDF y su fecha en el portal:** camino de emisión, solo leído.
- **El recibo y el portal:** son de J2. Hay parche propuesto, sin aplicar. Lo que más se nota es «Tu visita» del portal: hoy sale
  1 hora antes en invierno y 2 en verano.

## Pruebas de main que caen con este cambio (sin tocar: se enseñan antes)

- `scrum1470`, dos casos: exigen UTC a un negocio de España sin zona, en la firma y en el sello.
- `scrum633`, un caso: exige el nombre `zonaDelMerchant` en las tres fechas de la página.

## Facturas anuladas y Mercado Pago: medido, sin aplicar

Los ficheros son de J2 (`payMp.routes.ts`, `mercadopago.ts`, uno nuevo en `billing/domain`) y de J1 (`invoicesAdmin.routes.ts`, la ruta
que anula). Diseño: la página de Mercado Pago vence a los 31 minutos de cada clic y, al anular, se vence en el momento. Su documentación
admite cambiar `expiration_date_to` de una página que ya existe, pero no dice qué pasa con quien ya la tiene abierta: hay que
verlo en su entorno de pruebas.

## Aceptación

| aceptación | dónde se ve |
|---|---|
| Presupuesto (PDF y página) a la hora de Madrid | la prueba, casos PDF y PÁGINA |
| Canarias guardada y fuera de España, igual | la prueba, caso CONTROL |
| Recibo y portal | NO HECHO → J2 |
| Mercado Pago no deja pagar una anulada | NO HECHO → J2 y J1, y antes el entorno de pruebas de Mercado Pago |
| Contar los cobros caducados | NO HECHO → consulta de solo lectura propuesta; pide permiso para leer producción |
| Máster, Parte L (`expired`) | NO HECHO → frase propuesta a Luis |
| Visto en yaqu.app | NO HECHO → al servirse |
