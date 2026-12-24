# ONE-PAGER — Preguntas para la cita con el asesor fiscal/legal

> Para llevar a la cita (bundle Y3 del master + decisiones nuevas de S1-C y S1-D).
> Objetivo: desbloquear SIF-1 y cerrar el alcance legal de la beta. Marca la respuesta
> al lado de cada punto; yo implemento según lo que traigas.
>
> 🔴🔴 **LA MÁS URGENTE ESTÁ AL FINAL DEL DOCUMENTO: `P14 · ¿YaQu, HOY, «fabrica o
> comercializa» un sistema informático de facturación?`** (art. 201 bis LGT + plazo del
> productor). Llegó la última —7-ago-2026— y por eso está abajo, pero **se lee la primera**.
> *(Puntero añadido por SCRUM-328; el contenido de P14 no se ha tocado.)*

## A. Decisión que BLOQUEA S1-D (la más urgente para programar el envío a la AEAT)

1. **Modelo de representación ante la AEAT.** YaQu es un SaaS multi-tenant: cada
   profesional (merchant) es el obligado tributario. ¿Cómo remitimos sus registros?
   - (a) **Colaborador social**: YaQu remite con SU certificado en nombre de todos los
     merchants (apoderamiento). → Un solo certificado, gestión centralizada.
   - (b) **Certificado por merchant**: cada profesional aporta su certificado y YaQu
     remite "como representante". → Custodia de N certificados.
   - **Impacto técnico:** define cómo se autentica el cliente SOAP (mTLS) y dónde/cómo
     custodiamos el/los certificado(s). **Sin esta respuesta no se construye S1-D.**

## B. Las 3 nuevas de S1-C (estructura de los registros)

2. **Datos del PRODUCTOR del SIF** (van en cada registro y en la declaración responsable):
   nombre/razón social y NIF de quien "produce" YaQu. ¿Lo declaramos como
   **[tú autónomo]** o como **[una SL]**? (Hoy el código lleva placeholders.)
3. **NIF del cliente final.** El registro de factura completa (F1) exige identificar al
   destinatario con NIF. Nuestros clientes (particulares de oficios) muchas veces no lo
   dan. ¿Qué hacemos?
   - (a) Pedir y guardar el NIF del cliente al facturar (factura F1 siempre).
   - (b) Emitir **factura simplificada (F2)** cuando no hay NIF — recordar que el límite
     legal de la simplificada es **400 €** (¿suficiente para el ticket medio de obra?).
4. **Tipo de rectificativa.** Nuestras R1 (devoluciones/correcciones) llevan las líneas en
   negativo. ¿Confirmas **`TipoRectificativa = I` (por diferencias/incremental)** frente a
   `S` (sustitutiva, que exige declarar base+cuota rectificadas)?

## C. Bundle legal Y3 (lo que el master pide encargarte)

5. **Declaración responsable** del SIF (art. 13 RRSIF): nombre del SIF, versión,
   componentes, productor + NIF, fecha, conformidad. **Borrador ya redactado en
   `docs/legal/DECLARACION_RESPONSABLE.md`** — solo falta validar la cláusula de
   conformidad (C6), rellenar datos del productor (B2) y tu visto bueno. Es la S1-E,
   **versionada por release**.
6. **Términos del SaaS** con límites de responsabilidad: el merchant responde de la
   veracidad de los datos de sus facturas; YaQu, de la conformidad técnica del SIF.
7. **Condiciones económicas en los ToS**: suscripción, take rate 0,9 % en tarjeta,
   relación con Stripe Connect, figura de merchant-of-record del profesional.
8. **Anticipos / IVA (V3 del master)**: ¿la señal cobrada antes de empezar es
   **factura de anticipo con IVA**? ¿la factura final descuenta el anticipo? (Define el
   comportamiento fiscal de los cobros parciales.) **Expediente completo (10 preguntas P1-P10,
   anticipos + factura recapitulativa, con articulado y consultas DGT localizadas) en
   `docs/legal/EXPEDIENTE_FISCAL_ANTICIPOS_RECAPITULATIVA.md`** — la de mayor impacto es P6:
   si el vertical de oficios a domicilio de YaQu encaja en el umbral de factura simplificada
   de 3.000 € (art. 4.1 RD 1619/2012) en vez del general de 400 €, cambia mucho la fricción
   de pedir NIF al cliente final.
9. **Privacidad + DPA + cookies**: ¿el modelo actual (solo cookies técnicas first-party,
   banner mínimo) es suficiente? + plazos de conservación de datos (S4). **Análisis detallado
   y 6 preguntas concretas ya en `docs/legal/RGPD_TRATAMIENTO_DATOS.md`** (reparto
   responsable/encargado YaQu↔profesional, base jurídica por tratamiento, DPA con cada
   profesional, aviso de firma para el cliente final, y si hace falta Registro de
   Actividades de Tratamiento — sí, según ese análisis). **Urgente:** la política publicada
   hoy en `yaqu.app/privacidad` no cubre IBAN/NIF/teléfono del profesional, dirección del
   cliente final, ni la evidencia de firma — nunca fue validada por ti pese a estar live.
10. **Alcance Founding** (`docs/legal/ALCANCE_BETA.md`): revisa el borrador, sobre todo la
    cláusula de "VERI*FACTU se activará al cerrar la declaración responsable del fabricante, sin cambio de precio" y
    que cobrar la beta antes de tener facturación fiscal sea correcto.

## D. Calendario / coste

11. Revisión fiscal externa (S1-F): coste estimado y plazo (el master presupuesta 300-600 €).
12. ¿Algún requisito previo para darnos de alta en el **entorno de pruebas de la AEAT**
    (además del certificado FNMT)?

## E. Baja de un profesional: qué se borra y qué se conserva (bloquea SCRUM-244)

> Añadido el 3-ago-2026. **Es la pregunta más cerrada de esta hoja: basta con marcar (a), (b) o
> (c) y el plazo.** Todo lo demás es contexto para que no tengas que reconstruirlo.

13. **Cuando un profesional ejerce el derecho de supresión (RGPD art. 17) y hemos emitido
    facturas suyas, ¿qué hacemos con esas facturas, con sus registros VeriFactu y con el
    registro de auditoría?**

    - **(a) Conservar íntegro el rastro fiscal** —facturas emitidas, sus registros VeriFactu y
      el `AuditLog`— durante el plazo legal de conservación, y borrar **todo lo demás** (cuenta,
      clientes, presupuestos, trabajos, mensajes, adjuntos). Amparo: **art. 17.3.b RGPD**, que
      excluye del derecho de supresión los datos necesarios para cumplir una obligación legal.
    - **(b) Anonimizar los datos identificativos dentro de esos documentos** conservando el
      asiento. ⚠️ **Necesitamos que valores esto sabiendo lo que cuesta técnicamente**, porque no
      es un `UPDATE` inocuo: ver el recuadro de abajo.
    - **(c) Borrado total**, incluidas facturas y registros fiscales.

    **Y la pregunta de plazo, que es la que hace ejecutable la respuesta:** ¿**4 años**
    (prescripción tributaria, art. 66 LGT) o **6 años** (art. 30 Código de Comercio)? La política
    de privacidad ya publicada dice **6 años**; si es otro, hay que corregirla.

    > **⚠️ Por qué (b) no es "simplemente anonimizar": rompería la prueba.** Nuestras facturas
    > llevan una **huella encadenada** (VeriFactu): cada registro incorpora la huella del
    > anterior, y esa huella se calcula **sobre el contenido de la factura**. Cambiar un dato
    > dentro de una factura ya emitida deja la huella almacenada sin corresponder con el
    > contenido, y **recalcularla rompe la cadena de todas las posteriores**. Es también lo que
    > prohíbe nuestra regla interna nº 29 (*una factura emitida jamás se edita ni se borra*:
    > corrección = rectificativa R1, nunca edición). O sea que (b), aplicada **dentro** de la
    > factura, destruiría justo el valor probatorio que la conservación busca. Si aun así (b) es
    > tu criterio, necesitamos que nos digas **sobre qué datos exactamente** se puede aplicar
    > (¿solo los de la ficha de cliente fuera de la factura? ¿los de contacto?) y **cuáles no se
    > tocan nunca**.

    **Contexto de por qué preguntamos y no decidimos:** las dos obligaciones apuntan en
    direcciones opuestas —suprimir datos personales frente a conservar el registro de
    facturación— y el software ya sabe borrar un merchant entero (está construido y probado). Lo
    que **no** vamos a hacer es exponer ese borrado antes de tener tu respuesta: hoy la lista de
    borrado incluye facturas y `AuditLog`, así que darle un botón sería incumplir por el otro
    lado. **Sin esta respuesta, SCRUM-244 no se construye.**

    **Un apunte que quizá cambie tu respuesta:** el profesional **no es un tercero** en sus
    facturas — su nombre y su NIF son parte del documento fiscal como emisor. Conservar la
    factura implica conservar su identidad; no hay versión de la factura sin él.

## F. Calificación de la operación: exentas, no sujetas e inversión del sujeto pasivo (bloquea SCRUM-212)

> Añadido el 5-ago-2026. Las once preguntas se midieron el 29-jul-2026 y vivían solo en un
> comentario de Jira; se traen aquí porque **son lo único que bloquea SCRUM-212** y no estaban en
> la hoja que va a la cita. **No hay ninguna decisión técnica que tomar hasta que existan estas
> respuestas**, y así lo dejó dicho el fundador el 29-jul: construir hoy sería inventar el
> criterio fiscal.

> **⚠️ LÉASE ANTES QUE LAS PREGUNTAS — el enunciado del ticket llevaba un error y lo hemos
> corregido.** Decía que `S2` era «exenta». **No lo es.** Verificado palabra por palabra contra el
> XSD oficial que tenemos vendorizado (`xsd/SuministroInformacion.xsd`):
>
> | Valor | Literal oficial (`xsd:1238-1260`) |
> | --- | --- |
> | **S1** | «OPERACIÓN SUJETA Y NO EXENTA — **SIN** INVERSIÓN DEL SUJETO PASIVO» |
> | **S2** | «OPERACIÓN SUJETA Y NO EXENTA — **CON** INVERSIÓN DEL SUJETO PASIVO» |
> | **N1** | «OPERACIÓN NO SUJETA ARTÍCULO 7, 14, OTROS» |
> | **N2** | «OPERACIÓN NO SUJETA POR REGLAS DE LOCALIZACIÓN» |
>
> O sea: **S1 y S2 son las dos sujetas y no exentas**, y se diferencian por la inversión del
> sujeto pasivo. **La exención no es un valor de `CalificacionOperacion`**: vive en un elemento
> hermano, `OperacionExenta`, con causa obligatoria **E1..E6** (`xsd:679-711` — E1 art. 20 ·
> E2 art. 21 · E3 art. 22 · E4 art. 24 · E5 art. 25 · E6 otros). Y los dos están en un `<choice>`
> **sin** `minOccurs="0"` (`xsd:293-296`): en cada línea hay que informar **exactamente uno de los
> dos**, nunca ambos ni ninguno.
>
> Lo decimos porque cambia lo que te preguntamos: no es «añadir tres códigos más», son **dos cosas
> distintas** —la calificación y, en su caso, la causa de exención—, y sin la causa no se puede
> emitir una exenta aunque supiéramos que lo es.

**Por qué preguntamos y no lo decidimos nosotros:** hoy el producto captura del profesional **un
solo dato fiscal, un número: el tipo de IVA**. No hay ninguna casilla de exención, de no sujeción
ni de inversión del sujeto pasivo, ni en la línea, ni en la factura, ni en el cliente, ni en el
producto (medido el 29-jul sobre las 813 líneas del schema y todo el front). Por eso **un 0 % es
hoy indistinguible de una exenta y de una no sujeta**, y el exportador se niega a elegir entre las
tres: adivinarlo sería declarar en falso ante la AEAT. Qué operación es exenta y cuál no sujeta es
criterio fiscal, no técnico.

**Consecuencia práctica, ya medida:** un solo tramo al 0 % **excluye la factura entera** del
registro VeriFactu. Hoy no se nota porque la facturación fiscal está apagada para negocios reales
(`INVOICING_ES_ENABLED` OFF, regla 24); saltará el día que se encienda.

14. En oficios en España (fontanería, electricidad, reformas, mantenimientos), **¿se dan
    operaciones exentas?** Si sí, ¿bajo qué causa **E1..E6**?
15. **¿Se dan supuestos de inversión del sujeto pasivo (S2)?** ¿En qué casos y **con qué dato
    observable** se detectan?
16. **¿Se dan operaciones no sujetas (N1 / N2)?** ¿Qué dato del cliente o del servicio permitiría
    identificarlas?
17. **¿Existe algún supuesto legítimo de 0 % en estos oficios?** Si no, ¿debe el sistema
    **prohibir el 0 % en la entrada** en vez de aceptarlo y bloquear después?
18. **Granularidad:** ¿puede una misma factura mezclar calificaciones distintas (el XSD admite
    hasta 12 `DetalleDesglose`), o la calificación es de la factura entera?
19. **¿Quién declara la calificación?** ¿El profesional bajo su responsabilidad, o se deriva de
    datos objetivos que YaQu capture?
20. **Suplidos** (tasas, licencias, permisos adelantados por cuenta del cliente): ¿son línea de
    factura? ¿con qué calificación?
21. **Recargo de equivalencia:** ¿aplica a algún cliente típico de YaQu?
22. **Retención de IRPF** en facturas a empresarios: ¿aplica en este perfil?
23. **¿Qué datos del destinatario son imprescindibles** para decidir localización o ISP? (hoy
    **no hay país**).
24. **Histórico:** las facturas ya emitidas se guardaron sin el dato y son **inmutables por regla
    29**. ¿Qué se hace si el dictamen concluye que alguna estaba mal calificada?

> **Las tres que más te agradeceríamos aunque no dé tiempo a más:** la **14**, la **15** y la
> **16**. Si la respuesta a las tres fuera «en este vertical no se dan», el ticket se cierra sin
> construir nada y el 0 % pasa a ser simplemente un dato que no debe admitirse (pregunta **17**).

## G. El presupuesto ADICIONAL cuando aparece trabajo en obra (bloquea SCRUM-290 / A0.4)

> Añadido el 6-ago-2026, y **antes de escribir una sola línea de texto de la pantalla**. Lo pide el
> propio ticket: aquí no basta la regla 30 (la microcopy la aprueba el fundador), porque **un texto
> legal mal escrito no es feo, es peligroso** — le diría a un profesional lo que puede o no puede
> cobrarle a su cliente.

**Qué vamos a construir, para que entiendas la pregunta.** El profesional entrega un albarán
firmado por el cliente. Las **cantidades** salen de ese albarán; los **precios**, del **presupuesto
que el cliente firmó** — casando línea con línea. Entrega 3 de los 10 metros presupuestados, factura
3 al precio que el cliente aceptó.

El caso que nos trae aquí es el otro: **en obra aparece trabajo que no estaba en el presupuesto.**

**Lo que hemos leído (fuentes públicas, NO un dictamen — por eso preguntamos):**

- **Cliente empresa o autónomo:** art. 1593 CC — los adicionales se pueden cobrar si hubo
  **autorización del propietario**, y el Supremo admite que sea **verbal o tácita**. Matiz: reparar
  algo mal ejecutado no genera derecho a cobro adicional.
- **Cliente particular** (el 90 % de la clientela de un gremio): el presupuesto aceptado **es
  vinculante** y la factura debe coincidir con él; los trabajos nuevos exigen que el consumidor
  **acepte el nuevo presupuesto por escrito**, y **puede rechazarlos**.

**Por eso descartamos la solución fácil.** La primera idea fue «las líneas nuevas entran en la
factura a 0 € y se avisa». Es cómoda y **creemos que es incorrecta**: convertiría a YaQu en la
herramienta que produce **la factura mayor que el presupuesto**, que es justo la situación por la
que se abren la mitad de las reclamaciones en OMIC. Le pondríamos fácil al profesional meterse en un
lío.

**Lo que vamos a hacer en su lugar:** las líneas que no estaban en el presupuesto **no se facturan**.
Disparan un **presupuesto adicional** que se manda por WhatsApp y se firma. Si se firma, se
incorpora y la factura sale entera; si no, se factura lo pactado y lo demás queda **pendiente y
visible** — nunca descartado en silencio.

**El dato que sí tenemos:** el cliente lleva un campo `tipoDestinatario`, que puede estar **sin
clasificar** (`null`) porque nunca se preguntó. Mientras no haya respuesta a lo de abajo, esos
clientes se tratarán con el **criterio estricto de consumidor**, porque equivocarse hacia el lado
estricto no le cuesta un procedimiento a nadie.

25. **¿Basta la firma digital que ya usamos** —el cliente firma con el dedo en su móvil, sobre una
    landing a la que llega por un enlace de WhatsApp, y guardamos la imagen de la firma con su
    sello de tiempo y su evidencia— **para acreditar que el consumidor aceptó por escrito el
    presupuesto adicional?** Si no basta, ¿qué le falta?
26. **¿Qué contenido mínimo debe llevar ese presupuesto adicional** para que valga como aceptación
    de trabajos nuevos? En concreto: ¿tiene que referenciar el presupuesto original?, ¿desglosar
    unidades y precio unitario?, ¿decir expresamente que el cliente puede rechazarlo?, ¿llevar
    plazo de validez?
27. **¿Cambia algo de lo anterior si el cliente es empresa o autónomo** en vez de consumidor? Es
    decir: ¿podemos aceptar la autorización verbal o tácita del art. 1593 CC y facturar el
    adicional sin firma, o **conviene exigir firma siempre** por prudencia?
28. **Reparación de lo mal ejecutado:** si la línea nueva es rehacer algo que salió mal, no se puede
    cobrar aparte. **¿Debe el sistema preguntárselo al profesional** cuando añade una línea que no
    estaba en el presupuesto (algo como «¿esto es trabajo nuevo o es rehacer lo anterior?»), o eso
    es responsabilidad suya y basta con dejarlo registrado?

> **La que más nos urge es la 25.** Si la firma que ya tenemos vale, el mecanismo entero está
> construido y solo falta enchufarlo. Si no vale, hay que rediseñar la aceptación del adicional
> antes de escribir la pantalla, y preferimos saberlo ahora.

---

---
## P11. Factura SIN identificación del destinatario: ¿art. 61.d o simplificada F2? (bloquea SCRUM-292 / A1)

**La plantea el propio código, y hay una rama apagada esperando la respuesta.**

`src/modules/fiscal/verifactu/registro.builder.ts` tiene tres modos declarados
(`ModoSinDestinatario = 'SIN_DICTAMEN' | 'ART_61D' | 'SIMPLIFICADA_F2'`) y el activo hoy es
`SIN_DICTAMEN`. Con él, una factura sin NIF del cliente **no se registra**: lanza
`DestinatarioSinDictamenError` y el documento queda fuera. Su motivo, literal:

> «la factura no tiene NIF del cliente y la AEAT rechaza una F1/R1 sin `Destinatarios`
> (error 1189). El esquema admite dos salidas —`FacturaSinIdentifDestinatarioArt61d`
> (factura completa, art. 61.d RIVA) o `FacturaSimplificadaArt7273` con TipoFactura F2
> (arts. 7.2/7.3)— y son declaraciones distintas: cuál procede lo decide el dictamen
> P11, no el código. Hasta entonces la factura queda FUERA del registro, no se declara
> con un dato inventado. La factura en sí no está bloqueada: se emite, se envía y se
> cobra igual.»

**P11.1** Para un profesional de oficios que factura a un particular sin pedirle el NIF (la
reparación de 40 €), ¿lo que procede es la **factura simplificada** (arts. 7.2/7.3 RD 1619/2012,
`TipoFactura` F2) o la **factura completa sin identificación del destinatario** (art. 61.d RIVA)?

**P11.2** ¿Depende del importe? Si hay umbral, ¿cuál y con qué base legal?

**P11.3** ¿Cambia la respuesta si el cliente es una empresa que no ha facilitado el NIF? (Con una
simplificada el destinatario **no puede deducir el IVA**, así que el coste del error lo paga él.)

**P11.4** Una **rectificativa** de una factura sin destinatario sería una **R5** (rectificativa de
simplificada), tipo que el producto **no modela** y que hoy se excluye en vez de inventarse. ¿Es
correcto excluirla, o hay una salida que sí modelamos?

> **Nota de estado.** SCRUM-292 (A1) elimina el caso más frecuente **pidiendo el NIF antes de
> emitir**, así que la mayoría de facturas dejan de depender de esta respuesta. Lo que NO cubre es
> el cliente que legítimamente no tiene NIF: ahí el producto dice que todavía no puede, en vez de
> emitir algo a medias. La rama `SIMPLIFICADA_F2` sigue **apagada** esperando esta respuesta.

---

*Generado el 13-jun-2026. Cuando vuelvas con respuestas: B y C desbloquean S1-C/S1-E,
A desbloquea S1-D, **E desbloquea SCRUM-244 (supresión + portabilidad)**, **F desbloquea
SCRUM-212 (calificación de la operación)**, **G desbloquea la microcopy de SCRUM-290
(albarán → factura y el presupuesto adicional)**. Estado vivo en `docs/PENDIENTES_FUNDADOR.md`.*

## P12. Suplidos: ¿entran en el ImporteTotal que se sella? (bloquea SCRUM-293 / A2)

**La plantea el código, y con un dato concreto delante.**

Un **suplido** es un gasto pagado **en nombre del cliente** (una tasa, un visado, un permiso): no
lleva IVA y **no forma parte de la base imponible**. Pero **sí altera lo que el cliente paga**, y
ahí está la pregunta.

**El detalle técnico, medido el 7-ago-2026:**

* `src/modules/fiscal/verifactu/registro.builder.ts` construye el registro con
  `calcVatBreakdown` y manda su resultado **literal** al XML: la línea 315 hace
  `baseImponible: entrada.base.toFixed(2)`, que sale como
  `<sum1:BaseImponibleOimporteNoSujeto>`.
* `calcVatBreakdown` mete **TODA** línea en la base (`e.base += qty * price`). No existe hoy
  ninguna marca que saque una línea de la base: una línea al 0 % entra en la base con cuota cero.
* `Invoice.total` es `grossOfLines()` = `base + cuota`. **No hay campo** para un importe que no
  sea ninguna de las dos: cero campos de suplido en `Invoice` y cero en `Merchant`.

**P12.1** Un suplido, ¿debe aparecer en el **ImporteTotal** del registro de facturación
VeriFactu, o queda **fuera** del importe sellado por no ser contraprestación de la operación?

**P12.2** Si entra en el ImporteTotal pero no en la base imponible, ¿bajo qué clave del desglose
se declara — o se declara **solo** en el total, sin línea de desglose propia?

**P12.3** ¿Tiene que ir **identificado como suplido en el documento** (concepto, referencia del
gasto, a nombre de quién se pagó), o basta con separarlo del importe de la operación?

**P12.4** El justificante del gasto está a nombre **del cliente**, no del profesional. ¿Hay que
conservarlo y referenciarlo desde la factura, y con qué exigencia formal?

> **Nota de estado.** El **cálculo de la retención de IRPF** NO depende de esta respuesta y ya
> está construido y probado, aislado y sin llamadores (`retencionIrpf.ts`): el fundador confirmó
> que la retención **no altera el `Invoice.total`** —es un pago a cuenta del pagador— y que el
> «líquido a percibir» se **deriva al pintar**, nunca se guarda. Lo que sigue bloqueado por P12
> es el **suplido**, más los campos de schema, que están congelados aparte por SCRUM-383.

## P13. Recargo de equivalencia: los tipos, y qué pasa con el total sellado (bloquea SCRUM-294 / A3)

**Lo que ya está medido, para no preguntar lo que se puede leer.** El XSD de la AEAT que está en
este repo (`SuministroInformacion.xsd`, `DetalleDesglose`) pone `TipoRecargoEquivalencia` y
`CuotaRecargoEquivalencia` como **hermanos** de `TipoImpositivo` y `CuotaRepercutida`, colgando de
la **misma** `BaseImponibleOimporteNoSujeto`. **No existe ninguna base propia del recargo**, así
que el recargo es un impuesto MÁS sobre la misma base y no cambia ni la base ni la cuota de IVA.
Sobre eso no hace falta preguntar nada.

Lo que sí hace falta:

**P13.1 · Los tipos.** El mecanismo está construido con **21 % → 5,2 %**, **10 % → 1,4 %** y
**4 % → 0,5 %**, y esos números **NO salen de ningún documento del repo**: son los que se han
puesto para poder probar el cálculo, y están en una tabla cerrada y en un solo sitio
(`recargoEquivalencia.ts`). ¿Son los vigentes hoy? ¿Hay algún tipo más aplicable a un profesional
de oficios (por ejemplo para el tabaco, que tiene el suyo), o alguno que no debamos ofrecer nunca?

**P13.2 · El total.** Con recargo, lo que el cliente paga es `base + IVA + recargo`. Hoy
`Invoice.total` es `base + IVA` y **es el número que se sella**. ¿El `ImporteTotal` del registro de
facturación tiene que incluir el recargo? (De la respuesta depende que enchufar esto toque o no el
sellado, que es lo que hoy lo mantiene sin llamadores.)

**P13.3 · A quién se le aplica.** El diseño dice que el recargo es condición de **quién compra**
(va en la ficha del cliente), y que solo puede aplicarse a comerciantes personas físicas o
entidades en atribución de rentas, **nunca a sociedades**. ¿Es correcto tal cual? ¿Y qué obligación
tiene el emisor de comprobarlo, o basta con lo que declare el cliente?

**P13.4 · Criterio de caja (RECC).** El IVA se devenga cuando se cobra. Nosotros tenemos el cobro
dentro, pero hoy **`paidAt` se pone con `new Date()` en tres sitios del código**: sabemos que
alguien marcó la factura como cobrada, **no la fecha en que entró el dinero** (y tres de las cinco
formas de cobro se marcan a mano). ¿Qué exigencia tiene la fecha de cobro para el RECC — vale la
fecha de marca, o hace falta la fecha real del apunte bancario? Mientras no haya respuesta, lo
construido **clasifica y avisa; no liquida**.

> **Nota de estado.** El **cálculo del recargo** y la **clasificación por cobro** están construidos
> y probados, aislados y **sin llamadores** (`recargoEquivalencia.ts`, `criterioCaja.ts`).
> Enchufarlos toca el `Invoice.total` sellado y el XML del desglose —los dos, STOP— y necesita
> campos de schema (congelados aparte).

---

# 🔴🔴 P14 · PRIORITARIA — ¿YaQu, HOY, «fabrica o comercializa» un sistema informático de facturación?

> **La más urgente del documento.** Va al final por orden de llegada, pero **se lee la primera.**
> Todo lo de abajo son HECHOS MEDIDOS de nuestro producto el 7-ago-2026, con fichero y línea.
> **Ninguna de estas líneas es una interpretación legal**: quien esto escribe no es abogado, y el
> fundador tampoco. Por eso la consulta.

## La pregunta, formulada para contestarse sin conocer nuestro código

**Contexto normativo que la motiva** (fuentes oficiales, medido por el fundador):

* El **RDL 15/2025** aplazó la obligación **de los contribuyentes** (sociedades 1-ene-2027,
  autónomos 1-jul-2027), pero **no la de los productores**: desde el **29 de julio de 2025**
  debían tener en el mercado sistemas de facturación plenamente adaptados, y ese calendario
  **no se modifica**.
* El **art. 201 bis LGT** sanciona con hasta **150.000 €/ejercicio** *fabricar o comercializar*
  sistemas que no cumplan.

**LO QUE NECESITAMOS QUE NOS DIGAS:**

> **¿La situación descrita en los hechos (A) a (E) constituye «fabricar o comercializar un sistema
> informático de facturación» a efectos del art. 201 bis LGT y del RD 1007/2023?**
>
> Y si la respuesta es «sí» o «depende»: **¿qué de lo descrito habría que cambiar, retirar o
> completar para no estar en el supuesto**, mientras el producto siga sin emitir facturas a
> contribuyentes españoles reales?

Tres matices que no sabemos leer y en los que nos interesa especialmente tu criterio:

1. **¿«Comercializar» exige que el módulo esté operativo para el cliente**, o basta con
   ofrecerlo o anunciarlo aunque esté apagado por bandera?
2. **¿«Fabricar» se refiere al software que existe**, o al software **puesto en el mercado**?
   El nuestro existe y está probado; **no está activo para ningún contribuyente español**.
3. **¿Cambia algo que hoy sí se emitan facturas a merchants NO españoles** con el mismo código?

## (A) ¿Emite hoy facturas algún merchant real?

El modo de documento se decide en **`src/modules/invoicing/domain/emission.service.ts:37-42`**:

```ts
export function getEmissionMode(m: MerchantLike): EmissionMode {
  const country = (m.country ?? '').trim().toUpperCase();
  if (country && country !== 'ES') return 'fiscal';   // ← factura real
  if (isDemoMerchant(m)) return 'demo';               // ← factura con marca de agua
  return isFlagEnabled('INVOICING_ES_ENABLED', { merchant: m }) ? 'fiscal' : 'receipt';
}
```

| Caso | Qué documento sale | ¿Es factura? |
| --- | --- | --- |
| Merchant **español real** (bandera OFF) | **Justificante de cobro**, serie `J-…`, sin numeración de factura y sin QR VeriFactu | **NO** |
| Merchant **demo** (`id=1` / `demo@yaqu.app`) | Factura **completa** con marca de agua `DEMO — no válida fiscalmente` | Sí, marcada como no válida |
| Merchant **NO español** (`country` explícito y distinto de `ES`) | **Factura real** | **SÍ** |
| Merchant español con la bandera ON individualmente | Factura real | Sí — **hoy no hay ninguno** |

* La bandera **`INVOICING_ES_ENABLED` está en `false`** globalmente (`src/core/flags.ts:16`).
* **Dato que aporta el fundador y esta sesión NO puede verificar**: no hay merchants reales en
  producción; las 55 facturas de esa base son pruebas internas. Esta sesión **no tiene
  credenciales de producción** y no ha podido contarlo por sí misma.
* ⚠️ **Matiz medido**: un merchant con `country` **vacío** cae en la rama española (justificante).
  Solo un país **explícito y distinto de `ES`** produce factura real.

## (B) Qué dice la web pública, hoy, sobre facturación

Citas literales de **`public/index.html`**. En `public/precios.html` **no hay ninguna mención**.

| Línea | Texto literal |
| --- | --- |
| `:377` | «Facturación **VeriFactu en certificación**» *(insignia de la barra de confianza)* |
| `:510` | «**Te contesto como fabricante**: la facturación VeriFactu **está construida y en certificación** — **con declaración responsable del productor**, que es lo que tu gestor te pedirá. Por ley no puedo activarla hasta cerrarla; por eso la beta es de presupuestos y cobros. Los primeros usuarios la estrenarán al cerrarse, sin cambio de precio.» |
| `:7`, `:17`, `:37`, `:329`, `:507`, `:511` | «clientes, gastos y **facturas** en el mismo sitio» *(metadatos, descripción y FAQ)* |

**Hecho relevante para el matiz 1:** la web **se autodenomina «fabricante»**, afirma que el módulo
**está construido y en certificación**, y menciona una **declaración responsable del productor**.

**Estado real de ese documento:** `docs/legal/DECLARACION_RESPONSABLE.md` es una **PLANTILLA** con
placeholders `[…]`, y su cabecera dice: *«**NO publicar ni entregar a merchants hasta:** (1) SIF-1
8/8, (2) revisión del asesor fiscal, (3) datos reales del productor rellenados»*. Es decir: **la
web la menciona y el documento todavía no está emitido.**

## (C) Qué produce hoy el módulo VeriFactu

* **Genera** el XML de los registros de facturación, con builders puros en
  `src/modules/fiscal/verifactu/registro.builder.ts`, declarados conformes a `SuministroLR.xsd` y
  `SuministroInformacion.xsd` (`:1-3`).
* **Contra qué XSD**: seis esquemas **vendorizados** en `src/modules/fiscal/verifactu/xsd/` —
  `SuministroLR.xsd`, `SuministroInformacion.xsd`, `ConsultaLR.xsd`, `RespuestaConsultaLR.xsd`,
  `RespuestaSuministro.xsd`, `xmldsig-core-schema.xsd`. Hay validador:
  `scripts/validate-registros-xsd.ps1`.
* **Incluye** el bloque obligatorio `SistemaInformatico` —productor, NIF, nombre del sistema,
  `idSistema`, versión, nº de instalación, `soloVerifactu = 'S'`— en `registro.builder.ts:19-30`,
  ligado explícitamente a la declaración responsable.
* **NO hace**, con estas palabras, en `src/modules/invoicing/domain/modoVisible.ts:21-24`: *(cita puesta al día el 8-oct-2026, SCRUM-1500f, decisión del fundador en SCRUM-1500 c.18970: ese comentario se corrigió el 8-oct-2026 en SCRUM-1500e y la cita de aquí había dejado de ser literal; los corchetes de dentro son del propio comentario; puesta al día otra vez el 13-oct-2026, SCRUM-1500h, decisión del fundador en SCRUM-1500 c.18993, al corregirse en él «Cero clientes SOAP/mTLS contra la AEAT»)*

  > «**"se envía" NO EXISTE.** Nada envía a la AEAT. [Corregido el 13-oct-2026, SCRUM-1500h, decisión del fundador en SCRUM-1500 c.18993: aquí decía «Cero clientes SOAP/mTLS contra la AEAT», que es falso como «no existe ningún cliente» desde SCRUM-1127 y sigue siendo cierto como «nada envía». Medido en SCRUM-1500g (Jira c.18986) y vuelto a leer el 13-oct-2026: hay UN cliente, `src/modules/fiscal/verifactu/sif.client.ts` —538 líneas, sobre SOAP, con opciones de mTLS que le llegan de fuera y una sola llamada de red, dentro de `enviarSobre`—, y NADIE lo llama: 0 importaciones de valor, y `enviarSobre` tiene 1 definición y 0 llamadas en `src/`. NO medido: el cliente no se ha ejecutado, y tampoco ninguna base de datos ni el valor de `SIF_ENABLED` en Railway.] [Corregido el 8-oct-2026, SCRUM-1500e, decisión del fundador en SCRUM-1500 c.18925: aquí decía «`VfSubmission` no está en el schema, no hay cola de remisión», y es falso desde el 30-sep-2026 (SCRUM-1296). Medido en SCRUM-1500d (Jira c.18919): hay una tabla que la emisión llena y que ningún proceso vacía — el esquema tiene el modelo, sellar una factura deja su alta en `pending`, y el único código que la sacaría de ahí existe, tiene tests y no lo llama ni lo carga nadie: ni un cron, ni una ruta, ni el arranque. NO medido: ninguna base de datos (ni si la tabla existe en producción, staging o dev, ni cuántas filas tiene) ni el valor de `SIF_ENABLED` en Railway.]
  > `applyVeriFactu` calcula la cadena de huellas y la URL del QR
  > —o sea **SELLA EN LOCAL**— y los XSD están vendorizados pero **nadie los manda a ningún
  > sitio**. Hoy todo es "se guarda".»

* La bandera **`SIF_ENABLED` está en `false`** (`src/core/flags.ts:17`).

## (D) La huella encadenada: para quién es verdad hoy

Condición única, en **`src/modules/invoicing/domain/portonDocumento.ts:84`**:

```ts
return merchant?.country === 'ES' && !!merchant?.taxId && !isReceiptNumber(numero);
```

Cruzada con (A), hoy la cadena de huellas se aplica **exclusivamente** a:

* el **merchant demo**, cuyas facturas llevan la marca de agua «no válida fiscalmente»;
* y a un merchant español con la bandera encendida individualmente — **hoy no existe ninguno**.

**Un merchant español real NO entra en la cadena**: su documento es un justificante (`J-…`) y
`isReceiptNumber` lo excluye. **Un merchant no español tampoco**, porque la condición exige
`country === 'ES'`.

## (E) ¿Hay especificación oficial en el repo contra la que contrastar?

**Parcialmente, y conviene saberlo con precisión:**

* **SÍ están** los seis XSD oficiales vendorizados (ver C) y el catálogo de errores de la AEAT:
  `docs/legal/fuentes/aeat-errores.properties` (25 KB).
* **NO están los textos normativos.** `docs/legal/fuentes/` contiene **un solo fichero**, el de
  errores. **No hay copia del RD 1007/2023, ni de la Orden HAC/1177/2024, ni del RDL 15/2025.** Se
  citan en documentos internos (`docs/AUDITORIA_RRSIF.md`, `docs/SIF_SPEC_NOTES.md`,
  `DECLARACION_RESPONSABLE.md`), pero el articulado **no está en el repositorio**.

**Lo que eso significa, sin adornos:** la conformidad se ha contrastado contra los **XSD** —que son
estructura— y contra **notas internas**. **Nadie ha contrastado el producto contra el articulado**,
y eso forma parte de la respuesta que buscamos.

## Lo que esta sesión NO ha hecho

Censo de solo lectura. No se ha modificado el camino de emisión, ni la web, ni las banderas, ni se
ha escrito copy sobre VeriFactu (regla 26: solo del guion H2).

---

# SCRUM-324 (E3) · El aviso del justificante simplificado — 10-ago-2026

Estas dos preguntas **bloquean la microcopy**, no el código. El dominio ya está construido y
devuelve **códigos, no frases** (`src/modules/expenses/domain/justificante.ts`): mientras no haya
respuesta aprobada, el producto **no dice nada**, que es mejor que decir algo falso.

**El contexto, para que la respuesta sea útil:** el usuario es un profesional de oficio, de pie en
un almacén, con el móvil. Acaba de registrar un gasto en diez segundos y el sistema ha detectado
que a ese justificante le falta algo para deducir el IVA.

## Pregunta 1 — ¿Qué convierte exactamente un simplificado en CUALIFICADO y deducible?

Lo que el producto asume hoy, y que hay que confirmar o corregir:

1. **NIF del DESTINATARIO** (el del profesional) en el propio documento.
2. **Cuota de IVA desglosada**.
3. Y, para el asiento de compra, **número y serie de la factura del proveedor** más el **NIF del
   proveedor**.

Concretamente: **¿basta con 1 y 2, o el punto 3 también condiciona la deducibilidad** (y no solo el
libro de recibidas)? Hoy el código exige los cuatro antes de dar por bueno nada, que es lo
conservador; si con 1 y 2 bastara, estaríamos pidiendo de más y molestando sin motivo.

## Pregunta 2 — ¿Cómo se dice eso en UNA línea sin decir nada falso?

El aviso aparece justo después de guardar. Tiene que caber en una línea de móvil, decir **qué
pedir** y **dónde**, y no prometer un ahorro que depende de cosas que no controlamos.

**Tres versiones a elegir o corregir** (ninguna está escrita en el producto):

- **A, la más corta:** «Este ticket no permite deducir el IVA. Pide factura con tu NIF.»
- **B, con el porqué:** «Un ticket no deduce IVA. Pide en el almacén una factura a tu nombre, con tu
  NIF y el IVA desglosado.»
- **C, sin la palabra "deducir":** «Para que tu asesor pueda usar este gasto, pide factura con tu
  NIF y el IVA desglosado.»

**Y una pregunta dentro de la pregunta:** ¿podemos decir «no permite deducir el IVA» tal cual, o hay
que acotarlo? Un ticket **sí** puede ser gasto deducible en IRPF en estimación directa — que es otra
cosa y otro importe—, y una frase que diga «no te lo puedes deducir» a secas sería **falsa por
exceso**. La C evita el término a propósito; queremos saber si hace falta.

## Lo que NO se pregunta aquí

Las cinco clasificaciones del gremio —inversión del sujeto pasivo, IVA 10 % en obra de vivienda,
retenciones 1 %/15 %, recargo de equivalencia en compras y bienes de inversión— están reportadas en
SCRUM-280 punto 6 y **no son de este ticket**.

---

# P15. Los Libros Registro: el formato, y dos campos que no sabemos si existen (bloquea E4 / SCRUM-325 y SCRUM-426)

> **Por qué esta pregunta importa más de lo que parece.** El bloque E se ancla en el libro de
> registro **precisamente porque «cualquier despacho sabe leerlo» y no depende del plan contable de
> nadie**. Es la pieza que sostiene la decisión de entregar LIBRO y no asiento. Y al medirla
> aparece que la parte que la hace fiable —el formato— es la única que no está verificada.

**Lo que ya está medido, para no preguntar lo que se puede leer.** Se ha barrido `docs/` y `src/`
el 10-ago-2026:

* **NO hay ninguna especificación del formato de Libros Registro** en el repositorio: ni diseño de
  registro, ni orden ministerial, ni cita del articulado. Las únicas coincidencias son entradas
  internas del máster citándose entre ellas.
* Los **seis XSD oficiales** que sí están (`src/modules/fiscal/verifactu/xsd/`) son de **VeriFactu**
  —`RegFactuSistemaFacturacion`, alta y anulación de registros de facturación—. Comprobado con
  control positivo: reconocen `RegistroAlta`/`Anulacion`/`Desglose`, y tienen **cero** apariciones
  de «recibida», «compra», «proveedor» o «soportado». La «LR» de `SuministroLR.xsd` es el suministro
  de VeriFactu, **no los libros registro de IVA**.
* El propio código lo declara desde el 7-ago y por eso **evita el nombre**: el libro que hoy
  entregamos **no se llama «Libro Registro de la AEAT» en ninguna parte** del código ni de la UI,
  porque *«ese nombre es una PROMESA y no hay documento oficial contra el que se haya contrastado el
  formato»*.

Lo que sí hace falta:

**P15.1 · El formato de EMITIDAS.** Hoy entregamos un CSV por trimestre con once columnas: fecha de
expedición, serie y número, tipo de factura, NIF y nombre del destinatario, base imponible, tipo de
IVA, cuota, total, cobro y anulada (una fila por tipo de IVA, no por factura). **Están construidas
por criterio propio, no contra un documento.** ¿Es ése el contenido y el orden que un despacho
espera de un libro de facturas expedidas? ¿Falta alguna columna obligatoria — clave de operación,
fecha de operación distinta de la de expedición, contraparte no establecida? ¿Y podemos llamarlo
«Libro Registro» sin más, o el nombre exige algo que hoy no cumplimos?

**P15.2 · La cuota deducible: ¿importe o sí/no?** El campo que acaba de entrar en producción es
`vatDeducible`, un **booleano**: solo puede decir «toda» o «nada». Un libro de recibidas registra la
**cuota deducible como importe**, y hay casos de deducción **parcial** —el habitual, los vehículos—
que un booleano no puede expresar. ¿Necesitamos guardar la cuota deducible como **importe** en vez
de (o además de) el sí/no? De la respuesta depende **una columna de schema**, no una línea de
código.

**P15.3 · ¿Hay número de recepción propio?** Lo que guardamos es
`Expense.providerInvoiceNumber`: el número **del proveedor**. Tenemos entendido que un libro de
recibidas numera además **sus propios asientos**, en orden de recepción, con un contador del
receptor. ¿Es así? Si lo es, ese contador es **nuestro** y hoy no existe: hay que decidir su serie
y su reinicio (¿anual, como la de emitidas?) antes de construirlo, no después.

> **Nota de estado.** El **libro de recibidas** (SCRUM-426) se está construyendo **sin esperar a
> estas respuestas**, y a propósito: el libro es **dato de dominio** y el formato es **otra capa**.
> Encadenar los dos bloqueos retrasaría los dos sin que uno dependa del otro. Lo que P15 decide es
> **cómo sale** y **si faltan campos**, no si se puede construir. Y mientras P15.1 no tenga
> respuesta, el producto **sigue sin llamarlo «Libro Registro de la AEAT»** en ninguna parte.
>
> Pendiente de schema y ya aprobado en principio: `Provider.legalName` — hoy `Provider` solo tiene
> `name` (nombre comercial) y `taxId`, mientras que `Customer` sí distingue `name` de `legalName`.
> Un libro de recibidas identifica al proveedor por su **razón social**. No se hace una migración
> de una sola columna: se acumula con la siguiente.

---

# P16. El tipo de factura: qué se le declara hoy a la AEAT, y qué debería (bloquea SCRUM-413)

> **Esto no es una duda de diseño: es un hecho medido POR EJECUCIÓN el 10-ago-2026.**

**Lo que ya está medido, para no preguntar lo que se puede leer.** `Invoice.type` es
`String @default("F1")` **sin enum, sin unión y sin ningún guard** en los 211 ficheros de `src/`.
El mapeo al catálogo de la AEAT está en **dos sitios** y es literalmente esto:

```ts
verifactu.service.ts:286   tipoFactura: invoice.type === 'R1' ? 'R1' : 'F1'
verifactu.service.ts:703   const tipoBase: 'F1' | 'R1' = inv.type === 'R1' ? 'R1' : 'F1'
```

**Todo lo que no sea `R1` se declara F1.** Alimentando el constructor de XML con una factura de
cada tipo (sin base de datos, cliente Prisma falso, con la forma real de producción):

| tipo interno | `TipoFactura` que se declara HOY |
|---|---|
| `F1` | F1 ✅ |
| `R1` | R1 ✅ |
| **`JUST`** (justificante de cobro, `J-…`) | **F1** 🔴 |
| **`ANT`** (anticipo, reservado desde SCRUM-17) | **F1** 🔴 |
| **cualquier cadena inventada** | **F1** 🔴 |

Y en **producción** (censo de solo lectura, 10-ago-2026): **44 documentos `JUST`** y **5 `F1` con
número `J-`** — tipo y número ya se contradicen en 5 filas reales. Ninguno está sellado: el sellado
se salva porque `applyVeriFactu` corta con `isReceiptNumber(number)`, **por el NÚMERO, no por el
tipo**. El **export XML no lleva esa guarda** (medido por AST sobre toda su cadena de funciones).

Lo que sí hace falta:

**P16.1 · El justificante.** Un `J-…` se emite a merchants ES reales con `INVOICING_ES_ENABLED`
apagado, vive **fuera de toda serie fiscal** (Parte M) y nuestro propio código se niega a sellarlo.
¿Confirmas que **no debe aparecer en el registro de facturación en ninguna forma** —ni como F1, ni
como F2, ni con marcador alguno—? Es decir: la corrección es **excluirlo**, no reclasificarlo.

**P16.2 · El anticipo.** `'ANT'` está reservado en un comentario desde SCRUM-17 (22-jul-2026) para
FISCAL-1. Cuando exista, ¿con qué `TipoFactura` se sella una factura de anticipo? Nuestra lectura es
que **es una factura completa y por tanto F1** —el anticipo devenga IVA y se factura—, pero hoy
saldría F1 **por el `else`, no por una decisión**, y queremos que sea lo segundo.

**P16.3 · La factura final que compensa anticipos** (SCRUM-16/142). Lleva líneas negativas que
descuentan los anticipos ya facturados. ¿Sigue siendo **F1**, o deducir documentos previos la
convierte en otra cosa del catálogo? No es una R1 —no rectifica un error, regla 29— pero queremos
oírlo, no deducirlo.

**P16.4 · ¿Falta algún tipo del catálogo que debamos poder emitir?** El código solo conoce `F1` y
`R1`; el XSD admite además `F2` (simplificada) y las `R2`–`R5`. ¿Alguno aplica a un profesional de
oficios en nuestro flujo, o F1/R1 cubren todo lo que emitimos?

> **Nota de estado.** SCRUM-413 entrega **el censo, el guard y la divergencia ejecutada**; la
> corrección del mapeo **NO se ha aplicado**: toca el camino de emisión (regla 38) y el diff está
> escrito esperando GO en `docs/master/SCRUM-413.md`. El guard que sí entró impide que un tipo
> **nuevo** se cuele sin decidir su mapeo — no arregla los que ya existen.
>
> Y no se ha tocado ninguna factura ya emitida (regla 29): las 5 filas de producción con tipo y
> número contradictorios **se quedan como están**; qué hacer con ellas es parte de P16.1.

---

## 21 · Los cinco avisos del Libro registro que afirman algo sobre la INTEGRIDAD del libro

**Planteado el 19-ago-2026.** El fundador aprobó 16 de las 21 ranuras de la pantalla del Libro
registro (`public/dashboard/js/libroRegistroView.js`). **Estas cinco no**, y no por olvido: las
cinco **afirman algo sobre si el libro está completo**, que es dictamen fiscal y no producto.

Las cinco siguen hoy con `[PENDIENTE microcopy oficial]` delante de su texto, así que **se leen en
pantalla pero se ven marcadas**. No se han reescrito: lo que hay abajo es lo que se pinta hoy.

> ⚠️ **Las cinco solo aparecen en condiciones de EXCEPCIÓN — medido, no supuesto.** Ninguna se
> pinta en un libro que cuadra. La condición exacta va en cada pregunta, porque **sin ella no se
> puede decidir el texto**: un aviso de descuadre no se aprueba igual si salta por un céntimo de
> redondeo que si salta porque falta una factura entera.

> **24-dic-2026 (SCRUM-1041) · la pantalla ya no pinta estos textos.** El fundador autorizó
> enseñar los cinco avisos sin marcador y diciendo solo el hecho, sin consejo (literales en
> `docs/microcopy/2026-12-24-SCRUM-1041-avisos-del-libro.md`). Lo que se cita abajo es lo que se
> pintaba al plantear la pregunta. **Las preguntas siguen abiertas:** si hay que aconsejar algo,
> bloquear la descarga o decir el importe que queda fuera, lo contesta el asesor.

### 21.1 · `descuadre` — 🔴 la que más importa, y no es un rótulo

**(a) Qué la dispara.** `libroRegistroView.js:246`, dentro de `if (asientos.length === 0)` (`:244`):

```js
if (libro.miradas > 0) avisar(COPY.descuadre(libro.miradas), 'warning');
```

Es decir: **se examinaron N facturas y no salió NI UN asiento**. `miradas` está definido en
`libroRegistro.ts:105` como «cuántas facturas se examinaron», y su comentario (`:18-20`) dice que
existe justamente para separar «no había» de «algo está roto». Cero asientos con `miradas: 0` es un
negocio que no ha facturado; cero asientos con `miradas: 40` es **un libro que no cuadra**.

**(b) Qué se pinta hoy** (`libroRegistroView.js:60-62`):

> `[PENDIENTE microcopy oficial] El libro no cuadra: se han revisado 40 facturas y no ha salido
> ningún asiento. No lo tomes como que no has facturado.`

**(c) Qué hay que decidir.**

🔴 **Lo que se aprueba aquí NO es una etiqueta: es un CONSEJO.** La segunda frase —«no lo tomes
como que no has facturado»— le dice al profesional **cómo interpretar un libro fiscal incompleto**.
Es una instrucción, y por eso no la aprueba el fundador.

Tres preguntas concretas:

1. ¿Debe el producto **afirmar** que el libro no cuadra, o limitarse a decir que no se ha podido
   construir y remitir al asesor?
2. La frase «no lo tomes como que no has facturado» ¿se queda, se reformula o se retira?
3. ¿Debe este aviso **impedir** algo (descargar el libro, presentarlo) o solo avisar?

### 21.2 · `avisoIlegibles` — importes que no se pudieron leer

**(a) Qué la dispara.** `libroRegistroView.js:238-240`:

```js
if (Array.isArray(libro.importesIlegibles) && libro.importesIlegibles.length > 0) { … }
```

`importesIlegibles` (`libroRegistro.ts:120`) son **los números de las facturas cuyo importe no se
pudo leer**. La fila sale en el libro, pero su total va vacío y se marca en gris
(`libroRegistroView.js`, `tdTotal.dataset.ilegible`).

**(b) Qué se pinta hoy** (`:56-58`):

> `[PENDIENTE microcopy oficial] Hay importes que no se han podido leer (F-2026-1, F-2026-7). No los
> tomes por cero: escríbenos y los revisamos.`

**(c) Qué hay que decidir.** Otra vez hay una instrucción dentro («no los tomes por cero») y además
**una promesa de canal** («escríbenos y los revisamos»). ¿Se mantiene la promesa? ¿Y qué debe
entender el profesional sobre la validez del libro mientras haya importes ilegibles?

### 21.3 · `avisoAjenas` — filas descartadas por no ser de este negocio

**(a) Qué la dispara.** `libroRegistroView.js:241`:

```js
if (libro.ajenas > 0) avisar(COPY.avisoAjenas, 'warning');
```

`ajenas` (`libroRegistro.ts:107`) son **filas descartadas por no pertenecer a este merchant**. Su
comentario dice: «se cuentan, nunca se tiran en silencio».

**(b) Qué se pinta hoy** (`:59`):

> `[PENDIENTE microcopy oficial] Se han descartado facturas que no son de este negocio.`

**(c) Qué hay que decidir.** Que esto aparezca **debería ser imposible** —significa que la consulta
trajo datos de otro obligado tributario—. ¿Debe el profesional ver este aviso, o es un fallo interno
que tiene que avisarnos a nosotros y no a él? Y si lo ve, ¿qué se le pide que haga?

### 21.4 · `avisoSinNumero` — facturas sin número, que no son asiento

**(a) Qué la dispara.** `libroRegistroView.js:242`:

```js
if (libro.sinNumero > 0) avisar(COPY.avisoSinNumero(libro.sinNumero), 'warning');
```

`sinNumero` (`libroRegistro.ts:109`) son **filas sin número de factura**. Su comentario lo razona:
«no son asiento (el número ES la identidad fiscal), pero se declaran». Existe además su importe
agregado, `sinNumeroImporte` (`:118`), que **hoy esta pantalla no enseña**.

**(b) Qué se pinta hoy** (`:60`):

> `[PENDIENTE microcopy oficial] 3 facturas sin número no aparecen como asiento.`
> (en singular: `1 factura sin número no aparece como asiento.`)

**(c) Qué hay que decidir.** ¿Basta con decir cuántas son, o **hay que decir también cuánto dinero
suman**? El dato existe (`sinNumeroImporte`) y el propio código anota que un «hay 3 facturas fuera»
sin decir cuánto es **no se puede revisar a mano**. Y la pregunta de fondo: ¿es correcto que una
factura sin número quede fuera del libro y solo se avise?

### 21.5 · `trazaNoSellado` — albaranes posteriores al sello

**(a) Qué la dispara.** `libroRegistroView.js:346-349`, por cada fila de la tabla:

```js
if (e.albaranesNoSellados > 0) { … COPY.trazaNoSellado + ' ×' + e.albaranesNoSellados … }
```

Es decir: esa factura tiene **albaranes firmados DESPUÉS de que la factura se sellara**.

**(b) Qué se pinta hoy** (`:73`), como chip ámbar dentro de la fila:

> `[PENDIENTE microcopy oficial] Albarán posterior al sello ×2`

**(c) Qué hay que decidir.** ¿Qué significa fiscalmente que aparezca trabajo firmado después del
sello de la factura? ¿Es una anomalía que hay que nombrar como tal, o una situación normal (una
segunda visita) que solo se informa? El texto de hoy no dice ninguna de las dos cosas: solo constata.

---

> **Nota de procedencia.** Estas cinco salen del inventario de SCRUM-514 (tanda del 19-ago-2026),
> donde se derivaron por AST las 21 ranuras de la pantalla y se separaron las que aprueba el
> fundador de las que necesitan dictamen fiscal. **No se han reescrito ni aprobado**: siguen con su
> marcador hasta que haya respuesta.

---

# P17. El cliente final frente a sus propios datos ya congelados en una factura emitida — mismo precedente que E/13, sujeto distinto

> **Formulada por J4 (SCRUM-1023), a partir del hallazgo de J2 en SCRUM-1015: no existe ninguna
> ruta para que un CLIENTE FINAL (no el merchant) ejerza su derecho de supresión sobre sus propios
> datos.**

Para el MERCHANT que pide borrar su cuenta (pregunta **E/13** de este mismo documento), el código
ya aplica el art. 17.3.b RGPD: se anonimizan sus datos identificativos vivos, pero los campos ya
sellados dentro de una factura emitida (nombre/NIF/email/teléfono del CLIENTE, congelados en
`Invoice` al emitir — SCRUM-729/665) se conservan siempre, porque forman parte del registro de
facturación con obligación legal de conservación
(`src/modules/system/domain/anonimizarMerchant.ts:5-16,36-38`).

**1)** ¿Aplica el mismo criterio, con la misma base legal, cuando quien pide el olvido es el
CLIENTE FINAL del profesional pidiendo sobre SUS PROPIOS datos, y no el profesional pidiendo sobre
datos de un tercero? ¿O el hecho de que sea el propio titular quien lo pide (no un tercero) cambia
el análisis?

**2)** Si la respuesta es "se aplica igual, se anonimiza la ficha viva y la factura se queda",
¿hace falta decírselo al cliente en algún texto oficial (K1/N5, regla 30) — por ejemplo al pie de
la factura, o cuando pida su borrado?

**Bloquea:** cualquier construcción futura de un flujo de supresión/portabilidad por cliente final
(hoy no existe ninguno) y la revisión de J4 sobre la entrega a la gestoría (decisión pendiente,
`dos-equipos.md` §7, datos de clientes salen a un tercero).

---

# Q-C1…Q-C10 · Contabilidad para un autónomo de oficio (bloquea CON-08/09, `docs/producto/CONTABILIDAD.md` §4)

> **Propuesta de S0, 22-sep-2026 (SCRUM-1039/CON-03) — dueño J4: visto bueno de J4 (sesión jv-j4an, 26-oct-2026, SCRUM-1039e) a la formulación y a las marcas de Q-C1…Q-C9, tras aplicar los arreglos 1, 3 y 4 de `docs/master/SCRUM-1039.md` §1039d; comprobado: las citas LIVA de Q-C2 y Q-C9 contra el consolidado del BOE de hoy, por script con control negativo (`docs/master/evidencias/scrum1039/scrum1039e-cotejo-liva.mjs`). No es la respuesta del asesor ni la firma del fundador: ninguna respuesta de este bloque está confirmada.**
> Nacen de `docs/producto/CONTABILIDAD.md` §1 y §3: el diseño del bloque de Contabilidad leyó el
> código y dedujo qué hace falta, y cada regla fiscal que usa lleva su cita oficial comprobada por
> script (`docs/verificacion/comprobar-citas-contabilidad.mjs`, 26/26 citas literales, control
> negativo OK). **Q-C5 y Q-C9 se responden abajo con esa cita** — se dejan aquí para que las
> confirmes o las corrijas, no porque falte la fuente. El resto sigue abierto. **⚠️ 30-sep-2026 · SCRUM-1261, comentario 17638 (decisión ① del fundador): las respuestas del 23-sep rotuladas «el asesor fiscal» —Q-C1 a Q-C5, Q-C7 y Q-C8— las escribió una HERRAMIENTA, no un asesor. Donde abajo dice «el asesor» o «Textual:», léase «la herramienta». Ninguna tiene revisión profesional, y todas se envían al asesor (decisión ②). Lo que se apoya en una cita comprobada por script —Q-C5 y Q-C9 del 22-sep, la leyenda de Q-C2 (§3 de `CONTABILIDAD.md`)— conserva su marca.**

**Q-C1.** Reforma de vivienda al 10 % · ⚠️ **RESPUESTA DE IA (23-sep-2026), SIN REVISIÓN PROFESIONAL (SCRUM-1261, c.17638) →
afecta a SCRUM-1052.** El 40 % de materiales se mide sobre **la operación entera** (todo el
presupuesto/obra), **nunca partida a partida** — cita AEAT verificada hoy, con enlace (no ⚠):
_«la ejecución de obra […] tributará, toda ella, al tipo general del 21 %»_ y _«no cabría facturar
por separado una entrega de materiales […] al 21 % y una prestación de servicios […] al 10 %»_.
Mano de obra y materiales pueden ir en líneas separadas de la factura; el tipo aplicado es único.

Los «más de dos años desde el fin de obra»: la ley no exige un documento concreto. Criterio DGT
(**NO VERIFICADO** ⚠, sin enlace): el profesional puede exigir una **declaración escrita y
firmada** del cliente bajo su responsabilidad — con ella, si es falsa, responde el cliente (arts.
170.Dos.2º y 87.Uno LIVA, **NO VERIFICADO** ⚠); sin ella, responde el profesional. Consecuencia de
producto, textual: _«una casilla de aceptación en el presupuesto no basta; hace falta un texto
firmado (vale la misma firma que ya usáis para el presupuesto, si el texto es explícito)»_ — encaja
con la firma que YaQu ya tiene, no hace falta mecanismo nuevo.

Comunidad de propietarios: incluida expresamente (no es empresario → ni ISP ni retención).

**Queda fuera del 10 % aunque lo parezca:** vivienda alquilada o con actividad (21 %) ·
🔴 **mantenimiento de instalaciones —calderas, revisiones— NO es ejecución de obra → 21 %** (fuente
AEAT, con enlace) · rehabilitación integral va por otro número (art. 91.Uno.3.1º LIVA, **NO
VERIFICADO** ⚠).

**Q-C2.** Inversión del sujeto pasivo · ⚠️ **RESPUESTA DE IA (23-sep-2026), SIN REVISIÓN PROFESIONAL (SCRUM-1261, c.17638) → afecta a SCRUM-1051, y le
estrecha mucho el alcance.** La leyenda exacta, **RESPONDIDA por cita comprobada (§3 de
`CONTABILIDAD.md`, SCRUM-1039c, 23-sep-2026)** — art. 6.1.m RFACT/ROF (RD 1619/2012): *«En el caso
de que el sujeto pasivo del Impuesto sea el adquirente o el destinatario de la operación, la
mención "inversión del sujeto pasivo"»* — la mención se incluye **cuando** el sujeto pasivo es el
destinatario, no son tres palabras sueltas sin condición. Y art. 6.2.b: si la factura mezcla ISP y
no-ISP, base separada por bloque (cita completa en §3).

*Cómo se cerró la duda:* mi primer cotejo (WebFetch sobre el BOE consolidado) devolvió **dos
textos distintos, ambos etiquetados «m)»**, en la misma pasada — no lo promoví a §3 con esa
ambigüedad. J5 lo repitió con `curl` directo (dos sondas independientes sobre el art. 6 completo, y
el historial de modificaciones que el BOE publica al pie del artículo): **sólo hay una letra m),
sin cambios desde 2012**. El duplicado era un artefacto del resumen de WebFetch, no algo del
origen (detalle en `docs/master/SCRUM-1039.md` §SCRUM-1039c). **Lección de método:** una cita legal
se baja con `curl`, nunca con WebFetch.

🔴 **El alcance se estrecha mucho.** Tres condiciones ACUMULATIVAS, y en un oficio fallan a menudo:
1. destinatario **empresario o profesional** actuando como tal — un particular nunca es promotor;
2. la obra global tiene que ser **construcción o rehabilitación** en el sentido del art.
   20.Uno.22.º.B LIVA, **cita comprobada por script** contra el consolidado del 26-oct-2026 (SCRUM-1039e, `docs/master/evidencias/scrum1039/scrum1039e-cotejo-liva.mjs`, con control negativo): 1.º *«Que su objeto principal sea la reconstrucción de las mismas, entendiéndose cumplido este requisito cuando más del 50 por ciento del coste total del proyecto de rehabilitación se corresponda con obras de consolidación o tratamiento de elementos estructurales, fachadas o cubiertas o con obras análogas o conexas a las de rehabilitación.»* — la coletilla «o con obras análogas o conexas a las de rehabilitación» es la que decide el ejemplo del baño de abajo, y el mismo apartado B dice después qué obras son análogas y cuáles conexas (no transcrito aquí);
   2.º *«Que el coste total de las obras a que se refiera el proyecto exceda del 25 por ciento del precio de adquisición de la edificación si se hubiese efectuado aquélla durante los dos años inmediatamente anteriores al inicio de las obras de rehabilitación o, en otro caso, del valor de mercado que tuviera la edificación o parte de la misma en el momento de dicho inicio.»* (y descuenta la parte del suelo). **Una reforma de baño, por grande que sea, NO es rehabilitación → NO hay ISP
   aunque el cliente sea una empresa**;
3. el destinatario debe **comunicarlo expresa y fehacientemente** (art. 24 *quater* RIVA, **NO
   VERIFICADO** ⚠). Con esa comunicación el emisor queda protegido; sin ella responde quien se
   equivoca.

Quién es quién: promotor = quien encarga para sí · contratista = contrata con el promotor ·
subcontratista = contrata con el contratista. Textual: _«el electricista subcontratado por un
reformista factura al reformista con ISP si la obra global es construcción/rehabilitación; si es
una reforma corriente, le factura con IVA.»_

En el 303: emisor → casilla informativa 61 (**NO VERIFICADO** ⚠) sin cuota; receptor liquida
(casillas 12-13, **NO VERIFICADO** ⚠) y deduce. VeriFactu: `CalificacionOperacion = S2` — esto sí
verificado, en código, contra el XSD (SCRUM-1088), no es cita legal.

**Q-C3.** Suplidos · ⚠️ **RESPUESTA DE IA (23-sep-2026), SIN REVISIÓN PROFESIONAL (SCRUM-1261, c.17638) → afecta a SCRUM-1054.** Tres condiciones
ACUMULATIVAS, cada una con su prueba:
1. 🔴 **la factura del tercero va A NOMBRE DEL CLIENTE**, no del profesional — textual: _«un
   material comprado por el fontanero a su nombre nunca es suplido: es coste suyo, va en la base y
   él deduce el IVA»_. Es la prueba que no admite discusión;
2. **mandato expreso y previo:** cláusula en el presupuesto aceptado identificando el gasto
   **concreto** (qué, a quién, importe estimado). Textual: _«una línea genérica "suplidos" sin
   identificar el gasto no es mandato expreso»_. No hace falta firma aparte si el presupuesto ya
   está firmado;
3. **cuantía exacta:** el importe pagado, sin margen ni redondeo, con justificante.

Factura y registro: importe separado, fuera de base y cuota; en VeriFactu fuera del registro o como
no sujeto/tipo 0 — de la FAQ de registros de facturación de la AEAT (con enlace, no ⚠). No entra en
el libro de gastos (su IVA no se deduce).

**Q-C4.** Recargo de equivalencia · ⚠️ **RESPUESTA DE IA (23-sep-2026), SIN REVISIÓN PROFESIONAL (SCRUM-1261, c.17638) → afecta a SCRUM-1054.**
Corresponde al comerciante minorista persona física que vende sin transformar y ≥80 % a
consumidores finales (arts. 148-149 LIVA, **NO VERIFICADO** ⚠). Tipos: 5,2/1,4/0,5 % (art. 161
LIVA, **NO VERIFICADO** ⚠ en esta pasada — el valor ya estaba en el código, el artículo no se ha
recotejado hoy).

No hay registro público de quién está en recargo: el minorista está obligado a acreditarlo ante sus
proveedores (art. 163.Uno LIVA y art. 61 RIVA, **NO VERIFICADO** ⚠). Sin esa comunicación, el
proveedor no responde; el que fue informado y no lo repercutió, sí (infracción del minorista que no
lo acreditó, art. 170.Dos.3º LIVA, **NO VERIFICADO** ⚠).

🔴 **Alcance para este perfil, textual:** _«el recargo sólo existe en entregas de BIENES a un
minorista para su tienda. Un oficio presta SERVICIOS (ejecución de obra); sólo tocaría si vende
material suelto a una ferretería o similar para reventa. Es tan raro que basta con tener el campo,
no un flujo.»_

**Q-C5.** Retenciones 2 y 1 % · ⚠️ **RESPUESTA DE IA (23-sep-2026), SIN REVISIÓN PROFESIONAL (SCRUM-1261, c.17638) → afecta a SCRUM-1053 y
SCRUM-1073, y necesita DECISIÓN DEL FUNDADOR (abajo).** Se suma a la parcial del 22-sep, que es por cita y conserva su marca; no la sustituye.

Los cuatro tipos, situados: **15 %** profesionales (art. 95.1 RIRPF, ya comprobado en
`CONTABILIDAD.md` §3) — la que un oficio **sufre** al recibir la factura de su gestor, no la que
aplica · **7 %** profesionales en el año de inicio y los dos siguientes (mismo artículo, comprobado)
· **2 %** agrícolas/ganaderas/forestales (**NO VERIFICADO** ⚠) · **1 %** porcino/avicultura y
actividades empresariales en **estimación objetiva** de los epígrafes del art. 95.6 (fontanería,
electricidad, albañilería, carpintería, pintura — lista ya comprobada en §3) cuando paga un
empresario. Textual: _«ésta es la única retención "de obra" que existe, y es de módulos»_.

🔴🔴 **Lo que cambia el ticket, textual:** _«un oficio en estimación directa no sufre retención de
nadie, ni de empresas, porque su actividad es empresarial, no profesional, y el 1 % sólo aplica a
módulos. Para vuestro perfil la retención en factura emitida es CERO en todos los casos; el campo
tiene sentido sólo si un día admitís usuarios en módulos que facturan a empresas.»_

Un particular nunca retiene (no está entre los obligados del art. 76 RIRPF, **NO VERIFICADO** ⚠).

El «5 % en obra» que a veces se menciona **no es una retención fiscal**: es la retención de
**garantía contractual** en certificaciones de obra (habitual 5 %; en contratos públicos, garantía
definitiva del art. 107 LCSP, **NO VERIFICADO** ⚠). Textual: _«es una retención de PAGO, no de
impuestos: la factura se emite por el 100 % y el IVA se devenga sobre el 100 %; lo retenido es un
crédito pendiente de cobro. Si lo modeláis, va en cobros, no en la factura.»_

🔴🔴 **DECISIÓN DEL FUNDADOR PENDIENTE — no la tomo yo:** si la retención en factura emitida de este
perfil es CERO en todo caso, ¿se construye igual el campo/flujo para un segmento (módulos
facturando a empresa) que YaQu hoy no tiene? Así lo marca el propio ticket (SCRUM-1106), sin
resolver.

**Q-C6.** Criterio de caja: `paidAt` es la fecha en que alguien MARCÓ el cobro, no necesariamente la
fecha real en que entró el dinero (detalle y advertencia ya en el código,
`criterioCaja.ts`/`devengoPorCaja.ts`). ¿Es una aproximación aceptable para un RECC, o hace falta la
fecha real del apunte bancario? Mientras no haya respuesta, el módulo clasifica y avisa; no liquida
ningún 303 (sin llamadores).

**Q-C7.** Los tipos de IVA 2, 5 y 7,5 % · ⚠️ **RESPUESTA DE IA (23-sep-2026), SIN REVISIÓN PROFESIONAL (SCRUM-1261, c.17638).** Son los tipos
**temporales de alimentos** del RDL 4/2024 (1-oct a 31-dic-2024: el 0 % básico subió al 2 %, y el
5 % de aceite y pasta al 7,5 %; desde 1-ene-2025 volvieron al 4 % y 10 % — fechas **NO VERIFICADO**
⚠). Recargos de equivalencia asociados: 0,26 % y 1 %. Siguen en el anexo de la Orden VeriFactu
porque hay facturas históricas que los usan. Textual: _«a un oficio no le aplican nunca; en el
código pueden quedar como valores admitidos pero NO OFRECIDOS»_.

**Q-C8.** Plazos trimestrales · ⚠️ **RESPUESTA DE IA (23-sep-2026), SIN REVISIÓN PROFESIONAL (SCRUM-1261, c.17638); visto bueno de J4 (26-oct-2026, SCRUM-1039e) a esta marca, no a la respuesta:
la respuesta sigue sin confirmar y va al asesor.** Perfil consultado: autónomo de oficio, estimación directa, régimen general de IVA,
clientes particulares y empresas. **El asesor marcó él mismo con ⚠ lo que citó de memoria** — por la
regla de oro de `docs/producto/CONTABILIDAD.md` §0, ninguna cita ⚠ entra aquí como cita comprobada:
va marcada **NO VERIFICADO** hasta que alguien la coteje contra el BOE consolidado (pendiente,
ninguna de las de abajo se ha descargado todavía). Lo que el asesor dio **con enlace propio** sí se
trata como fuente: AEAT «Otras cuestiones de interés» (exoneración 390, calendario 2026), novedades
Orden HAC/1148/2018, instrucciones del 390, RECC en la guía del 036, RD 1619/2012 (ROF) consolidado.

*Qué modelos le tocan a este perfil:*

| Modelo | ¿Le toca? | Cuándo | Cita |
|---|---|---|---|
| **303** | Siempre | Trimestral | art. 71.3 RIVA — **NO VERIFICADO** ⚠ |
| **390** | Siempre. **NO está exonerado** | Anual, enero | AEAT «Otras cuestiones de interés» + instrucciones del 390 — con enlace, tratado como fuente |
| **130** | Siempre (estimación directa) | Trimestral. Sólo se libra si ≥70 % de ingresos del año anterior llevaron retención — **en un oficio no ocurre** (su actividad es empresarial, no profesional) | art. 109 RIRPF — **NO VERIFICADO** ⚠ |
| **131** | 🔴 **NUNCA** — es el pago fraccionado de estimación objetiva (módulos), excluyente con el 130 | — | definición del propio modelo (AEAT), no una cita de artículo |
| **111 + 190** | Sólo si retiene a alguien (nóminas, o facturas de profesionales —no empresariales— con retención: gestoría, arquitecto, aparejador, abogado…) | Trimestral + anual | art. 99 LIRPF y arts. 74-76 RIRPF — **NO VERIFICADO** ⚠ |
| **115 + 180** | Sólo si paga alquiler de local afecto (no si trabaja desde casa) | Trimestral + anual | art. 100 RIRPF — **NO VERIFICADO** ⚠ |
| **347** | Habitual, no automático: cada cliente/proveedor con total anual IVA incluido > 3.005,06 €, por trimestres. Fuera: lo ya declarado en 190/180, lo del 349, y **quien esté en SII** (VeriFactu **no** lo elimina — sólo el SII, y SII es incompatible con VeriFactu) | Anual, febrero | arts. 31-35 RGAT (RD 1065/2007) — **NO VERIFICADO** ⚠ |
| **100** | Siempre — **no estaba en nuestra lista**; es el que cierra el 130 | Renta anual | — |
| **349** | Sólo si compra/vende a empresas de otros países UE — **no estaba en nuestra lista**; raro en oficios | — | — |

**111 y 115, el detalle que falta en el código hoy:** la retención la sufre el profesional que emite
la factura, pero **la presenta quien la paga** (texto del asesor). No genera 111 una factura de otro
oficio o de un proveedor de material (son empresariales, sin retención). Consecuencia de producto ya
recogida en **SCRUM-1103**: sin captar la retención en las facturas RECIBIDAS no se pueden calcular
111 ni 115.

**Trimestral → mensual:** automático sólo por volumen > 6.010.121,04 € (art. 71.3 RIVA ⚠, no le pasa
a un oficio) o voluntario por **REDEME** (art. 30 RIVA ⚠), que arrastra **SII obligatorio** (art. 62.6
RIVA ⚠) y saca al merchant del RRSIF/VeriFactu → tratado aparte en **SCRUM-1102**, no se duplica aquí.

**Criterio de caja:** no cambia qué modelos tocan ni su periodicidad — cambia cómo se rellenan (303:
repercutido en el trimestre del cobro con tope 31-dic siguiente, soportado al pagar, con casillas
informativas del devengo general; 347: además de por devengo, los importes cobrados/pagados del año)
y qué hay que guardar (mención "régimen especial del criterio de caja" en factura, y fecha/importe/
medio de cobro en libros). Confirma exactamente lo que pedía **SCRUM-1055** (fecha real del cobro).
Requisito y casillas: arts. 163 *decies*/*duodecies* LIVA, art. 34 RGAT, art. 61 *decies* RIVA, la
numeración de casillas 62/63/74/75 del 303 — **todo NO VERIFICADO** ⚠.

**Las cuatro preguntas de alta que propone el asesor** (textual): *«si tiene empleados o
profesionales retenidos (111), si paga alquiler (115), si está en REDEME, si optó a criterio de
caja, y si alguna cliente empresa le practica retención (sólo si su actividad estuviera dada de alta
como profesional, no empresarial). Son cuatro preguntas de alta en la herramienta; el resto se deduce
de las facturas.»* Es una propuesta de producto, no un texto de pantalla: sin firma del fundador
(regla 39) no se implementa.

**Lo que NO se le preguntó a propósito:** los plazos concretos de presentación de cada modelo — se
citan de su propia orden ministerial (las seis ya localizadas en SCRUM-1039b), no de memoria del
asesor.

**Q-C9.** ✅ **RESPONDIDA por cita sólo en lo que mira (LIVA arts. 7 y 20.Uno); no cubre el art. 3 ni los arts. 21 a 25 y 68 a 70.** Conclusión escrita por una sesión de IA (S0, 22-sep-2026), no por un asesor; la cita, comprobada por script y recotejada por J4 el 26-oct-2026 contra la última versión consolidada (art. 7, vigente desde el 21-dic-2022; art. 20, versión publicada el 7-oct-2026). Visto bueno de J4 (SCRUM-1039e) a esta marca; la respuesta sigue sin confirmar.
Se revisó LIVA art. 7 completo (los 12 supuestos de no sujeción: transmisión de negocio, muestras
gratuitas, relación laboral, Administraciones Públicas, cesiones de dinero…) y el art. 20.Uno, que
tiene los números 1.º a 28.º, con el 21.º y el 27.º suprimidos: se cita el encabezado y el 1.º (postal
universal) y se leyó el comienzo de los 28 (sanidad, educación, financiero, seguros, entregas de edificaciones, alquiler de vivienda…). **Ninguno de los
leídos aplica** a la venta ordinaria de un servicio de reforma/instalación de un oficio. **Fuera de los arts. 7 y 20 sí hay casos, y la pregunta no los miraba.** Art. 3 (cita comprobada por script, SCRUM-1039e): *«El ámbito espacial de aplicación del impuesto es el territorio español, determinado según las previsiones del apartado siguiente»*, y ese apartado (Dos.1.º) excluye del «interior del país» *«en el Reino de España, Ceuta y Melilla»* (letra a) y *«En el Reino de España, Canarias»* (letra b): una obra allí queda fuera del ámbito de este impuesto. **NO VERIFICADO** (de memoria, no bajados): las exenciones de los arts. 21 a 25 (exportaciones, entregas intracomunitarias) y las reglas de lugar de realización de los arts. 68 a 70 (un servicio sobre un inmueble situado fuera de España).
**Pregunta:** ¿conoces algún supuesto real de un oficio
de YaQu (electricista, fontanero, reformista, pintor, cerrajero, climatización) que caiga en una
exención o no sujeción del resto de la lista? ¿Y fuera de los arts. 7 y 20: Canarias, Ceuta y Melilla, o una obra en un inmueble fuera de España? Si la respuesta es «ninguno» a las dos, Exento/No sujeto puede
quedar fuera del selector de tipos de IVA en vez de construirse sin caso de uso.

**Q-C10.** Devolución de un cobro con criterio de caja · **SIN RESPUESTA.** Con el criterio de caja
(RECC), una factura rectificativa (R1) emitida por la devolución de un cobro ¿minora el IVA en el
periodo en que se EMITE la rectificativa o en el periodo en que se DEVUELVE efectivamente el dinero?
_Contexto (SCRUM-1055 c.21863 ③, medido por J1 leyendo el código el 13-nov-2026):_ hoy el libro de
caja pone la F1 en el trimestre de su cobro y la R1 sale negativa en el trimestre en que se emitió, no
en el que se devolvió el dinero, y no hay ningún sitio donde declarar la fecha de la devolución. Una
F1 cobrada no se des-paga ni se anula: el único camino es la R1 (regla 29 del máster). J1 no lo llamó
defecto porque no sabe qué exige la norma, y eso es lo que se pregunta. _Origen:_ la pregunta
candidata de c.21863 ③, que el fundador decidió traer a este fichero (SCRUM-1055 c.22857 ④,
26-nov-2026; su respuesta literal, «2-Ok tus recomendaciones»). La añade J4 el 26-nov-2026
(SCRUM-1055d): el visto bueno de SCRUM-1039e a Q-C1…Q-C9 no la cubre. _Relacionadas, que no la
contestan:_ Q-C6 (qué fecha de cobro vale para el RECC), la 47 (qué régimen lleva una R1) y la 51
(la R1 de una factura aún SIN cobrar).

**Fuentes citadas arriba, con SHA-256 de la descarga y método de comprobación:**
`docs/producto/CONTABILIDAD.md` §8. Los ficheros HTML no están en git (se vuelven a bajar de las
direcciones de esa tabla); el comprobador con control negativo es
`docs/verificacion/comprobar-citas-contabilidad.mjs`.

---

# P18. Los datos del EMISOR en una factura rectificativa, cuando han cambiado desde la original

> **Formulada por J4 (SCRUM-1085), a partir de la instrucción explícita de Javier: «lo llevamos al
> asesor» (22-sep-2026), sobre el PENDIENTE marcado a propósito en el comentario 16468 de Jira
> SCRUM-665.**

Un autónomo emite en enero; en marzo cambia su domicilio fiscal (o constituye una sociedad, o
cambia de denominación); en octubre emite una rectificativa sobre la de enero.

**1)** ¿Qué datos del expedidor deben figurar en la rectificativa: los de la fecha original o los
vigentes al rectificar?

**2)** ¿Cambia la respuesta si lo que cambió fue el **NIF** (p. ej. constituyó una SL) frente a
domicilio o denominación? Si la rectificativa lleva un NIF distinto al de la factura que rectifica,
¿sigue siendo válida como rectificativa de aquella?

**3)** Al reimprimir una copia de la factura original años después, ¿debe salir con los datos de
expedidor de entonces?

**4)** ¿Hay obligación de conservar el historial de datos identificativos del expedidor, más allá
del dato que figuró en cada factura?

Hoy el programa ya congela los datos del emisor al emitir (`src/modules/invoicing/domain/emisorCongelado.ts`,
SCRUM-665). El camino de la rectificativa se dejó **SIN DECIDIR a propósito**: en
`src/modules/system/app/routes/invoicesAdmin.routes.ts` (ruta de rectificación), una R1 congela el
emisor con la ficha VIVA del merchant al rectificar — igual que las otras siete bocas —, **no** con
la del emisor de la factura original, y el código lo marca literalmente como «PENDIENTE, marcado a
propósito y sin resolver por omisión», a la espera de esta pregunta. El cliente (destinatario) sí
tiene resuelto el caso simétrico: hereda el de la factura que rectifica
(`congelarParaRectificativa`, SCRUM-729).

**Bloquea:** SCRUM-665 (qué criterio usa `congelarEmisorDesdeFicha` en la ruta de rectificación).

---

# P19. El PRODUCTOR del SIF, ¿puede ser DOS personas físicas?

> **Formulada por J4 (SCRUM-1087), a partir de una decisión de Javier dicha hoy (23-sep-2026),
> literal: «De momento nadie, pero seremos los dos, más bien la empresa que conformemos dentro de
> poco» — refiriéndose a él mismo y a Luis Lara Granado. Y sobre las pruebas: «si hace falta uno
> para pruebas me pongo yo, pero el día que haya algo real será como empresa».**

**El problema concreto, medido en el código, no supuesto:** el bloque `SistemaInformatico` del
registro tiene un solo campo de productor — `nombreRazonProductor: string` y `nifProductor: string`
`src/modules/fiscal/verifactu/registro.builder.ts:19-21` (`nombreRazonProductor`), que se vuelcan
tal cual a `<sum1:NombreRazon>`/`<sum1:NIF>` del XML
`src/modules/fiscal/verifactu/registro.builder.ts:408-411` (`xmlSistema`) — SCRUM-1051 movió la línea. Un nombre, un NIF. «Los dos» no cabe ahí, y
tampoco en `docs/legal/DECLARACION_RESPONSABLE.md` §1 ("Productor del sistema"), que hoy es un único
placeholder de razón social + NIF.

**1)** ¿Puede una **declaración responsable** del art. 13 RRSIF nombrar a **dos personas físicas** como
productor conjunto, o el propio formato (un NIF por declaración) obliga a elegir una sola?

**2)** ¿Puede el productor ser una **comunidad de bienes** en vez de una persona física o una SL,
mientras la sociedad no esté constituida?

**3)** Mientras se decide y si hace falta un productor solo para las **pruebas** del entorno de la
AEAT (Javier: «me pongo yo»): si UNA sola persona física firma como productor, ¿qué responsabilidad
asume esa persona **frente a la otra** (que participa en YaQu pero no queda nombrada en la
declaración)?

**4)** Cuando se constituya la sociedad, ¿hay que **reemitir** la declaración responsable con el
nuevo productor (persona jurídica), conservando la anterior? (art. 13 RRSIF: "el productor conserva
todas las versiones").

**Bloquea:** rellenar `docs/legal/DECLARACION_RESPONSABLE.md` §1 y los valores reales de
`nombreRazonProductor`/`nifProductor` — hoy los dos son placeholders sin rellenar.

---

# P20. 🔴 La huella sella el REGISTRO — ¿también tiene que ser inmutable el PDF entregado?

> **Formulada por J4 (SCRUM-1087). Del enunciado de SCRUM-665, sin preguntar desde el 2-sep-2026.**
> **Nota de estado (SCRUM-665c, 27-oct-2026) · RESPONDIDA POR JAVIER el 23-sep-2026, con fuente oficial, en SCRUM-665 comentario 16647 — no es dictamen de un profesional, y Javier lo dice él mismo.** Lo que responde: el RRSIF sólo sella el REGISTRO; el ROF exige además conservar la copia «con su contenido original» (art. 19.2) y legible «en el formato original en el que se hayan recibido o remitido» (art. 21.1), y la FAQ de conservación de la AEAT (NOTA 1) dice que factura y registro «son productos diferentes». Una regeneración que cambie cualquier mención ya no es la copia expedida. Vía que recomienda Javier: **(a)**, archivar el fichero y servir siempre ése. Con eso, las preguntas 1), 2) y 3) de abajo quedan contestadas por él y ya no bloquean el diseño.
> **Lo que SIGUE ABIERTO para el asesor, y sólo esto:** (i) confirmar como profesional lo que Javier respondió con la norma delante; (ii) el reparto de la custodia del art. 19.3 ROF —YaQu como tercero que conserva «en nombre y por cuenta» del merchant—, que la vía (a) convierte en real. Lo que bloquea hoy la vía (a) no es esta pregunta: es el GO de coste del fundador (almacenamiento nuevo, SCRUM-665c). En SCRUM-1264 esta pregunta es la **D1** y figura «SIN RESPUESTA»: está desfasado.

**Medido hoy, no supuesto:** el PDF de una factura emitida se **regenera** con el código actual cada
vez que falta en disco. `ensureInvoicePdf` (`src/lib/invoicing.ts`) comprueba
`!fs.existsSync(diskPath)` entre las condiciones de `needs`, y si el fichero no está, vuelve a llamar
a `generateInvoicePdf` (`src/modules/invoicing/infra/pdf/pdf.service.ts`) — y `storage/invoices` vive
en el disco de Railway, que es **efímero** entre despliegues. Los **DATOS** que entran en esa
regeneración ya están congelados (el emisor sale de la columna congelada de la factura, no de la
ficha viva del merchant — `emisorDelDocumento`, SCRUM-665/729, ver P18 arriba); el **DISEÑO**
(plantilla, maquetación, qué campos se imprimen y cómo) sale del código de `generateInvoicePdf` **tal
como está hoy**, no como estaba el día de la emisión. Si la plantilla cambia en marzo, una factura de
enero que se regenere en abril sale con el diseño de marzo.

**1)** La huella encadenada sella el **registro de facturación** (los datos: base, cuota, NIF,
fecha...). ¿Exige la norma que el **documento** entregado al cliente (el PDF) sea también el mismo
bit a bit que el generado el día de la emisión, o basta con que los DATOS que contiene coincidan con
el registro sellado?

**2)** La copia que el expedidor debe conservar (art. 19 ROF: conservar "las copias o matrices de las
facturas expedidas") — ¿es una copia del **documento** tal como se entregó, o basta con poder
**reconstruirlo** a partir de los datos conservados?

**3)** Si la respuesta exige el documento inmutable: ¿basta con archivar el PDF generado en el
momento de la emisión (aunque el disco donde vive hoy sea efímero), o hace falta además versionar la
**plantilla/el motor de generación** para poder reproducirlo bit a bit más adelante?

🔴 **De esta respuesta depende elegir entre CUATRO salidas** — sin ella no se construye ninguna:
- (a) archivar el PDF generado en el momento de emitir (en almacenamiento persistente, no en disco
  efímero) y servir SIEMPRE ese archivo, nunca regenerar;
- (b) no archivar el PDF pero congelar/versionar la plantilla de generación, de forma que una
  regeneración futura reproduzca el mismo documento;
- (c) las dos cosas;
- (d) asumir que solo el registro necesita ser inmutable, y dejar el PDF como está hoy (se regenera
  con el diseño vigente).

**Bloquea:** decisión de diseño sobre `ensureInvoicePdf` (`src/lib/invoicing.ts`) y
`generateInvoicePdf` (`src/modules/invoicing/infra/pdf/pdf.service.ts`).

---

# P22. `1242` «No existe el sistema informático»: ¿hay que dar de ALTA el sistema ante la AEAT? (bloquea el tratamiento de la respuesta en la remisión, S1-D)

> **Origen: SCRUM-524c.** Redactada por J5 (21-oct-2026) en `docs/master/SCRUM-524.md`, tramo
> «SCRUM-524c», a partir de SCRUM-524 ④.1; pasada a este documento por J4 (SCRUM-524d) sin cambiar
> el contenido. **P22 a P25 son las cuatro de ese tramo.** Se salta el 21 porque `§21` ya es la
> pregunta de los cinco avisos del Libro registro, citada así desde otros registros.
>
> **Fuente común de los literales AEAT de P22 a P25:** `docs/legal/fuentes/aeat-errores.properties`. Es el
> `errores.properties` oficial bajado el **29-jul-2026** de
> `prewww2.aeat.es/…/tikeV1.0/cont/ws/errores.properties` (`docs/legal/SEMAFORO_CALIBRACION.md` §0).
> Su SHA-256 es `152fec33…`, el mismo hoy en el repo. ⚠️ El de **producción** (`www2.agenciatributaria.gob.es`,
> bajado el 28-sep-2026, SCRUM-1211 A2) tiene **otro** SHA-256 (`06519ceb…`). **No he comparado si cambian
> estos cuatro códigos entre las dos copias.**

**Literal AEAT (1xxx, rechaza la factura):** «No existe el sistema informático.» Su vecino, `1241`, es
«Error técnico al obtener el SistemaInformatico».

**La discrepancia, dentro de nuestra propia documentación:**
- `docs/legal/SEMAFORO_CALIBRACION.md` (29-jul-2026), en la fila de `1242` del bloque
  `SistemaInformatico`, dice que salta **«hasta que el SIF esté dado de alta»**.
- La skill `verifactu` §6 (actualizada el 19-ago-2026) dice que la declaración responsable **«NO se
  presenta ante la AEAT»**: es un requisito del propio programa (art. 13 RRSIF + art. 15 de la Orden).
- SCRUM-524 ④.1 lo planteó como «¿se refiere a la consulta y no al alta?».

Las dos premisas no pueden ser ciertas a la vez **si «alta» significa presentar algo antes del primer
envío**.

**1)** ¿Existe algún trámite (alta, comunicación o registro del sistema informático) que el productor o
el obligado tengan que hacer ante la AEAT **antes** de remitir el primer registro? Si existe, ¿cuál y
quién lo hace?

**2)** Si no existe: ¿cómo «conoce» la AEAT el sistema para poder responder `1242`? ¿Lo da de alta el
primer envío correcto con ese `NIF` + `IdSistemaInformatico` + `Version`? ¿Y un cambio de `Version` o
de productor (P19) puede hacer saltar `1242` en el siguiente envío?

**3)** Ante un `1242`, ¿se reintenta igual el mismo registro, o se para la remisión de ese sistema
hasta corregir algo? ¿Y qué se corrige?

**Lo que NO sabemos:** de dónde sacó «dado de alta» `SEMAFORO_CALIBRACION.md`. La fila no cita
artículo, y no lo he rastreado. **El articulado no está en el repositorio**: `PREGUNTAS_ASESOR.md` (E)
dice que en `docs/legal/fuentes/` no hay copia ni del RD 1007/2023 ni de la Orden HAC/1177/2024.

---

# P23. `4141` suspensión temporal de acceso: ¿cómo se degrada sin perder registros? (bloquea el diseño de la cola de remisión, S1-D / ROAD-29)

> **Origen: SCRUM-524c** (J5, a partir de SCRUM-524 ④.2). Fuente de los literales AEAT: la de P22.

**Literal AEAT (4xxx, rechaza el ENVÍO COMPLETO):** «Le informamos que su acceso al sistema VERIFACTU
ha sido suspendido temporalmente para realizar cualquier solicitud. Para resolver este inconveniente,
le solicitamos que se ponga en contacto con nuestro equipo de soporte a través del buzón de correo
electrónico verifactu@correo.aeat.es, donde le atenderán con la mayor brevedad posible.»

**Por qué no basta la cola de reintentos:** según SCRUM-524 ④.2, el reintento periódico que pide la
norma ante una **caída del servicio** (art. 16.4, «≥ 1/hora»; cita de 524, **no releída por mí en el
BOE**) no resuelve una **suspensión**. El literal no promete fecha de fin y manda escribir a un buzón,
así que reintentar a ciegas contra ella puede agravarla.

**1)** Una suspensión, ¿a quién afecta: al **certificado** que remite (el de YaQu como colaborador
social o apoderado, apartado A de `PREGUNTAS_ASESOR.md`), al **obligado** o al **sistema** (`IdSistemaInformatico`)? Si es
al certificado de YaQu, una sola suspensión para la remisión de **todos** los comercios.

**2)** Mientras dura, ¿cuenta como la imposibilidad de remitir por causas ajenas que contempla la
norma? ¿O el obligado incumple por cada registro que no llega? ¿Hay plazo máximo para remitir lo
acumulado?

**3)** ¿Hay que avisar a algún sitio, además del buzón? ¿Y debe enterarse el **obligado** (el
profesional), dado que la responsabilidad del cumplimiento sigue siendo suya (art. 6 RRSIF, citado en
la respuesta A de `PREGUNTAS_ASESOR.md`)?

**Lo que NO sabemos:** qué provoca una suspensión. El literal no lo dice y no hay otra fuente en el
repositorio. Tampoco cuánto puede durar.

---

# P24. `1287` y el escape XML: ¿la AEAT valida el texto escapado o el desescapado? (bloquea si hace falta sanear en la ENTRADA los campos de texto libre)

> **Origen: SCRUM-524c** (J5, a partir de SCRUM-524 ③ y ④.3). Fuente de los literales AEAT: la de P22.

**Literal AEAT (1xxx, rechaza la factura):** «El valor del campo %s contiene carácteres no validos (<,
>, ", ', =).» (sic). El `%s` dice que se aplica **a cualquier campo**, no sólo a la serie.

**Lo que hace hoy el código, leído (no modificado):** el texto que escribe el profesional
(`concept`) llega a `<sum1:DescripcionOperacion>`, y el nombre del cliente a `<sum1:NombreRazon>`
del destinatario, pasados por `xmlEscape` (`src/modules/invoicing/domain/verifactu.service.ts`). Esa
función sustituye `& < > " '` por `&amp; &lt; &gt; &quot; &apos;`. **El `=` no se escapa: no hace
falta en XML.** Sólo `NumSerieFactura` se sanea en la entrada (`fiscalInput.ts`, `PROHIBIDOS_SERIE`).

Ejemplos reales del oficio: «Cambio de llave 1/2"», un cliente «D'Ors», «potencia >= 3 kW».

**1)** El validador de la AEAT, ¿aplica `1287` al valor **después** de interpretar el XML (con lo que
`&quot;` vuelve a ser `"` y se rechaza) o al texto tal cual llega?

**2)** Si es lo primero: ¿qué hacemos con lo que escribe el profesional? ¿Sustituir los caracteres
(¿por cuáles?), quitarlos o rechazar la línea al crearla? ¿Y el **nombre de un cliente** que lleva un
apóstrofo, que es su nombre legal?

**3)** El `=` no lo toca nadie hoy en estos dos campos. ¿Confirmas que también provoca `1287` en
`DescripcionOperacion`?

**Lo que NO sabemos:** la respuesta se podría **medir** contra el entorno de pruebas de la AEAT, y hoy no
tenemos remisión ni certificado para hacerlo (SCRUM-524 ④.3). **Una factura emitida no se edita**
(regla 29): si la respuesta es «se desescapa», el arreglo es en la entrada, antes de emitir.

---

# P25. Dos valores del bloque `SistemaInformatico` en un SaaS con muchos obligados — **RESPONDIDA por fuente oficial y DECIDIDA; no es respuesta del asesor ni va a la cita** (Orden HAC/1177/2024, anexo 2.6, y FAQ de desarrolladores de la AEAT v1.3: SCRUM-524e · opción B y GO del fundador: SCRUM-524 c.20291 y c.20295 · en `main` desde #2695)

> **Origen: SCRUM-524c** (J5, a partir de SCRUM-524 ④.4). ✅ **Respondida por fuente oficial, sin asesor** (SCRUM-524e, 22-oct-2026, por OK del fundador en SCRUM-524 c.20209): Orden HAC/1177/2024, anexo 2.6 «SistemaInformatico» (API de legislación consolidada del BOE: versión única, vigente desde 2024-10-29, sin modificar) y AEAT, «Aclaraciones a dudas de los desarrolladores», versión 1.3, 4-dic-2025, apartado 4 (**criterio publicado de la AEAT, no norma**). **1)** `NumeroInstalacion`: no vale un «1» para todos; cada facturación lleva un número propio, que no se repite nunca. **2)** `TipoUsoPosibleMultiOT` = `S` es correcto; `IndicadorMultiplesOT` se calcula por usuario del SaaS: `N` si sólo tiene una facturación.
> **Decidida:** el fundador eligió la opción B —el número se deriva del id del comercio, sin ALTER; «usuario» = la cuenta— (SCRUM-524 c.20291) y dio el GO de la regla 40 (c.20295: los 2 NIF repetidos de producción son cuentas de prueba). Aplicada en `main` por #2695 (SCRUM-524g). **No va al asesor** (SCRUM-524 c.20974). Quién es el productor sigue en P19. El texto de debajo es la pregunta tal como se redactó el 21-oct, antes de leer la Orden: se conserva como estaba y no es la respuesta.
> **Cotejo de estas citas (SCRUM-524i, 26-oct-2026):** la Orden, en la API consolidada del BOE (40 bloques, todos de 2024-10-28; el anexo, una sola versión con vigencia 2024-10-29 y el apartado 2.6 en las imágenes `22138_14945631_1.png` y `_2.png`). La FAQ no tiene copia en el repositorio: la sede sirve hoy el mismo fichero que leyó 524e (691.549 B, `last-modified` 10-dic-2025, «Versión 1.3», 4 de diciembre de 2025) y trae literales «por cada usuario del SIF SaaS», «no a nivel global del SIF SaaS» y «no puede repetirse nunca». **NO VERIFICADO:** el texto de las dos imágenes del anexo 2.6, y que esos literales estén en el apartado 4, págs. 9-10.

Lo que va en cada registro hoy, **leído en el código**: `NumeroInstalacion` = `"1"`
(`VERIFACTU_NUM_INSTALACION`, `productor.ts`), y `TipoUsoPosibleMultiOT` = `S` e
`IndicadorMultiplesOT` = `S`, fijos en los dos generadores (`registro.builder.ts` los comenta como
«SaaS multi-tenant → 'S'»; `verifactu.service.ts` los escribe literales). XSD vendorizado
(`SuministroInformacion.xsd`, `SistemaInformaticoType`): `NumeroInstalacion` es texto de hasta 100
caracteres; los otros dos, `S`/`N`.

**1)** `NumeroInstalacion`: en un SaaS en el que **un** sistema emite para **muchos** obligados, ¿es una
sola instalación (`"1"` para todos) o hay que numerar una por obligado, o por comercio? Si es por
obligado, ¿quién asigna el número y debe ser estable en el tiempo?

**2)** `IndicadorMultiplesOT` = `S`: ¿describe el **sistema** (YaQu atiende a varios obligados) o la
**instalación** desde la que se remite (este obligado usa el sistema con otros)? Si es lo segundo, un
comercio que sólo factura para sí mismo, ¿debería llevar `N`?

**Lo que NO sabemos:** el significado normativo de los dos campos. **No hay copia de la Orden en el
repositorio y no la he leído.** Por eso la pregunta va marcada como candidata: puede que la Orden la
conteste sin asesor. Los códigos de error de estos campos (`1212`, `1213` y `1226` en SCRUM-524
②/524b) sólo comprueban que el valor sea `S` o `N`, no que sea el **correcto**.

---

## RESPUESTAS · 22-sep-2026 (asesor, contra FAQ AEAT 21-jul-2026 y ROF consolidado 31-mar-2026)

> **Quien preparó estas respuestas:** una sesión de IA de este equipo, consultando la FAQ de la AEAT y el BOE, el 22-sep-2026. **No las ha revisado un asesor humano.** Javier decidió ese mismo día mantener la cabecera «asesor» (SCRUM-1079, comentario 16403). Las **14 marcas ⚠** que llevaba este apéndice señalaban lo que su propio autor no pudo releer en fuente oficial. **Cotejadas el 23-sep-2026 (SCRUM-1088, detalle y veredicto por punto en «Cotejo del 23-sep-2026» al final de este apéndice): las 14 quedan CONFIRMADAS** (una con matiz menor, ninguna contradicha, ninguna sin localizar). Sigue sin revisarlas un asesor humano — eso no lo cambia un cotejo de texto legal.

Todo lo verificado hoy sale de la FAQ oficial de la AEAT (actualizada a 21-jul-2026), del texto consolidado del ROF (RD 1619/2012, últ. act. 31-mar-2026) y del ticket SCRUM-143. Lo que no se ha podido releer en fuente oficial en esta sesión va marcado ⚠.

---

## P14 🔴 · ¿YaQu ya es «productor» de un SIF (art. 3.2 RRSIF / 201 bis LGT)?

**Hoy, tal como está desplegado para merchants reales, no.** Pero la frontera es estrecha y depende de un hecho medible, no de una intención.

Lo que dice la AEAT, literal:
- El RRSIF se aplica «solo a aquellos que se utilicen para expedir facturas (incluyendo las facturas simplificadas)» y «no se aplicará a otros sistemas informáticos que se utilicen para emitir otro tipo de documentos justificativos» (FAQ *Cuestiones generales: objeto*; arts. 1.1 y 1.2 RRSIF).
- «Un SIF […] es, en esencia, un sistema informático utilizado para expedir FACTURAS. Así que el RRSIF no aplica a sistemas informáticos que no expidan facturas» (FAQ *Ámbitos de aplicación*, NOTA 1).
- El productor/comercializador entra en el reglamento «en las cuestiones relativas a sus respectivas actividades de producción y comercialización de los sistemas informáticos destinados a ser utilizados» por los obligados (art. 3.2 RRSIF).

Consecuencia: mientras `INVOICING_ES_ENABLED` esté en OFF para todo merchant real y lo que se entrega sea un documento no fiscal, YaQu comercializa un sistema que **no expide facturas** y por tanto no es SIF ni YaQu productor de SIF. El plazo del productor (29-jul-2025, DF 4.ª) es real, pero se activa **el día en que el producto expida la primera factura a un obligado real**.

Tres riesgos que sí hay que tener delante:

1. **Capacidad frente a uso.** En la FAQ sobre tenencia, la AEAT admite un programa no adaptado «si y solo si se puede acreditar que con él YA NO se pueden expedir facturas». Trasladado al productor: un flag en OFF es defendible sólo si es demostrable que ningún merchant real puede emitir factura por ninguna vía (guards, tests, sin camino de código). Eso ya existe (regla 24); lo que hay que poder es **acreditarlo**.
2. **El documento «que debería ser factura».** En la FAQ del comerciante con balanza, la AEAT considera SIF a la caja que imprime «lo que debería ser una factura simplificada». Un fontanero en estimación directa está obligado a expedir factura por cada servicio (art. 26.1 ROF). Si el documento que YaQu entrega al cobrar es, en la práctica, el único que recibe el cliente y sustituye a la factura, existe riesgo de recalificación. Lo que lo neutraliza: que el documento diga expresamente que no es factura y que la factura la expide el profesional por sus medios (como ya recoge `ALCANCE_BETA.md`). Es una cuestión interpretativa; se señala, no se resuelve aquí.
3. **Art. 201 bis.1, letras a)–d)** (contabilidades distintas, no reflejar transacciones, registrar transacciones distintas, alterar registros) son sancionables **desde el 11-10-2021** para cualquier software que soporte facturación o gestión, con RRSIF o sin él. La regla 29 (lo emitido no se edita ni se borra) es la que protege aquí; conviene que alcance también a los documentos no fiscales.

**Qué desbloquea:** el plan SIF-1 no se cae. Lo que cambia es la formulación: la premisa correcta no es «ya somos productor», sino «seremos productor en el instante en que se encienda el flag para un real, y en ese instante hay que estar plenamente adaptado (DF 4.ª) y con declaración responsable emitida (art. 13 RRSIF)».

---

## SCRUM-143 🔴 · ¿El Convenio con la AEAT exige ser sociedad?

**Sí, y está contestado desde julio.** Los correos de la AEAT en el ticket dicen literal que los acuerdos de colaboración social «se suscriben con entidades con personalidad jurídica y carácter mercantil (sociedades anónimas, sociedades de responsabilidad limitada, cooperativas, etc)», y piden copia de los estatutos con el objeto social como desarrolladora de software.

Lo que el ticket ya deja cerrado y los comentarios del 21-sep confirman contra la FAQ:
- Sin convenio 017 **no se puede actuar como colaborador social en el entorno de pruebas remitiendo registros de terceros** (punto 5 de la respuesta AEAT).
- Remitir **registros propios** con certificado propio no exige convenio ni sociedad (FAQ *Colaboración social*: «el envío podrá ser efectuado por el propio obligado tributario o por un tercero que actúe en su representación»).
- La propia AEAT avisa (punto 6) de que hasta la orden ministerial de la solución pública de facturación electrónica no puede afirmar que los acuerdos de colaboración social «sirvan para su aplicación efectiva». Ese riesgo sigue vivo y no depende de YaQu.

Decisión del fundador (24-jul): SL + Convenio 017 (Modelo A) y mientras tanto construir con Modelo C. No hay nada nuevo que reabrir.

---

## A · Cómo se envía a la AEAT (modelo de representación)

Las tres vías, con lo que exige cada una (todo verificado en la FAQ *Cumplimiento y delegación* y *Colaboración social*):

| Vía | Quién remite | Requisitos | Cómo se otorga |
|---|---|---|---|
| **Colaborador social (017)** | YaQu con su certificado, por todos | Sociedad mercantil + convenio firmado (≈1 mes, no garantizado) | Modelo **Anexo I** de la Resolución de 18-dic-2024. Se firma y **lo custodia YaQu**, no se presenta a la AEAT salvo requerimiento |
| **Apoderamiento** | YaQu como apoderado | Poder inscrito en el Registro de apoderamientos, general o específico VERI*FACTU | El cliente lo da de alta él (comparecencia, documento notarial, o por internet con Cl@ve/certificado) |
| **Obligado con su certificado** | Cada merchant | Su certificado electrónico | Nada |

Dos cosas que la FAQ dice y que tocan directamente al producto:
- Para otorgar la representación al colaborador social **«no se admitirán modalidades de aceptación de condiciones del servicio»**. El Anexo I tiene que firmarse de forma manuscrita (con copia del DNI) o con firma electrónica cualificada / avanzada del art. 26 eIDAS. **Cotejado 23-sep-2026 (SCRUM-1088):** el art. 26 del Reglamento (UE) 910/2014 exige, literal, que la firma (a) esté «vinculada al firmante de manera única», (b) «permita la identificación del firmante», (c) haya sido creada «utilizando datos de creación de la firma electrónica que el firmante puede utilizar, con un alto nivel de confianza, bajo su control exclusivo», y (d) esté «vinculada con los datos firmados... de modo tal que cualquier modificación ulterior de los mismos sea detectable» (fuente: [Iberley, art. 26 eIDAS](https://www.iberley.es/legislacion/articulo-26-identificacion-electronica-servicios-confianza-transacciones-electronicas-mercado-interior-reglamento-eidas), consolidado; texto oficial en [EUR-Lex, Reglamento 910/2014 consolidado](https://eur-lex.europa.eu/legal-content/ES/TXT/HTML/?uri=CELEX:02014R0910-20241018)). **La CITA queda confirmada — lo que sigue sin contrastar es la APLICACIÓN**: si la firma con el dedo + foto del DNI de YaQu satisface estas cuatro condiciones (sobre todo (a) y (c), vinculación única y control exclusivo) sigue siendo un juicio que debe hacer el asesor legal sobre el mecanismo concreto, no algo que este cotejo pueda resolver.
- La delegación en un tercero «no exime al obligado a expedir facturas de la responsabilidad sobre dicho cumplimiento» (art. 6 RRSIF; art. 5 ROF). El merchant sigue siendo el responsable; eso es lo que deben decir los ToS.

**Qué desbloquea:** el cliente mTLS y el sobre SOAP se pueden construir y probar con certificado propio de YaQu sobre registros propios (Modelo C). La custodia de N certificados de merchants (opción b del one-pager) no aparece en ninguna FAQ como vía prevista; la vía prevista para «YaQu remite por otros» es el 017 o el apoderamiento.

---

## B · Estructura de los registros

**B2 · Datos del productor.** Los que figuren en la declaración responsable y en el bloque `SistemaInformatico` de cada registro. Con la SL decidida, el productor será la SL (NIF de persona jurídica); mientras no exista, el único productor posible es la persona física. Si se emite alguna factura real antes de constituirla, la declaración responsable y los registros llevarían al autónomo como productor, y habría que reemitirla al cambiar de productor (art. 13 RRSIF: versionada, se conservan todas).

**B3 · NIF del cliente final.** Esto cambia respecto a lo que decía el one-pager, y a mejor:
- Art. 6.1.d) ROF, párrafo 3.º: en una **factura completa** el NIF del destinatario es **obligatorio** en «operaciones que se entiendan realizadas en el territorio de aplicación del Impuesto y el empresario […] haya de considerarse establecido en dicho territorio». Es decir, en el caso de YaQu siempre. No hay F1 legal a un particular sin NIF.
- La FAQ *Procedimientos de facturación* lo cierra: se anotan como F2 «las facturas completas para las que no sea obligatoria la consignación del NIF del destinatario en virtud del 6.1.d)». Como aquí sí es obligatoria, el indicador `FacturaSinIdentifDestinatarioArt61d` **no es la salida**.
- La salida es la **factura simplificada (F2)**, y el umbral no es 400 €: el art. 4.2.c) ROF permite simplificada hasta **3.000 € IVA incluido** en «ventas o servicios a domicilio del consumidor». Los oficios a domicilio están literalmente ahí.
- Por encima de 3.000 € (o si el cliente es empresario/profesional, art. 2.2.a ROF): factura completa con NIF, sin alternativa.
- Matiz importante para el nicho: si el particular pide factura «para el ejercicio de cualquier derecho de naturaleza tributaria» (p. ej. deducciones por obras de eficiencia energética en IRPF), la simplificada debe llevar NIF y domicilio del destinatario (art. 7.3 ROF) y se registra como **F1** (simplificada cualificada, FAQ *Tipo de facturas*).

**B4 · TipoRectificativa.** Confirmado **I**. La FAQ dice literal: con clave «I» «no se deben rellenar los campos adicionales “Base rectificada” y “Cuota rectificada”», y la identificación de las facturas rectificadas es opcional. Coincide con lo que ya emite `registro.builder.ts` y con la guía del 19-ago. Cerrado.

---

## C · Paquete legal

- **C5 · Declaración responsable:** art. 13 RRSIF y art. 15 de la Orden HAC/1177/2024 (título fijo, contenido mínimo, orden). La AEAT publica ejemplos en sede como modelo. Se emite **antes** de la primera factura real y se versiona por release. El borrador de `DECLARACION_RESPONSABLE.md` ya apunta a esos artículos; lo que le falta son los datos del productor (B2).
- **C6 · ToS:** el punto jurídico que sostiene el reparto es el art. 5.1 ROF y art. 6 RRSIF: el obligado a expedir «será el responsable del cumplimiento de todas las obligaciones». YaQu responde de la conformidad técnica del SIF frente a la AEAT (art. 201 bis.1); el merchant, del contenido y de su obligación de facturar.
- **C8 · Anticipos:** art. 75.Dos LIVA (devengo al cobro del anticipo) y art. 2.1, párrafo 2.º ROF (obligación de expedir factura «por los pagos recibidos con anterioridad»). La final descuenta los anticipos. Ya está en el expediente P1-P10; nada lo contradice.
- **C9 · RGPD:** ver E y P17. Un apunte que la FAQ deja claro y afecta a la política: el RRSIF exige disociar el acceso a datos con trascendencia tributaria del resto (art. 8.4 RRSIF). Eso es también un argumento RGPD de minimización.

---

## D · Calendario y coste

(Ampliado en la addenda del final.) No hay fuente oficial sobre el coste de la revisión externa. Lo que la AEAT sí dice: sin condición de colaborador social no se puede probar el envío en nombre de terceros en el entorno de pruebas; el plazo del 017 «en condiciones normales podría ser de un mes», sin compromiso.

---

## E · Baja de un profesional: qué se borra y qué se conserva

**Opción (a), y con la mayor de las cifras de conservación que aplique.**

- **Base para conservar:** art. 17.3.b) RGPD (excepción a la supresión por obligación legal); art. 19 ROF («conservar, durante el plazo previsto en la LGT», las copias de las facturas expedidas); art. 8.2.c) RRSIF (conservación de los registros de facturación durante el plazo de la LGT); art. 30 Código de Comercio (seis años).
- **Plazo:** la LGT fija la prescripción en 4 años (art. 66), pero el art. 30 CCom exige **6 años** desde el último asiento a todo empresario, y ese es el que ya publica la política de privacidad. Mantener 6. **Cotejado 23-sep-2026 (SCRUM-1088) — CONFIRMADO, los dos, literal:**
  - Art. 30 CCom, leído directamente en el BOE consolidado (https://www.boe.es/buscar/act.php?id=BOE-A-1885-6627): *"1. Los empresarios conservarán los libros, correspondencia, documentación y justificantes concernientes a su negocio, debidamente ordenados, durante seis años, a partir del último asiento realizado en los libros, salvo lo que se establezca por disposiciones generales o especiales."*
  - Art. 66 LGT, letras a)-d), cotejado contra [Iberley](https://www.iberley.es/legislacion/articulo-66-ley-general-tributaria): *"Prescribirán a los cuatro años los siguientes derechos: a) El derecho de la Administración para determinar la deuda tributaria mediante la oportuna liquidación. b) El derecho de la Administración para exigir el pago de las deudas tributarias liquidadas y autoliquidadas. c) El derecho a solicitar las devoluciones... d) El derecho a obtener las devoluciones..."*
- **Cómo conservar sin usar:** el mecanismo del RGPD español para esto es el **bloqueo** (art. 32 LOPDGDD): los datos se conservan sólo a disposición de Administraciones y jueces durante la prescripción y se destruyen después. **Cotejado 23-sep-2026 (SCRUM-1088) — CONFIRMADO**, literal contra [Iberley, art. 32 LOPDGDD](https://www.iberley.es/legislacion/articulo-32-ley-organica-proteccion-datos-personales-garantia-derechos-digitales-lopdgdd) (texto oficial: BOE-A-2018-16673): *"1. El responsable del tratamiento estará obligado a bloquear los datos cuando proceda a su rectificación o supresión. [...] 3. Los datos bloqueados no podrán ser tratados para ninguna finalidad distinta de la señalada en el apartado anterior."* El apartado 2 confirma el mecanismo exacto que describe esta respuesta (reserva con medidas técnicas, disponibilidad solo para jueces/tribunales/Ministerio Fiscal/AAPP durante la prescripción, destrucción después).
- **(b) queda descartada por la propia norma fiscal**, no sólo por la huella: una factura anonimizada deja de cumplir el art. 6.1.c)-e) ROF y la FAQ prohíbe alterar un registro ya generado («no hay acciones permitidas sobre los registros de facturación una vez producidos»). Anonimizar sí procede en lo que **no** está dentro de la factura ni del registro (ficha de contacto, presupuestos no facturados, mensajes).
- **(c) borrado total** contravendría el art. 19 ROF y el 8.2.c) RRSIF.

**Qué desbloquea SCRUM-244:** lista de borrado = todo menos facturas, registros VeriFactu, `AuditLog` fiscal y los datos identificativos del emisor que van dentro de ellos; bloqueo 6 años; destrucción después.

---

## F · Exentas, no sujetas e inversión del sujeto pasivo

| Caso | Norma | En la factura (ROF) | En el registro VeriFactu |
|---|---|---|---|
| Ejecución de obra de **construcción o rehabilitación** de edificación, entre empresarios, contrato promotor-contratista o subcontrata | Art. 84.Uno.2.º.f) LIVA ✅ | Sin IVA + mención «inversión del sujeto pasivo» (art. 6.1.m ROF) | `CalificacionOperacion = S2` ✅ |
| Renovación/reparación en **vivienda** para particular (o comunidad), edificio ≥ 2 años, materiales ≤ 40 % de la base | Art. 91.Uno.2.10.º LIVA ✅ (⚠ cambia el 1-dic-2026 si se convalida el RDL 29/2026: nota del 7-oct, abajo) | Tipo 10 % | `S1`, tipo 10 |
| Operación **exenta** (art. 20 LIVA; rara en oficios) | Art. 20 LIVA | Referencia al precepto o «operación exenta» (art. 6.1.j ROF) | `OperacionExenta = E1` ✅ |
| **No sujeta** | Art. 7 LIVA | Sin cuota | `N1` ✅ |
| Mezcla de casos en una factura | Art. 6.2 ROF | Base **separada** por cada bloque | Una línea de desglose por bloque |

**Cotejado 23-sep-2026 (SCRUM-1088) — las 6 marcas de esta tabla, CONFIRMADAS:**
- **Art. 84.Uno.2.º.f) LIVA**, literal contra [Iberley](https://www.iberley.es/legislacion/articulo-84-ley-impuesto-sobre-valor-anadido-iva): *"Ejecuciones de obra, con o sin aportación de materiales, así como las cesiones de personal para su realización, consecuencia de contratos directamente formalizados entre el promotor y el contratista que tengan por objeto la urbanización de terrenos o la construcción o rehabilitación de edificaciones."* — y confirma también el matiz «o subcontrata»: la regla aplica igual cuando el destinatario es el contratista principal u otros subcontratistas.
- **Art. 91.Uno.2.10.º LIVA**, literal contra [Iberley](https://www.iberley.es/legislacion/articulo-91-ley-impuesto-sobre-valor-anadido-iva): exige que «el destinatario sea persona física, no actúe como empresario o profesional y utilice la vivienda... para su uso particular» (con la excepción de comunidades de propietarios), que «la construcción o rehabilitación... haya concluido al menos dos años antes» y que el coste de los materiales aportados «no exceda del 40 por ciento de la base imponible». Coincide exactamente con la fila de la tabla. **⚠ Nota del 7-oct-2026 (SCRUM-1316; la escribe una sesión de IA, J5, no un asesor):** las tres citas se cotejaron ese día contra el **BOE consolidado** (API de legislación consolidada, `BOE-A-1992-28740`, art. 91) y coinciden con la redacción que se aplica hoy. **Esa redacción tiene fecha de caducidad publicada:** el Real Decreto-ley 29/2026, de 6 de octubre (`BOE-A-2026-20823`, art. 7.Tres), la cambia **con efectos de 1 de diciembre de 2026**: añade las viviendas destinadas a alquiler como vivienda habitual y **condiciona el tipo reducido a que la obra se haya pagado por tarjeta, transferencia bancaria, cheque nominativo o ingreso en cuenta**. Ese real decreto-ley **no está convalidado** a 7-oct-2026, y repite el art. 7 del Real Decreto-ley 26/2026, que el Congreso **derogó** el 2-oct-2026 (`BOE-A-2026-20526`). La fila de la tabla describe la redacción anterior a ese cambio. Detalle y literales: `docs/master/SCRUM-1316.md`, sección «SCRUM-1316b».
- **Claves `S1`/`S2`/`N1`/`E1`**, cotejadas contra el XSD oficial de la AEAT ya vendorizado en este mismo repo (`src/modules/fiscal/verifactu/xsd/SuministroInformacion.xsd`, namespace `www2.agenciatributaria.gob.es/.../SuministroInformacion.xsd` — es la especificación técnica de la propia AEAT, no una transcripción de tercero): `S1` = *"OPERACIÓN SUJETA Y NO EXENTA - SIN INVERSIÓN DEL SUJETO PASIVO"* (:1240-1242), `S2` = *"...CON INVERSIÓN DEL SUJETO PASIVO"* (:1245-1247), `N1` = *"OPERACIÓN NO SUJETA ARTÍCULO 7, 14, OTROS"* (:1250-1252), `E1` = *"EXENTA por Art. 20"* (:681-683). Las cuatro coinciden letra a letra con el uso que les da esta tabla.

Lo que no depende de YaQu: si una obra concreta es ISP o 10 % lo decide el hecho (quién es el destinatario, qué edificio, cuánto material). Encaja con `HITOS-producto.md`: el sistema pregunta, no decide.

**Nota de método (para las tres citas de LIVA de esta página):** el visor del BOE consolidado (`boe.es/buscar/act.php` y `boe.es/eli/.../con`) no devolvió el texto completo de la Ley 37/1992 en este cotejo — la respuesta se corta antes de llegar a los artículos 78/84/91 (documento muy largo). Se cotejó contra Iberley, base de datos jurídica de uso habitual que marca sus artículos como «vigente» y cuyo texto coincidió, palabra por palabra, con los fragmentos que sí devolvió el buscador del BOE para otras leyes de este mismo cotejo (CCom, art. 30, verificado directamente contra `boe.es`). Se declara la limitación en vez de callarla.

---

## G · El presupuesto adicional cuando aparece trabajo extra

(Sustituido por la addenda del final, que tiene la respuesta completa de consumo.) Fiscalmente no hay figura nueva: el adicional es o **parte de la misma obra** (una única prestación que devenga al concluir; si se cobra antes, anticipo del art. 75.Dos) o **una operación distinta** (devenga al completarse). Lo único que exige el ROF es que la factura describa las operaciones con los datos para determinar la base (art. 6.1.f).

---

## P11-P13 · Tres tipos de factura

- **P11 · Sin identificar al cliente:** resuelto en B3. Particular sin NIF → **F2 simplificada** hasta 3.000 € (art. 4.2.c ROF); si pide factura con NIF → simplificada cualificada, registrada como F1; > 3.000 € o empresario → completa con NIF obligatorio. El caso `FacturaSinIdentifDestinatarioArt61d` no procede para un emisor establecido en TAI.
- **P12 · Suplidos:** art. 78.Tres.3.º LIVA ✅ **cotejado 23-sep-2026 (SCRUM-1088)** — no forman parte de la base imponible si son en nombre y por cuenta del cliente, con factura a nombre del cliente. Literal contra [Iberley](https://www.iberley.es/legislacion/articulo-78-ley-impuesto-sobre-valor-anadido-iva): *"Las sumas pagadas en nombre y por cuenta del cliente en virtud de mandato expreso del mismo. El sujeto pasivo vendrá obligado a justificar la cuantía efectiva de tales gastos y no podrá proceder a la deducción del impuesto que eventualmente los hubiera gravado."* Confirma "en nombre y por cuenta del cliente"; el requisito de "mandato expreso" y el de no deducir el IVA de esos gastos no estaban en la redacción original de esta fila — se añaden aquí como matiz. La FAQ *Registros de facturación: alta* lo cierra para VeriFactu: los suplidos «no son importes “propios” del registro de facturación y no tienen que incluirse»; si se incluyen en el importe total, «deberán consignarse como importe no sujeto al IVA o cantidades a tipo cero». Pueden ir en la factura impresa sin problema.
- **P13 · Recargo de equivalencia:** sólo aplica si el merchant **vende bienes a un comerciante minorista en RE** para reventa (art. 16.4 ROF: factura separada con tipo y cuota del recargo). Para un oficio que presta servicios a particulares, no se da. Y la FAQ confirma que quien está en RE no está obligado a expedir factura salvo excepciones (art. 3.1.b ROF), lo que reduce aún más el caso.

---

## P15-P16 · Libros Registro

- **Formato:** el contenido lo fija el art. 63 RIVA (facturas expedidas) y, para IRPF en estimación directa, la Orden HAC/773/2019. La AEAT publica un **diseño normalizado** (XLSX, actualizado 01-01-2026) que sirve para atender requerimientos, importar en Renta WEB, Pre303 y modelo 130. No es obligatorio como formato de llevanza, pero es el que la AEAT acepta sin subsanación. Si YaQu exporta un libro, ese es el diseño a seguir.
- **Qué factura se declara:** se anotan **todas** las expedidas (completas, simplificadas y rectificativas, con su serie), sea quien sea quien las expida materialmente (FAQ *Cumplimiento y delegación*). Las rectificativas se anotan con su importe (negativo si «I»). Y un aviso de la FAQ de la Excel: si YaQu procesa la información de facturación para «generar directamente los libros registros de IVA, los libros registro de IRPF […] o cualquier otro resultado que se utilice para el cumplimiento voluntario de obligaciones tributarias», eso lo cualifica como SIF. El módulo de resumen 303 entra en esa descripción: irrelevante mientras no expida facturas, decisivo cuando las expida.

---

## P17 · El cliente final frente a sus datos ya congelados en una factura

El derecho de rectificación (art. 16 RGPD) recae sobre datos **inexactos**. Dos casos:
- **Error en la factura** (nombre mal escrito, NIF equivocado): la vía es fiscal y es obligatoria: **factura rectificativa** (art. 15.1 ROF: cuando «la factura original no cumpla alguno de los requisitos de los artículos 6 ó 7»; tipo R4 en VeriFactu si es dato no monetario, según la FAQ). Con eso se cumple el art. 16 RGPD sin tocar el documento original.
- **Cambio posterior** (se mudó, cambió de nombre): la factura no era inexacta en su fecha; no hay nada que rectificar en ella. El dato se actualiza en la ficha de contacto y la factura se conserva bajo el art. 17.3.b) RGPD.

En ambos casos la factura original y su registro no se editan (FAQ: «no podrá alterarse o manipularse el primer registro»). La política de privacidad debe decirlo con esas palabras.

---

## Cotejo del 23-sep-2026 (SCRUM-1088) — las 14 marcas ⚠ de esta página

Encargo del orquestador: cotejar cada ⚠ contra el BOE consolidado o la fuente oficial que corresponda,
antes de que se conviertan en microcopy o en un guard. Resultado, punto por punto (detalle y cita
literal en el sitio de cada uno, arriba):

| Cita | Veredicto | Fuente cotejada |
|---|---|---|
| Art. 84.Uno.2.º.f) LIVA | ✅ CONFIRMADA | Iberley (BOE-A-1992-28740) |
| Art. 91.Uno.2.10.º LIVA | ✅ CONFIRMADA **la redacción que se aplica a 7-oct-2026**; ⚠ hay otra publicada con efectos de 1-dic-2026 (RDL 29/2026, sin convalidar): ver la nota del 7-oct en el bloque F y SCRUM-1316 | Iberley (BOE-A-1992-28740); **recotejada contra el BOE consolidado el 7-oct-2026** |
| Art. 78.Tres.3.º LIVA | ✅ CONFIRMADA, con matiz (ver P12: "mandato expreso" y no deducción del IVA no estaban en la redacción original) | Iberley (BOE-A-1992-28740) |
| Art. 30 CCom | ✅ CONFIRMADA, literal exacto | **BOE consolidado directo** (BOE-A-1885-6627) |
| Art. 66 LGT | ✅ CONFIRMADA, literal exacto (a-d) | Iberley (BOE-A-2003-23186) |
| Art. 32 LOPDGDD | ✅ CONFIRMADA, literal exacto (apdos. 1-3) | Iberley (BOE-A-2018-16673) |
| Claves S1/S2/N1/E1 (anexo Orden HAC/1177/2024) | ✅ CONFIRMADAS, las 4 | XSD oficial de la AEAT, ya vendorizado en el repo (`SuministroInformacion.xsd`) |
| Firma dedo+DNI ↔ art. 26 eIDAS | ✅ la CITA queda confirmada (los 4 requisitos, literal); la APLICACIÓN a la firma de YaQu sigue sin contrastar — no es algo que un cotejo de texto legal pueda resolver | Iberley + EUR-Lex (Reglamento UE 910/2014 consolidado) |

**0 no localizadas, 0 que contradigan lo ya escrito en esta página.** Una matizada (P12/78.Tres.3.º:
el texto añade dos condiciones — mandato expreso y no deducibilidad — que la fila original no
mencionaba, aunque no cambian la conclusión).

**Nota de método, para que quede escrita y no se repita el trabajo sin saberlo:** el visor del BOE
consolidado (`boe.es/buscar/act.php`, `boe.es/eli/.../con`) funciona para leer un artículo si está
cerca del principio de una ley corta (Código de Comercio, art. 30 — confirmado leyendo directamente el
BOE), pero en este cotejo NO devolvió el texto completo de leyes largas (LIVA, LGT): la respuesta se
corta antes de llegar a los artículos pedidos (medido: se cortó en el art. 14 de LIVA cuando se pedía
el 84, y en el art. 26 de LGT cuando se pedía el 66). Para esas, el cotejo se hizo contra **Iberley**,
base de datos jurídica de uso profesional habitual en España que marca sus artículos como «vigente» y
transcribe el BOE consolidado. Es una fuente SECUNDARIA, no el BOE en bruto — se declara la diferencia
en vez de presentarla como si fuera la primaria. Para las claves S1/S2/N1/E1 la fuente SÍ es primaria:
el propio XSD que la AEAT publica y que este repo ya usa para construir los registros.

---

## ADDENDA 09:40 · D y G desarrolladas

### D · Calendario y coste

**D12 · Requisito previo para el entorno de pruebas de la AEAT — RESPONDIDO.**
- El Portal de Pruebas Externas dice literal que sirve «de forma totalmente libre, con la única condición de autenticarse mediante un certificado electrónico», y que lo presentado «se guarda en una Base de Datos del entorno de pruebas de la AEAT, sin que en ningún caso tengan trascendencia tributaria». **No hay alta previa.** El menú VERI*FACTU del portal ofrece «Cliente de servicio web — con certificado», la app gratuita y la consulta de registros.
- Endpoints de preproducción: `prewww1.aeat.es` (certificado estándar), `prewww10.aeat.es` (certificado de sello), `prewww2.aeat.es` (cotejo QR). Coinciden con `SIF_SPEC_NOTES.md`.
- La única restricción real es la de la AEAT en julio (SCRUM-143, punto 5): sin condición de colaborador social **no se puede remitir en pruebas registros de terceros**. Con certificado propio sobre NIF propio, sí: el fundador (persona física, autónomo) o la SL cuando exista entran como «Obligado a la Emisión» de sus propios registros.
- Segunda vía ya en el ticket: el PDF «Aclaraciones a dudas de los desarrolladores» (04-dic-2025) contempla facturas de prueba en **producción**, en serie propia (`PRU…`), descritas como prueba y siempre anuladas después. Esas son facturas reales del obligado; en el portal de pruebas no hay trascendencia tributaria.

Consecuencia: **S1-D puede arrancar hoy** con un certificado FNMT de persona física (o de representante cuando exista la SL). Lo que sigue bloqueado por la SL es probar en nombre de un merchant.

**D11 · Coste y plazo de la revisión fiscal externa — SIN FUENTE, decisión del fundador.** Lo que la revisión debe cubrir: (1) visto bueno a la declaración responsable con los datos de la SL; (2) los ToS con el reparto art. 5 ROF / art. 6 RRSIF; (3) el Anexo I de representación y si la firma con el dedo + DNI cumple el art. 26 eIDAS (la CITA de qué exige el art. 26 ya está cotejada — SCRUM-1088 — lo que falta es el juicio del asesor sobre el mecanismo concreto). Los arts. 84/91 LIVA y el art. 32 LOPDGDD, que estaban ⚠ aquí, quedaron cotejados y CONFIRMADOS el 23-sep-2026 (SCRUM-1088; detalle en el apéndice «Cotejo del 23-sep-2026», al final de esta página) — ya no son parte de lo que falta por revisar. Los 300-600 € del máster son estimación sin fuente. El único plazo oficial es el del 017: «en condiciones normales podría ser de un mes», sin compromiso (correo AEAT).

### G · El adicional en obra — RESPONDIDO (consumo, normativa autonómica)

Para Madrid la Comunidad lo tiene escrito (página *Reformas del hogar*, actualizada 16-sep-2026; base: Decreto 35/1995 de servicios a domicilio y Decreto 1/2010, reglamento de la Ley 11/1998 de Protección de los Consumidores de la CM):

> «La empresa o profesional debe comunicarle inmediatamente las averías o defectos ocultos que puedan aparecer después del presupuesto, por escrito e indicando el incremento del importe que suponen esos nuevos trabajos. Este nuevo documento tiene que estar firmado por ambas partes, antes de iniciar la reparación.»
> «Si no está conforme, debe indicar “no aceptado”, lo cual dejaría el presupuesto como al inicio y no se realizarían las reparaciones surgidas posteriormente.»

Y en la factura, al dorso: «La cuantía de la factura deberá corresponderse con la cuantía presupuestada, incluyéndose cualquier modificación realizada al presupuesto inicial».

| Regla | Qué implica |
|---|---|
| El adicional es un **documento nuevo, escrito, con el incremento**, firmado por ambas partes **antes** de ejecutar | No vale un mensaje de WhatsApp ni una línea añadida al presupuesto ya firmado: es un presupuesto adicional con su propia aceptación registrada (firma + evidencia), igual que el original |
| Rechazo explícito «no aceptado» | El adicional necesita estado rechazado, y el rechazo deja el presupuesto original intacto |
| La factura tiene que **cuadrar con presupuesto + adicionales aceptados** | La factura final referencia el presupuesto y cada adicional; nada facturado sin documento aceptado detrás |
| Fiscalmente | Si el adicional es parte de la misma obra, devenga con ella (o como anticipo si se cobra antes, art. 75.Dos LIVA); si es una prestación distinta, devenga sola. La factura describe cada bloque (art. 6.1.f ROF) |

Otras exigencias de la misma norma madrileña que afectan a presupuesto y factura de un oficio (contenido y microcopy, no fiscal):
- Presupuesto: identificación completa del prestador con **número del registro empresarial** de Industria CM; nombre y domicilio del cliente; descripción y dirección de la obra; cantidad, calidad y precio de materiales; precio de mano de obra y total con impuestos; fechas aproximadas de inicio y fin; validez del presupuesto y garantía; fecha y firma del prestador y espacio para la firma del cliente con la frase «**Presupuesto recibido antes de la realización de los trabajos**»; si hay materiales usados, espacio con «**autorizo la utilización de materiales usados**».
- Renuncia al presupuesto: orden de trabajo con «**Renuncio al presupuesto previo y autorizo la reparación**» escrita de puño y letra del cliente y firmada, más la leyenda en mayúsculas «La renuncia al presupuesto se efectúa conociendo el derecho a solicitar presupuesto previo y conociendo las posibles consecuencias jurídicas y económicas de la renuncia».
- Factura: número; datos del prestador incluido teléfono y registro empresarial; nombre y domicilio del cliente; descripción; **precio total con desglose materiales / mano de obra / IVA**; **periodo de garantía**; **fecha y firma del prestador y del cliente**; leyendas al dorso citadas arriba.
- Garantía: la del servicio la fija la empresa por escrito; piezas y materiales nuevos 3 años, usados mínimo 1.

⚠ Es normativa **autonómica**: Madrid lo regula así; otras CCAA tienen decretos propios de servicios a domicilio con el mismo esquema pero literales distintos. Fuera de Madrid hay que cotejar cada una. **Corrección:** el RD 58/1988 citado en la primera versión es de reparación de electrodomésticos, no de obras; queda retirado.

---

## Fuentes consultadas

- FAQ AEAT · Cuestiones generales: objeto — https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/preguntas-frecuentes.html
- FAQ AEAT · Ámbitos de aplicación — https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/preguntas-frecuentes/cuestiones-generales-ambitos-aplicacion.html
- FAQ AEAT · Cumplimiento y delegación — https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/preguntas-frecuentes/cuestiones-generales-cumplimiento-delegacion.html
- FAQ AEAT · Colaboración social — https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/preguntas-frecuentes/colaboracion-social.html
- FAQ AEAT · Registros de facturación: alta — https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/preguntas-frecuentes/registros-facturacion-alta.html
- FAQ AEAT · Procedimientos de facturación — https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/preguntas-frecuentes/procedimientos-facturacion.html
- FAQ AEAT · Capacidad de remisión, certificados — https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/preguntas-frecuentes/caracteristicas-requisitos-sif-capacidad-remision-etc_.html
- RD 1619/2012 (ROF) consolidado — https://www.boe.es/buscar/act.php?id=BOE-A-2012-14696
- Libros registro de IVA e IRPF, diseño normalizado — https://sede.agenciatributaria.gob.es/Sede/iva/libros-registro.html
- Orden HAC/773/2019 — https://www.boe.es/buscar/act.php?id=BOE-A-2019-10487
- Portal de Pruebas Externas AEAT — https://preportal.aeat.es/
- Menú VERI*FACTU del portal de pruebas — https://preportal.aeat.es/PRE-Exteriores/Inicio/_menu_/VERI_FACTU___Sistemas_Informaticos_de_Facturacion/VERI_FACTU___Sistemas_Informaticos_de_Facturacion.html
- Comunidad de Madrid · Reformas del hogar — https://www.comunidad.madrid/consumo/reformas-hogar
- Comunidad de Madrid · Normativa reformas del hogar — https://www.comunidad.madrid/consumo/normativa-reformas-hogar
- SCRUM-143 (Jira, correos AEAT jul-2026 y comentarios 21-sep-2026)

---

# Al día con SCRUM-1264 el 12-nov-2026

> **Va al FINAL, no arriba,** porque otros documentos citan este fichero por número de línea
> (`docs/master/SCRUM-1023.md`, `SCRUM-1039.md`, `docs/legal/INVENTARIO_AFIRMACIONES_*.md`,
> `ENVIO_ASESOR_2026-09-28.md`): nada de lo que hay encima de esta sección se ha movido.
>
> **La versión viva es SCRUM-1264** (índice de 45 entradas en su descripción). Aquí se añaden,
> copiadas por script de lo que devuelve Jira, las entradas de ese índice cuyo CONTENIDO no estaba
> en este fichero (medido el 12-nov-2026 buscando por palabras clave de cada entrada, con un
> control positivo sembrado y uno negativo; registro en `docs/master/SCRUM-1264.md`). El número de
> cada encabezado es su fila en el índice de SCRUM-1264. Las de la descripción (D3, C1, F5) llevan
> su fila en la línea de origen; las demás vienen del comentario c.21741 de SCRUM-1264.
>
> **Única desviación del literal:** en la fila 14 (ampliación de B3), la cita «fichero:línea» a
> este mismo fichero se ha cambiado por una nota entre corchetes. Las secuencias `\[`, `\*` son
> el escape que trae el Markdown que devuelve Jira, y se han dejado tal cual.
>
> **No se añaden:** las que ya estaban con otra numeración (P11-P20, P22-P24, Q-C1…Q-C9, bloques
> A-G del principio); **A5** (fila 7) y **G4** (fila 45), que **no tienen texto en Jira** (c.17682
> solo las nombra) y hay que redactar antes de enviarlas; y **Q-C5** (fila 31), que ya está aquí
> como Q-C5.

### 5 · Q-nueva-A · ¿Qué es una «variación» del SIF?

_Origen: c.20879 (SCRUM-523). Texto literal._

**Q-nueva-A · ¿Qué es una «variación» del SIF a efectos de la declaración responsable (art. 13.3 RRSIF)?** YaQu despliega muchas veces por semana (323 merges en 7 días, medido en SCRUM-523 c.20876), y la mayoría no tocan la facturación. El fundador entiende que solo cuenta como versión nueva un cambio de lo que el sistema hace con los registros de facturación. ¿Es correcto? ¿Un despliegue que no toca el SIF obliga a una declaración nueva?

---

### 6 · Q-nueva-B · Firma electrónica de la declaración responsable

_Origen: c.20879 (SCRUM-870). Texto literal._

**Q-nueva-B · ¿Puede ser electrónica la firma de la declaración responsable?** La SL tiene dos administradores mancomunados (SCRUM-870 c.20864), así que firman los dos. ¿Vale una firma electrónica, y de qué tipo?

---

### 8 · 30 · Error AEAT 1242 (con el contexto común de 30-32)

_Origen: c.20973 (SCRUM-524). Texto literal._

**Contexto común:** los tres códigos son literales del catálogo de errores de VERI\*FACTU de la AEAT (`errores.properties` de pre-producción, bajado el 29-jul-2026; la copia de producción no se ha comparado). Hoy no remitimos nada: el cliente de envío está escrito, pero no conectado.

#### 30 · «1242 · No existe el sistema informático»: ¿cuándo salta, si no hay alta?

La AEAT puede rechazar un registro con el error 1242, «No existe el sistema informático», y con el 1241, «Error técnico al obtener el SistemaInformatico». Entendemos que no hay un alta del sistema ante la AEAT: lo que hay es remitir como colaborador social (ver A2) y la declaración responsable del sistema (ver A4).

1. ¿Puede saltar el 1242 mientras no somos colaborador social, o mientras el obligado no nos ha dado su representación?
2. Si no, ¿cómo «conoce» la AEAT el sistema? ¿Por el primer envío correcto con ese NIF, IdSistemaInformatico y Version? ¿Un cambio de versión o de productor puede provocarlo en el siguiente envío?
3. Ante un 1242, ¿se reintenta el mismo registro, o se para la remisión de ese sistema hasta corregir algo? ¿Qué se corrige?

_Por qué:_ el envío tiene que saber qué hacer con cada respuesta, y este error nos señala a nosotros (el productor), no al profesional. _Normas:_ catálogo de errores de la AEAT, 1241 y 1242. NO VERIFICADO por nosotros: art. 13 RD 1007/2023 y art. 15 de la Orden HAC/1177/2024. _Lo que ya tenemos:_ el fundador entiende que no hay alta, sino colaborador social más declaración responsable (SCRUM-524 c.20209). Sin respuesta profesional.

---

### 9 · 31 · Error AEAT 4141

_Origen: c.20973 (SCRUM-524). Texto literal._

#### 31 · «4141 · Acceso suspendido»: ¿cuenta como incidencia técnica del art. 16.4?

El 4141 rechaza el envío completo: «Le informamos que su acceso al sistema VERIFACTU ha sido suspendido temporalmente para realizar cualquier solicitud. Para resolver este inconveniente, le solicitamos que se ponga en contacto con nuestro equipo de soporte a través del buzón de correo electrónico verifactu@correo.aeat.es…».

1. ¿A quién afecta una suspensión: al certificado que remite, al obligado o al sistema? Si es nuestro certificado de colaborador social, cortaría a todos los profesionales a la vez.
2. ¿Es una «incidencia técnica» del art. 16.4 de la Orden (remitir en cuanto sea posible, en orden, reintentar al menos una vez cada hora y avisar de cuántos faltan), o el obligado incumple con cada registro que no llega? ¿Hay un plazo máximo para remitir lo acumulado?
3. ¿Hay que avisar a algún sitio además del buzón? ¿Debe enterarse el profesional?

_Por qué:_ reintentar cada hora contra una suspensión puede agravarla, y la cola de remisión se diseña con esta respuesta. _Norma:_ art. 16.4 de la Orden HAC/1177/2024 (BOE-A-2024-22138, consolidado leído el 26-oct-2026): «En caso de que alguna incidencia técnica impida la remisión voluntaria en las condiciones indicadas se deberá proceder a la remisión de los registros de facturación en cuanto sea posible, respetando el orden temporal de generación de los registros de facturación. \[…\] El sistema informático deberá reintentar periódicamente, al menos una vez cada hora, el envío de los registros de facturación pendientes de remitir. Asimismo, el sistema informático deberá avisar de que se ha producido una incidencia que ha impedido la remisión de todos los registros de facturación generados, indicando cuántos faltan por remitir.» _Lo que ya tenemos:_ sin respuesta.

---

### 10 · 32 · Error AEAT 1287

_Origen: c.20973 (SCRUM-524). Texto literal._

#### 32 · «1287 · Caracteres no válidos»: ¿valida el texto escapado o el que lee?

El 1287 dice: «El valor del campo %s contiene carácteres no validos (<, >, ", ', =).» (sic). Lo que escribe el profesional va a DescripcionOperacion, y el nombre del cliente a NombreRazon. En el XML, «< > " '» van escapados (`&lt; &gt; &quot; &apos;`); el «=» no, porque XML no lo pide. Ejemplos reales: «Cambio de llave 1/2"», un cliente «D'Ors», «potencia >= 3 kW».

1. ¿El 1287 se aplica al valor ya interpretado (y entonces `&quot;` vuelve a ser `"` y se rechaza) o al texto tal como llega?
2. Si es lo primero, ¿sustituimos los caracteres (¿por cuáles?), los quitamos o rechazamos el texto al escribirlo? ¿Y un nombre legal con apóstrofo?
3. ¿El «=» también lo provoca en DescripcionOperacion?

_Por qué:_ una factura emitida no se edita; si hay que limpiar, es al escribir, antes de emitir. _Norma:_ catálogo de errores de la AEAT, 1287. _Lo que ya tenemos:_ sin respuesta. Relacionado: SCRUM-870b, un guard sobre esos caracteres en el productor.

---

### 11 · R-1…R-4 + Q-redondeo · El redondeo

_Origen: c.20330 y c.20774 (SCRUM-1566/624/623); R-3 corregida por c.21585 (hasta 2 céntimos). Texto literal._

**Contexto común:** YaQu calcula el IVA de una factura agrupando las líneas por tipo. Por cada tipo suma las bases y las cuotas (base × tipo) sin redondear, redondea al céntimo la base y la cuota del tipo, y el total es la suma de esas cifras ya redondeadas. Eso es lo que va al registro VeriFactu (BaseImponible, CuotaRepercutida por tipo, CuotaTotal, ImporteTotal).

**R-1 · El medio céntimo.** Cuando la cuota de un tipo cae exactamente en medio céntimo (1 × 22,50 € al 21 % = 4,725 €), hoy se declara **4,72**. ¿Debe ser **4,73** (el medio céntimo hacia arriba)? ¿O es admisible cualquiera de los dos? Y si la AEAT comprueba que CuotaRepercutida = BaseImponible × TipoImpositivo (su error 1142), ¿qué margen admite: ninguno, un céntimo, otro?

**R-2 · Por tipo o por línea.** Con varias líneas al mismo tipo, ¿es correcto calcular la cuota sobre la suma de las bases (redondeando una vez por tipo), o la norma exige redondear la cuota de cada línea y sumar? (Ejemplo medido en SCRUM-624: 3 líneas de 9,99 € al 21 % dan 36,27 € por línea y 36,26 € por tipo. La frecuencia general no está medida.)

**R-3 · El total que firma el cliente en el presupuesto.** Hoy sale de sumar los importes con IVA de todas las líneas y redondear una vez; la factura suma base y cuota ya redondeadas por tipo, así que puede diferir del presupuesto firmado en un céntimo. ¿Puede el presupuesto mostrar el total calculado igual que la factura (aunque cambie en un céntimo el importe que firma el cliente)? ¿O el presupuesto, que no es factura, puede seguir su propio cálculo?

**R-4 · Descuento global con varios tipos de IVA** (bloqueado desde SCRUM-887). Un descuento en euros sobre líneas al 21 % y al 10 %: ¿cómo se reparte entre los tipos (¿en proporción a la base?), y a qué tipo va el céntimo que sobra? ⚠️ Puede estar ya en esta lista con otra redacción: quien la consolide, que la una con la existente en vez de duplicarla.

**Q-nueva · ¿Qué redondeo gobierna el total de la factura?** (SCRUM-624 / SCRUM-623)

* Hoy conviven dos convenciones: redondear línea a línea y sumar, o sumar sin redondear y redondear al final. Con la segunda salen descuadres de céntimos, por ejemplo 36,27 guardado contra 36,26 impreso (SCRUM-624), y 15,13 + 15,13 = 30,26 frente a un TOTAL de 30,25 (SCRUM-1446).
* La pregunta: ¿qué exige la normativa (RD 1619/2012 y el reglamento VERI\*FACTU) para la cuota y el total? ¿Por línea, por tipo impositivo o por factura? ¿Y qué hace el XML de VeriFactu (`CuotaTotal`, `ImporteTotal`) si el PDF y el registro difieren en un céntimo?
* Por qué importa: el arreglo A de SCRUM-624 (que el PDF lea `calcVatBreakdown` y el total guardado) quita el descuadre PDF-contra-XML sin elegir convención. Pero la convención correcta la sigue decidiendo el asesor.

---

### 14 · B3 · ampliación (la pregunta B3 está en la descripción)

_Origen: c.20971 (SCRUM-1039). Texto literal._

**El literal de la ley, comprobado por script contra el consolidado del BOE del 26-oct-2026, con control negativo.** Es el art. 20.Uno.22.º.B 1.º LIVA, copiado de `docs/legal/PREGUNTAS_ASESOR.md` [aquí: Q-C2, más arriba en este fichero; en Jira la cita lleva el número de línea, quitado al copiar porque scrum525d lo lee como ancla] (rama `scrum-1039e-arreglos-j4`):

> _«Que su objeto principal sea la reconstrucción de las mismas, entendiéndose cumplido este requisito cuando más del 50 por ciento del coste total del proyecto de rehabilitación se corresponda con obras de consolidación o tratamiento de elementos estructurales, fachadas o cubiertas o con obras análogas o conexas a las de rehabilitación.»_

**Lo que se le añade a la pregunta:**

* La coletilla «o con obras análogas o conexas a las de rehabilitación» decide el ejemplo del baño: ¿una reforma de baño puede llegar a «rehabilitación» por esa vía?
* El mismo apartado B llama **«obras conexas»** a la albañilería, la fontanería, la carpintería y las instalaciones eléctricas, de agua y de climatización, cuando cuestan menos que las estructurales y van ligadas a ellas. **Son justo los oficios de YaQu.** ¿Cómo debe tratar el producto una factura de esos oficios a una empresa dentro de una rehabilitación: ISP o IVA normal? ¿Qué tiene que pedir o guardar el profesional para saberlo?

El art. 24 _quater_ RIVA (la comunicación fehaciente del destinatario) sigue **NO VERIFICADO**.

---

### 18 · D1 · ahora es una confirmación (la pregunta D1 está en la descripción)

_Origen: c.21184 (SCRUM-665). Texto literal._

La pregunta D1 («¿El PDF que se entrega también tiene que ser inmutable?», la P20) **la contestó el fundador el 23-sep-2026, en SCRUM-665 c.16647**, y hoy se ha decidido construir la opción A: el PDF se guarda al emitir y se sirve siempre ése (SCRUM-665, decisión de hoy). El texto propuesto para la D1 está en SCRUM-665 c.21175 §5.

**Clase de respuesta:** «del fundador, con fuente», que la leyenda de este ticket aún no tiene. Para el asesor, D1 pasa a ser una **confirmación**: «hemos decidido archivar el PDF tal como se entregó y su huella; ¿es suficiente para el art. 19 ROF?».

---

_Fila 20 del índice de SCRUM-1264 · origen: su descripción. Texto literal._

### D3 · ¿El fichero que exportamos es «el registro de facturación» para una asesoría?

**La pregunta.** Exportamos un ZIP con las facturas, los registros de VeriFactu y sus justificantes. Para una asesoría o una inspección, ¿es ése **el registro de facturación** que hay que entregar, o se espera otra cosa?
**Normas que ya hemos localizado.** RD 1007/2023, art. 8; Orden HAC/1177/2024.
**Qué haremos.** Ajustar la exportación.
**Lo que ya tenemos:** SIN RESPUESTA.

---

_Fila 21 del índice de SCRUM-1264 · origen: su descripción. Texto literal._

### C1 · ¿Cuándo tiene que estar emitida la factura de la señal?

**La pregunta.** Un particular paga hoy una **señal** por una obra en su casa. (1) ¿La factura del anticipo tiene que emitirse **en el mismo momento del cobro**, o hay margen, y cuánto? (2) Si el cliente es **empresario**, ¿basta con emitirla antes del día 16 del mes siguiente al cobro? (3) ¿Qué consecuencia tiene emitirla **tarde pero emitirla**?
**Por qué.** Cuando se active la emisión, cada cobro de señal por la aplicación debe llevar su factura, y necesitamos saber cuándo.
**Normas que ya hemos localizado.** ROF: art. 2.1, párrafo segundo (factura por los pagos recibidos antes de la operación), art. 11.1 (plazo de expedición), art. 18 (remisión) y art. 6.1.i) (fecha del pago anticipado); LIVA, art. 75.Dos (devengo del anticipo); LGT, art. 201.1. Texto consolidado del BOE.
**Qué haremos.** Emitir y enviar la factura del anticipo en el plazo que indique.
**Lo que ya tenemos:** SIN RESPUESTA.

---

### 23 · 34 (E6) + A1–A5 · El 10 % de obras y el medio de pago · ✅ A6 sin objeto: el RDL 29/2026 se convalidó el 12-nov (BOE-A-2026-23755, BOE 13-nov; DS 213) · ⏰ A1–A5: 1-dic (condición cumplida)

_Origen: c.20892 y c.21663 (SCRUM-1316). Texto literal._

Es copia LITERAL de la pregunta 34 de su documento del escritorio, «CORREO al asesor - las 31 preguntas.md», sección «I · LA QUE TIENE FECHA».

⚠️ **El texto está escrito el 7-oct:** donde dice «hoy», es el 7-oct. Lo medido después está en SCRUM-1316: c.20597 del 23-oct (las Cortes están disueltas y lo vota la Diputación Permanente) y c.20884 del 26-oct (sigue sin convalidar; el plazo se calcula entre el 5 y el 19-nov). **Nota del 18-nov-2026 (SCRUM-1316i):** el RDL 29/2026 quedó convalidado el 12-nov-2026 por la Diputación Permanente (`BOE-A-2026-23755`, BOE del 13-nov; Diario de Sesiones núm. 213), medido en SCRUM-1316 c.22068. Por eso A6 queda sin objeto y A1–A5 siguen con fecha 1-dic, con su condición («sólo si se convalida») cumplida. **Sin respuesta de asesor.**

Las preguntas A1–A6 de c.20884 completan esta, y P2 de c.20890 se une a A4: ¿es obligatorio declarar el medio de cobro?

---

**34. ¿Qué tiene que poder acreditar el profesional sobre CÓMO le pagaron?**

**Lo que hemos medido hoy en el BOE** (API de legislación consolidada, descargado el 7-oct a las 15:44Z):

* El **RDL 26/2026** (`BOE-A-2026-20266`), que condicionaba el tipo reducido al medio de pago, **fue DEROGADO por el Congreso el 2-oct** (`BOE-A-2026-20526`, art. 86.2 CE). **Vivió tres días**, y no se tramitó como proyecto de ley: se derogó.
* **Hoy, 7-oct, el BOE publica el RDL 29/2026** (`BOE-A-2026-20823`), en vigor el 8-oct, cuyo **art. 7.Tres vuelve a modificar el art. 91.Uno.2.10.º LIVA «con efectos desde el 1 de diciembre de 2026»**. Comparados párrafo a párrafo, **el del medio de pago es IDÉNTICO** al derogado:

> _«La aplicación del tipo reducido queda condicionada a que el importe de la contraprestación de las ejecuciones de obras haya sido satisfecho mediante tarjeta de crédito o débito, transferencia bancaria, cheque nominativo o ingreso en cuentas en entidades de crédito a favor de los sujetos pasivos que las realicen.»_

* **El RDL 29/2026 NO está convalidado.** Se publicó hoy. O sea: **el 1-dic sigue en pie, pero colgado de una votación que un texto idéntico en este punto PERDIÓ hace cinco días.**

**Lo que el texto NO dice, y es lo que nos bloquea** (leído entero, 1.205 párrafos):

1. **No hay régimen transitorio.** Ninguna de sus dos disposiciones transitorias es de IVA. **¿Qué pasa con una obra empezada antes del 1-dic, o cobrada en parte antes y en parte después?**
2. **«Bizum» no aparece ni una vez**, y «medio de pago» tampoco. La lista es cerrada y no define «transferencia bancaria». **¿Entra Bizum?** Es como cobra media España en este oficio.
3. **No hay ninguna obligación de acreditar ni de conservar justificante del medio de pago**, ni habilitación reglamentaria específica. **Entonces, ¿qué tiene que poder enseñar el profesional si se lo piden, y durante cuánto tiempo?**
4. **Y la que decide si construimos algo este mes o no:** ¿nos recomiendas preparar el producto **antes** de que el Congreso lo vote, o esperar? _(Dinos sólo qué es prudente; la decisión de negocio es nuestra.)_

**Y el contexto de nuestro lado, que acota la pregunta:** el programa **no elige nunca el 10 %** —de 36 sitios del código que escriben un tipo de IVA, ninguno pone una constante—: **lo elige el profesional en un desplegable**. Guardamos el medio de cobro, **pero declararlo es opcional cuando marca una factura como cobrada a mano**. Y el tipo se fija **al emitir**, es decir **antes de saber cómo se cobrará**.

**34 (E6), completada: las A1–A6 de** `SCRUM-1316.md` §ⓓ, copiadas aquí (solo valen si el RDL 29/2026 se convalida, salvo A6):    
A1 · Obra en vivienda cobrada en efectivo desde el 1-dic: ¿pierde el 10 %? · A2 · ¿Bizum cuenta como «transferencia bancaria»? · A3 · Obra empezada, o señal cobrada, antes del 1-dic: ¿qué tipo lleva cada parte? · A4 · ¿Qué tiene que poder acreditar el profesional sobre el medio de pago, y qué guardaría el programa? · A5 · Un programa que ofrece el 10 % en un desplegable sin avisar de la condición, ¿tiene responsabilidad como productor? · **A6 · Si el 29/2026 no se vota en plazo, ¿decae y el 1-dic deja de existir?** (y cómo se computan los 30 días del art. 86.2 CE). Estado medido hoy (c.21629): ni convalidado ni derogado a 12-nov 11:22Z; quedan las variantes de cómputo del **18 y 19-nov** (cálculo, no dato publicado). **A6 sin objeto desde el 12-nov-2026** (nota del 18-nov-2026, SCRUM-1316i): se votó y se convalidó ese día (`BOE-A-2026-23755`; DS 213; SCRUM-1316 c.22068). La pregunta se conserva como se escribió.

---

### 27 · 35 (E7) · Cuatro casos del borrador del 303

_Origen: c.21140 (SCRUM-1063). Texto literal._

#### E7 · Cuatro casos del borrador del modelo 303 que nadie ha decidido

**La pregunta.** El borrador del 303 que prepara la aplicación (marcado «borrador para tu asesor»; no se presenta nada) hace hoy lo siguiente en cuatro casos. Para cada uno, ¿es correcto, o qué debería hacer?

1. **Rectificativas.** Una factura rectificativa (R1) del trimestre resta en las casillas de IVA devengado del trimestre en que se emite la rectificativa, aunque la factura original sea de otro trimestre. El 303 **no avisa** de que hay rectificativas dentro (el borrador del 390 sí lo hace). ¿Hay que avisar, o separarlas?
2. **Casilla 27 negativa.** Si en un trimestre las rectificativas superan a lo facturado, la cuota devengada (27) sale **negativa** y no lleva ningún aviso. ¿Es posible en la práctica, y qué debe decir el borrador?
3. **Anulación completa.** Si una rectificativa anula la única factura del trimestre, todo queda a 0 y salta el aviso «todas las casillas a cero», que está pensado para detectar un error del cálculo. ¿Hay que distinguir ese caso?
4. **Fecha del gasto.** Un gasto entra en el trimestre por la **fecha en que el profesional lo apunta**, no por la **fecha de la factura del proveedor**. ¿Cuál manda para deducir el IVA soportado en el 303?

**Por qué.** El comportamiento actual está fijado por un test (SCRUM-1063j, c.21137) como «comportamiento actual, sin criterio del asesor». No se cambia hasta tener su respuesta.
**Normas que ya hemos localizado.** LIVA, arts. 89 y 99 (rectificación y ejercicio del derecho a deducir); RIVA, art. 71; ROF, art. 15. No cotejadas aún en el BOE consolidado.
**Qué haremos.** Ajustar el borrador y sus avisos como indique.
**Lo que ya tenemos:** SIN RESPUESTA.

---

### 28 · (e)(f)(g) + turismos · Bienes de inversión

_Origen: c.20927 (SCRUM-1063). Texto literal._

* **(e)** Un autónomo de oficios que solo hace operaciones con derecho a deducir, ¿practica alguna regularización del art. 107 LIVA? Y si no la practica, ¿tiene que llevar el libro del art. 65 RIVA? Nuestra lectura es que no, salvo que venda el bien (art. 110) o cambie su afectación (art. 95.Tres.3.ª). Pero eso no lo decide el producto.
* **(f)** Furgonetas: ¿basta con que el profesional diga que es un «vehículo mixto utilizado en el transporte de mercancías» para presumir el 100 % (art. 95.Tres.2.ª a)? ¿O hay que guardar algo más, como la clasificación de la ficha técnica?
* **(g)** Si se vende un bien dentro del periodo de regularización, ¿YaQu tiene que calcular la regularización única del art. 110, o le basta con avisar?
* Y una que decide trabajo nuestro (c.20926): **¿hay turismos entre los vehículos de un oficio típico?** Si los hay, se construye el porcentaje de afectación, porque la ley presume el 50 %.

---

### 29 · 38 (E10) · Umbral del 108.Dos.5.º

_Origen: c.21663 (SCRUM-1063 c.20863). Texto literal._

**38 · E10 · Bienes de inversión: cómo se mide el umbral** (SCRUM-1063, c.20863 (a) y (b))
_Contexto._ El borrador del 303 aparta hoy entera la categoría «herramientas» por si es bien de inversión, y deja vacías las casillas 30/31. Se propuso (c.20863, alternativa A) mandar a la 28/29 las que no lleguen al umbral del art. 108.Dos.5.º LIVA, «quinientas mil pesetas» en el texto consolidado (3.005,06 € es conversión nuestra, no texto de la norma).
_La pregunta._ (a) ¿El «valor de adquisición» se mide con el IVA deducible o sin él? (b) ¿El umbral se aplica por unidad? Un gasto de 5 taladros de 800 € suma 4.000 €, y ninguno por separado llega.
_Qué decide._ La alternativa A (umbral sin cambio de esquema) no depende de (a); la C (columna «bien de inversión» en el gasto) sí. (b) decide si el umbral se compara con el gasto o con cada bien.
_Lo que ya tenemos:_ SIN RESPUESTA.

---

### 32 · 36 (E8) · Excepciones del 115

_Origen: c.21181 (SCRUM-1066). Texto literal._

#### E8 · Las excepciones de retener en el alquiler del local (modelo 115)

**La pregunta.** El RIRPF, art. 75.3.g (texto consolidado, cotejado en el BOE el 27-oct-2026), exceptúa de retener en dos casos que queremos aplicar en el borrador del 115:

1. **Rentas que no superan 900 € anuales al mismo arrendador** (75.3.g 2.º). El 115 es **trimestral**: ¿cómo se aplica un tope anual a mitad de año? ¿Se retiene hasta saber que no se superará, se mira el contrato, o se regulariza después?
2. **Arrendador del grupo 861 del IAE cuyo valor catastral no da cuota** (75.3.g 3.º). La cifra que nos dieron fue «601.012 € de valor catastral». En la tarifa del IAE (RDLeg 1175/1990, agrupación 86) lo que hay es «cuotas inferiores a 100.000 pesetas (601,01 €) tributarán por cuota cero», con cuota = 0,10 % del valor catastral. De ahí sale **601.010 €**, y alrededor de **580.686 €** si se aplica la subida del 3,5 % de las cuotas (RDL 12/1995). ¿Cuál es el umbral correcto?
3. **¿Qué tiene que acreditar el arrendador**, y con qué documento, para que el profesional pueda no retener por el 2.º?

**Por qué.** Sin esto no se construyen las excepciones: la aplicación seguiría proponiendo retener en esos casos. Hoy no guardamos el epígrafe del arrendador ni su valor catastral (SCRUM-1066 c.21170).
**Normas que ya hemos localizado.** RIRPF, art. 75.3.g; RDLeg 1175/1990 (tarifas del IAE, agrupación 86); RDL 12/1995.
**Qué haremos.** Construir las dos excepciones y pedir al profesional el dato que haga falta.
**Lo que ya tenemos:** «ASESOR» · 23-sep (respuesta a Q-C8 citada en SCRUM-1103, de autoría no declarada, con las cifras de memoria). La cifra no casa con la norma.

---

### 33 · 37 (E9) · ¿Impresos del 111 y 115 vigentes?

_Origen: c.21663 (SCRUM-1066). Texto literal._

**37 · E9 · ¿Siguen vigentes los impresos del 111 y del 115 que hemos copiado?** (SCRUM-1066)
_Contexto._ La aplicación prepara un borrador de los modelos 111 y 115 (retenciones que practica el autónomo), marcado «borrador para tu asesor»; no presenta nada. Cada importe lleva la casilla del impreso, transcrita del anexo de la orden ministerial publicada en el BOE (`docs/master/evidencias/scrum1066/casillas-111-115.md`).
_La pregunta._ ¿Esas casillas son las del formulario que la AEAT usa hoy, o ha habido una orden posterior que las cambie? Si las ha cambiado, ¿cuál es la vigente?
_Qué decide._ Si el borrador numera bien las casillas o hay que rehacer la transcripción antes de enseñárselo a nadie.
_Nota honesta:_ en parte es comprobable por nosotros bajando el diseño actual de la AEAT; no lo hemos hecho.
_Lo que ya tenemos:_ SIN RESPUESTA.

---

### 34 · 347 · suplidos

_Origen: c.20887 (SCRUM-1067). Texto literal._

* **347 · suplidos.** Los suplidos son gastos pagados en nombre y por cuenta del cliente; YaQu los deja fuera de la base imponible. ¿Se suman en el importe anual por cliente del modelo 347, o quedan fuera?
* Hoy el borrador del 347 los deja fuera.

---

_Fila 40 del índice de SCRUM-1264 · origen: su descripción. Texto literal._

### F5 · Lo que recibe el cliente final al pagar

**La pregunta.** (1) Un profesional cobra una señal **fuera de la aplicación** (en efectivo o por Bizum) y aún no ha emitido la factura. **Aparte de la factura**, ¿tiene alguna obligación civil, de consumo o fiscal de entregar algo al cliente en ese momento? ¿Tiene el cliente derecho a exigir un recibo? (2) La copia del **presupuesto firmado** por el cliente, con precio y condiciones, ¿cumple la confirmación documental del art. 63.1 del texto refundido de consumidores?
**Normas que ya hemos localizado.** Código Civil, art. 1110; RDLeg 1/2007, art. 63; ROF, art. 2.1. Texto consolidado del BOE.
**Lo que ya tenemos:** SIN RESPUESTA.

---

### 44 · 39 (G5) · El alojamiento (Railway)

_Origen: c.21663 (SCRUM-1533). Texto literal._

**39 · G5 · El alojamiento de la aplicación y la base de datos** (SCRUM-1533)
_Contexto._ La aplicación y su base de datos se alojan en un proveedor de nube (Railway). Durante un tiempo estuvieron en EE. UU. (California); hoy, según el ticket de traslado, en la UE. La política de privacidad publicada nombra a este proveedor sin la marca «transferencia internacional», que sí lleva para Meta, Resend, Cloudflare y Google. No tenemos localizado ni guardado el contrato de encargo de tratamiento (DPA) de este proveedor.
_La pregunta._ (1) ¿Basta con que los datos estén guardados en la UE para que no haya transferencia internacional con este proveedor, si su sede, su personal o su plano de control están fuera? (2) ¿Qué tenemos que tener firmado o guardado de él (DPA, cláusulas tipo)? (3) Mientras la base estuvo en EE. UU. sin esa marca en la política, ¿hay algo que corregir o documentar ahora? (4) ¿Debe decir la política dónde se alojan los datos?
_Qué decide._ Si la política publicada y el registro de actividades necesitan cambiar, y qué contrato hay que buscar antes de tener clientes reales. G3 (4) cubre los otros cuatro proveedores; ésta solo el alojamiento.
_Lo que ya tenemos:_ SIN RESPUESTA.

---

# Añadidas el 12-nov-2026 por la tarde (SCRUM-1264s)

> Mismo criterio que la sección anterior: **al final**, sin mover ninguna línea de encima, y el
> texto copiado de Jira. Se buscaron por CONTENIDO las candidatas de SCRUM-1063 c.21763/c.21764 y
> SCRUM-1129 c.21756/c.21757 (registro en `docs/master/SCRUM-1264.md`, tramo 1264s). **Ya estaban
> y no se repiten:** las 30/31 (N1), que son la fila 29 (E10, (a) y (b) de c.20863) y la fila 28
> ((e), (f), (g) y turismos de c.20922/c.20927); y los cuatro comportamientos de 1063j, que son la
> fila 27 (E7, c.21140).
>
> **Única desviación del literal:** en la fila 46, la cita de c.21763 a una línea de `modelo303.ts`
> va como nota entre corchetes: copiada tal cual, `tests/scrum525d-anclas-que-apuntan.test.mjs` sale
> rojo (coordenada sin testigo), igual que le pasó a 1264r.
>
> Las filas 46 y 47 **todavía no están en el índice de la descripción de SCRUM-1264**: van en su
> comentario de 1264s. La de G3.(7) no es una entrada nueva: va dentro de G3 (fila 43), como pide
> c.21749.

### 43 · G3.(7) · Ampliación de G3: el paquete de evidencias de una disputa

_Origen: c.21749 (SCRUM-1264, orquestador, por decisión del fundador; medición de SCRUM-1726). Texto literal._

> **G3.(7)** Cuando un cliente final abre una disputa con su banco por un cobro, ¿es correcto incluir en el paquete de evidencias que se envía al banco su email, su teléfono y la IP y el navegador desde los que firmó el presupuesto (interés legítimo de defensa ante una reclamación, art. 6.1.f RGPD)? ¿Sobra o falta algo?

_Lo que ya tenemos:_ SIN RESPUESTA.

---

### 46 · Un gasto al 2 % de 2024 apuntado en 2026: ¿entra en la 28/29?

_Origen: SCRUM-1063 c.21763 (J1, tramo 1063l), llevada aquí por c.21764. Texto literal._

_La pregunta (c.21763, «Asesor (SCRUM-1264)»):_ «si un gasto al 2 % de 2024 apuntado en 2026 entra en la 28/29 (el caso 2 lo fija como está hoy)».

_El caso 2 (c.21763), literal:_ «Soportado al 2 % (100 + 2) junto a uno al 21 % (300 + 63): 28 = 400, 29 = 65, 46 = 145. La 28/29 es una sola casilla para todos los tipos; el código sólo aparta el 0 o la falta de tipo [aquí c.21763 cita una línea de `modelo303.ts`; la coordenada no se copia, ver la cabecera de esta sección]. Comportamiento actual, sin criterio del asesor.»

_Relacionadas, que no la contestan:_ Q-C7 (de qué son los tipos 2, 5 y 7,5 %, respuesta de IA) y E5 (si se quitan del selector) hablan de lo que se FACTURA; ésta, del IVA SOPORTADO en un gasto de otro año. La fecha que decide el trimestre de un gasto es la (4) de E7 (fila 27).

_Lo que ya tenemos:_ SIN RESPUESTA.

---

### 47 · La R1 de una factura con criterio de caja: ¿qué régimen lleva?

_Origen: SCRUM-1129 c.21756 (J5, tramo 1129d) y c.21757 (orquestador, con la aprobación del fundador). Texto literal. En Jira está escrita como algo «sin decidir» que «se trae como pregunta»; no hay una redacción para el asesor, y c.21757 no dice a quién va: la trae aquí el encargo del orquestador (1264s)._

_Lo que está sin decidir (c.21756):_ «qué valor lleva una R1, si el suyo al sellarse o el de la factura que rectifica.»

_Y la condición (c.21757):_ «Lo que lleva una R1 sigue abierto: se trae como pregunta, no se decide en el código.»

_Contexto (c.21753 y c.21757), literal:_ «Se cablea `07` desde `Merchant.criterioCaja`, solo para `S1`; `S2` sigue en `01`.» · «Columna: `Invoice.merchantCriterioCaja Boolean? @map("merchant_criterio_caja")`. Las facturas antiguas quedan en NULL y se leen como `01`, que es lo que se selló.»

_Relacionadas, que no la contestan:_ B6 (2) y (3) (si una clave de régimen equivocada es infracción, y si la AEAT cruza el 303 con los registros) y Q-nueva-A (fila 5, qué es una «variación» del SIF).

_Lo que ya tenemos:_ SIN RESPUESTA.

---

# Añadidas el 16-nov-2026 (SCRUM-1264t): los restos de SCRUM-1129 y SCRUM-1240, y dos datos del 1076

> Mismo criterio que las dos secciones anteriores: **al final**, sin mover ninguna línea de encima, y
> el texto copiado del Markdown que devuelve Jira. Son los restos que pasan a SCRUM-1264 al cerrarse
> SCRUM-1129 (c.21912) y SCRUM-1240 (c.21913), más dos datos de SCRUM-1076 c.21868. Se buscaron antes
> por CONTENIDO en este fichero y en el índice de la descripción de SCRUM-1264 (registro en
> `docs/master/SCRUM-1264.md`, tramo 1264t):
>
> - **La clave 18 ya estaba**, con otra redacción, como **B5.(4)** en la descripción de SCRUM-1264
>   (fila 16), y c.21753 punto 5 ya la remitía allí. En este fichero no estaba: P13 (que es B5) no
>   trae esa (4). **No es una fila nueva:** va como ampliación de la fila 16, con el dato de la v1.0.4.
> - **La factura mixta S1+S2 no estaba** en ningún sitio: es la **fila 48**.
> - **Los dos datos de los plazos** van como ampliación de **Q-C8**, que en el índice de SCRUM-1264
>   va dentro de E4 (fila 30): no son una pregunta nueva, sino lo que la norma remite y no se ha leído.
>
> Sin ninguna desviación del literal.

### 16 · B5.(4) · ampliación: la clave 18 (recargo de equivalencia), ¿quién la usa y cuándo?

_Origen: la pregunta B5.(4) de la descripción de SCRUM-1264; el dato, de SCRUM-1129 c.17387 (J5, tramo 1129b) y de la descripción de SCRUM-1240; la pasa aquí SCRUM-1129 c.21912 (decisión de Javier: «Sí, cerrar y pasar los restos a 1264»), anotada en SCRUM-1264 c.21914. Texto literal. c.21914 la pide como «fila literal nueva»; va como ampliación de la fila 16 porque B5.(4) ya la preguntaba._

_La pregunta (descripción de SCRUM-1264, B5):_ «(4) En el registro VeriFactu, ¿la clave del régimen especial del recargo la pone **quien vende** o **quien compra**?»

_El dato nuevo (descripción de SCRUM-1240), literal:_ «⚠️ _Sigue SIN DETERMINAR quién usa la clave 18_ (recargo de equivalencia): lo tiene que decir un asesor o la AEAT. Dato nuevo de J5: la v1.0.4 de las validaciones —recuperada del Internet Archive— obligaba a que la 18 llevara los campos de recargo, _que sólo cobra el proveedor_. **Se retiró sin sustituirla.**»

_Contexto (SCRUM-1129 c.17387, puntos 3 y 5), literal:_ «El recargo (18) es venta de mercancía, no servicios, y excluye los materiales de construcción (RIVA art. 59.2.12.º).» · «SIN DETERMINAR (a), quién usa la 18: **sigue abierta y hay que preguntarla a un asesor o a la AEAT**.»

_Lo que hace hoy el producto (SCRUM-1129 c.21753, punto 5), literal:_ «`18`/`19`/`20` fuera por ahora: ✅. Iba dentro de la pregunta 1. La `18` espera al asesor (SCRUM-1264, fila 16).»

_Relacionadas, que no la contestan:_ P13.3 (a quién se le aplica el recargo, en la ficha del CLIENTE) y Q-C4 (quién está en recargo, respuesta de IA) hablan de quién lo soporta, no de qué clave lleva el registro de quien emite.

_Lo que ya tenemos:_ SIN RESPUESTA.

---

### 48 · Una factura mixta (líneas S1 y S2) con criterio de caja: ¿lleva la mención?

_Origen: SCRUM-1240 c.21776 (orquestador, con la decisión de Javier) y c.21910 (J4, que da la redacción); la pasa aquí c.21913, al cerrar SCRUM-1240, anotada en SCRUM-1264 c.21914. Texto literal._

_La pregunta (c.21910):_ «En una factura con líneas S1 y S2 de un profesional acogido a criterio de caja, ¿lleva la mención del art. 61 undecies?»

_Lo que hace hoy el producto (c.21913), literal:_ «Hoy sale CON la mención, según c.21776.» · Y la condición firmada (c.21776): «congelado `true` y al menos un detalle `S1`».

_La norma (c.21773), literal:_ ROF 6.1.p): _«En el caso de aplicación del régimen especial del criterio de caja la mención «régimen especial del criterio de caja.»_ (sic: el BOE consolidado no cierra las comillas) · RIVA 61 undecies.1: _«toda factura y sus copias expedida por sujetos pasivos acogidos al régimen especial del criterio de caja referentes a operaciones a las que sea aplicable el mismo, contendrá la mención de «régimen especial del criterio de caja»»_. Y c.21773: «RIVA 61 undecies no lo resuelve.»

_Por qué importa la línea S2 (SCRUM-1240, descripción), literal:_ «Con criterio de caja (`07`), **una obra con inversión del sujeto pasivo queda FUERA del régimen de caja** (LIVA art. 163 _duodecies_.Dos.d)».

_Relacionadas, que no la contestan:_ la 47 (qué régimen lleva la R1; c.21773: «Decide también si una R1 lleva la mención») y B6 (2) y (3).

_Lo que ya tenemos:_ SIN RESPUESTA.

---

### 30 · E4 / Q-C8 · ampliación: a qué remiten los plazos del 390 y del 347

_Origen: SCRUM-1076 c.21868 (J5, tramo 1076b), en la lista «Lo que NO se ha hecho (Q-C8, SCRUM-1264, para el asesor)». Texto literal. No es una pregunta nueva: es lo que las órdenes citadas remiten y no se ha leído, y va con los sábados y festivos de Q-C8._

_Los dos datos (c.21868):_

> * El 347 remite al art. 17.2 de la Orden HAP/2194/2013: **NO VERIFICADO**, no se ha bajado.
> * El 390 remite al art. 4.4 de su orden, y el consolidado da ese art. 4 **suprimido con efectos de 1-ene-2023**. Es un dato, sin interpretar.

_Lo que hace hoy el producto (SCRUM-1076 c.21877, P5, decisión de Javier), literal:_ «**P5 · 347 y 390:** ✅ se pintan con su fecha citada y la nota T14.»

_Lo que ya tenemos:_ SIN RESPUESTA (la de Q-C8 es de IA · 23-sep, y no trae estas remisiones).

---

# Añadidas el 16-nov-2026 (SCRUM-1264u): la garantía retenida con criterio de caja (SCRUM-1732) y el ImporteTotal con suplido (SCRUM-1054)

> Mismo criterio que las secciones anteriores: **al final**, sin mover ninguna línea de encima. Se
> buscaron antes por CONTENIDO en este fichero y en el índice de la descripción de SCRUM-1264 (registro en
> `docs/master/SCRUM-1264.md`, tramo 1264u):
>
> - **La garantía retenida con criterio de caja no estaba** en ningún sitio. Lo más cercano son B6 (fila 17:
>   qué fecha de cobro vale, la clave del régimen y el cruce con el 303), Q-C5 (que la garantía es una
>   retención de pago y el IVA se devenga sobre el 100 %, en régimen GENERAL, respuesta de IA) y Q-C6 (qué
>   fecha de cobro vale). Ninguna pregunta cuándo se devenga lo retenido con criterio de caja: es la **49**.
> - **El ImporteTotal con suplido ya estaba**: es la **P12.1** de este fichero y la **B4.(2)** de la
>   descripción de SCRUM-1264 (fila 15). **No es una fila nueva:** va como ampliación de la fila 15, con
>   las dos cifras de SCRUM-1054 y lo que hoy le pasa a una factura con un tramo al 0 %.
>
> Los literales de Jira se leyeron en el Markdown que devuelve Jira a través de un agente lector de esta
> misma sesión, no en la pantalla de Jira. Los de la norma, en la API de legislación consolidada del BOE
> (16-nov-2026, 16:58Z, cabecera `Date:` del BOE).

### 49 · Garantía retenida con criterio de caja: ¿cuándo se devenga el IVA de lo retenido?

_Origen: SCRUM-1732 c.21820, sección ④, punto 4 (J1), que la dejó como candidata: «**no la he añadido** a `PREGUNTAS_ASESOR.md`». Ningún comentario posterior de SCRUM-1732 (hasta c.21947) la contesta, la cambia ni la retira. Texto literal._

_La pregunta (c.21820 ④.4):_ «con criterio de caja y retención de garantía, ¿el IVA de lo retenido se devenga al liberarlo, o el 31-dic del año siguiente si la liberación es posterior (163 terdecies.Uno)? La garantía suele ser de 12 meses, así que el tope puede caer **antes** que la liberación.»

_La norma, literal (LIVA art. 163 terdecies.Uno, BOE-A-1992-28740, bloque `a163terdecies`, versión única, vigente desde el 1-ene-2014; «Se añade por el art. 23.2 de la Ley 14/2013, de 27 de septiembre»):_ «En las operaciones a las que sea de aplicación este régimen especial, el Impuesto se devengará en el momento del cobro total o parcial del precio por los importes efectivamente percibidos o si este no se ha producido, el devengo se producirá el 31 de diciembre del año inmediato posterior a aquel en que se haya realizado la operación.» · «A estos efectos, deberá acreditarse el momento del cobro, total o parcial, del precio de la operación.»

_Lo que hace hoy el producto (título de SCRUM-1732), literal:_ «la retención de garantía se cobra como un Charge suelto sin enlace a la factura, y el libro devengaría el 100 % en el primer cobro.» La liberación se cobra aparte. Lo que se está construyendo es una tabla de cobros por factura (`InvoicePayment`, decisiones de Javier en SCRUM-1732 c.21824 y c.21928) y, después, el devengo por tramos en el libro (el «PR-2» de SCRUM-1732, de J1, sin empezar).

_Lo que cambia según la respuesta:_ si el tope del 31-dic corta también a lo retenido, el libro y el 303 tienen que devengar el resto en esa fecha aunque no se haya cobrado, y la liberación posterior ya no devenga nada.

_Relacionadas, que no la contestan:_ B6 (fila 17), Q-C5 (la garantía como retención de pago, en régimen general; IA · 23-sep) y Q-C6 (qué fecha de cobro vale).

_Lo que ya tenemos:_ SIN RESPUESTA.

---

### 15 · B4 / P12.1 · ampliación: con un suplido, ¿el ImporteTotal del registro es 1.310 o 1.210?

_Origen: la pregunta B4.(2) de la descripción de SCRUM-1264 («¿Entra en el **importe total** que se declara en el registro?») y la P12.1 de este fichero (arriba, «P12. Suplidos»); el caso con cifras, de SCRUM-1054 c.21864 (J1, `jv-j1ew`), pregunta 4, y la decisión que la deja esperando al asesor, de c.21865. Texto literal._

_El caso (c.21864, pregunta 4):_ «`ImporteTotal` del registro y del QR: 1.310 (hoy es `inv.total`, mientras el desglose suma 1.210) o 1.210 (suplido fuera del registro, Q-C3 de IA). Es la P12.1 del asesor, sin respuesta profesional. No he medido si la AEAT valida que cuadren.»

_La decisión (c.21865, punto 1):_ «Los suplidos (sacarlos de la base, T2, `Invoice.suplidos`) esperan a **P12.1** (asesor): ¿el ImporteTotal es 1.310 o 1.210?»

_Lo que hace hoy el producto con un tramo al 0 % (c.21862, escrito por el orquestador del equipo de Javier), literal:_ «**Factura sellada cuyo registro de alta no existe ni existirá.** Bloquea SIF-1. Hoy no hay víctimas: `INVOICING_ES` está apagado para comercios reales. **Quitar la casilla de suplido NO lo arregla**, porque pasa con cualquier tramo al 0 %.» La decisión de Javier en c.21862 y c.21865 es un portón antes del número que impide emitir una línea al 0 % sin causa; el suplido, aparte, espera a esta respuesta.

_Por qué cuadrar importa (sin medir):_ c.21864 lo dice: «No he medido si la AEAT valida que cuadren.» Si la validación de la AEAT exige que el ImporteTotal sea la suma del desglose, 1.310 con un desglose de 1.210 se rechazaría; esta sesión tampoco lo ha medido.

_Relacionadas, que no la contestan:_ P12.2 (con qué clave del desglose, si entra), Q-C3 (cuándo un gasto es suplido; IA · 23-sep) y la 347-suplidos (fila 34).

_Lo que ya tenemos:_ IA · 22-sep sobre B4 entera; sobre la (2) con estas cifras, SIN RESPUESTA.

# Añadida el 18-nov-2026 (SCRUM-1264w): el medio de cobro con criterio de caja (SCRUM-1732)

> Al final, sin mover ninguna línea de encima. Busqué antes por contenido («acreditar», «medio de
> cobro», «cuenta bancaria») en este fichero, en `docs/master/SCRUM-1264.md` y en la descripción de
> SCRUM-1264 con c.21770 y c.21995. Lo más cercano es P2/A4 de SCRUM-1316 («¿es obligatorio declarar el
> medio de cobro?»), que pregunta SI se declara, no si el que guardamos es suficiente. B6 (fila 17)
> pregunta por la fecha. Registro: tramo 1264w.

### 50 · Con criterio de caja, ¿basta con anotar el medio de cobro, sin la cuenta?

_La norma, literal (RIVA art. 61 decies.1.2.º, BOE-A-1992-28925, bloque `a61decies`):_ «Indicación de la cuenta bancaria o del medio de cobro utilizado, que pueda acreditar el cobro parcial o total de la operación.»

_La pregunta._ Para cada cobro de una factura con criterio de caja, el libro de facturas expedidas anotará la fecha, el importe y el medio. El medio sale de una lista cerrada: tarjeta, Bizum (automático o marcado a mano), transferencia y efectivo. No guardamos el número de cuenta. (1) ¿Basta con esa indicación del medio para cumplir el 61 decies.1.2.º, o hace falta la cuenta bancaria en la transferencia y en el Bizum? (2) En efectivo, ¿qué «puede acreditar el cobro»?

_Lo que cambia según la respuesta:_ si hace falta la cuenta, el registro del cobro necesita un dato que hoy no se guarda.

_Lo que ya tenemos:_ SIN RESPUESTA.

---

# Añadidas el 24-nov-2026 (SCRUM-1264a): lo que dejó para el asesor el sprint del 21-nov (SCRUM-1787, SCRUM-665, SCRUM-1316)

> Al final, sin mover ninguna línea de encima. **Son PREGUNTAS, no respuestas:** nada de lo que sigue
> lo ha contestado un asesor (no hay asesor hasta la SL, SCRUM-1264 c.22060). Lo que figura como
> «decidido» lo decidió el fundador, y está pendiente de que un profesional lo confirme.
> Busqué antes por contenido en este fichero («Bizum», «supresi», «custodi», «PDF», «dirección»):
> la del Bizum ya está (fila 34, E6, A2); las otras dos tienen vecinas parecidas (P17 y la sección E;
> P20 y la 18 · D1) y van aquí como ampliación, sin duplicarlas. Registro: tramo 1264a.

### 34 · A2 (E6) · confirmación: la pregunta del Bizum YA está, y ahora decide dos cosas más

La pregunta, tal cual está arriba en la fila 34 (E6): «**A2 · ¿Bizum cuenta como «transferencia bancaria»?**» (art. 91.Uno.2.10º LIVA en la redacción del RDL 29/2026). No se añade otra.

_Lo que ha cambiado desde que se escribió:_ el 23-nov el fundador firmó el aviso del 10 % (SCRUM-1316 c.22424) y decidió (c.22438, punto 4) **no** añadir «cheque nominativo» ni «ingreso en cuenta» a la lista cerrada de medios de cobro mientras A2 siga sin respuesta. La lista sigue siendo Bizum · tarjeta · transferencia · efectivo, y el aviso firmado nombra «tarjeta, transferencia bancaria, cheque nominativo o ingreso en cuenta»: no nombra el Bizum.

_Lo que depende de la respuesta:_ (1) si un cobro por Bizum de una obra al 10 % es correcto o el profesional tiene que recibir otro aviso; (2) si la lista cerrada de medios se amplía (cambio de máster). Tickets: SCRUM-1316 (c.22424, c.22438), SCRUM-1264 fila 34.

_Lo que ya tenemos:_ SIN RESPUESTA.

### 52 · P17 / E · ampliación: la DIRECCIÓN congelada en la factura, ante una supresión de datos

_Contexto._ Desde SCRUM-1787d la factura emitida congela, además del nombre y el NIF del cliente, su **dirección de facturación** (columnas `customerBilling*` de `Invoice`, `src/modules/invoicing/domain/direccionCongelada.ts`). P17 y la sección E preguntan por los datos congelados en general; ninguna nombra la dirección, que es un dato nuevo en la factura.

_La pregunta._ Si un cliente final ejerce su derecho de supresión (art. 17 RGPD), ¿la dirección y el NIF congelados en las facturas ya emitidas se conservan por obligación fiscal (art. 17.3.b RGPD, art. 19 ROF, art. 30 CCom), y **durante cuánto tiempo**: los 4 años de la LGT, los 6 del Código de Comercio u otro? ¿Hay que bloquearlos (art. 32 LOPDGDD) en vez de solo conservarlos?

_Lo que el producto hace hoy._ No existe ninguna ruta para que un cliente final pida la supresión (P17). En la baja de un profesional, `anonimizarMerchant.ts` no nombra `Invoice` ni `customerBilling` (grep, 0 líneas; el mismo grep en `direccionCongelada.ts` sí casa): las facturas emitidas se quedan como estaban, dirección incluida.

_Lo que depende de la respuesta._ El fundador decidió **conservar** la dirección, con el mismo criterio que el NIF congelado (SCRUM-1787 c.22390, punto 4: «la redacción de la política espera la confirmación del asesor»). Lo que espera: el texto de la política de privacidad sobre este punto, y el plazo que use cualquier flujo de supresión futuro. Ningún cambio de código ahora. Tickets: SCRUM-1787 (c.22322, c.22390), SCRUM-1023 (P17), SCRUM-244 (E).

_Lo que ya tenemos:_ SIN RESPUESTA del asesor. Decisión del fundador, pendiente de aval.

### 53 · P20 / 18 · D1 · ampliación: plazo y forma de custodia del PDF congelado, y el PDF de la rectificativa

_Contexto._ El fundador decidió que el PDF de una factura emitida se guarde al emitir y se sirva siempre ése (SCRUM-665, opción A; D1 ya es una confirmación, fila 18). El 23-nov decidió también que la rectificativa R1 tenga su **propio** PDF congelado y que el de la factura rectificada no se toque ni se regenere (SCRUM-665 c.22395, ②).

_La pregunta._ (1) ¿Qué **plazo** de custodia exige la norma para el PDF entregado al cliente (art. 19 ROF remite al de la LGT; ¿o el de 6 años del art. 30 CCom?), y qué **forma**: ¿basta un fichero en un volumen del proveedor de alojamiento, o hace falta copia de seguridad, otra ubicación o un formato concreto (art. 19.2 y 21.1 ROF: «contenido original», «formato original»)? (2) Con YaQu conservando «en nombre y por cuenta» del profesional (art. 19.3 ROF), ¿qué tiene que constar entre ellos? (3) La R1 con su propio PDF y el original intacto, ¿cumple el art. 15 ROF, o la norma pide algo más del documento original?

_Lo que el producto hace hoy._ En `main`, el PDF se **regenera** con el código actual cada vez que falta en disco (`ensureInvoicePdf`, `src/lib/invoicing.ts`, condición `!fs.existsSync(diskPath)`), en `storage/invoices`, que vive en el volumen de Railway **sin copias** (plan Hobby, SCRUM-665 c.22395 ①). El guardado congelado con su huella está en el PR #3201 (`scrum-665e-pdf-persistente`), abierto y sin entrar.

_Lo que depende de la respuesta._ El paso a Railway Pro con copias (decidido «cuando haya empresa y ventas»), y cualquier construcción más sobre la custodia: el fundador decidió que «la custodia legal del PDF (plazo y forma) se decide con el asesor; no se construye nada más hasta entonces» (c.22395 ③). Tickets: SCRUM-665 (c.16647, c.22358, c.22363, c.22395), SCRUM-1087 (P20).

_Lo que ya tenemos:_ SIN RESPUESTA del asesor. Decisión del fundador sobre la R1, pendiente de aval.

### 51 · La R1 por minoración de una factura con criterio de caja aún sin cobrar: ¿en qué periodo va?

_Fila 51 del índice de SCRUM-1264 (c.22168, literal de J5 en SCRUM-1732 c.22167); estaba en Jira y no en este fichero. Texto literal:_ «Con el régimen especial del criterio de caja (LIVA art. 163 terdecies), el profesional expide una factura rectificativa por minoración (art. 80 y 89) de una factura que todavía no ha cobrado, así que su IVA no ha devengado. ¿En qué declaración-liquidación va la minoración: (i) en la del periodo en que se expide la rectificativa (art. 89.Cinco b), aunque la cuota original aún no se haya declarado; o (ii) la rectificativa reduce el importe de la operación, y lo que quede devenga al cobrarse o el 31 de diciembre del año siguiente al de la operación (art. 163 terdecies.Uno y Dos)? ¿Cambia la respuesta si la rectificativa anula la factura entera, o si la factura ya está cobrada en parte?»

_Lo que ya tenemos:_ SIN RESPUESTA (pendiente del asesor). Mientras, O1 («la R1 devenga por su propia fecha»), declarada como lectura sin confirmar (SCRUM-1732 c.22167).
