// public/dashboard/js/parteDetailView.js — SCRUM-652 (T3 fase C) · EL PARTE EN EL MÓVIL.
//
// La pantalla que el técnico rellena en la obra y donde el cliente firma. Cableada al dominio que
// ya existía (`parteTrabajo.ts`, fase B) a través de `/admin/partes`.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// 🔴 AQUÍ NO SE PINTA NI UN IMPORTE, Y NO ES QUE SE OCULTEN: NO LLEGAN.
//
// En el parte real firmado que rellenan hoy, la columna IMPORTE está EN BLANCO. El técnico cierra
// en la obra sin precios y el jefe los pone en la oficina después. Así que el mecanismo no es «no
// los pintes»: es que `/admin/partes` los deja en la fila y **no cruzan el cable**
// (`lineasParaElTecnico` devuelve bloque, unds y descripción, y nada más).
//
// Una pantalla que los recibe y decide no enseñarlos está a un `console.log` de enseñarlos. Ésta
// no puede enseñarlos ni queriendo, porque no los tiene. Es el mismo mecanismo de
// `albaranDetailView.js:490` para la firma en el aparato.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// LO QUE EL PAPEL TIENE Y ESTA PANTALLA **NO** CABLEA HOY, dicho para que no se suponga
//
// El papel lleva Cliente / Calle / Población / Teléfono / CIF. De esos, aquí sólo salen el
// NOMBRE del cliente y la dirección de la OBRA, que son los que la tabla `partes_trabajo` tiene.
// Calle, población, teléfono y CIF viven en la ficha del cliente, y traerlos a una pantalla nueva
// es meter más datos personales en un sitio nuevo: eso se decide, no se arrastra de paso.
(function () {
  'use strict';

  // ═══════════════════════════════════════════════════════════════════════════════════════
  // SCRUM-1124 · Los textos de abajo YA están aprobados (varios con cita a
  // `docs/microcopy/` y su ticket: SCRUM-818, SCRUM-704, SCRUM-703). La constante `M` que los
  // sujetaba dejó de usarse, pero NO se retira: SCRUM-720 fijó que el mecanismo se VACÍA, no se
  // quita, para que el rótulo que alguien añada mañana sin firmar siga naciendo marcado
  // (`tests/scrum720-marcadores-en-lo-pintado.test.mjs`).
  // ═══════════════════════════════════════════════════════════════════════════════════════
  var M = '[PENDIENTE microcopy oficial]';

  var TEXTOS = {
    // APROBADO · SCRUM-1215 comentario 17367
    tituloFirma: 'Firma del cliente',
    // APROBADO por el fundador el 4-sep-2026 (SCRUM-720c,
    // `docs/microcopy/2026-09-04-SCRUM-720-los-diez-que-faltaban.md`). Sólo cuando firma el CLIENTE:
    // el técnico lee `pistaFirmaTecnico` (hasta SCRUM-1229 se le decía también a él, y por eso el
    // censo 1157 la tuvo sin marcar hasta el 7-oct-2026).
    pistaFirma: 'Pide al cliente que firme con el dedo dentro del recuadro.',
    // APROBADO · SCRUM-1215 comentario 18205. La pista cuando quien firma es el TÉCNICO: la de
    // arriba habla del cliente, y desde SCRUM-1229 el técnico firmaba sin ninguna.
    pistaFirmaTecnico: 'Firma con el dedo dentro del recuadro.',
    // SCRUM-1426 · la pregunta antes de firmar ENCIMA de una firma guardada en este móvil. Dos, y
    // no una: la cola guarda la del cliente y la del técnico por separado, y hay que decir cuál se
    // sustituye. Ficha: `docs/microcopy/2026-10-02-SCRUM-1426-parte-firma-guardada.md`.
    yaHayFirmaGuardadaCliente: 'Ya hay una firma del cliente de este parte guardada en este móvil. Si firmas otra vez, la nueva sustituye a la anterior.', // APROBADO · SCRUM-1426 comentario 18232
    yaHayFirmaGuardadaTecnico: 'Ya hay una firma del técnico de este parte guardada en este móvil. Si firmas otra vez, la nueva sustituye a la anterior.', // APROBADO · SCRUM-1426 comentario 18232
    // APROBADO · SCRUM-1215 comentario 17367
    manoObra: 'Mano de obra',
    // APROBADO · SCRUM-1215 comentario 17367
    materiales: 'Materiales',
    // APROBADO por el fundador el 4-sep-2026 (SCRUM-720,
    // `docs/microcopy/2026-09-04-SCRUM-720-rotulos-del-parte.md`). Sólo en un bloque vacío de un parte
    // EDITABLE (borrador), que es donde «todavía» es cierto; cerrado, se lee `sinLineasCerrado`.
    sinLineas: 'Todavía no has apuntado nada.',
    // APROBADO · SCRUM-1215 comentario 17367. Sólo en un bloque vacío que ya NO es editable (el
    // parte está firmado): ahí «todavía» prometía algo que ya no se puede hacer, y «has» lo lee
    // también la oficina. Editable, se queda `sinLineas`.
    sinLineasCerrado: 'No se apuntó nada en este apartado.',
    // SCRUM-1683 · decía «UNDS», y en «Mano de obra» hay horas, viajes y trabajos: «Cant.» es cierto para todo.
    // APROBADO por el orquestador por delegación del fundador el 23-dic-2026 (SCRUM-1656 comentario 23940).
    // Consta en `docs/microcopy/2026-12-23-SCRUM-1683-cantidad-y-firma-del-parte.md`.
    unds: 'Cant.',
    // La segunda cabecera de las líneas. FIRMADA por el fundador el 7-sep-2026 (SCRUM-818): es la
    // palabra del impreso y no estrena vocabulario. Consta en
    // `docs/microcopy/2026-09-07-SCRUM-818-cabecera-de-la-descripcion.md`.
    descripcion: 'Descripción',
    // APROBADO · SCRUM-1215 comentario 17367
    entrada: 'Entrada',
    // APROBADO · SCRUM-1215 comentario 17367
    salida: 'Salida',
    // SCRUM-1746 · el rótulo dice su UNIDAD. La casilla guarda el NÚMERO DE VIAJES (un entero) y no lo
    // decía: en yaqu.app se rellenó «20» creyendo que eran kilómetros, con «Kilómetros» al lado. Solo
    // cambia el rótulo; los tres avisos de más abajo tenían su firma (SCRUM-1491/1492) y SCRUM-1746 no
    // los tocó: pasaron al plural después, con firma propia (SCRUM-1752).
    // APROBADO por el fundador el 17-nov-2026 (SCRUM-1746, en la descripción del ticket). Consta en
    // `docs/microcopy/2026-11-17-SCRUM-1746-desplazamientos-numero-de-viajes.md`.
    desplazamiento: 'Desplazamientos (nº de viajes)',
    // APROBADO · SCRUM-1215 comentario 17367
    kilometros: 'Kilómetros',
    // APROBADO · SCRUM-1215 comentario 17367
    referencia: 'REF',
    // APROBADO · SCRUM-1215 comentario 17367
    obra: 'Dirección de la obra',
    // APROBADO · SCRUM-1215 comentario 17367
    tecnicos: 'Técnicos',
    // APROBADO · SCRUM-1215 comentario 17367
    notas: 'Notas',
    // APROBADO · SCRUM-1215 comentario 17367
    anadirLinea: 'Añadir línea',
    // SCRUM-1722b · sustituye a «Firmar aquí mismo» en el mismo sitio (el botón del recuadro del cliente).
    // El albarán sigue con el suyo: la firma es del parte.
    firmar: 'Firma aquí, cliente', // APROBADO por el fundador el 12-nov-2026 (SCRUM-1722 comentario 21708)
    // SCRUM-1215 (lote 1) · `yaFirmado` RETIRADA: cero consumidores, no se pintaba nunca. Decidido
    // por el orquestador el 28-sep-2026; motivo en `scripts/_censo-convenio-microcopy-declarados.json`.
    // ✅ APROBADO literal por el fundador el 3-sep-2026, sin cambiar una letra. Consta en
    // `docs/microcopy/2026-09-03-SCRUM-704-guardar-lineas-dictadas.md`.
    noSeGuardo: 'No se han podido guardar las líneas — vuelve a intentarlo',
    // SCRUM-307 · dentro del pad, cuando en la ficha queda algo escrito que no ha llegado a YaQu. El pad
    // enseña lo guardado; esto dice que falta algo. No bloquea la firma.
    // Ficha: `docs/microcopy/2026-12-24-SCRUM-307-cambio-sin-guardar-en-el-pad.md`.
    cambioSinGuardarAlFirmar: 'Hay un cambio sin guardar. No va en lo que se firma.', // APROBADO por el orquestador por delegación del fundador, SCRUM-1656 comentario 21978
    // SCRUM-307 · la firma se acaba de hacer, con cobertura, y el servidor la rechaza porque el parte cambió.
    // `firmaRechazada` habla de una firma «que quedó pendiente», y aquí no había ninguna.
    // APROBADO por el orquestador por delegación del fundador, SCRUM-1656 comentario 24901.
    parteCambiadoAlFirmar: 'El parte ha cambiado mientras se firmaba. Revísalo y vuelve a firmar.',
    // SCRUM-2198ae · lo que falta por subir es de la lista: eso SÍ va en lo que se firma. Ficha: docs/microcopy/2026-12-28-SCRUM-2198-firmar-sin-cobertura.md
    listaSinGuardarAlFirmar: 'Hay cosas de la lista sin guardar en YaQu. Van en lo que se firma y subirán con la firma.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25302)
    // SCRUM-1986h · el servidor no emite porque el parte cambió mientras tanto (`parte_cambiado`).
    // APROBADO por el orquestador por delegación del fundador, docs/microcopy/2026-12-27-SCRUM-1986-parte-cambiado-al-emitir.md.
    parteCambiadoAlEmitir: 'El parte acaba de cambiar. Míralo de nuevo antes de continuar.',
    // SCRUM-307 (T3) · arriba de la ficha, cuando lo que se ve es la copia de este móvil y no lo que hay en YaQu.
    // APROBADO por el orquestador por delegación del fundador, SCRUM-1656 comentario 24906.
    esUnaCopia: 'Esto es una copia guardada en este móvil el {fecha} a las {hora}, sin las fotos. Se pondrá al día cuando vuelva la conexión.',
    // Un campo de la cabecera que no se guarda. Calcado de `noSeGuardo`: el mismo fallo, con las
    // mismas palabras. «las líneas» ahí sería falso: lo que no se guardó es una casilla.
    // APROBADO · SCRUM-1302 comentario 18288
    noSeGuardoElCambio: 'No se ha podido guardar el cambio — vuelve a intentarlo',
    // SCRUM-2198w · sin red, y solo si ha quedado en este móvil y se reintenta solo.
    sinConexionSeQuedaAqui: 'Sin conexión. Se queda en este móvil y se guardará solo cuando vuelva.', // APROBADO por el fundador, docs/microcopy/2026-12-27-SCRUM-2198-dos-moviles.md
    // SCRUM-1491 · Desplazamiento rechazado por la ruta con `desplazamientos_invalido`. «Vuelve a
    // intentarlo» ahí manda a repetir algo que no va a entrar nunca. Dice lo que VALE y no lo que
    // falló. Desde SCRUM-1488 el código tiene UNA causa («no es un número entero»): el número
    // enorme y el negativo llevan código y texto propios, más abajo.
    // SCRUM-1492 · también se dice cuando es la CASILLA la que no entiende lo tecleado («1e»): es
    // el mismo error visto por el profesional, cazado en otro sitio. Estirón firmado en c.18633.
    // SCRUM-1752 · «Desplazamientos», como el rótulo de la casilla desde SCRUM-1746. Cambia UNA letra;
    // el verbo sigue en «es», como en `kilometrosEsUnNumero`: nombra la casilla. La firma anterior
    // (SCRUM-1491 comentario 18517) era del literal en singular. Consta en
    // `docs/microcopy/2026-11-17-SCRUM-1752-avisos-desplazamientos-plural.md`.
    // APROBADO · SCRUM-1752 comentario 21987
    desplazamientoEsEntero: 'No se ha guardado. Desplazamientos es un número entero, como 1 o 2 — no el tiempo de viaje',
    // SCRUM-1492 · lo tecleado en Kilómetros que la casilla no entiende como número («1e», «-»,
    // «,»). No se manda nada y se dice lo que VALE. «No se ha podido guardar el cambio» sería
    // falso: nada ha fallado, no se ha intentado.
    // También es lo que se dice si la RUTA rechaza con `kilometros_invalido`: misma causa, cazada
    // en otro sitio. Hoy desde la casilla no se llega a ese código (`badInput` lo para antes): es
    // la red para el día que se llegue. Estirón firmado en c.18706.
    // APROBADO · SCRUM-1492 comentario 18633
    kilometrosEsUnNumero: 'No se ha guardado. Kilómetros es un número, como 12 o 12,5',
    // SCRUM-1492 · los cuatro códigos de rango de la ruta (SCRUM-1488: un código por causa). Caían
    // en el general, y «vuelve a intentarlo» ahí es falso: `-3` no va a entrar nunca. Los dos de
    // «negativo» dicen lo que VALE. Los de «no cabe» no: lo que vale es el tope de la columna, que
    // a un profesional no le dice nada.
    // SCRUM-1752 · los dos de Desplazamientos pasan al plural del rótulo (una letra cada uno); su
    // firma anterior, en singular, era SCRUM-1492 comentario 18706. Los de Kilómetros no cambian.
    // APROBADO · SCRUM-1752 comentario 21987
    desplazamientoEsCeroOMas: 'No se ha guardado. Desplazamientos es 0 o más',
    // APROBADO · SCRUM-1492 comentario 18706
    kilometrosEsCeroOMas: 'No se ha guardado. Kilómetros es 0 o más',
    // APROBADO · SCRUM-1752 comentario 21987
    desplazamientoDemasiadoGrande: 'No se ha guardado. Ese número es demasiado grande para Desplazamientos',
    // APROBADO · SCRUM-1492 comentario 18706
    kilometrosDemasiadoGrande: 'No se ha guardado. Ese número es demasiado grande para Kilómetros',
    // APROBADO · SCRUM-1215 comentario 17367
    noSePudoCargar: 'No se ha podido cargar el parte. Vuelve a intentarlo.',
    // El rótulo del GRUPO de los tres tipos (SCRUM-818). No es texto nuevo: es el literal que el
    // fundador firmó en SCRUM-703 para este mismo vocabulario cerrado en «Trabajo nuevo», así que
    // reutilizarlo no estrena microcopy ni pide firma (regla 30).
    // APROBADO · SCRUM-1215 comentario 17367
    tituloTipo: 'Tipo de intervención',
    // APROBADO · SCRUM-1215 comentario 17367
    tipoReparacion: 'Reparación / asistencia',
    // APROBADO · SCRUM-1215 comentario 17367
    tipoMantenimiento: 'Mantenimiento',
    // APROBADO · SCRUM-1215 comentario 17367
    tipoInstalacion: 'Instalación',
    // SCRUM-1722b · sustituye al título «Dicta lo que has hecho» en el mismo sitio. La pista de debajo
    // no entra en la firma y se queda como está.
    dictado: 'Cuéntalo con tu voz', // APROBADO por el fundador el 12-nov-2026 (SCRUM-1722 comentario 21708)
    // APROBADO · SCRUM-1215 comentario 17367
    pistaDictado: 'Usa el micrófono de tu teclado. Luego lo ordenamos.',
    // APROBADO · SCRUM-1215 comentario 17367
    ordenarDictado: 'Ordenar en líneas',
    // «Ordenar en líneas» cuando la ruta NO contesta (sin red, 5xx, 502). Vive aquí y no en los
    // `avisos` del servidor: es justo el caso en que el servidor no ha dicho nada. No es el de
    // «ninguna línea», que dice que el servicio contestó y por eso no invita a repetir.
    // APROBADO · SCRUM-1302 comentario 18491
    noSePudoOrdenar: 'No se ha podido ordenar el dictado — vuelve a intentarlo o escribe las líneas tú',
    // SCRUM-1856b · la ruta contestó 200 pero avisa `noContesto`: Google se cayó (5xx en todos los
    // modelos). No es «ninguna línea»: repetir en unos segundos SÍ puede funcionar. Aviso suave.
    // APROBADO por delegación del fundador · SCRUM-1656 comentario 22854
    noContesto: 'No se ha podido transcribir ahora. Inténtalo de nuevo en unos segundos.',
    // SCRUM-1266 · el dato que la máquina escribió y el dictado no decía, dicho en SU línea de la tabla.
    // Van seguidos de los datos, separados por coma y espacio. Sólo con el parte editable; nunca en
    // el sello (la marca no entra en `lineasCanonicasParte`).
    // APROBADO · SCRUM-1266 comentario 17498
    noSalioEnLoDictado: 'No salía en lo dictado: ',
    // APROBADO · SCRUM-1266 comentario 17498. Limpia la marca de esa línea y NO toca la descripción.
    esCorrecto: 'Es correcto',
    // APROBADO · SCRUM-1215 comentario 17375. Sustituye a «Añadir estas líneas», que no se aprobó
    // (c.17367): una línea sin cantidad no entra, y «estas» prometía que entraban las que se ven.
    confirmarPropuesta: 'Añadir al parte',
    // APROBADO por el fundador el 4-sep-2026 (SCRUM-720c,
    // `docs/microcopy/2026-09-04-SCRUM-720-los-diez-que-faltaban.md`). Se pinta sólo si la propuesta
    // trae alguna línea sin colocar, y cada una lleva las dos fichas que el rótulo nombra (hasta
    // SCRUM-1230 no había con qué elegir, y por eso el censo 1157 la tuvo sin marcar).
    sinBloque: 'Sin colocar — elige mano de obra o materiales',

    // ── SCRUM-653 · LAS DOS FIRMAS ──────────────────────────────────────────────────────
    // Seis textos y dos fechas de firma, y CADA CLAVE LLEVA LA SUYA EN SU LÍNEA. Constan en
    // `docs/microcopy/2026-09-04-SCRUM-653-las-dos-firmas.md`.
    //
    // SCRUM-1215f · hasta el 9-oct-2026 la firma de este bloque se decía UNA vez, en plural y
    // contando («los cinco textos…»). El censo 1157 reparte una firma contada por POSICIÓN, no por
    // nombre: le daba el quinto hueco a `conLaPrimeraFirmaQuedaFijo`, que es del 28-sep y no de
    // aquel día, y se lo habría dado igual a cualquier clave nueva escrita aquí arriba. Con la
    // marca en la línea, la firma viaja con su clave: una clave nueva nace sin ella y el censo la
    // acusa. Lo ata `tests/scrum1215f-la-firma-no-se-reparte-por-posicion.test.mjs`.
    //
    // Etiquetas de estado SIN punto final; frases CON punto. Es deliberado, no un descuido.
    firmarTecnico: 'Firma del técnico', // APROBADO por el fundador el 4-sep-2026 (SCRUM-653)
    // SCRUM-1722b · el BOTÓN del recuadro del técnico dice ahora esto, en el sitio de «Firma del técnico».
    // `firmarTecnico` se queda: sigue siendo el título del pad de firma, que la firma no toca.
    firmarAquiTecnico: 'Firma aquí, técnico', // APROBADO por el fundador el 12-nov-2026 (SCRUM-1722 comentario 21708)
    yaFirmoElCliente: 'Firmado por el cliente', // APROBADO por el fundador el 4-sep-2026 (SCRUM-653)
    yaFirmoElTecnico: 'Firmado por el técnico', // APROBADO por el fundador el 4-sep-2026 (SCRUM-653)
    // ── SCRUM-1952 · LA FIRMA SE VE: el trazo, en calidad de qué y cuándo, bajo «Firmado por…» ────────
    // Consta en `docs/microcopy/2026-12-04-SCRUM-1952-firma-y-pdf-del-parte.md`. El PDF lleva el mismo.
    firmadoElALas: 'Firmado el {fecha} a las {hora}', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23199, uso nº53 · R1)
    // El rótulo del bloque de firma del PDF del albarán (`ALBARAN_ROTULOS.pdfEnCalidadDe`, asesor 5-ago-2026):
    // aquí estrena sitio, no palabra. Con su espacio final: el dato va detrás.
    enCalidadDe: 'En calidad de: ', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23199, uso nº53 · reuso)
    // La palabra del albarán y del presupuesto para lo mismo (`albaranDetailView.js`, `quoteActionsRegistry.js`):
    // aquí estrena sitio, no palabra. Sólo con el parte firmado: en borrador el servidor da 409.
    enviarPorWhatsApp: 'Enviar por WhatsApp', // APROBADO por el orquestador por delegación del fundador el 23-dic-2026 (SCRUM-1656 comentario 21978 · SCRUM-1688)
    enviadoPorWhatsApp: 'Enviado por WhatsApp el {fecha} a las {hora}', // APROBADO por el orquestador por delegación del fundador el 23-dic-2026 (SCRUM-1656 comentario 21978 · SCRUM-1688)
    envioSinConfirmar: 'Este envío todavía no está confirmado. Espera unos minutos y vuelve a mirar.', // el del servidor para este mismo envío (parteWhatsApp.service.ts) · APROBADO por el orquestador por delegación del fundador el 23-dic-2026 (SCRUM-1656 comentario 21978 · SCRUM-1688)
    sinWhatsApp: 'Este cliente no tiene WhatsApp guardado.', // el del albarán (SCRUM-47) · APROBADO su reuso, el mismo día (SCRUM-1688)
    descargarPdf: 'Descargar PDF', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23199, uso nº53 · reuso)
    // 🔴 DOS CLAVES Y NO UNA. «Falta una firma para cerrar el parte» **no decía cuál**, y el
    // técnico está de pie en un cuarto técnico con el móvil en la mano: un aviso que no nombra lo
    // que falta le obliga a adivinar. El control negativo de SCRUM-653 exige que se diga cuál.
    //
    // SCRUM-653 (28-sep) · SIN «para cerrar el parte». Lo firmado ese día, por delegación del
    // fundador, es SCRUM-653 comentario 17354 (opción B). La coletilla era FALSA: la PRIMERA firma,
    // sea cual sea, pone el parte en `firmado` (`partes.routes.ts`, rutas `/firmar` y
    // `/firmar-tecnico`), así que con una basta y la segunda ya no cierra nada.
    faltaLaFirmaDelCliente: 'Falta la firma del cliente.', // APROBADO por delegación del fundador · SCRUM-653 comentario 17354
    faltaLaFirmaDelTecnico: 'Falta la firma del técnico.', // APROBADO por delegación del fundador · SCRUM-653 comentario 17354
    // Misma firma (c.17354). Solo mientras no ha firmado NADIE: después ya no avisa, es un hecho.
    // Cierto porque `puedeEditarContenido` solo abre en `borrador` (`parteTrabajo.ts`), y el PATCH
    // y el dictado lo aplican. No habla de precios a propósito: siguen abiertos hasta facturar.
    conLaPrimeraFirmaQuedaFijo: 'Con la primera firma, lo apuntado queda fijo.', // APROBADO por delegación del fundador · SCRUM-653 comentario 17354
    // SCRUM-1676 · el parte VACÍO: firmar deja de ser la acción principal y se dice qué va antes. Ocupa
    // el sitio de «queda fijo» (dice lo mismo y además qué hacer), solo mientras no hay ni una línea.
    // Tanda de PILOTO-1 (SCRUM-1656 c.21405, entrada 7); la rectificación c.21411 no toca las 1-23.
    // Consta en `docs/microcopy/2026-11-10-SCRUM-1676-apunta-primero.md`.
    apuntaPrimero: 'Apunta primero lo que has hecho: al firmar ya no se puede cambiar.', // APROBADO por el fundador el 10-nov-2026 · SCRUM-1656 comentario 21408

    // SCRUM-890 · por qué no se firma un parte vacío y qué hacer. FIRMADO el 16-sep-2026 por
    // delegación del fundador (SCRUM-890, comentario 15623). Consta en
    // `docs/microcopy/2026-09-16-SCRUM-890-parte-vacio-no-se-firma.md`.
    parteVacioNoSeFirma: 'Este parte está vacío y no se puede firmar. Apunta lo que has hecho y vuelve a intentarlo.',
    // SCRUM-890 (PR 2) · una firma que se quedó en la cola y el servidor rechazó al vaciarla, con un
    // código distinto de `parte_vacio`. APROBADO por el orquestador por delegación del fundador,
    // SCRUM-890 comentario 15665 (17-sep-2026). Consta en
    // `docs/microcopy/2026-09-17-SCRUM-890-firma-rechazada.md`. (Hasta SCRUM-1215 este comentario
    // decía «PROPUESTA, PENDIENTE DE FIRMA», y el censo 1157 lo contaba como sin firmar.)
    firmaRechazada: 'La firma que quedó pendiente no se ha podido registrar. Vuelve a firmar el parte.',

    // ── SCRUM-1175 (916a, PR-A) · HORAS Y DESPLAZAMIENTO ────────────────────────────────
    // FIRMADOS por delegación del fundador el 27-sep-2026, SCRUM-916 comentario 17251.
    // (La guía de las horas que había aquí se quitó en SCRUM-1683: describía el control, no qué hacer.)
    // ⛔ «horas» al lado de Desplazamiento NO se pinta aunque esté firmado: `desplazamientos` es un
    // ENTERO (`schema.prisma`, y el PATCH responde «Los desplazamientos son un número entero»), o
    // sea un recuento y no una duración. Llamarlo horas afirmaría algo que el dato no es.
    horasTitulo: 'Horas y desplazamiento',
    ahora: 'Ahora',
    tiempoEnLaObra: 'Tiempo en la obra',
    revisaLasHoras: 'Revisa las horas',
    salidaAntesQueEntrada: 'La salida es antes que la entrada',
    km: 'km',

    // SCRUM-1175 (916a, PR-B) · el título del paso de las firmas. FIRMADO por delegación del
    // fundador el 27-sep-2026, SCRUM-916 comentario 17251.
    // ⛔ Su guía propuesta, «Sin las dos firmas el parte no se cierra.», NO se pinta: con UNA firma
    // el parte ya pasa a `firmado` (`partes.routes.ts`, rutas `firmar` y `firmar-tecnico`). Espera
    // decisión del fundador (SCRUM-1175, comentario 17253).
    firmasTitulo: 'Firmas',

    // ── SCRUM-1175 (916a, PR-C) · LOS DATOS DEL PARTE, PLEGADOS ─────────────────────────
    // FIRMADOS por delegación del fundador el 27-sep-2026, SCRUM-916 comentario 17251, y cada
    // uno COMPROBADO contra el código antes de pintarlo. Cuatro de los firmados ahí NO se pintan
    // porque no se cumplen, y los sustituyen cuatro que el orquestador firmó después en SCRUM-916,
    // comentario 17273 (27-sep-2026), que registra también su retirada:
    //   ⛔ «La del trabajo, si no pones otra» y «Los del trabajo»: con la obra vacía NADA usa la
    //      dirección del trabajo — ni al crear el parte ni en lo que se sella y firma el cliente
    //      (`partes.routes.ts`, `obra: parte.obra ?? null`).
    //   ⛔ «Solo tú» y «Quién más ha estado en la obra»: Técnicos se prellena con TODOS los
    //      asignados del trabajo, quien lo rellena incluido (SCRUM-818); vacío es «sin trabajo o
    //      sin asignados», y «tú» sería el jefe si lo mira desde la oficina.
    datosTitulo: 'Datos del parte',
    obraYReferencia: 'Obra y referencia',
    pistaObra: 'Dónde se ha hecho el trabajo',
    pistaReferencia: 'Tu referencia interna, si usas alguna',
    sinObraNiReferencia: 'Sin dirección ni referencia',
    sinElegir: 'Sin elegir',
    sinTecnicos: 'Sin técnicos',
    pistaTecnicos: 'Quién ha estado en la obra',
    sinNotas: 'Sin notas',
    // SCRUM-1698 (T5 de SCRUM-1686) · N3, FIRMADO por el fundador en la tanda N1-N13, SCRUM-1686
    // comentario 21470: parte FIRMADO, campo de horas o de desplazamiento que se quedó vacío. Sustituye
    // a «—», que no distinguía «no se apuntó» de «cero». Sólo en `pintarHoras` (alcance de la firma).
    sinApuntar: 'Sin apuntar',
    pistaNotas: 'Lo que haya que dejar dicho.',

    // ── SCRUM-1677 · LA SALIDA DEL PARTE HACIA SU TRABAJO ─────────────────────────────────
    // Tanda de PILOTO-1 (SCRUM-1656 c.21405, entradas 5 y 6); la rectificación c.21411 no toca las
    // 1-23. Consta en `docs/microcopy/2026-11-10-SCRUM-1677-salida-al-trabajo.md`.
    trabajoDelCliente: '← Trabajo: {cliente}', // APROBADO por el fundador el 10-nov-2026 · SCRUM-1656 comentario 21408
    volverAlTrabajo: 'Volver al trabajo', // APROBADO por el fundador el 10-nov-2026 · SCRUM-1656 comentario 21408
    // SCRUM-1695 · N5 de la tanda N1-N13 (SCRUM-1686 c.21470). Lo pinta también «Partes por valorar».
    hacerAlbaran: 'Hacer albarán con este parte', // N5 · APROBADO por el fundador el 11-nov-2026 (SCRUM-1686 comentario 21471)
    // ── SCRUM-1662 (d) · LA TAREA DEL TRABAJO, EN LA HOJA DEL PARTE ───────────────────────
    // El MISMO rótulo que el alta y la ficha del trabajo (`ROTULO_TAREA`, `jobTrabajoPlegable.js`).
    // Consta en `docs/microcopy/2026-11-11-SCRUM-1662-que-hay-que-hacer-en-el-parte.md`.
    // APROBADO por el fundador · SCRUM-1662 comentario 21548 (rótulo) y comentario 21956 (vale dentro del parte)
    queHayQueHacer: 'Qué hay que hacer',
    // SCRUM-1940 · la marca pequeña sobre la tarea HEREDADA del trabajo, para distinguirla de los puntos
    // propios del parte (que van debajo, en lista, sin marca). Consta en
    // `docs/microcopy/2026-12-04-SCRUM-1940-del-trabajo.md`.
    delTrabajo: 'Del trabajo', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23192, firma nº50)
    // FIRMADO: N4 de la tanda N1-N13 de SCRUM-1686 (c.21471) · cabecera del parte, con varios en el
    // trabajo. Cómo se cuenta: M2 del máster (073c67ade). SCRUM-1697.
    visitaDeLas: 'Visita {n} de {m}',
    // ── SCRUM-1822 (tramo ⓐ) · «EDITAR», ARRIBA, EN EL BORRADOR ───────────────────────────
    // La palabra es la de la ficha del cliente (`customerDetailView.js`, SCRUM-1145 comentario 20598):
    // aquí estrena SITIO, no palabra. Sólo con el parte editable. Consta en
    // `docs/microcopy/2026-11-25-SCRUM-1822-candado-explicado.md`.
    editar: 'Editar', // APROBADO por delegación del fundador · SCRUM-1656 comentario 22758

    // ── SCRUM-1939 · EL TIEMPO DEL PARTE («Empezar a trabajar» ⇄ «Parar», y el tiempo a mano) ──────
    // Los 15 del lienzo §4 de DISEÑO-1939-FICHAJE-PARTE.md, firmados POR HUELLA (sha256 4f575963…) con
    // UNA corrección del firmante (`tramoFinAntesQueInicio`: «inicio», no «empiece»). Consta en
    // `docs/microcopy/2026-12-04-SCRUM-1939-tiempo-del-parte.md`. ⛔ Nada de «fichar» en lo que se ve: es
    // el tiempo DEL PARTE para valorar el trabajo, no un control horario.
    tramoEmpezar: 'Empezar a trabajar', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23182)
    tramoSeguir: 'Seguir trabajando', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23182)
    tramoParar: 'Parar', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23182)
    tramoDesde: 'Trabajando desde las {hora}', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23182)
    tramoCorriendo: 'corriendo', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23182)
    tramosHoy: 'Hoy', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23182)
    tramosTotal: 'Total', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23182)
    tramoAMano: 'a mano', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23182)
    anadirAMano: 'Añadir tiempo a mano', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23182)
    aManoRango: 'De una hora a otra', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23182)
    aManoRato: 'Un rato', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23182)
    aManoAnadir: 'Añadir', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23182)
    tramoQuitar: 'Quitar', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23182)
    // SCRUM-2198ad · solo salen con los mantenimientos encendidos (docs/microcopy/2026-12-28-SCRUM-2198-tiempo-de-otro-dia.md).
    aManoDia: 'Día', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25287)
    aManoDiaNoVale: 'Solo puedes apuntar tiempo de hoy o de los siete días de antes.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25287)
    aManoHoraNoVale: 'Esa hora no existe ese día, por el cambio de hora. Pon otra.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25287)
    cambiadoMientrasEscribias: 'Esto ha cambiado en YaQu mientras lo escribías. Mira lo que hay y elige.', // APROBADO por el orquestador por delegación del fundador el 27-dic-2026 (SCRUM-2198 comentario 25174)
    firmadoSinGuardarEsto: 'El parte ya está firmado. Esto que escribiste no se ha guardado.', // APROBADO por el orquestador por delegación del fundador el 27-dic-2026 (SCRUM-2198 comentario 25174)
    pararAntesDeFirmar: 'Para el tiempo antes de firmar', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23182)
    // SCRUM-307 (T4) · bajo el botón, cuando se ha parado y aún no ha llegado a YaQu.
    // APROBADO por el orquestador por delegación del fundador, SCRUM-1656 comentario 24923.
    paradoSinSubir: 'Parado a las {hora}. Se subirá cuando vuelva la conexión.',
    tramoFinAntesQueInicio: 'El fin es antes que el inicio', // APROBADO por el orquestador por delegación del fundador el 4-dic-2026 (SCRUM-1656 comentario 23182, con la corrección del firmante)
  };

  // El vocabulario CERRADO del dominio (`parteTrabajo.ts`). No se inventa aquí ni se amplía:
  // si algún día nace un tercer bloque o un cuarto tipo, nace allí y esto lo lee.
  var BLOQUES = ['mano_obra', 'materiales'];
  var TIPOS = ['reparacion_asistencia', 'mantenimiento', 'instalacion'];
  var ETIQUETA_BLOQUE = { mano_obra: TEXTOS.manoObra, materiales: TEXTOS.materiales };
  var ETIQUETA_TIPO = {
    reparacion_asistencia: TEXTOS.tipoReparacion,
    mantenimiento: TEXTOS.tipoMantenimiento,
    instalacion: TEXTOS.tipoInstalacion,
  };

  function esc(v) {
    return String(v === null || v === undefined ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /**
   * 🔴 EL SUELO DE ESTA PANTALLA: si el parte no trae `lineas`, NO se pinta «sin líneas».
   *
   * «No hay líneas» y «no supe leerlas» son la misma pantalla y significan lo contrario. La
   * segunda le diría al técnico que su parte está vacío cuando lo que pasa es que la respuesta
   * vino rota, y firmaría un documento que no dice lo que él hizo.
   */
  function lineasOCeguera(parte) {
    if (!parte || !Array.isArray(parte.lineas)) return null;
    return parte.lineas;
  }
  /**
   * ¿El parte no dice nada de lo que se hizo? La pregunta del servidor (`puedeFirmarse`): sin líneas y, si lleva
   * lista de comprobación, sin ningún punto contestado (SCRUM-2198).
   */
  function parteVacio(parte) {
    var lineas = lineasOCeguera(parte);
    return (!lineas || lineas.length === 0) && !(window.parteLista && window.parteLista.algoContestado(parte));
  }

  /** Una fila del bloque. DOS columnas: unidades y descripción. No hay una tercera. */
  /**
   * SCRUM-889 · Una línea guardada, tal y como se devuelve al servidor: con su `id`. El `PATCH`
   * reemplaza la lista entera y casa los precios de la oficina POR ESE ID; sin él casaría por
   * posición, y quitar una línea le movería el precio a la de detrás. Ni un importe: no los hay.
   */
  function lineaQueSeGuarda(l) {
    var linea = { id: l.id, bloque: l.bloque, unds: l.unds, descripcion: l.descripcion };
    // SCRUM-1266 · la marca del dato inventado vuelve con su línea; el servidor deja de ella sólo lo
    // que siga escrito en la descripción.
    if (Array.isArray(l.datosNoRespaldados) && l.datosNoRespaldados.length) {
      linea.datosNoRespaldados = l.datosNoRespaldados;
    }
    return linea;
  }

  /**
   * 🔴 SCRUM-1266 · LOS GUARDADOS DE LAS LÍNEAS DE UN PARTE, UNO DETRÁS DE OTRO.
   *
   * Cada `PATCH` de líneas manda la lista ENTERA. El `blur` de una casilla y el clic que lo provoca
   * («×», «Añadir línea», «Añadir al parte», «Es correcto») salen a la vez: si el segundo arma su
   * lista antes de que vuelva el primero, lleva la descripción VIEJA y deshace lo que el técnico
   * acababa de corregir. Aquí cada uno espera al anterior y arma su lista cuando le toca.
   */
  var COLAS_DEL_PARTE = typeof WeakMap === 'function' ? new WeakMap() : null;
  function enOrdenDelParte(parte, fn) {
    var previa = (COLAS_DEL_PARTE && parte && COLAS_DEL_PARTE.get(parte)) || Promise.resolve();
    var turno = previa.then(fn);
    if (COLAS_DEL_PARTE && parte) COLAS_DEL_PARTE.set(parte, turno.then(null, function () {}));
    return apuntarGuardado(parte, turno);
  }

  /**
   * SCRUM-307 (T1) · LO QUE SE ESTÁ GUARDANDO DE ESTE PARTE. Tocar «Firmar» justo después de escribir
   * lanza el guardado y el clic a la vez: sin esperar, el pad enseñaba lo de antes de guardar.
   */
  var GUARDANDOSE = typeof WeakMap === 'function' ? new WeakMap() : null;
  function apuntarGuardado(parte, promesa) {
    if (!GUARDANDOSE || !parte) return promesa;
    var vivos = GUARDANDOSE.get(parte) || [];
    var este = promesa.then(null, function () {}).then(function () {
      vivos.splice(vivos.indexOf(este), 1);
    });
    vivos.push(este);
    GUARDANDOSE.set(parte, vivos);
    apuntarLoQueSube(este); // SCRUM-2198t · «Salir» también lo espera, aunque aún no haya llegado a viajar
    return promesa;
  }
  // ── SCRUM-2198t · LO QUE SE PERDERÍA AL CERRAR SESIÓN ───────────────────────────────────────────
  // «Salir» vacía el móvil a propósito (SCRUM-455). Antes pregunta, y qué hay sin subir de un parte lo sabe esta ficha.
  var SUBIENDO = 0;
  var SE_QUEDARON_FUERA = 0; // lo que al fallar no queda en ningún sitio: una foto, un tiempo, un dato que YaQu rechaza
  var ESPERA_AL_SALIR_MS = 4000;
  /** SCRUM-2198aa · lo que «Firma aquí» espera a saber si el tiempo corre en YaQu. Pasado esto decide lo que hay en el móvil: firmar no se queda esperando a la red. */
  var ESPERA_ANTES_DE_FIRMAR_MS = 3000;

  function apuntarLoQueSube(promesa, seQuedaFuera) {
    SUBIENDO += 1;
    promesa.then(function () { SUBIENDO -= 1; }, function (e) {
      SUBIENDO -= 1;
      if (!seQuedaFuera || seQuedaFuera(e)) SE_QUEDARON_FUERA += 1;
    });
    return promesa;
  }
  /** «Parar» se guarda en el móvil antes de mandarse (SCRUM-307) y el cierre ya pregunta por él: aquí solo cuenta si no se pudo guardar. */
  var PARANDO = 0;
  var PAROS_FALLIDOS = 0;
  function apuntarElParo(promesa) {
    PARANDO += 1;
    promesa.then(function () { PARANDO -= 1; }, function () { PARANDO -= 1; PAROS_FALLIDOS += 1; });
    return promesa;
  }
  async function hayParosGuardados() {
    try { return (await window.leerParosPendientes()).paros.length > 0; } catch (_e) { return false; }
  }
  /** El mismo `pedir`, apuntando lo que escribe en el parte. Enviarlo, facturarlo o firmarlo no: no es algo que falte por subir, y la firma tiene su cola. */
  function apuntandoLoQueSube(pedir) {
    return function (ruta, op) {
      var r = pedir.apply(null, arguments);
      var que = op && op.method && op.method !== 'GET' && /^\/admin\/partes\/\d+(\/(?:fotos|tramos)(?:\/.*)?)?$/.exec(ruta);
      if (!que || !r || typeof r.then !== 'function') return r;
      if (que[1] === '/tramos/parar') return apuntarElParo(r);
      return apuntarLoQueSube(r, function (e) {
        return !!que[1] || (!!e && e.status === 400);
      });
    };
  }
  /** ¿Hay en este móvil alguna copia de `prefijo` sin caducar en la que `hayAlgo`? Solo mira: ni borra ni cambia nada. */
  function guardadoEnEsteMovil(prefijo, hayAlgo) {
    try {
      for (var i = 0; i < window.localStorage.length; i++) {
        var clave = window.localStorage.key(i);
        if (String(clave).indexOf(prefijo) !== 0) continue;
        try {
          var g = JSON.parse(window.localStorage.getItem(clave) || 'null');
          if (g && hayAlgo(g) && Date.now() - Number(g.guardadoEn) < VIDA_DEL_BORRADOR_MS) return true;
        } catch (_e) { /* no se entiende: esa copia tampoco se podría recuperar */ }
      }
    } catch (_e) { /* sin almacén no hay nada guardado */ }
    return false;
  }
  function quedaAlgoSinSubir() {
    var cuenta = cuentaDeAhora();
    // SCRUM-2198z · de un parte ya firmado no: no va a subir nunca, y ya se ha dicho al abrirlo.
    return Object.keys(LO_ESCRITO).some(function (k) { return k.indexOf(cuenta + ':') === 0 && hayAlgoEscrito(LO_ESCRITO[k]) && !LO_ESCRITO[k].yaNoSube; }) ||
      guardadoEnEsteMovil('yaqu_parte_escrito_', function (g) { if (g.yaNoSube === true) return false; return cuenta === g.cuenta && hayAlgoEscrito(loQueEncaja(g)); }) ||
      guardadoEnEsteMovil('yaqu_parte_dictado_', function (b) { if (esDeOtraCuenta(b)) return false; return !!String(b.texto || '').trim() || !!b.respuesta; }) ||
      !!(window.parteLista && window.parteLista.quedaSinSubir && window.parteLista.quedaSinSubir());
  }
  /**
   * ¿Se pierde algo de un parte si se cierra sesión ahora? Con red espera un momento a lo que está subiendo: preguntar por algo que
   * se arregla solo es ruido. Lo que siga subiendo al acabar la espera, y lo que haya fallado mientras, cuenta. Sin nada, no espera.
   */
  async function hayCosasDelParteSinSubir() {
    var fuera = SE_QUEDARON_FUERA;
    var paros = PAROS_FALLIDOS;
    var suelto = PARANDO > 0 && !(await hayParosGuardados());
    var subiendo = function () { return SUBIENDO > 0 || (suelto && PARANDO > 0); };
    var hasta = Date.now() + ESPERA_AL_SALIR_MS;
    while (subiendo() && navigator.onLine !== false && Date.now() < hasta) {
      await new Promise(function (r) { setTimeout(r, 50); });
    }
    return subiendo() || SE_QUEDARON_FUERA > fuera || (suelto && PAROS_FALLIDOS > paros) || quedaAlgoSinSubir();
  }
  /**
   * SCRUM-307 (T2) · LA HUELLA DE LO QUE ESTA PANTALLA ENSEÑA. La calcula el servidor y viaja con la
   * firma; aquí no se calcula nada. Tras un guardado se estrena la nueva SÓLO si partía de la nuestra:
   * si no, alguien más ha tocado el parte y hay que releerlo antes de abrir el pad.
   */
  function apuntarHuella(parte, r) {
    alDiaLaCopia(parte, r);
    if (!r || typeof r.huella !== 'string' || typeof parte.huella !== 'string') return;
    if (r.huellaDeAntes === parte.huella) parte.huella = r.huella;
    else parte.hayQueReleer = true;
  }
  // ═══════════════════════════════════════════════════════════════════════════════════
  // SCRUM-307 (T3) · LA COPIA DEL PARTE EN ESTE MÓVIL. Dónde vive, qué se guarda y de quién es: en
  // `almacenLocal.js`. Guardarla no puede estorbar: nadie espera por ella y, si falla, no hay copia.
  // ═══════════════════════════════════════════════════════════════════════════════════
  // ═══════════════════════════════════════════════════════════════════════════════════
  // SCRUM-2198r · LO ESCRITO QUE AÚN NO HA SUBIDO. Sin cobertura, salir del parte se lo llevaba: los nueve
  // campos, las líneas y el punto de «Qué hay que hacer». Se copia al móvil al escribirlo y se quita cuando
  // YaQu lo confirma, como lo contestado en la lista (`parteLista.js`): misma vida, y se borra al cerrar sesión.
  //
  // Cada cosa lleva `antes`, lo que había en YaQu al escribirla. Lo que se quedó atrás NO sube si allí hay otra
  // cosa: se enseñan las dos y elige la persona. En un parte que ya no se puede tocar no sube nunca: se enseña.
  // ═══════════════════════════════════════════════════════════════════════════════════
  var LO_ESCRITO = {};
  /** Lo último que dejó o leyó ESTA pestaña. Lo demás que haya en el móvil es de otra, y no se borra. */
  var LO_MIO = {};
  /** SCRUM-2198aa · y lo último dictado que dejó o leyó. */
  var LO_DICTADO = {};
  function nadaEscrito() { return { campos: {}, corregidas: {}, nuevas: [], sabidas: [], punto: '', lineasTarde: false, sueltos: null, tiempos: {} }; }
  function hayAlgoEscrito(e) {
    return Object.keys(e.campos).length > 0 || Object.keys(e.corregidas).length > 0 || e.nuevas.length > 0 || !!e.punto || !!e.sueltos || Object.keys(e.tiempos).length > 0;
  }
  /** SCRUM-2198z · lo tecleado en estas casillas a medias vale otra cosa («1» de «12»): si la app se cierra ahí, no sube solo. */
  var SUBE_AL_SALIR_DE_ELLA = ['entrada', 'salida', 'desplazamientos', 'kilometros'];
  /** Lo que este móvil mandó sin saber si llegó. Si es lo que hay en YaQu, no lo ha cambiado nadie. */
  function apuntarMandado(c, v) { c.mandados = (c.mandados || []).filter(function (x) { return JSON.stringify(x) !== JSON.stringify(v); }).concat([v]).slice(-5); }
  function eraDeAqui(c, esIgual) { return [c.antes].concat(c.mandados || []).some(esIgual); }
  function cuentaDeAhora() { return typeof window.cuentaDeEsteMovil === 'function' ? window.cuentaDeEsteMovil() : null; }
  /** Lo que hay en el móvil puede venir de otra versión o a medias: lo que no tiene la forma de aquí se descarta, y no se manda. */
  function loQueEncaja(g) {
    var e = nadaEscrito();
    var esObjeto = function (x) { return !!x && typeof x === 'object' && !Array.isArray(x); };
    var esDato = function (v) { return v === null || typeof v === 'string' || typeof v === 'number'; };
    var deLinea = function (x) { return esObjeto(x) && esDato(x.unds) && (x.descripcion === null || typeof x.descripcion === 'string'); };
    var campos = esObjeto(g.campos) ? g.campos : {};
    Object.keys(ROTULO_DEL_CAMPO).forEach(function (n) {
      var c = campos[n];
      var esSuDato = function (v) { return esDato(v) || (n === 'tecnicos' && Array.isArray(v) && v.every(function (x) { return typeof x === 'string'; })); };
      if (!esObjeto(c) || c.valor === null || !esSuDato(c.valor) || !esSuDato(c.antes) || (n === 'tipo' && TIPOS.indexOf(c.valor) === -1)) return;
      e.campos[n] = { valor: c.valor, antes: c.antes, tarde: true };
      if (c.choque === true) e.campos[n].choque = true;
      if (c.aMedias === true && SUBE_AL_SALIR_DE_ELLA.indexOf(n) !== -1) e.campos[n].aMedias = true;
      if (Array.isArray(c.mandados)) e.campos[n].mandados = c.mandados.filter(esSuDato);
    });
    var corregidas = esObjeto(g.corregidas) ? g.corregidas : {};
    Object.keys(corregidas).forEach(function (id) {
      var c = corregidas[id];
      if (!deLinea(c) || !deLinea(c.antes) || BLOQUES.indexOf(c.bloque) === -1) return;
      e.corregidas[id] = { bloque: c.bloque, unds: c.unds, descripcion: c.descripcion || '', antes: c.antes };
      if (c.choque === true) e.corregidas[id].choque = true;
      if (c.aMedias === true) e.corregidas[id].aMedias = true;
      if (Array.isArray(c.mandados)) e.corregidas[id].mandados = c.mandados.filter(deLinea);
    });
    e.nuevas = (Array.isArray(g.nuevas) ? g.nuevas : []).filter(function (f) {
      return esObjeto(f) && BLOQUES.indexOf(f.bloque) !== -1 && typeof f.unds === 'string' && typeof f.desc === 'string';
    }).map(function (f) { return { bloque: f.bloque, unds: f.unds, desc: f.desc, dudosa: f.dudosa === true, aMedias: f.aMedias === true }; });
    e.sabidas = (Array.isArray(g.sabidas) ? g.sabidas : []).filter(function (x) { return typeof x === 'string'; });
    if (typeof g.punto === 'string') e.punto = g.punto;
    var tiempos = esObjeto(g.tiempos) ? g.tiempos : {}; // SCRUM-1762cd · una copia de antes no los trae
    Object.keys(tiempos).forEach(function (id) {
      var t = tiempos[id];
      if (!/^\d+$/.test(id) || !esObjeto(t)) return;
      if (Number.isInteger(t.minutos) && t.minutos > 0) e.tiempos[id] = { minutos: t.minutos };
      else if (/^\d\d:\d\d$/.test(t.de) && /^\d\d:\d\d$/.test(t.a)) e.tiempos[id] = { de: t.de, a: t.a };
    });
    if (g.yaNoSube === true) e.yaNoSube = true;
    if (esObjeto(g.sueltos)) e.sueltos = { dictado: esObjeto(g.sueltos.dictado) ? g.sueltos.dictado : null, punto: typeof g.sueltos.punto === 'string' ? g.sueltos.punto : '' };
    e.lineasTarde = e.nuevas.length > 0 || Object.keys(e.corregidas).length > 0;
    return e;
  }
  /** Lo que quedó de esta cuenta y no ha caducado, o `null`. */
  function leerLoEscrito(n, cuenta) {
    if (n === null || cuenta === null) return null;
    try {
      var g = JSON.parse(window.localStorage.getItem(`yaqu_parte_escrito_${n}`) || 'null');
      if (g && g.cuenta === cuenta && Number(g.guardadoEn) > Date.now() - VIDA_DEL_BORRADOR_MS) return loQueEncaja(g);
      if (g) window.localStorage.removeItem(`yaqu_parte_escrito_${n}`);
    } catch (_e) { /* sin almacén, o no se entiende: no hay nada que recuperar */ }
    return null;
  }
  /** Uno por parte y cuenta, y el mismo aunque se vuelva a abrir: un guardado puede acabar después de salir. */
  function loEscritoEn(parteId) {
    var n = idDelBorrador(parteId);
    var cuenta = cuentaDeAhora();
    var clave = cuenta + ':' + parteId;
    if (LO_ESCRITO[clave]) return LO_ESCRITO[clave];
    var e = leerLoEscrito(n, cuenta);
    if (e) LO_MIO[clave] = JSON.stringify(e);
    else e = nadaEscrito();
    LO_ESCRITO[clave] = e;
    return e;
  }
  function conLoDeOtraPestana(e, mio, hay) {
    if (!hay) return e;
    var todo = Object.assign({}, e, { campos: Object.assign({}, e.campos), corregidas: Object.assign({}, e.corregidas), tiempos: Object.assign({}, e.tiempos) });
    ['campos', 'corregidas', 'tiempos'].forEach(function (que) {
      Object.keys(hay[que]).forEach(function (k) { if (!mio[que][k] && !e[que][k]) todo[que][k] = hay[que][k]; });
    });
    var mias = mio.nuevas.concat(e.nuevas).map(function (f) { return JSON.stringify([f.bloque, f.unds, f.desc]); });
    todo.nuevas = e.nuevas.concat(hay.nuevas.filter(function (f) { return mias.indexOf(JSON.stringify([f.bloque, f.unds, f.desc])) === -1; }));
    if (!e.punto && hay.punto !== mio.punto) todo.punto = hay.punto;
    if (!e.sueltos && !mio.sueltos) todo.sueltos = hay.sueltos;
    return todo;
  }
  /** `false` si no ha quedado en el móvil. */
  function copiarLoEscrito(parteId, e) {
    var n = idDelBorrador(parteId);
    var cuenta = cuentaDeAhora();
    if (n === null || cuenta === null || (typeof window.sesionCerradaEnEsteMovil === 'function' && window.sesionCerradaEnEsteMovil())) return false;
    try {
      var clave = cuenta + ':' + parteId;
      var mio = JSON.parse(LO_MIO[clave] || 'null') || nadaEscrito();
      var loDeAhora = JSON.stringify(e);
      e = conLoDeOtraPestana(e, mio, leerLoEscrito(n, cuenta));
      if (!hayAlgoEscrito(e)) { window.localStorage.removeItem(`yaqu_parte_escrito_${n}`); LO_MIO[clave] = loDeAhora; return true; }
      window.localStorage.setItem(`yaqu_parte_escrito_${n}`, JSON.stringify(Object.assign({ cuenta: cuenta, guardadoEn: Date.now() }, e)));
      LO_MIO[clave] = loDeAhora; // solo lo que ha quedado: si no cabe, no es que lo haya quitado otra pestaña
      return true;
    } catch (_e) { return false; }
  }
  /** El mismo dato, venga del servidor o de una casilla: vacío es vacío, y en una cantidad «2,0» es 2. La referencia «0012» no es «12». */
  function mismoDato(a, b, esCantidad) {
    var x = Array.isArray(a) ? a.join(', ') : String(a === null || a === undefined ? '' : a).trim();
    var y = Array.isArray(b) ? b.join(', ') : String(b === null || b === undefined ? '' : b).trim();
    return x === y || (esCantidad === true && x !== '' && y !== '' && Number(x) === Number(y));
  }
  function mismoCampo(nombre, a, b) { return mismoDato(a, b, nombre === 'desplazamientos' || nombre === 'kilometros'); }
  /** En una línea, sin cantidad y cero son lo mismo: YaQu guarda el hueco como 0. En los campos del parte, no. */
  function mismasUnds(a, b) { return mismoDato(String(a === null || a === undefined ? '' : a).trim() || 0, String(b === null || b === undefined ? '' : b).trim() || 0, true); }
  function mismaLinea(l, unds, descripcion) { return mismasUnds(l.unds, unds) && mismoDato(l.descripcion, descripcion); }
  function idsDeLasLineas(parte) { return (parte.lineas || []).map(function (l) { return String(l.id); }); }
  /** ¿Las líneas que tiene YaQu son las que enseña esta ficha? */
  function mismasLineas(a, b) {
    var cuenta = function (p) { return JSON.stringify((p.lineas || []).map(function (l) { return [l.id, l.bloque, Number(l.unds), l.descripcion]; })); };
    return cuenta(a) === cuenta(b);
  }
  /**
   * Una línea nueva cuyo guardado pudo llegar sin que volviera la respuesta (`dudosa`): si está en YaQu y este móvil no la conocía, se quita de las
   * pendientes para no apuntarla dos veces. Cada una de YaQu vale por una sola.
   */
  function sinLasQueLlegaron(filas, parte, sabidas) {
    var desconocidas = (parte.lineas || []).filter(function (l) { return sabidas.indexOf(String(l.id)) === -1; });
    return filas.filter(function (f) {
      if (f.guardando === 'enviando' || !f.dudosa) return true; // la sigue su propio guardado, o seguro que no llegó y la otra es de otro
      for (var i = 0; i < desconocidas.length; i++) {
        var l = desconocidas[i];
        if (l.bloque === f.bloque && mismaLinea(l, f.unds, f.desc)) { desconocidas.splice(i, 1); return false; }
      }
      return true;
    });
  }
  /**
   * ¿YaQu ha dicho que no a LO ESCRITO? Solo entonces se deja de guardar: es un 400 con el código de la ruta. Un 403, un 404 o un 408 pueden ser
   * de lo que hay por el camino (la wifi del hotel, un intermediario), y una respuesta cortada a medias no es un «no»: no se sabe.
   */
  function noLoQuiere(e) {
    if (!e || e.sinRed === true || e.incierto === true) return false;
    if (e.status === undefined) return !/^(TypeError|SyntaxError|AbortError)$/.test(e.name || '');
    return e.status === 400 && e.code !== null; // sin código de YaQu, `api.js` lo deja en null
  }
  function rotuloSoloAqui() { return ((window.TEXTO_FIRMA || {})[window.FIRMA_SOLO_EN_ESTE_MOVIL] || {}).etiqueta || ''; }
  /** SCRUM-2198z · lo que se quedó a medio teclear vuelve a su casilla, y se ve que no está en YaQu. En una línea va bajo la descripción: la cantidad no tiene sitio. */
  function ponerSoloAqui(casilla) {
    if (!casilla) return;
    casilla.setAttribute('data-a-medias', '1');
    var fila = casilla.closest('tr');
    var junto = fila ? fila.querySelector('.parte-linea-desc') : casilla.closest('.parte-campo').querySelector('.parte-campo-rotulo');
    junto.insertAdjacentHTML('afterend', '<span class="parte-solo-aqui" data-parte-solo-aqui="1">' + esc(rotuloSoloAqui()) + '</span>');
  }
  function quitarSoloAqui(casilla) {
    if (!casilla || !casilla.hasAttribute('data-a-medias')) return;
    casilla.removeAttribute('data-a-medias');
    var rotulo = (casilla.closest('tr') || casilla.closest('.parte-campo')).querySelector('[data-parte-solo-aqui]');
    if (rotulo) rotulo.remove();
  }
  function rotuloEnYaqu() { return (window.PARTE_LISTA_TEXTOS || {}).guardadoEnYaqu || ''; }
  var ROTULO_DEL_CAMPO = {
    obra: TEXTOS.obra, referencia: TEXTOS.referencia, entrada: TEXTOS.entrada, salida: TEXTOS.salida, desplazamientos: TEXTOS.desplazamiento,
    kilometros: TEXTOS.kilometros, tecnicos: TEXTOS.tecnicos, tipo: TEXTOS.tituloTipo, notas: TEXTOS.notas,
  };
  function valorParaLeer(nombre, v) {
    var t = Array.isArray(v) ? v.join(', ') : String(v === null || v === undefined ? '' : v).trim();
    return (nombre === 'tipo' && ETIQUETA_TIPO[t]) || t || '—';
  }
  function lineaParaLeer(l) { return l ? valorParaLeer('', l.unds) + ' × ' + valorParaLeer('', l.descripcion) : '—'; }
  /** Las dos versiones de lo mismo, para elegir. El dibujo es el de la lista. */
  function pintarLasDos(marca, rotulo, suya, mia) {
    var opcion = function (de, titulo, texto) {
      return '<button type="button" class="parte-lista-elegir" data-escrito-elegir="' + de + '">' +
        '<span class="parte-lista-de">' + esc(titulo) + '</span> <span class="parte-lista-nota-fija">' + esc(texto) + '</span></button>';
    };
    return '<div class="parte-lista-choque parte-escrito-choque" role="group" aria-label="' + esc(rotulo) + '" ' + marca + '>' +
      '<p class="parte-lista-aviso" role="alert"><b>' + esc(rotulo) + '</b> <span>' + esc(TEXTOS.cambiadoMientrasEscribias) + '</span></p>' +
      '<div class="parte-lista-elecciones">' + opcion('suya', rotuloEnYaqu(), suya) + opcion('mia', rotuloSoloAqui(), mia) + '</div></div>';
  }
  /** SCRUM-2198z · lo que está en la ficha y nadie ha añadido todavía: el dictado y el punto de «Qué hay que hacer». Se lee pegado al repintado. */
  function loSueltoDe(contenedor, parteId) {
    var laDeAntes = LO_QUE_SE_VE && LO_QUE_SE_VE.get(contenedor);
    var deEstaFicha = laDeAntes && String(laDeAntes.id) === String(parteId) && contenedor.querySelector;
    var textoDe = function (sel) { var c = deEstaFicha ? contenedor.querySelector(sel) : null; return c ? String(c.value || '') : ''; };
    return { dictado: textoDe('[data-dictado-texto]'), punto: textoDe('[data-parte-punto-nuevo]') };
  }
  /**
   * SCRUM-2198z · el parte ya no se puede tocar: lo que quedaba sin añadir pasa a lo escrito, que es de donde sale la caja. Lo dictado
   * deja su sitio del móvil (SCRUM-1675): aquí se enseña hasta que se quite.
   */
  function guardarLoSuelto(parte, escrito, suelto, filas) {
    var b = leerBorradorDelDictado(parte.id) || {};
    var texto = suelto.dictado.trim() ? suelto.dictado : String(b.texto || '');
    var punto = suelto.punto.trim();
    if (punto === escrito.punto || puntosPropiosDe(parte).indexOf(punto) !== -1) punto = '';
    if (texto.trim() || b.respuesta || punto) escrito.sueltos = { dictado: { texto: texto, respuesta: b.respuesta || null, correcciones: b.correcciones || null, mandado: texto === String(b.texto || '') && b.mandado || null }, punto: punto };
    // Las filas a medias no estaban en el móvil: solo se guardan las completas.
    filas.forEach(function (f) { if (!f.ultima && (f.unds || f.desc.trim())) escrito.nuevas.push({ bloque: f.bloque, unds: f.unds, desc: f.desc, dudosa: false, aMedias: false }); });
  }
  /**
   * SCRUM-2198aa · de un parte que ya no se puede tocar: lo que esta pestaña tenía guardado en el móvil y ya no está, lo quitó otra («Quitar», o ya subió).
   * No se vuelve a guardar ni a enseñar. Lo que ha cambiado aquí desde entonces, o no se llegó a guardar, se queda.
   */
  function olvidarLoQuitadoEnOtraPestana(parteId, e, suelto) {
    var n = idDelBorrador(parteId);
    var cuenta = cuentaDeAhora();
    var clave = cuenta + ':' + parteId;
    var igual = function (a, b) { return JSON.stringify(a) === JSON.stringify(b); };
    if (n === null || cuenta === null) return;
    try { window.localStorage.getItem(`yaqu_parte_escrito_${n}`); } catch (_e) { return; } // no se puede mirar: no se sabe
    var hay = leerLoEscrito(n, cuenta) || nadaEscrito();
    var mio = JSON.parse(LO_MIO[clave] || 'null') || nadaEscrito();
    ['campos', 'corregidas', 'tiempos'].forEach(function (que) {
      Object.keys(e[que]).forEach(function (k) { if (!hay[que][k] && igual(e[que][k], mio[que][k])) delete e[que][k]; });
    });
    var esta = function (filas, f) { return filas.some(function (x) { return igual([x.bloque, x.unds, x.desc], [f.bloque, f.unds, f.desc]); }); };
    e.nuevas = e.nuevas.filter(function (f) { return esta(hay.nuevas, f) || !esta(mio.nuevas, f); });
    if (e.punto && !hay.punto && e.punto === mio.punto) e.punto = '';
    if (e.sueltos && !hay.sueltos && igual(e.sueltos, mio.sueltos)) e.sueltos = null;
    if (suelto.dictado && !hay.sueltos && suelto.dictado === LO_DICTADO[clave] && !leerBorradorDelDictado(parteId)) suelto.dictado = '';
  }
  /**
   * SCRUM-2198aa · ¿está ya en el parte todo lo dictado? Se sabe si se llegó a mandar entero («Añadir al parte» sin respuesta) y cada línea está en YaQu
   * y no estaba al mandarla. Con cualquier duda, no: antes avisar de más que callar algo que se ha perdido.
   */
  function loDictadoYaEntro(dictado, parte) {
    var m = dictado && dictado.mandado;
    if (!m || !Array.isArray(m.lineas) || !m.lineas.length || !Array.isArray(m.sabidas)) return false;
    return sinLasQueLlegaron(m.lineas.map(function (l) { return { bloque: l.bloque, unds: l.unds, desc: l.descripcion, dudosa: true }; }), parte, m.sabidas).length === 0;
  }
  /**
   * SCRUM-2198ac · LO ÚLTIMO QUE «AÑADIR AL PARTE» MANDÓ SIN SABER SI ENTRÓ: sus líneas, en qué fila de la propuesta estaban, los minutos y las líneas
   * que ya había. Va con lo dictado en el móvil, y aquí por si no cupo. Se olvida cuando YaQu contesta.
   */
  var LO_INTENTADO = {};
  function intentoDelDictado(parteId) { return (leerBorradorDelDictado(parteId) || {}).intento || LO_INTENTADO[cuentaDeAhora() + ':' + parteId] || null; }
  function apuntarIntentoDelDictado(parteId, intento) {
    LO_INTENTADO[cuentaDeAhora() + ':' + parteId] = intento;
    guardarBorradorDelDictado(parteId, { intento: intento });
  }
  /**
   * ¿Entró aquel intento? `parte` es lo que hay ahora en YaQu y `ahora`, lo confirmado en pantalla. Un guardado entra entero o no entra:
   *   · ninguna de sus líneas está → `no`: se manda todo;
   *   · están todas → `si`, con lo que falta (`nuevas`: lo que entonces no iba) y lo corregido después (`corregidas`, por el id de su línea);
   *   · están solo algunas, o la oficina ha cambiado la que aquí se corrigió → `duda`: ni se manda ni se da por hecho.
   */
  function queFueDelIntento(intento, parte, ahora) {
    var libres = (parte.lineas || []).filter(function (l) { return intento.sabidas.indexOf(String(l.id)) === -1; });
    var laSuya = function (casa) {
      for (var i = 0; i < libres.length; i++) if (casa(libres[i])) return libres.splice(i, 1)[0];
      return null;
    };
    var igual = intento.lineas.map(function (m) { return laSuya(function (l) { return l.bloque === m.bloque && mismaLinea(l, m.unds, m.descripcion); }); });
    var cambiada = intento.lineas.map(function (m, k) { return !igual[k] && laSuya(function (l) { return l.bloque === m.bloque && mismoDato(l.descripcion, m.descripcion); }); });
    var estan = intento.lineas.filter(function (_, k) { return igual[k] || cambiada[k]; }).length;
    if (!estan) return { entro: 'no' };
    var que = { entro: estan === intento.lineas.length && igual.some(Boolean) ? 'si' : 'duda', exacto: igual.every(Boolean), nuevas: [], corregidas: {}, intento: { lineas: intento.lineas.slice(), filas: intento.lineas.map(function () { return -1; }), minutos: intento.minutos, sabidas: intento.sabidas, antes: intento } };
    var contadas = [];
    ahora.lineas.forEach(function (c, j) {
      var esLaMisma = function (m) { return m.bloque === c.bloque && mismaLinea(m, c.unds, c.descripcion); };
      var k = -1;
      // Con otra propuesta las filas ya no son las mismas: vale la línea que diga lo mismo, y una sola vez.
      if (!intento.otraPropuesta) k = intento.filas.indexOf(ahora.filas[j]);
      else intento.lineas.some(function (m, n) { if (contadas.indexOf(n) !== -1 || !esLaMisma(m)) return false; k = n; return true; });
      if (k === -1) { que.nuevas.push(c); que.intento.lineas.push(c); que.intento.filas.push(ahora.filas[j]); return; }
      contadas.push(k);
      que.intento.lineas[k] = c;
      que.intento.filas[k] = ahora.filas[j];
      if (esLaMisma(intento.lineas[k])) return;
      if (igual[k]) que.corregidas[igual[k].id] = c; else que.entro = 'duda';
    });
    return que;
  }
  /** Lo que se escribió y no llegó, en un parte que ya no se puede tocar. Ni se manda ni se calla. */
  function pintarLoQueNoSubio(contenedor, parte, escrito) {
    var filas = [];
    Object.keys(escrito.campos).forEach(function (n) {
      var valor = escrito.campos[n].valor;
      if (!mismoCampo(n, parte[n], cuerpoDeCampo(n, valor)[n])) filas.push([ROTULO_DEL_CAMPO[n], valorParaLeer(n, valor)]);
    });
    var deBloque = function (b) { return b === 'materiales' ? TEXTOS.materiales : TEXTOS.manoObra; };
    Object.keys(escrito.corregidas).forEach(function (id) {
      var c = escrito.corregidas[id];
      var l = (parte.lineas || []).filter(function (x) { return String(x.id) === id; })[0] || {};
      if (!mismaLinea(l, c.unds, c.descripcion)) filas.push([deBloque(c.bloque), lineaParaLeer(c)]);
    });
    sinLasQueLlegaron(escrito.nuevas, parte, escrito.sabidas).forEach(function (f) {
      filas.push([deBloque(f.bloque), lineaParaLeer({ unds: f.unds, descripcion: f.desc })]);
    });
    Object.keys(escrito.tiempos).forEach(function (id) {
      var t = escrito.tiempos[id];
      if (tiempoCorregidoYaEsta(parte, id, t) !== true) filas.push(t.minutos ? [TEXTOS.aManoRato, enHorasYMinutos(t.minutos)] : [TEXTOS.aManoRango, t.de + ' – ' + t.a]);
    });
    if (escrito.punto && puntosPropiosDe(parte).indexOf(escrito.punto) === -1) filas.push([TEXTOS.queHayQueHacer, escrito.punto]);
    if (escrito.sueltos) {
      var dictado = loDictadoYaEntro(escrito.sueltos.dictado, parte) ? {} : escrito.sueltos.dictado || {};
      var corregido = dictado.correcciones || {};
      if (String(dictado.texto || '').trim()) filas.push([TEXTOS.dictado, dictado.texto]);
      if (Array.isArray(corregido.desc)) filas.push([TEXTOS.dictado, corregido.desc.map(function (d, i) { return lineaParaLeer({ unds: (corregido.unds || [])[i], descripcion: d }); }).join('; ')]);
      if (escrito.sueltos.punto) filas.push([TEXTOS.queHayQueHacer, escrito.sueltos.punto]);
    }
    var olvidar = function () { delete escrito.yaNoSube; Object.assign(escrito, nadaEscrito()); copiarLoEscrito(parte.id, escrito); };
    var cabecera = contenedor.querySelector && contenedor.querySelector('.parte-cabecera');
    if (!filas.length) { olvidar(); return; }
    if (!cabecera) return;
    escrito.yaNoSube = true;
    copiarLoEscrito(parte.id, escrito);
    var caja = document.createElement('div');
    caja.className = 'alert warning parte-sin-subir';
    caja.setAttribute('role', 'alert');
    caja.setAttribute('data-parte-sin-subir', '1');
    caja.innerHTML = '<b>' + esc(TEXTOS.firmadoSinGuardarEsto) + '</b><dl>' + filas.map(function (f) {
      return '<dt>' + esc(f[0]) + '</dt><dd>' + esc(f[1]) + '</dd>';
    }).join('') + '</dl><button type="button" class="btn btn-secondary" data-parte-sin-subir-quitar="1">' + esc(TEXTOS.tramoQuitar) + '</button>';
    cabecera.appendChild(caja);
    caja.querySelector('[data-parte-sin-subir-quitar]').addEventListener('click', function () { olvidar(); caja.remove(); });
  }

  function sinEstorbar(hacer) {
    Promise.resolve().then(hacer).catch(function () { /* sin copia: sin cobertura se dirá que no se pudo cargar */ });
  }
  /** El parte entero, recién leído del servidor. */
  function guardarLaCopia(parte) {
    if (typeof window.guardarCopiaDeParte === 'function') sinEstorbar(function () { return window.guardarCopiaDeParte(parte); });
  }
  /** Lo que contesta el servidor a un guardado de esta ficha. */
  function alDiaLaCopia(parte, r) {
    if (r && typeof r === 'object' && typeof window.apuntarEnLaCopia === 'function') {
      sinEstorbar(function () { return window.apuntarEnLaCopia(parte.id, r); });
    }
  }
  /** No llega a YaQu: sin red, o YaQu caído. Un 4xx es una respuesta, y ahí no se enseña copia ninguna. */
  function noSeLlegaAYaqu(e) {
    return !!e && (e.sinRed === true || e.status >= 500);
  }
  /** El servidor dice que ese parte ya no está para quien pregunta. */
  function yaNoEsSuyo(e) {
    return !!e && (e.status === 404 || e.status === 403);
  }
  /** La copia lista para pintar, o `null`. Lleva `copiaDe` (cuándo) y obliga a releer antes de firmar. */
  async function parteDeLaCopia(parteId) {
    if (typeof window.leerCopiaDeParte !== 'function') return null;
    try {
      var r = await window.leerCopiaDeParte(parteId);
      if (!r || !r.copia) return null;
      var parte = r.copia.parte;
      parte.copiaDe = r.copia.guardadaEn;
      parte.hayQueReleer = true;
      // El día de HOY lo puso el servidor al guardarla: con una copia de ayer, un tramo que sigue corriendo
      // empezó otro día y «Parar» tiene que pedir la hora real.
      var hoy = paredDelNegocio(new Date(), parte.tiempo).slice(0, 10);
      if (parte.tiempo && typeof parte.tiempo.hoy === 'string' && parte.tiempo.hoy < hoy) parte.tiempo.hoy = hoy;
      return parte;
    } catch (_e) {
      return null;
    }
  }
  // ═══════════════════════════════════════════════════════════════════════════════════
  // SCRUM-307 (T4) · EL «PARAR» QUE AÚN NO HA SUBIDO. Se guarda y se sube en `colaDeFirmas.js`. Aquí se pinta:
  // lo que manda el servidor, con ese tramo parado a la hora a la que se pulsó. La copia del móvil se queda
  // con lo del servidor; el paro se vuelve a poner encima cada vez que se abre.
  // ═══════════════════════════════════════════════════════════════════════════════════
  /**
   * SCRUM-2187d · Qué marca el reloj del NEGOCIO en ese instante, «AAAA-MM-DDTHH:MM». La zona la dice el servidor
   * con los tramos (`tiempo.zona`): así un paro sin subir sale a la misma hora que cuando suba, esté el móvil en la
   * zona que esté. Sin ella (una copia guardada antes de esto), la de este móvil.
   */
  function paredDelNegocio(d, tiempo) {
    try {
      var p = {};
      new Intl.DateTimeFormat('en-US', {
        timeZone: tiempo.zona, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
      }).formatToParts(d).forEach(function (x) { p[x.type] = x.value; });
      return p.year + '-' + p.month + '-' + p.day + 'T' + dosCifras(Number(p.hour) % 24) + ':' + p.minute;
    } catch (_e) {
      return d.getFullYear() + '-' + dosCifras(d.getMonth() + 1) + '-' + dosCifras(d.getDate()) + 'T' + dosCifras(d.getHours()) + ':' + dosCifras(d.getMinutes());
    }
  }
  /** Al revés: el instante en que el reloj del negocio marca esa hora escrita. Dos vueltas, por el cambio de hora. */
  function instanteDeLaPared(pared, tiempo) {
    var quiere = Date.parse(pared + 'Z');
    var ts = quiere;
    for (var i = 0; i < 2; i++) ts += quiere - Date.parse(paredDelNegocio(new Date(ts), tiempo) + 'Z');
    return new Date(ts);
  }
  function horaDelParo(paro, tiempo) {
    return (paro.fin || paredDelNegocio(new Date(paro.pulsadoEn), tiempo)).slice(11, 16);
  }
  function conElParoPuesto(tiempo, paro) {
    if (!tiempo || !paro || paro.rechazado) return tiempo;
    var fin = paro.fin ? instanteDeLaPared(paro.fin, tiempo) : new Date(paro.pulsadoEn);
    var tramos = tiempo.tramos.map(function (x) {
      if (x.id !== paro.tramoId || !x.corriendo) return x;
      return Object.assign({}, x, {
        corriendo: false, fin: fin.toISOString(), finHora: horaDelParo(paro, tiempo),
        duracionMin: Math.max(0, Math.round((fin.getTime() - Date.parse(x.inicio)) / 60000)),
      });
    });
    return Object.assign({}, tiempo, {
      tramos: tramos, totalCerradosMin: tramos.reduce(function (s, x) { return s + (x.duracionMin || 0); }, 0),
    });
  }
  /** Ya no hace falta. Y si una firma de este parte lo estaba esperando, sube ahora. */
  function soltarElParo(paro) {
    sinEstorbar(async function () {
      await window.olvidarElParo(paro.clave);
      if (typeof window.drenarSiNoSeEstaDrenando === 'function') await window.drenarSiNoSeEstaDrenando();
    });
  }
  /** La vista del servidor, y encima el paro que quede por subir. Si allí ese tramo ya no corre, no queda. */
  function ponerElTiempo(parte, tiempo) {
    var paro = parte.paroPendiente;
    if (paro && !(tiempo && tiempo.tramos.some(function (x) { return x.id === paro.tramoId && x.corriendo; }))) {
      soltarElParo(paro);
      parte.paroPendiente = paro = null;
    }
    parte.tiempoDeYaqu = tiempo;
    parte.tiempo = conElParoPuesto(tiempo, paro);
  }
  /** Al abrir la ficha: lo que este móvil tenga por subir de este parte. */
  async function buscarElParo(parte) {
    if (typeof window.leerParosPendientes !== 'function' || !vistaDelTiempo(parte)) return;
    var paros = [];
    try {
      paros = (await window.leerParosPendientes()).paros.filter(function (p) { return String(p.parteId) === String(parte.id); });
    } catch (_e) { return; }
    if (!paros.length) return;
    var corre = tramoQueCorre(parte.tiempo);
    var parando = laMarchaDelTiempo(parte.id).parando; // SCRUM-1762ce · aún no se sabe si ha parado: sigue corriendo, con su botón ocupado
    for (var i = 0; i < paros.length; i++) {
      if (corre && corre.id === paros[i].tramoId) { if (parando) continue; if (paros[i].mio) parte.paroPendiente = paros[i]; }
      else if (!parte.copiaDe) await window.olvidarElParo(paros[i].clave); // lo dice el servidor: ya no corre
    }
    ponerElTiempo(parte, parte.tiempo);
    if (!parte.copiaDe && typeof window.drenarSiNoSeEstaDrenando === 'function') window.drenarSiNoSeEstaDrenando();
  }

  function dosCifras(n) { return String(n).padStart(2, '0'); }
  function pintarQueEsUnaCopia(contenedor, parte) {
    var d = new Date(parte.copiaDe);
    var aviso = document.createElement('p');
    aviso.className = 'alert info parte-copia';
    aviso.setAttribute('role', 'status');
    aviso.setAttribute('data-parte-copia', '1');
    aviso.textContent = TEXTOS.esUnaCopia.replace('{fecha}', d.toLocaleDateString('es-ES'))
      .replace('{hora}', dosCifras(d.getHours()) + ':' + dosCifras(d.getMinutes()));
    // Dentro de la cabecera: suelto en la hoja se queda una fila de la rejilla de escritorio y descoloca la lateral.
    var cabecera = contenedor.querySelector('.parte-cabecera');
    cabecera.insertBefore(aviso, cabecera.firstChild);
  }
  /** Cada cuánto se vuelve a preguntar mientras se mira una copia, además de al volver la red o la pantalla. */
  var CADA_CUANTO_SE_RELEE_MS = 30000;
  var dejarDeReleer = null;
  /** Mientras lo que se ve sea una copia: `releer` al volver la red, al volver a la pantalla y cada poco. */
  function releerCuandoSePueda(releer) {
    var alVolver = function () { if (document.visibilityState !== 'hidden') releer(); };
    var reloj = setInterval(alVolver, CADA_CUANTO_SE_RELEE_MS);
    if (reloj && reloj.unref) reloj.unref();
    window.addEventListener('online', alVolver);
    document.addEventListener('visibilitychange', alVolver);
    dejarDeReleer = function () {
      dejarDeReleer = null;
      clearInterval(reloj);
      window.removeEventListener('online', alVolver);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }

  /** SCRUM-2198r · lo mismo para lo escrito que no subió, mientras el parte esté abierto. */
  var dejarDeSubirSolo = null;
  function subirCuandoSePueda(subir, sigueEnPantalla) {
    // Manda la ficha que se ve: la de antes de un repintado no puede quedarse con el turno, porque ya no sube nada.
    if (!sigueEnPantalla()) return;
    if (dejarDeSubirSolo) dejarDeSubirSolo();
    var alVolver = function () { if (document.visibilityState !== 'hidden') subir(); };
    var reloj = setInterval(alVolver, CADA_CUANTO_SE_RELEE_MS);
    if (reloj && reloj.unref) reloj.unref();
    window.addEventListener('online', alVolver);
    dejarDeSubirSolo = function () {
      dejarDeSubirSolo = null;
      clearInterval(reloj);
      window.removeEventListener('online', alVolver);
    };
  }

  /** Lo que queda por acabar, o `null` si no hay nada (y entonces quien firma no espera ni un instante). */
  function guardadosEnMarcha(parte) {
    var vivos = (GUARDANDOSE && parte && GUARDANDOSE.get(parte)) || [];
    if (!vivos.length) return null;
    return Promise.all(vivos.slice()).then(function () { return guardadosEnMarcha(parte); });
  }

  /** SCRUM-1266 · los datos marcados que siguen en la línea; lo que no sea texto no cuenta. */
  function marcaDeLinea(linea) {
    var marca = linea && Array.isArray(linea.datosNoRespaldados) ? linea.datosNoRespaldados : [];
    return marca.filter(function (t) { return typeof t === 'string' && t !== ''; });
  }

  /**
   * 🔴 SCRUM-1266 · EL DATO QUE LA MÁQUINA ESCRIBIÓ Y EL DICTADO NO DECÍA, EN LA TABLA DEL PARTE.
   *
   * Hasta hoy la marca llegaba con la línea y no se pintaba: el técnico no sabía qué palabra mirar.
   * Se pinta sólo desde `filaDeLinea` editable — con el parte firmado no queda nada que corregir y
   * avisar sería angustiar sin salida (c.17498, condición 1). Nombra los datos, que es lo que lo hace
   * accionable, y lleva «Es correcto» al lado: sin él, un dato CIERTO sólo se quitaba borrándolo.
   *
   * Una lista larga NO deforma la línea: el texto parte por cualquier sitio (`overflow-wrap:anywhere`,
   * también un token sin espacios) y el botón baja de renglón (`flex-wrap`) en vez de ensanchar la
   * columna. El servidor corta la marca en 20 datos (`MAX_DATOS_MARCADOS`).
   */
  function avisoNoDictado(linea, indice) {
    var marca = marcaDeLinea(linea);
    if (!marca.length) return '';
    return (
      '<div class="parte-no-dictado" data-no-dictado="' + indice + '">' +
      '<span class="parte-no-dictado-texto" data-no-dictado-texto="1">' +
      esc(TEXTOS.noSalioEnLoDictado + marca.join(', ')) + '</span>' +
      '<button type="button" data-es-correcto="' + indice + '">' + esc(TEXTOS.esCorrecto) + '</button>' +
      '</div>'
    );
  }

  /**
   * SCRUM-1683 · Un número que se LEE (no se edita): «2,5», como en el pad y en el PDF. El parte firmado
   * decía «2.5» y la casilla de antes de firmar, «2,5». Vacío se queda vacío y lo que no es un número,
   * como venía. En una casilla NO se usa: `type="number"` exige el punto en su `value`.
   */
  function numeroParaLeer(v) {
    if (v === null || v === undefined || String(v).trim() === '') return '';
    var n = Number(v);
    return isFinite(n) && typeof window.fmtNumeroEs === 'function' ? window.fmtNumeroEs(n) : String(v);
  }

  /**
   * Una línea del parte.
   *
   * 🔴 SCRUM-818 · DOS CAMPOS CON BORDE, no `2  Tiempo de espera` a pelo. Con las manos sucias y
   * el móvil en una mano, el técnico no sabía dónde tocar para cambiar el número y dónde para
   * cambiar el texto. La cantidad abre teclado numérico; la descripción se queda con el ancho.
   *
   * Un parte firmado no se edita: entonces son celdas de texto y no hay ningún hueco.
   */
  function filaDeLinea(linea, indice, editable) {
    var unds = linea && linea.unds !== undefined && linea.unds !== null ? String(linea.unds) : '';
    var desc = linea && linea.descripcion ? String(linea.descripcion) : '';
    if (!editable) {
      return (
        '<tr data-parte-linea="' + indice + '">' +
        '<td class="parte-col-unds">' + esc(numeroParaLeer(unds)) + '</td>' +
        '<td>' + esc(desc) + '</td></tr>'
      );
    }
    return (
      '<tr data-parte-linea="' + indice + '">' +
      '<td class="parte-col-unds">' +
      '<input class="parte-linea-unds" type="number" inputmode="decimal" step="any"' +
      ' data-linea-unds="' + indice + '" value="' + esc(unds) + '"' +
      ' aria-label="' + esc(TEXTOS.unds) + '"></td>' +
      // SCRUM-1287 · `textarea` de UNA fila que crece hacia abajo (`crecerDescripcion`): en un móvil de
      // 390 px el `input` medía 182 px y cortaba el 77 % de las descripciones del catálogo de gremios,
      // así que las palabras que nombra el aviso del dato inventado no se podían leer en su sitio.
      '<td><textarea class="parte-linea-desc" rows="1" data-linea-desc="' + indice + '">' +
      esc(desc) + '</textarea>' + avisoNoDictado(linea, indice) + '</td>' +
      '<td class="parte-col-quitar">' +
      '<button type="button" class="parte-quitar-linea" data-indice="' + indice + '" ' +
      'aria-label="Quitar línea">&times;</button></td>' +
      '</tr>'
    );
  }

  /**
   * SCRUM-889 · La línea que el técnico acaba de añadir y TODAVÍA NO SE HA GUARDADO.
   *
   * Los mismos dos campos y la misma «×» que una línea guardada (misma clase, mismo aspecto), pero
   * con sus propias marcas: no lleva índice porque aún no está en la lista del servidor, y así los
   * escuchadores de las líneas guardadas no la confunden con ninguna.
   */
  function filaNueva(bloque) {
    return (
      '<tr data-parte-linea-nueva="' + esc(bloque) + '">' +
      '<td class="parte-col-unds">' +
      '<input class="parte-linea-unds" type="number" inputmode="decimal" step="any" min="0"' +
      ' data-nueva-unds="1" value="" aria-label="' + esc(TEXTOS.unds) + '"></td>' +
      '<td><textarea class="parte-linea-desc" rows="1" data-nueva-desc="1"' +
      ' aria-label="' + esc(TEXTOS.descripcion) + '"></textarea></td>' +
      '<td class="parte-col-quitar">' +
      '<button type="button" class="parte-quitar-linea" data-quitar-nueva="1" ' +
      'aria-label="Quitar línea">&times;</button></td>' +
      '</tr>'
    );
  }

  /**
   * 🔴 SCRUM-916b · LAS FILAS POR ESCRIBIR DE UN PARTE, tal y como están en pantalla AHORA.
   *
   * Las llama `renderParteDetailView` justo antes de repintar. La ficha se repinta entera por varios
   * caminos (quitar una línea guardada, un campo que no se guardó, una firma que se confirma, lo
   * dictado que entra), y cada uno se llevaba por delante lo que el técnico tenía a medias. Con UNA
   * sola fila por escribir era una pérdida rara; desde que «Añadir línea» añade siempre, conviven
   * varias y dejar que un repintado ajeno las borre sería romper lo que esta cura promete.
   *
   * Sólo las de ESTE parte (`data-nueva-del-parte`): el contenedor se reutiliza de un parte a otro.
   * De cada una viaja lo tecleado, en qué casilla estaba el cursor, si tenía su aviso de «no se
   * guardó» y en qué punto del guardado estaba (`data-nueva-guardando`: nada, `espera` o `enviando`),
   * que es lo que decide qué se hace con ella al volver a ponerla.
   */
  function filasPorEscribirDe(contenedor, parteId) {
    var filas = contenedor && contenedor.querySelectorAll
      ? contenedor.querySelectorAll('[data-parte-linea-nueva]') : [];
    var conCursor = typeof document !== 'undefined' && document ? document.activeElement : null;
    var salida = [];
    for (var i = 0; i < filas.length; i++) {
      var fila = filas[i];
      if (fila.getAttribute('data-nueva-del-parte') !== String(parteId)) continue;
      var unds = fila.querySelector('[data-nueva-unds]');
      var desc = fila.querySelector('[data-nueva-desc]');
      var detras = fila.nextSibling;
      salida.push({
        vieja: fila,
        bloque: fila.getAttribute('data-parte-linea-nueva'),
        unds: unds && typeof unds.value === 'string' ? unds.value : '',
        desc: desc && typeof desc.value === 'string' ? desc.value : '',
        guardando: fila.getAttribute('data-nueva-guardando'),
        dudosa: fila.hasAttribute('data-nueva-dudosa'),
        aMedias: !!unds && unds.hasAttribute('data-a-medias'),
        ultima: fila.ultimaCompleta,
        avisada: detras && detras.hasAttribute && detras.hasAttribute('data-aviso-de-fila') ? detras.textContent : '',
        cursor: conCursor && conCursor === unds ? 'unds' : (conCursor && conCursor === desc ? 'desc' : null),
      });
    }
    return salida;
  }

  /**
   * SCRUM-1287 · La descripción crece hacia abajo en vez de cortarse, y sigue siendo UNA línea de texto.
   *
   * · El alto sale de su contenido: `auto` y después su `scrollHeight`. Con una sola fila mide lo mismo
   *   que el `input` de antes (44 px, ver `.parte-linea-desc` en styles.css), así que una descripción
   *   corta se ve igual que hoy.
   * · Intro NO mete un salto: con el `input` no lo metía, y una descripción es una línea del papel.
   *   Un salto pegado se cambia por un espacio por el mismo motivo.
   */
  function crecerDescripcion(casilla) {
    if (!casilla || !casilla.style || typeof casilla.scrollHeight !== 'number') return;
    casilla.style.height = 'auto';
    casilla.style.height = casilla.scrollHeight + (casilla.offsetHeight - casilla.clientHeight) + 'px';
  }
  function conectarDescripcion(casilla) {
    if (!casilla || !casilla.addEventListener) return;
    casilla.addEventListener('keydown', function (e) {
      if (e && e.key === 'Enter') e.preventDefault();
    });
    casilla.addEventListener('input', function () {
      if (typeof casilla.value === 'string' && /[\r\n]/.test(casilla.value)) {
        casilla.value = casilla.value.replace(/[\r\n]+/g, ' ');
      }
      crecerDescripcion(casilla);
    });
    crecerDescripcion(casilla);
  }

  /**
   * Un bloque del papel. Los DOS se pintan SIEMPRE, aunque estén vacíos.
   *
   * El impreso tiene los dos recuadros impresos aunque el técnico solo use uno, y esconder el
   * vacío haría que «no hay materiales» se viera igual que «esta pantalla no tiene materiales».
   */
  function pintarBloque(bloque, lineas, editable) {
    var suyas = [];
    for (var i = 0; i < lineas.length; i++) {
      if (lineas[i] && lineas[i].bloque === bloque) suyas.push({ linea: lineas[i], indice: i });
    }
    var filas = suyas.length
      ? suyas.map(function (x) { return filaDeLinea(x.linea, x.indice, editable); }).join('')
      : '<tr data-parte-sin-lineas="' + esc(bloque) + '"><td colspan="' + (editable ? 3 : 2) + '" class="parte-sin-lineas">' +
        esc(editable ? TEXTOS.sinLineas : TEXTOS.sinLineasCerrado) + '</td></tr>';

    return (
      // SCRUM-1722 · el título del bloque con la MISMA clase que el de los demás pasos (jerarquía en styles.css).
      '<section class="parte-bloque" data-parte-bloque="' + esc(bloque) + '">' +
      '<h4 class="parte-paso-titulo">' +
      esc(ETIQUETA_BLOQUE[bloque]) + '</h4>' +
      '<table class="parte-lineas">' +
      // 🔴 DOS CABECERAS, no una. Con «UNDS» sola, la columna del texto no tenía nombre y el
      // técnico no sabía qué se esperaba ahí. «Descripción» la firmó el fundador el 7-sep-2026: es
      // la palabra del impreso, así que no estrena vocabulario.
      '<thead><tr><th class="parte-col-unds">' + esc(TEXTOS.unds) + '</th>' +
      '<th>' + esc(TEXTOS.descripcion) + '</th>' +
      (editable ? '<th class="parte-col-quitar"></th>' : '') +
      '</tr></thead><tbody data-parte-filas="' + esc(bloque) + '">' + filas + '</tbody></table>' +
      (editable
        ? '<button type="button" class="parte-anadir" data-bloque="' + esc(bloque) + '">' +
          esc(TEXTOS.anadirLinea) + '</button>'
        : '') +
      '</section>'
    );
  }

  /** Las TRES casillas de tipo, EXCLUYENTES. Radios, no checkboxes: el papel deja marcar una. */
  function pintarTipo(tipoActual, editable) {
    return (
      '<fieldset class="parte-tipo" data-parte-tipo="1">' +
      // 🔴 SCRUM-818 · EL GRUPO DICE DE QUÉ ES. Los tres flotaban sueltos entre la cabecera y el
      // dictado, sin decir de qué eran opciones, y es un campo obligatorio del parte (SCRUM-703).
      // El rótulo NO estrena texto: «Tipo de intervención» ya lo firmó el fundador en SCRUM-703
      // para este MISMO vocabulario cerrado en el modal de Trabajo nuevo.
      '<legend>' + esc(TEXTOS.tituloTipo) + '</legend>' +
      TIPOS.map(function (t) {
        return (
          // SCRUM-1175 (PR-C) · fichas de 48 px: la etiqueta entera es el objetivo del dedo.
          '<label class="parte-tipo-ficha">' +
          '<input type="radio" name="parte-tipo" value="' + esc(t) + '"' +
          (tipoActual === t ? ' checked' : '') + (editable ? '' : ' disabled') + '>' +
          esc(ETIQUETA_TIPO[t]) + '</label>'
        );
      }).join('') +
      '</fieldset>'
    );
  }

  /**
   * Lo tecleado en un campo → el cuerpo del `PATCH`, con SU tipo (SCRUM-818).
   *
   * 🔴 CADA COLUMNA TIENE UN TIPO Y LA RUTA LO VALIDA: `desplazamientos` es entero,
   * `kilometros` número y `tecnicos` una lista. Mandar la cadena tal cual haría que la ruta
   * devolviera 400 y el técnico viera que «no se guarda» sin saber por qué.
   *
   * ⚠️ VACÍO ES `null`, NO CERO NI CADENA VACÍA. Un campo que el técnico borra es un dato AUSENTE,
   * y ausente no es cero: 0 kilómetros es haber ido y no recorrer nada; sin kilómetros es no
   * haberlo apuntado. En un papel que se factura, esos dos no son lo mismo.
   */
  function cuerpoDeCampo(nombre, valor) {
    var v = valor === null || valor === undefined ? '' : String(valor).trim();
    var cuerpo = {};
    if (nombre === 'tecnicos') {
      if (Array.isArray(valor)) { cuerpo.tecnicos = valor; return cuerpo; } // SCRUM-2146: elegidos del equipo
      // El papel los escribe en una línea separados por coma: se parte por ahí y se limpian los
      // huecos, para que «Israel, , Miguel» no guarde un técnico vacío.
      cuerpo.tecnicos = v === '' ? [] : v.split(',').map(function (x) { return x.trim(); })
        .filter(function (x) { return x !== ''; });
      return cuerpo;
    }
    if (nombre === 'desplazamientos' || nombre === 'kilometros') {
      cuerpo[nombre] = v === '' ? null : Number(v);
      return cuerpo;
    }
    cuerpo[nombre] = v === '' ? null : v;
    return cuerpo;
  }

  /**
   * Uno de los datos del parte. **Campo de verdad cuando se puede editar** (SCRUM-818).
   *
   * Un parte FIRMADO no se edita (T3, SCRUM-652): entonces se enseña el DATO, sin hueco de
   * escritura, para que tampoco parezca un campo por el otro lado.
   *
   * @param {string}  rotulo    ya firmado; aquí no se estrena texto (regla 30).
   * @param {*}       valor
   * @param {string}  nombre    la clave del `PATCH`: es lo que ata la casilla a su columna.
   * @param {boolean} editable
   * @param {'number'} [modo]   abre el teclado numérico del móvil.
   * @param {string}  [unidad]  se pinta al lado del número (SCRUM-1175: «km»).
   * @param {string}  [pista]   el marcador del campo vacío (SCRUM-1175, PR-C). Sólo al editar.
   * @param {string}  [vacio]   lo que dice el campo vacío SIN casilla (SCRUM-1698: «Sin apuntar»).
   *                            Sin él, «—» como siempre. Un `0` no es vacío: se pinta el número.
   */
  function campo(rotulo, valor, nombre, editable, modo, unidad, pista, vacio) {
    var v = valor === null || valor === undefined ? '' : String(valor);
    if (!editable) {
      return (
        '<div class="parte-campo">' +
        '<span class="parte-campo-rotulo">' + esc(rotulo) + '</span>' +
        '<span class="parte-campo-dato" data-parte-dato="' + esc(nombre || '') + '">' +
        esc(v ? v + (unidad ? ' ' + unidad : '') : (vacio || '—')) + '</span></div>'
      );
    }
    // SCRUM-1491 · Desplazamiento es un ENTERO: `numeric` pide el teclado sin coma. Con `decimal`
    // la casilla ofrecía la coma para un dato que no la admite. Kilómetros sí admite «12,5».
    // ⚠️ Qué teclado saca cada móvil con cada valor no está medido en un aparato de verdad.
    var casilla =
      '<input type="' + (modo === 'number' ? 'number' : 'text') + '"' +
      // SCRUM-1492 · `min="0"`: el rango de la ruta (SCRUM-1488, `>= 0` en los dos). Es cortesía
      // —las flechas no bajan de 0—, no protección: `-3` tecleado llega igual a la ruta, y se dice.
      (modo === 'number' ? ' min="0" inputmode="' + (nombre === 'desplazamientos' ? 'numeric' : 'decimal') + '"' : '') +
      (pista ? ' placeholder="' + esc(pista) + '"' : '') +
      ' data-parte-campo="' + esc(nombre || '') + '" value="' + esc(v) + '">';
    return (
      '<label class="parte-campo">' +
      '<span class="parte-campo-rotulo">' + esc(rotulo) + '</span>' +
      (unidad
        ? '<span class="parte-campo-con-unidad">' + casilla +
          '<span class="parte-campo-unidad">' + esc(unidad) + '</span></span>'
        : casilla) +
      '</label>'
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════════════════
  // SCRUM-1175 (916a, PR-A) · LAS HORAS CON SELECTOR, SIN PERDER NI UN VALOR VIEJO.
  //
  // 🔴 `entrada` y `salida` son `String?` de TEXTO LIBRE (`schema.prisma`, modelo ParteTrabajo) y
  // hay partes guardados con «8h» o «8.30». Un `<input type="time">` con un `value` que no es
  // HH:MM lo DESCARTA en silencio: el campo sale vacío, y el siguiente `change` guardaría el vacío
  // encima del dato del profesional. Por eso el selector sólo se pinta cuando el valor guardado
  // es HH:MM (o no hay valor); si no, el campo se queda de TEXTO con su valor, como hasta hoy.
  // Lo exige `tests/scrum1175-horas-del-parte.test.mjs`. Sin tocar el esquema.
  // ═══════════════════════════════════════════════════════════════════════════════════════
  var HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/;

  /** ¿Cabe este valor en un selector de hora SIN perderse? Vacío sí: no hay nada que perder. */
  function cabeEnSelector(valor) {
    if (valor === null || valor === undefined || String(valor) === '') return true;
    return HH_MM.test(String(valor));
  }

  function minutosDelDia(valor) {
    var v = valor === null || valor === undefined ? '' : String(valor);
    if (!HH_MM.test(v)) return null;
    return Number(v.slice(0, 2)) * 60 + Number(v.slice(3, 5));
  }

  /** «3 h 30 min», «45 min», «2 h». */
  function enHorasYMinutos(minutos) {
    var h = Math.floor(minutos / 60);
    var m = minutos % 60;
    if (h && m) return h + ' h ' + m + ' min';
    if (h) return h + ' h';
    return m + ' min';
  }

  /**
   * La duración, o el aviso. Sólo con las DOS horas en HH:MM: de «8h» no se resta nada, y
   * adivinar qué quiso decir sería inventarse el dato. Salida igual a entrada no pinta nada: no
   * es «antes», y «0 min» en la obra no dice nada útil.
   *
   * El aviso sólo sale mientras se puede corregir: en un parte firmado no hay nada que revisar.
   */
  function pintarDuracion(entrada, salida, editable, soloAviso) {
    var a = minutosDelDia(entrada);
    var b = minutosDelDia(salida);
    if (a === null || b === null || a === b) return '';
    if (b > a) {
      // SCRUM-1939 · con tramos, su Total es la cifra de tiempo: dos cifras compitiendo, nunca. El
      // aviso de abajo SÍ sigue: unas horas al revés son un error se cuente como se cuente.
      if (soloAviso) return '';
      return '<div class="parte-duracion">' +
        '<span class="parte-duracion-rotulo">' + esc(TEXTOS.tiempoEnLaObra) + '</span>' +
        '<b>' + esc(enHorasYMinutos(b - a)) + '</b></div>';
    }
    if (!editable) return '';
    return '<div class="parte-duracion parte-duracion-mal" role="status">' +
      '<span class="parte-duracion-rotulo">' + esc(TEXTOS.revisaLasHoras) + '</span>' +
      '<b>' + esc(TEXTOS.salidaAntesQueEntrada) + '</b></div>';
  }

  /** Entrada o salida: selector con «Ahora» si el valor cabe; si no, el campo de siempre. */
  function campoHora(rotulo, valor, nombre, editable) {
    // SCRUM-1698 · en el firmado, la hora vacía dice «Sin apuntar» (N3).
    if (!editable || !cabeEnSelector(valor)) return campo(rotulo, valor, nombre, editable, null, null, null, TEXTOS.sinApuntar);
    var v = valor === null || valor === undefined ? '' : String(valor);
    return (
      '<div class="parte-campo">' +
      '<label>' +
      '<span class="parte-campo-rotulo">' + esc(rotulo) + '</span>' +
      '<input type="time" data-parte-campo="' + esc(nombre) + '" value="' + esc(v) + '"></label>' +
      '<button type="button" class="parte-ahora" data-parte-ahora="' + esc(nombre) + '">' +
      esc(TEXTOS.ahora) + '</button></div>'
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════════════════
  // SCRUM-1939 · EL TIEMPO DEL PARTE: UN botón grande que alterna «Empezar a trabajar» ⇄ «Parar», los
  // tramos con su total, y el tiempo a mano. Una sección DENTRO de «Horas y desplazamiento», no un
  // rediseño: entrada/salida (texto libre) siguen debajo, intactas (diseño §2.4).
  //
  // 🔴 TODO SALE DEL SERVIDOR (`parte.tiempo`, en el GET del parte): los tramos, sus horas ya en la zona
  // del merchant, y el `inicio` del que corre. El cronómetro es `ahora − inicio`, NUNCA un contador
  // local: cerrar la app o quedarse sin batería no pierde nada. Nada de tiempo en localStorage.
  //
  // 🔴 «NO PUDE MIRAR» NO ES «NO HAY»: sin `parte.tiempo` (el servidor no pudo leer los tramos) no se
  // pinta NADA de esto — ni el botón. Pintar «Empezar a trabajar» diría que no hay ninguno corriendo.
  // ═══════════════════════════════════════════════════════════════════════════════════════
  var CHIPS_UN_RATO = [30, 60, 120];

  function vistaDelTiempo(parte) {
    var t = parte && parte.tiempo;
    if (!t || !Array.isArray(t.tramos) || typeof t.hoy !== 'string') return null;
    return t;
  }

  function tramoQueCorre(t) {
    for (var i = 0; i < t.tramos.length; i++) if (t.tramos[i].corriendo) return t.tramos[i];
    return null;
  }

  /** Minutos que lleva corriendo, desde el `inicio` del servidor. */
  function minutosCorriendo(inicioISO, ahora) {
    var ms = (ahora || Date.now()) - Date.parse(inicioISO);
    return Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 60000) : 0;
  }

  /** El cronómetro del botón: «0:42», «2:05». */
  function crono(inicioISO, ahora) {
    var m = minutosCorriendo(inicioISO, ahora);
    return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0');
  }

  /**
   * El rótulo de un día que no es hoy. No es texto nuestro: lo da el idioma del navegador (`Intl`),
   * como una fecha cualquiera. «Ayer» si fue ayer; si no, el día corto («mié, 3 dic»).
   */
  function nombreDelDia(dia, hoy) {
    try {
      var d = Date.parse(dia + 'T12:00:00Z');
      var h = Date.parse(hoy + 'T12:00:00Z');
      var dias = Math.round((h - d) / 86400000);
      if (dias === 1 && typeof Intl.RelativeTimeFormat === 'function') {
        var s = new Intl.RelativeTimeFormat('es', { numeric: 'auto' }).format(-1, 'day');
        return s.charAt(0).toUpperCase() + s.slice(1);
      }
      return new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(d));
    } catch (_e) {
      return dia;
    }
  }

  function totalVivo(t, ahora) {
    var abierto = tramoQueCorre(t);
    return (Number(t.totalCerradosMin) || 0) + (abierto ? minutosCorriendo(abierto.inicio, ahora) : 0);
  }

  /** El botón grande, y bajo él desde cuándo corre. Sólo en borrador. */
  function pintarBotonDelTiempo(t) {
    var abierto = tramoQueCorre(t);
    if (!abierto) {
      var hoyHay = t.tramos.some(function (x) { return x.dia === t.hoy; });
      return '<button type="button" class="parte-tiempo-boton parte-tiempo-empezar" data-tramo-empezar="1">' +
        esc(hoyHay ? TEXTOS.tramoSeguir : TEXTOS.tramoEmpezar) + '</button>';
    }
    // Opción (a) del diseño, el tramo OLVIDADO: si empezó otro día se dice en ámbar, y «Parar» pide la
    // hora real (el servidor lo exige: `tramo_pide_hora_de_fin`). Nada se cierra solo.
    var otroDia = abierto.dia !== t.hoy;
    return (
      '<button type="button" class="parte-tiempo-boton parte-tiempo-parar" data-tramo-parar="1"' +
      (otroDia ? ' data-tramo-otro-dia="1"' : '') + '>' +
      '<span>' + esc(TEXTOS.tramoParar) + '</span>' +
      '<span class="parte-tiempo-crono" data-tramo-crono="' + esc(abierto.inicio) + '">' + esc(crono(abierto.inicio)) + '</span>' +
      '</button>' +
      '<p class="parte-tiempo-desde' + (otroDia ? ' parte-tiempo-olvidado' : '') + '" id="parte-tiempo-desde" data-tramo-desde="1">' +
      esc(TEXTOS.tramoDesde.replace('{hora}', abierto.inicioHora || '')) +
      (otroDia ? ' · ' + esc(nombreDelDia(abierto.dia, t.hoy)) : '') + '</p>' +
      (otroDia
        ? '<input type="datetime-local" class="parte-tiempo-fin-real" data-tramo-fin="1" required' +
          ' aria-labelledby="parte-tiempo-desde" min="' + esc(abierto.inicioPared || '') + '">'
        : '')
    );
  }

  /** El editor de un tramo (✎): sus mismas casillas precargadas y «Quitar». Se guarda al cambiar. */
  function pintarEditorDeTramo(x) {
    var casillas = '';
    if (x.corriendo) {
      casillas = '';   // el que corre no se corrige: se para (o se quita)
    } else if (x.minutos !== null && x.minutos !== undefined) {
      casillas = pintarCasillasDeRato('data-tramo-ed-h="' + x.id + '"', 'data-tramo-ed-min="' + x.id + '"', x.minutos);
    } else {
      casillas = '<span class="parte-a-mano-rango">' +
        '<input type="time" data-tramo-ed-de="' + x.id + '" value="' + esc(x.inicioHora || '') + '" aria-label="' + esc(TEXTOS.aManoRango) + '">' +
        '<span aria-hidden="true">–</span>' +
        '<input type="time" data-tramo-ed-a="' + x.id + '" value="' + esc(x.finHora || '') + '" aria-label="' + esc(TEXTOS.aManoRango) + '">' +
        '</span>';
    }
    return '<div class="parte-tramo-editor" data-tramo-editor="' + x.id + '" hidden>' + casillas +
      '<button type="button" class="parte-tramo-quitar" data-tramo-quitar="' + x.id + '">' + esc(TEXTOS.tramoQuitar) + '</button></div>';
  }

  function pintarCasillasDeRato(atrH, atrMin, minutos) {
    var h = minutos ? Math.floor(minutos / 60) : '';
    var m = minutos ? minutos % 60 : '';
    return '<span class="parte-a-mano-rato">' +
      '<label class="parte-campo-con-unidad"><input type="number" min="0" max="24" inputmode="numeric" ' + atrH + ' value="' + esc(h) + '">' +
      '<span class="parte-campo-unidad">h</span></label>' +
      '<label class="parte-campo-con-unidad"><input type="number" min="0" max="59" step="5" inputmode="numeric" ' + atrMin + ' value="' + esc(m) + '">' +
      '<span class="parte-campo-unidad">min</span></label></span>';
  }

  function pintarListaDeTramos(t, editable) {
    if (!t.tramos.length) return '';
    var html = '<div class="parte-tramos" data-parte-tramos="1">';
    var diaActual = null;
    for (var i = 0; i < t.tramos.length; i++) {
      var x = t.tramos[i];
      if (x.dia !== diaActual) {
        if (diaActual !== null) html += '</ul>';
        diaActual = x.dia;
        html += '<h5 class="parte-tramos-dia">' + esc(x.dia === t.hoy ? TEXTOS.tramosHoy : nombreDelDia(x.dia, t.hoy)) + '</h5>' +
          '<ul class="parte-tramos-lista">';
      }
      var esRato = x.minutos !== null && x.minutos !== undefined;
      var olvidado = x.corriendo && x.dia !== t.hoy;
      html += '<li class="parte-tramo' + (olvidado ? ' parte-tiempo-olvidado' : '') + '" data-tramo-id="' + x.id + '">' +
        '<span class="parte-tramo-horas">' +
        (esRato ? '+ ' + esc(enHorasYMinutos(x.minutos)) : esc(x.inicioHora || '') + ' – ' + esc(x.corriendo ? '…' : (x.finHora || ''))) +
        (x.origen === 'manual' ? ' <span class="parte-tramo-a-mano">' + esc(TEXTOS.tramoAMano) + '</span>' : '') +
        '</span>' +
        '<span class="parte-tramo-duracion">' +
        (x.corriendo ? esc(TEXTOS.tramoCorriendo) : esRato ? '' : esc(enHorasYMinutos(x.duracionMin || 0))) + '</span>' +
        (editable
          ? '<button type="button" class="parte-tramo-editar" data-tramo-editar="' + x.id + '" aria-expanded="false"' +
            ' aria-label="' + esc(TEXTOS.editar) + '"></button>'
          : '') +
        (editable ? pintarEditorDeTramo(x) : '') +
        '</li>';
    }
    html += '</ul>';
    html += '<p class="parte-tramos-total"><span>' + esc(TEXTOS.tramosTotal) + '</span>' +
      '<b data-tramos-total="1">' + esc(enHorasYMinutos(totalVivo(t))) + '</b></p>';
    return html + '</div>';
  }

  /** SCRUM-2198ad · ¿se puede apuntar tiempo de otro día? Lo dice YaQu en `/admin/me` (`app.js`). Apagado, todo sigue como estaba. */
  function hayOtroDia() { return window.appMantenimientosEncendidos === true; }
  /**
   * De hoy a siete días atrás, en el día del negocio. «Hoy» va vacío y no se manda: qué día es hoy lo sabe YaQu, y una ficha abierta desde ayer no.
   * Los demás llevan su fecha escrita por lo mismo.
   */
  function pintarElDia(hoy) {
    var opciones = '<option value="">' + esc(TEXTOS.tramosHoy) + '</option>';
    for (var i = 1; i <= 7; i++) {
      var dia = new Date(Date.parse(hoy + 'T12:00:00Z') - i * 86400000).toISOString().slice(0, 10);
      opciones += '<option value="' + dia + '">' + esc((i === 1 ? nombreDelDia(dia, hoy) + ' · ' : '') + nombreDelDia(dia, dia)) + '</option>';
    }
    return '<label class="parte-a-mano-dia"><span>' + esc(TEXTOS.aManoDia) + '</span><select data-a-mano-dia="1">' + opciones + '</select></label>';
  }

  /** «Añadir tiempo a mano», plegado (`<details>`, el patrón de PR-C): secundario, no estorba. */
  function pintarAMano(hoy) {
    return (
      '<details class="parte-a-mano' + (hayOtroDia() ? ' parte-a-mano--dia' : '') + '" data-tramo-a-mano="1">' +
      '<summary class="parte-a-mano-cabeza">' + esc(TEXTOS.anadirAMano) + '</summary>' +
      '<div class="parte-a-mano-cuerpo">' + (hayOtroDia() ? pintarElDia(hoy) : '') +
      '<label class="parte-a-mano-modo"><input type="radio" name="parte-a-mano-modo" value="rango" data-a-mano-modo="rango">' +
      '<span id="parte-a-mano-rango">' + esc(TEXTOS.aManoRango) + '</span></label>' +
      '<span class="parte-a-mano-rango">' +
      '<input type="time" data-a-mano-de="1" aria-labelledby="parte-a-mano-rango">' +
      '<span aria-hidden="true">–</span>' +
      '<input type="time" data-a-mano-a="1" aria-labelledby="parte-a-mano-rango"></span>' +
      '<label class="parte-a-mano-modo"><input type="radio" name="parte-a-mano-modo" value="rato" data-a-mano-modo="rato" checked>' +
      '<span>' + esc(TEXTOS.aManoRato) + '</span></label>' +
      pintarCasillasDeRato('data-a-mano-h="1"', 'data-a-mano-min="1"', 0) +
      '<span class="parte-a-mano-chips">' +
      CHIPS_UN_RATO.map(function (n) {
        return '<button type="button" class="parte-a-mano-chip" data-a-mano-mas="' + n + '">+' + esc(enHorasYMinutos(n)) + '</button>';
      }).join('') +
      '</span>' +
      '<button type="button" class="parte-a-mano-anadir" data-a-mano-anadir="1">' + esc(TEXTOS.aManoAnadir) + '</button>' +
      '</div></details>'
    );
  }

  /** La sección entera del tiempo (dentro de `pintarHoras`). Sin vista → nada (ver arriba). */
  function pintarTiempo(parte, editable) {
    var t = vistaDelTiempo(parte);
    if (!t) return '';
    // Firmado y sin tramos: no hay nada que enseñar (ni un hueco vacío).
    if (!editable && !t.tramos.length) return '';
    return '<div class="parte-tiempo" data-parte-tiempo="1">' +
      (editable ? pintarBotonDelTiempo(t) : '') +
      (parte.paroPendiente && !parte.paroPendiente.rechazado
        ? '<p class="parte-tiempo-desde" data-tramo-sin-subir="1" role="status">' + esc(TEXTOS.paradoSinSubir.replace('{hora}', horaDelParo(parte.paroPendiente, t))) + '</p>'
        : '') +
      pintarListaDeTramos(t, editable) +
      (editable ? pintarAMano(t.hoy) : '') +
      '<div class="parte-tiempo-aviso" data-tramo-aviso="1" role="status" aria-live="polite"></div>' +
      '</div>';
  }

  /** Diseño §2.5: con un tramo corriendo no se firma. La misma vista que pinta el botón lo decide. */
  function elTiempoImpideFirmar(parte) {
    var t = vistaDelTiempo(parte);
    return !!(t && tramoQueCorre(t));
  }

  /** ¿Hay tramos? Entonces su Total es LA cifra de tiempo y «Tiempo en la obra» calla (diseño §2.4). */
  function hayTramos(parte) {
    var t = vistaDelTiempo(parte);
    return !!(t && t.tramos.length);
  }

  function pintarHoras(parte, editable) {
    var callaLaDuracion = hayTramos(parte);
    return (
      '<section class="parte-horas">' +
      '<h4 class="parte-horas-titulo">' + esc(TEXTOS.horasTitulo) + '</h4>' +
      pintarTiempo(parte, editable) +
      '<div class="parte-horas-par">' +
      campoHora(TEXTOS.entrada, parte.entrada, 'entrada', editable) +
      campoHora(TEXTOS.salida, parte.salida, 'salida', editable) +
      '</div>' +
      '<div data-parte-duracion="1" aria-live="polite"' + (callaLaDuracion ? ' data-parte-duracion-callada="1"' : '') + '>' +
      pintarDuracion(parte.entrada, parte.salida, editable, callaLaDuracion) + '</div>' +
      '<div class="parte-horas-par">' +
      campo(TEXTOS.desplazamiento, parte.desplazamientos, 'desplazamientos', editable, 'number', null, null, TEXTOS.sinApuntar) +
      campo(TEXTOS.kilometros, editable ? parte.kilometros : numeroParaLeer(parte.kilometros), 'kilometros', editable, 'number', TEXTOS.km, null, TEXTOS.sinApuntar) +
      '</div>' +
      '</section>'
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════════════════
  // SCRUM-1175 (916a, PR-C) · LOS DATOS DEL PARTE, RECOGIDOS AL FINAL.
  //
  // Obra, REF, técnicos, tipo y notas ocupaban la primera pantalla entera, todos antes que el
  // trabajo. Ahora van al final, cada uno en una línea que se abre (`<details>` nativo: teclado y
  // lector de pantalla gratis, sin JS para abrir). 🔴 SIN RETIRAR NI UN CAMPO: plegado no es
  // quitado. Cada campo sigue en el DOM con su `data-parte-campo` y su cable (lo exige el
  // inventario de `tests/scrum1175c-datos-del-parte-plegados.test.mjs`).
  //
  // El RESUMEN de cada línea se calcula aquí y se recalcula al escribir (`refrescarResumen`), con
  // la MISMA función: dos cálculos para el mismo dato acabarían diciendo cosas distintas.
  // ═══════════════════════════════════════════════════════════════════════════════════════
  var NOTAS_RESUMEN_MAX = 28;

  function resumenDe(clave, v) {
    if (clave === 'obra') {
      var partes = [v.obra, v.referencia].map(function (x) { return String(x == null ? '' : x).trim(); })
        .filter(Boolean);
      return partes.length ? partes.join(' · ') : TEXTOS.sinObraNiReferencia;
    }
    if (clave === 'tipo') return v.tipo && ETIQUETA_TIPO[v.tipo] ? ETIQUETA_TIPO[v.tipo] : TEXTOS.sinElegir;
    if (clave === 'tecnicos') {
      var t = String(v.tecnicos == null ? '' : v.tecnicos).trim();
      return t || TEXTOS.sinTecnicos;
    }
    if (clave === 'notas') {
      var n = String(v.notas == null ? '' : v.notas).trim();
      if (!n) return TEXTOS.sinNotas;
      return n.length > NOTAS_RESUMEN_MAX ? n.slice(0, NOTAS_RESUMEN_MAX) + '…' : n;
    }
    return '';
  }

  function plegable(clave, titulo, resumen, cuerpo) {
    return (
      '<details class="parte-plegable" data-parte-plegable="' + esc(clave) + '">' +
      '<summary class="parte-plegable-cabeza">' +
      '<span class="parte-plegable-titulo">' + esc(titulo) + '</span>' +
      '<span class="parte-plegable-resumen" data-parte-resumen="' + esc(clave) + '">' + esc(resumen) + '</span>' +
      '</summary>' +
      '<div class="parte-plegable-cuerpo">' + cuerpo + '</div>' +
      '</details>'
    );
  }

  function pintarDatosDelParte(parte, editable) {
    var tecnicos = (parte.tecnicos || []).join(', ');
    var valores = { obra: parte.obra, referencia: parte.referencia, tipo: parte.tipo, tecnicos: tecnicos, notas: parte.notas };
    return (
      '<section class="parte-datos-del-parte" data-parte-datos-del-parte="1">' +
      '<h4 class="parte-datos-del-parte-titulo">' + esc(TEXTOS.datosTitulo) + '</h4>' +
      plegable('obra', TEXTOS.obraYReferencia, resumenDe('obra', valores),
        '<div class="parte-datos">' +
        campo(TEXTOS.obra, parte.obra, 'obra', editable, null, null, TEXTOS.pistaObra) +
        campo(TEXTOS.referencia, parte.referencia, 'referencia', editable, null, null, TEXTOS.pistaReferencia) +
        '</div>') +
      plegable('tipo', TEXTOS.tituloTipo, resumenDe('tipo', valores), pintarTipo(parte.tipo, editable)) +
      // 🔴 EDITABLE, aunque venga PRELLENADO de los asignados del Trabajo (SCRUM-818): el parte es
      // la prueba de lo que PASÓ, y si el técnico lo cambia, eso es el dato.
      plegable('tecnicos', TEXTOS.tecnicos, resumenDe('tecnicos', valores),
        '<div class="parte-datos">' +
        campo(TEXTOS.tecnicos, tecnicos, 'tecnicos', editable, null, null, TEXTOS.pistaTecnicos) +
        '</div>') +
      plegable('notas', TEXTOS.notas, resumenDe('notas', valores),
        '<div class="parte-datos">' +
        campo(TEXTOS.notas, parte.notas, 'notas', editable, null, null, TEXTOS.pistaNotas) +
        '</div>') +
      '</section>'
    );
  }

  /**
   * Pinta el parte entero dentro de `contenedor`.
   *
   * Devuelve `false` y NO pinta si el parte viene sin líneas legibles: ver `lineasOCeguera`.
   */
  function renderParte(contenedor, parte) {
    var lineas = lineasOCeguera(parte);
    if (!contenedor || !parte || lineas === null) return false;

    var editable = !!(parte.puedeEditarContenido && parte.puedeEditarContenido.ok);

    contenedor.innerHTML =
      // SCRUM-1722 · sin `style=`: la cabecera, las tarjetas y su ritmo viven en styles.css (bloque S4).
      '<header class="parte-cabecera" data-ficha="parte:' + esc(parte.id) + '">' +
      pintarMigaDelTrabajo(parte) +
      '<h3 class="parte-cabecera-numero">' +
      // SCRUM-1697 · «· Visita n de m» llega DESPUÉS, cuando se ha leído el trabajo (`pintarVisita`).
      esc(parte.numero) + ' <span data-parte-visita="1"></span></h3>' +
      '<p class="parte-cabecera-cliente">' +
      esc(parte.clienteNombre || '') + '</p>' +
      // SCRUM-1822 · UNA ranura, dos estados: el candado con su motivo, o «Editar». Nunca los dos.
      pintarCandado(parte, editable) + pintarEditar(editable) + '</header>' +
      // SCRUM-1662 (d) · la tarea del trabajo, lo primero que se lee. Sin tarea no pinta nada.
      pintarQueHayQueHacer(parte) +
      // SCRUM-1940 · y justo debajo, los puntos PROPIOS de este parte (y, en borrador, dónde añadirlos).
      pintarPuntosPropios(parte, editable) +
      // 🔴 SCRUM-1693 · FIRMADO = EL ORDEN DE UN PAPEL: los datos del documento arriba y las
      // firmas que lo cierran al final. El BORRADOR no cambia (SCRUM-1175 PR-C: allí manda lo que
      // se apunta, y los datos van plegados al final). Lo fija `tests/scrum1693-…`.
      (editable ? '' : pintarDatosDelParte(parte, editable)) +
      // 🔴 SCRUM-818 · LOS SIETE SON CAMPOS DE VERDAD, medidos campo a campo en el PASO 0
      // ejecutando `permisoDeCampos`. Entrada, salida, desplazamiento y kilómetros viven en su
      // paso (SCRUM-1175 PR-A); obra, REF, técnicos, tipo y notas, plegados al final (PR-C).
      pintarHoras(parte, editable) +
      // SCRUM-2198 · la lista de comprobación de una revisión (`parteLista.js`). Sin lista no pinta nada.
      (window.parteLista ? window.parteLista.pintar(parte, editable) : '') +
      // El dictado solo tiene sentido mientras el contenido se pueda tocar: ofrecerlo en un parte
      // firmado sería enseñar un camino que el siguiente paso cierra con un 409.
      // SCRUM-1675 · con lo que quedó dictado en este móvil, si lo hay.
      (editable ? pintarDictado((leerBorradorDelDictado(parte.id) || {}).texto) : '') +
      pintarBloque('mano_obra', lineas, editable) +
      pintarBloque('materiales', lineas, editable) +
      // SCRUM-1938 · las FOTOS (antes / después), entre Materiales y las firmas: el orden del papel —lo
      // que se hizo, la prueba en imágenes y al final las firmas que lo cierran—. La pieza y sus textos
      // viven en `parteFotos.js`; firmado y sin fotos no pinta nada.
      (typeof window.partePintarFotosHtml === 'function' ? window.partePintarFotosHtml(parte, editable) : '') +
      // SCRUM-1982 · «+ Gasto» sin salir del parte, junto a las fotos (lo que se gastó en la obra).
      pintarGastoDelParte(parte) +
      // SCRUM-1762d · LA LATERAL DEL ESCRITORIO (patrón de la ficha del trabajo, SCRUM-1768): las firmas
      // y las salidas del parte firmado van juntas en un contenedor que SOLO es contenedor. Por debajo
      // de 1200 px se disuelve (`display: contents`, styles.css) y el parte queda como estaba: mismos
      // nodos, mismo orden, mismo tabulador. Ni texto ni acción nuevos.
      '<div class="parte-lateral" data-parte-lateral="1">' +
      pintarLasDosFirmas(parte) +
      pintarVolverAlTrabajo(parte, editable) +
      pintarDescargarPdf(parte, editable) +
      pintarEnviarPorWhatsApp(parte) +
      // SCRUM-915b · del parte firmado, al presupuesto con sus líneas. Sólo `firmado` y con trabajo.
      pintarHacerPresupuesto(parte) +
      '</div>' +
      (editable ? pintarDatosDelParte(parte, editable) : '');

    return true;
  }

  // ═══════════════════════════════════════════════════════════════════════════════════
  // 🔴 SCRUM-1677 · UN PARTE FIRMADO NO ES UN CALLEJÓN SIN SALIDA.
  //
  // Medido en yaqu.app (SCRUM-1658): tras las dos firmas la página no tenía ni un botón, y la
  // cabecera no enlazaba al trabajo en NINGÚN estado. Dos salidas, las dos al mismo sitio
  // (`jobs-detail`, el mismo camino que `albaranDetailView.js` usa para su trabajo):
  //   · la miga de la cabecera, en TODOS los estados;
  //   · «Volver al trabajo» como acción, en cuanto el parte deja de ser editable (firmado/facturado).
  //
  // Sin `jobId` no hay a dónde volver y no se pinta nada (un parte puede no colgar de un trabajo).
  // Sin nombre de cliente la miga no se pinta: el literal firmado lleva el cliente, y recortarlo a
  // «← Trabajo» sería un texto que nadie ha firmado. «Volver al trabajo» sí sale (no lo nombra).
  // ═══════════════════════════════════════════════════════════════════════════════════
  function tieneTrabajo(parte) {
    return parte && parte.jobId !== null && parte.jobId !== undefined && parte.jobId !== '';
  }

  // ═══════════════════════════════════════════════════════════════════════════════════
  // SCRUM-1982 · «+ GASTO» DENTRO DEL PARTE.
  //
  // Literal del fundador (8-dic): «poder añadir gasto en el parte no solo fuera, al igual que imágenes».
  // Abre EL MISMO modal que la ficha del trabajo (`abrirAltaDeGasto`, gastosDelTrabajo.js: el corto al
  // operario, el completo al jefe), ya ligado al trabajo del parte. Cero flujo nuevo, cero texto nuevo:
  // «+ Gasto» es el firmado nº35 (SCRUM-1656 c.23140).
  //
  // 🔴 TAMBIÉN EN EL PARTE FIRMADO, y es a propósito: el gasto NO es contenido del parte. Cuelga del
  // TRABAJO (`jobId`, decisión del fundador SCRUM-1898 c.23115), no toca ni una línea del parte y la
  // firma no lo congela; el ticket de la ferretería llega a menudo después de firmar. Lo que el parte
  // firmado sí congela (líneas, horas, fotos) sigue congelado.
  //
  // Sin trabajo no hay a qué colgar el gasto: no se pinta. Sin modal cargado, tampoco.
  // ═══════════════════════════════════════════════════════════════════════════════════
  function pintarGastoDelParte(parte) {
    if (!tieneTrabajo(parte)) return '';
    if (typeof window.hayAltaDeGasto !== 'function' || !window.hayAltaDeGasto()) return '';
    var t = window.TEXTOS_GASTOS_DEL_TRABAJO;
    if (!t || !t.boton) return '';
    // SCRUM-1994 · y a su lado, el RASTRO: «N gastos en este trabajo» (al jefe, con su importe), que lleva
    // a la pestaña «Gastos» del trabajo. Nace escondido y vacío: lo rellena `atarGastoDelParte` tras guardar,
    // cuando la lista LLEGA. Si la carga falla, se queda como estaba (no pude mirar ≠ no hay).
    return '<div class="parte-gasto"><button type="button" class="btn btn-secondary" data-parte-gasto="1">' +
      esc(t.boton) + '</button>' +
      '<button type="button" class="btn-ghost btn-sm job-toolbar-btn-44 parte-gasto-resumen" data-parte-gasto-resumen="1" hidden></button>' +
      '</div>';
  }

  /**
   * SCRUM-1994 · literal del fundador (9-dic): «los gastos cuando los añades en un parte de trabajo como que
   * se añaden y no queda muestra de que se han añadido». La confirmación al guardar YA existía (los dos
   * modales lanzan el toast «✓ Gasto añadido a este trabajo.»); lo que faltaba es lo que QUEDA: tras guardar,
   * el resumen se pide (`GET /admin/jobs/:id/gastos`, la ruta de la pestaña) y se queda junto al botón.
   * `o.irATrabajoEnPestana` es la costura del test; en el panel, `abrirTrabajoEnPestana` (jobDetailView.js).
   */
  function atarGastoDelParte(contenedor, parte, pedir, o) {
    if (!contenedor.querySelector || !tieneTrabajo(parte)) return;
    var boton = contenedor.querySelector('[data-parte-gasto]');
    if (!boton) return;
    var resumen = contenedor.querySelector('[data-parte-gasto-resumen]');
    var opc = o || {};
    var veEconomia = function () { return typeof window.puedeVerEconomia === 'function' && !!window.puedeVerEconomia(window.appUserRole); };
    var monedaDeLaCasa = function () { return (window.appLocale && window.appLocale.currency) || 'EUR'; };
    var ponerResumen = function (texto) {
      resumen.textContent = texto;
      resumen.hidden = !texto;
    };
    var cargarResumen = function () {
      if (!resumen || typeof pedir !== 'function' || typeof window.resumenDeGastosEnElParte !== 'function'
        || typeof window.pedirGastosDelTrabajo !== 'function') return Promise.resolve();
      // La ruta la sabe la ficha del Trabajo (`pedirGastosDelTrabajo`, jobDetailView.js): el parte no habla
      // con la API de Trabajos (guard estructural de SCRUM-366).
      return Promise.resolve().then(function () { return window.pedirGastosDelTrabajo(parte.jobId, pedir); }).then(function (r) {
        ponerResumen(window.resumenDeGastosEnElParte(r && r.gastos, veEconomia(), monedaDeLaCasa()));
      }, function () { /* la carga falló: el resumen se queda como estaba (no se dice «no hay») */ });
    };
    // SCRUM-1994b · AL ABRIR, el rastro sale de la cuenta que trae el PROPIO parte (`gastosDelTrabajo` de
    // `GET /admin/partes/:id`): ni una petición más (contrato de SCRUM-1697). Sin la clave o con `null`
    // («no pude mirar»), escondido, como antes; nunca «0 gastos». El importe, solo si este rol ve la
    // economía (el servidor ya no se lo manda al técnico; esto es la segunda llave).
    var g = parte.gastosDelTrabajo;
    if (resumen && g && typeof g === 'object' && typeof window.resumenDeLaCuentaDeGastos === 'function') {
      ponerResumen(window.resumenDeLaCuentaDeGastos(g.cuenta, veEconomia() ? g.importe : null, g.moneda || monedaDeLaCasa()));
    }
    if (resumen) {
      resumen.addEventListener('click', function () {
        var ir = typeof opc.irATrabajoEnPestana === 'function' ? opc.irATrabajoEnPestana : window.abrirTrabajoEnPestana;
        if (typeof ir === 'function') ir(parte.jobId, 'gastos');
      });
    }
    boton.addEventListener('click', function () {
      // El título del trabajo no viaja con el parte: el modal corto lo omite y el del jefe dice «Trabajo».
      window.abrirAltaDeGasto({ id: parte.jobId, titulo: '' }, cargarResumen);
    });
    // 🔴 La LISTA no se pide al ABRIR: el parte abre con UNA petición (contrato de SCRUM-1697, que fijan los
    // tests de 1938/1945). Lo que se enseña al abrir es la cuenta que ya trae el parte (arriba, SCRUM-1994b).
  }

  // ═══════════════════════════════════════════════════════════════════════════════════
  // SCRUM-1662 (d) · «QUÉ HAY QUE HACER», EN LA HOJA DEL PARTE.
  //
  // El operario abre el parte en la obra: lo primero que necesita es lo que el jefe le encargó, sin
  // volver a la ficha del trabajo. Por eso va justo debajo de la cabecera, en TODOS los estados.
  //
  //   · El dato viene DENTRO del parte (`GET /admin/partes/:id`, pieza (c), decisión en c.21964): el
  //     servidor lo lee del trabajo en cada GET y ya aplica la puerta del técnico. Esta vista NO pide
  //     el trabajo: hacerlo tumbaba `scrum1697` ①bis y `scrum366` (medido, c.21962).
  //   · SOLO LECTURA. La tarea se escribe en el trabajo; un editor aquí pediría textos de guardado y
  //     de error que nadie ha firmado (regla 39).
  //   · SIN TAREA NO HAY LÍNEA (c.21801): ni rótulo sobre nada, ni un «Sin tarea» inventado. Vale
  //     también para un servidor que aún no mande la clave, y para cualquier cosa que no sea texto.
  //   · No entra en lo que se firma ni en el PDF: es una ayuda de pantalla, no un dato del documento.
  //
  // Lo fija `tests/scrum1662d-parte-pinta-que-hay-que-hacer.test.mjs`.
  // ═══════════════════════════════════════════════════════════════════════════════════
  function pintarQueHayQueHacer(parte) {
    var tarea = typeof parte.queHayQueHacer === 'string' ? parte.queHayQueHacer.trim() : '';
    if (!tarea) return '';
    return '<section class="parte-tarea" data-parte-tarea="1">' +
      '<h4 class="parte-tarea-titulo">' + esc(TEXTOS.queHayQueHacer) + '</h4>' +
      // SCRUM-1940 · «Del trabajo»: de dónde viene este párrafo, frente a los puntos propios del parte.
      '<p class="parte-tarea-origen">' + esc(TEXTOS.delTrabajo) + '</p>' +
      // `.detail-tarea` es el párrafo de la ficha del trabajo: conserva los saltos del jefe.
      '<p class="detail-tarea">' + esc(tarea) + '</p></section>';
  }

  // ═══════════════════════════════════════════════════════════════════════════════════
  // SCRUM-1940 · LOS «QUÉ HAY QUE HACER» PROPIOS DE ESTE PARTE.
  //
  // Pedido del PILOTO-1 (4-dic): además de la tarea heredada del trabajo (arriba, de solo lectura, con
  // «Del trabajo»), el admin o el operario apuntan puntos que son SOLO de este parte. Van en un bloque
  // HERMANO, pegado debajo (en la hoja se leen como una sola tarjeta), y no dentro del heredado: ése es
  // de solo lectura (SCRUM-1662d ④) y se queda así.
  //
  //   · Se distinguen por la FORMA, sin rótulo nuevo: el heredado es un párrafo bajo «Del trabajo»; los
  //     propios, una lista.
  //   · BORRADOR: cada punto con «Quitar», y una casilla con «Añadir». FIRMADO: la lista, sin nada que
  //     pulsar (el servidor además lo cierra: `permisoDeCampos`, 409 `parte_locked`). Firmado y sin
  //     puntos, nada.
  //   · El rótulo «Qué hay que hacer» sale aquí SOLO si arriba no salió (trabajo sin tarea) y hay puntos
  //     que rotular: una vez por hoja, y nunca sobre nada (SCRUM-1662d ③). Sin tarea ni puntos, en
  //     borrador queda la casilla sola, con el rótulo como pista dentro.
  //   · Reusa textos firmados, sin estrenar ninguno: «Añadir» y «Quitar» (SCRUM-1939, c.23182) y
  //     `noSeGuardoElCambio` (c.18288) cuando el guardado falla.
  //   · No entra en lo que se firma ni en el PDF, como la tarea del trabajo.
  //
  // Lo fija `tests/scrum1940-parte-puntos-propios-vista.test.mjs`.
  // ═══════════════════════════════════════════════════════════════════════════════════
  function puntosPropiosDe(parte) {
    var v = parte && parte.queHayQueHacerPropio;
    if (!Array.isArray(v)) return [];
    return v.filter(function (p) { return typeof p === 'string' && p.trim() !== ''; })
      .map(function (p) { return p.trim(); });
  }

  function hayTareaDelTrabajo(parte) {
    return typeof parte.queHayQueHacer === 'string' && parte.queHayQueHacer.trim() !== '';
  }

  function pintarPuntosPropios(parte, editable) {
    var puntos = puntosPropiosDe(parte);
    if (!puntos.length && !editable) return '';
    var html = '<section class="parte-tarea-propia" data-parte-tarea-propia="1">';
    if (!hayTareaDelTrabajo(parte) && puntos.length) {
      html += '<h4 class="parte-tarea-titulo">' + esc(TEXTOS.queHayQueHacer) + '</h4>';
    }
    if (puntos.length) {
      html += '<ul class="parte-tarea-puntos">';
      for (var i = 0; i < puntos.length; i++) {
        html += '<li class="parte-tarea-punto"><span class="parte-tarea-punto-texto">' + esc(puntos[i]) + '</span>' +
          (editable
            ? '<button type="button" class="parte-tarea-quitar" data-parte-punto-quitar="' + i + '">' + esc(TEXTOS.tramoQuitar) + '</button>'
            : '') +
          '</li>';
      }
      html += '</ul>';
    }
    if (editable) {
      html += '<div class="parte-tarea-anadir">' +
        '<input type="text" class="detail-tarea-campo parte-tarea-nueva" data-parte-punto-nuevo="1" maxlength="500"' +
        ' placeholder="' + esc(TEXTOS.queHayQueHacer) + '" aria-label="' + esc(TEXTOS.queHayQueHacer) + '">' +
        '<button type="button" class="btn btn-secondary parte-tarea-anadir-boton" data-parte-punto-anadir="1">' +
        esc(TEXTOS.aManoAnadir) + '</button></div>';
    }
    return html + '</section>';
  }

  /**
   * El cable de los puntos propios: «Añadir» (o Intro en la casilla) y «Quitar». El PATCH reemplaza la
   * lista ENTERA (`queHayQueHacerPropio`). Si falla, el bloque se repinta con lo que había y se dice con
   * `noSeGuardoElCambio`; lo tecleado se queda en la casilla para no perderlo.
   */
  function atarPuntosPropios(contenedor, parte, parteId, pedir, movil) {
    var seccion = contenedor.querySelector && contenedor.querySelector('[data-parte-tarea-propia]');
    if (!seccion) return;
    var editable = !!(parte.puedeEditarContenido && parte.puedeEditarContenido.ok);
    if (!editable) return;

    var seVe = function () { return contenedor.querySelector('[data-parte-tarea-propia]') === seccion; };
    var repintar = function (aviso, tecleado) {
      if (!seVe()) return;
      var molde = document.createElement('div');
      molde.innerHTML = pintarPuntosPropios(parte, editable);
      var nueva = molde.firstChild;
      if (!nueva) return;
      seccion.replaceWith(nueva);
      if (aviso) {
        var p = document.createElement('p');
        p.className = 'parte-tarea-aviso';
        p.setAttribute('role', 'alert');
        p.setAttribute('data-parte-punto-aviso', '1');
        p.textContent = aviso;
        nueva.appendChild(p);
      }
      atarPuntosPropios(contenedor, parte, parteId, pedir, movil);
      var casilla = nueva.querySelector('[data-parte-punto-nuevo]');
      if (casilla && tecleado) casilla.value = tecleado;
    };

    var ocupado = false;
    var retocado = false;
    /** La lista va entera: si la de aquí puede ser vieja se relee antes de mandarla, que otro puede haber apuntado un punto. */
    var hayQueReleerla = function () { return !!(parte.copiaDe || (movil && (movil.leer() || movil.listaVieja))); };
    // Nombre ÚNICO a propósito: el censo de vocabulario (SCRUM-1194d) sigue un salto por el nombre de la
    // función que envuelve la llamada, y un `guardar` a secas metía como llamadoras a todas las pantallas
    // que tienen otro `guardar`.
    var guardarPuntosPropios = async function (lista, tecleado, seQuedoAtras, solo, quitado) {
      if (ocupado || (solo && !tecleado)) return;   // dos toques seguidos son UN gesto
      ocupado = true;
      var enElMovil = !!(movil && tecleado) && movil.poner(tecleado);
      // Lo que ya esté escrito en la casilla y no es de este guardado se queda en ella.
      var loDeLaCasilla = function () { var v = casilla ? String(casilla.value || '') : ''; return tecleado && v.trim() === tecleado ? '' : v; };
      if (tecleado && casilla) casilla.readOnly = true; // mientras viaja: no se sabría si se corrige éste o se empieza otro
      try {
        // SCRUM-2198r · la lista va ENTERA: el que se quedó atrás se añade a la que haya ahora en YaQu, que otro puede haber tocado.
        if (seQuedoAtras) {
          var hay = puntosPropiosDe(await pedir('/admin/partes/' + parteId));
          if (quitado !== undefined) lista = hay.filter(function (_, j) { return j !== hay.indexOf(quitado); });
          else lista = hay.indexOf(tecleado) === -1 ? hay.concat([tecleado]) : hay;
        }
        var r = await pedir('/admin/partes/' + parteId, {
          method: 'PATCH',
          body: JSON.stringify({ queHayQueHacerPropio: lista }),
        });
        parte.queHayQueHacerPropio = r && Array.isArray(r.queHayQueHacerPropio) ? r.queHayQueHacerPropio : lista;
        alDiaLaCopia(parte, r);
        ocupado = false;
        if (movil) movil.listaVieja = false;
        if (movil && tecleado) movil.poner('');
        if (!seVe()) return;
        // SCRUM-2198r · lo que se haya escrito mientras viajaba se queda; y si ha subido solo, el cursor no se mueve de donde esté.
        var conCursor = !solo || document.activeElement === casilla;
        repintar(null, loDeLaCasilla());
        var nuevaCasilla = contenedor.querySelector('[data-parte-punto-nuevo]');
        if (conCursor && nuevaCasilla && nuevaCasilla.focus) nuevaCasilla.focus();
      } catch (e) {
        ocupado = false;
        if (casilla) casilla.readOnly = false;
        if (movil && !noLoQuiere(e)) movil.listaVieja = true; // no se sabe qué hay ya en YaQu
        if (movil && tecleado) {
          if (noLoQuiere(e)) movil.poner('');
          else if (await movil.noSubio(e)) { decirSiSeHaIdo(contenedor, parteId, TEXTOS.noSeGuardoElCambio, e); return; }
          var dicho = solo && seVe() && contenedor.querySelector('[data-parte-punto-aviso]');
          if (dicho) { if (!e.sinRed) yaHayConexion(dicho, TEXTOS.noSeGuardoElCambio); return; } // ya está dicho
        }
        // SCRUM-1762ca · el reintento que nadie ha pedido solo se dice si YaQu no lo quiere: ya no está en el móvil.
        if (!seVe()) { if (!solo || noLoQuiere(e)) decirSiSeHaIdo(contenedor, parteId, e && e.sinRed === true && enElMovil ? TEXTOS.sinConexionSeQuedaAqui : TEXTOS.noSeGuardoElCambio, e); return; }
        var estaba = solo && document.activeElement === casilla;
        var aMedias = loDeLaCasilla();
        repintar(e && e.sinRed === true && enElMovil ? TEXTOS.sinConexionSeQuedaAqui : TEXTOS.noSeGuardoElCambio, tecleado);
        if (!tecleado) contenedor.querySelector('[data-parte-punto-nuevo]').value = aMedias;
        if (estaba) contenedor.querySelector('[data-parte-punto-nuevo]').focus();
      }
    };

    var casilla = seccion.querySelector('[data-parte-punto-nuevo]');
    var anadir = function () {
      var texto = casilla && typeof casilla.value === 'string' ? casilla.value.trim() : '';
      if (!texto) { if (casilla && casilla.focus) casilla.focus(); return; }
      guardarPuntosPropios(puntosPropiosDe(parte).concat([texto]), texto, hayQueReleerla());
    };
    // SCRUM-2198r · el que se quedó en el móvil vuelve a su casilla y se añade cuando se puede.
    if (movil) {
      movil.reintentar = function () {
        if (retocado && document.activeElement === casilla) {
          if (navigator.onLine !== false) yaHayConexion(contenedor.querySelector('[data-parte-punto-aviso]'), TEXTOS.noSeGuardoElCambio);
          return;
        }
        guardarPuntosPropios(null, movil.leer(), true, true);
      };
      if (movil.leer() && casilla && !casilla.value) casilla.value = movil.leer();
      // El que está pendiente se puede corregir o quitar en su casilla.
      if (casilla) casilla.addEventListener('input', function () {
        if (!movil.leer()) return;
        retocado = true;
        movil.poner(casilla.value.trim());
      });
    }
    var boton = seccion.querySelector('[data-parte-punto-anadir]');
    if (boton) boton.addEventListener('click', anadir);
    if (casilla) {
      casilla.addEventListener('keydown', function (ev) {
        if (ev && ev.key === 'Enter') { if (ev.preventDefault) ev.preventDefault(); anadir(); }
      });
    }
    var quitar = seccion.querySelectorAll ? seccion.querySelectorAll('[data-parte-punto-quitar]') : [];
    for (var q = 0; q < quitar.length; q++) {
      (function (b) {
        b.addEventListener('click', function () {
          var i = Number(b.getAttribute('data-parte-punto-quitar'));
          var lista = puntosPropiosDe(parte).filter(function (_, j) { return j !== i; });
          guardarPuntosPropios(lista, '', hayQueReleerla(), false, puntosPropiosDe(parte)[i]);
        });
      }(quitar[q]));
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════════════
  // 🔴 SCRUM-1822 (tramo ⓐ) · EL CANDADO DEL PARTE, EXPLICADO.
  //
  // Pedido del fundador (20-nov-2026, sobre el parte firmado PT-2026-010): «un parte ahora como que no
  // es editable... un boton arriba para editar y que se desbloqueen los campos». Medido el 25-nov: el
  // servidor ya manda POR QUÉ no se puede (`puedeEditarContenido.motivo`, `parteTrabajo.ts`) y esta
  // pantalla no lo pintaba en ningún sitio. Una ranura en la cabecera, con dos estados:
  //
  //   · NO EDITABLE → el motivo, TAL CUAL LLEGA. Ni se recorta, ni se le pone mayúscula, ni se le añade
  //     una palabra: la frase es del servidor y aquí no hay copia (firma: SCRUM-1656 comentario 22754).
  //     El candado es un dibujo de la hoja de estilos. Sin motivo no se pinta nada: un candado mudo no
  //     explica, y una frase de esta pantalla sería texto que nadie ha firmado (regla 39).
  //   · EDITABLE → «Editar», que deja el cursor en la primera casilla. No desbloquea nada porque en un
  //     borrador no hay nada bloqueado: dice arriba, donde se mira, que este parte se puede tocar.
  //
  // Esta pantalla NO decide el candado: lo lee (`editable` es `puedeEditarContenido.ok`).
  // Lo fija `tests/scrum1822-candado-explicado.test.mjs`.
  // ═══════════════════════════════════════════════════════════════════════════════════
  function pintarCandado(parte, editable) {
    if (editable) return ''; // el candado es sólo de lo que NO se puede editar
    var contenido = parte.puedeEditarContenido;
    var motivo = contenido && typeof contenido.motivo === 'string' ? contenido.motivo : '';
    if (!motivo.trim()) return '';
    return '<p class="parte-candado" data-parte-candado="1">' + esc(motivo) + '</p>';
  }

  function pintarEditar(editable) {
    if (!editable) return ''; // «Editar» es sólo de lo que SÍ se puede editar
    return '<button type="button" class="parte-editar" data-parte-editar="1">' + esc(TEXTOS.editar) + '</button>';
  }

  /** «Editar» → la primera casilla del parte, en el orden en que se pinta. */
  function atarEditar(contenedor) {
    var boton = contenedor.querySelector ? contenedor.querySelector('[data-parte-editar]') : null;
    if (!boton) return;
    boton.addEventListener('click', function () {
      var primera = contenedor.querySelector('[data-parte-campo]');
      if (primera && typeof primera.focus === 'function') primera.focus();
    });
  }

  function pintarMigaDelTrabajo(parte) {
    if (!tieneTrabajo(parte) || !parte.clienteNombre) return '';
    return '<nav class="detail-migas"><button type="button" class="detail-miga-link" data-parte-al-trabajo="1">' +
      esc(TEXTOS.trabajoDelCliente.replace('{cliente}', parte.clienteNombre)) + '</button></nav>';
  }

  function pintarVolverAlTrabajo(parte, editable) {
    if (editable || !tieneTrabajo(parte)) return '';
    // Primaria SOLO si ya no queda ninguna firma por dar: con una pendiente, su botón sigue ahí y no
    // se le pone otro verde al lado (y la firma del cliente es verde: SCRUM-1676).
    var nadaPendiente = !!(parte.firmoElCliente && parte.firmoElTecnico);
    // SCRUM-352: la clase se escribe COMPLETA en cada rama (censo del front por AST/texto; una
    // variante partida a mitad de atributo no se reconoce como clase de botón).
    var boton = nadaPendiente
      ? '<button type="button" class="btn btn-primary" data-parte-volver-al-trabajo="1">' + esc(TEXTOS.volverAlTrabajo) + '</button>'
      : '<button type="button" class="btn btn-secondary" data-parte-volver-al-trabajo="1">' + esc(TEXTOS.volverAlTrabajo) + '</button>';
    return '<div class="parte-salida-trabajo" data-parte-salida="1">' + boton + '</div>';
  }

  /** Las dos salidas, atadas. `o.irAlTrabajo` es la costura del test; en el panel es `renderAppView`. */
  function atarSalidasAlTrabajo(contenedor, parte, o) {
    if (!contenedor.querySelectorAll || !tieneTrabajo(parte)) return;
    var ir = typeof o.irAlTrabajo === 'function'
      ? o.irAlTrabajo
      : function (jobId) { if (window.renderAppView) window.renderAppView('jobs-detail', { jobId: jobId }); };
    var botones = contenedor.querySelectorAll('[data-parte-al-trabajo],[data-parte-volver-al-trabajo]');
    for (var i = 0; i < botones.length; i++) {
      botones[i].addEventListener('click', function () { ir(parte.jobId); });
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════════════
  // SCRUM-1695 · «HACER ALBARÁN CON ESTE PARTE» (N5), para el parte y para «Partes por valorar».
  //
  // · Si se puede lo dice el SERVIDOR (`puedeHacerAlbaran`, sólo a la oficina: al técnico la clave no le
  //   viaja). Aquí no se repite la regla: sin un `ok` que sea `true`, no hay botón.
  // · No crea nada: abre la hoja de alta del trabajo con ESTE parte elegido (`altaAlbaran`, el argumento
  //   de un solo uso de SCRUM-606). El alta sigue teniendo un solo sitio (SCRUM-303).
  // · Secundario siempre: el primario es «Volver al trabajo» en el parte y «Guardar precios» en la oficina.
  // ═══════════════════════════════════════════════════════════════════════════════════
  function salidaAlbaranDelParte(parte) {
    if (typeof document === 'undefined' || !tieneTrabajo(parte)) return null;
    if (!parte.puedeHacerAlbaran || !(parte.puedeHacerAlbaran.ok === true)) return null;
    var boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'btn btn-secondary parte-salida-albaran';
    boton.setAttribute('data-parte-albaran', String(parte.id));
    boton.textContent = TEXTOS.hacerAlbaran;
    boton.addEventListener('click', function () {
      if (window.renderAppView) window.renderAppView('jobs-detail', { jobId: parte.jobId, altaAlbaran: { parteId: parte.id } });
    });
    return boton;
  }
  if (typeof window !== 'undefined') window.parteSalidaAlbaran = salidaAlbaranDelParte;

  /** En el detalle, N5 va en el bloque de «Volver al trabajo», debajo. */
  function atarHacerAlbaran(contenedor, parte) {
    var bloque = contenedor.querySelector ? contenedor.querySelector('[data-parte-salida]') : null;
    var boton = bloque && salidaAlbaranDelParte(parte);
    if (boton) bloque.appendChild(boton);
  }

  // ═══════════════════════════════════════════════════════════════════════════════════
  // SCRUM-915b · DEL PARTE FIRMADO, AL PRESUPUESTO CON TODO PUESTO.
  //
  // Pedido por el fundador (20-nov-2026): «que de un parte se pueda crear un presupuesto y te lleve
  // a la creacion de presupuestos con todo ya relleno y solo tenga que completarlo y emitirlo».
  // El gemelo es el albarán que nace del parte firmado (SCRUM-1740), y se decide igual:
  //   · SÓLO FIRMADO. En borrador las líneas aún se están apuntando; `facturado` no cuenta (1740).
  //   · SIN PRECIOS. Este parte es el del técnico (`serializeParteParaElTecnico`): no trae dinero, y
  //     aquí no se pide. El precio es lo que el profesional «completa» en el editor.
  //   · CON SU TRABAJO Y SU CLIENTE, por el camino que ya existe (`template.deTrabajo`, SCRUM-1274):
  //     el presupuesto nace colgado del trabajo (`job_id`) y al aceptarlo no se crea otro. Sin
  //     trabajo no hay botón: el editor sólo sabe dejar elegido el cliente de un trabajo.
  //   · LAS LÍNEAS, por el argumento de plantilla que ya existe (`template.lines`, SCRUM-140), en el
  //     orden en que esta pantalla las pinta: mano de obra y después materiales.
  //   · NADA SE ESCRIBE: ni en el parte ni en el servidor hasta que el profesional genere.
  // Rótulo: el de la ficha del trabajo para lo mismo (`+ ${L.quoteNew}`, SCRUM-1190). No es texto nuevo.
  //
  // Lo fija `tests/scrum915b-presupuesto-desde-el-parte.test.mjs`.
  // ═══════════════════════════════════════════════════════════════════════════════════
  function lineasParaElPresupuesto(parte) {
    var lineas = lineasOCeguera(parte);
    if (lineas === null) return [];
    var bloques = ['mano_obra', 'materiales']; // el orden de `renderParte`
    var salida = [];
    for (var b = 0; b < bloques.length; b++) {
      for (var i = 0; i < lineas.length; i++) {
        var l = lineas[i];
        if (!l || l.bloque !== bloques[b]) continue;
        var concepto = typeof l.descripcion === 'string' ? l.descripcion.trim() : '';
        if (!concepto) continue;
        // Una cantidad ilegible NO se convierte en 1: va en blanco y la pone quien hace el presupuesto.
        var unds = Number(l.unds);
        salida.push({ concept: concepto, qty: isFinite(unds) && unds > 0 ? unds : '' });
      }
    }
    return salida;
  }

  /**
   * ¿Firmado y sin facturar? Se lee de los DOS CANDADOS que el servidor manda ya resueltos, no del
   * nombre del estado: el contenido cerrado (`puedeEditarContenido` sólo abre en borrador) y los
   * precios aún abiertos (`puedeEditarPrecios` cierra al facturar y, desde SCRUM-2141, en un albarán). Es la regla de esta vista
   * («la pantalla no vuelve a decidir la regla») y, sin un candado, la respuesta es NO.
   *
   * La primera versión comparaba el estado con su nombre escrito aquí, y el trinquete de
   * SCRUM-1194d la leyó como un valor que esta pantalla le OFRECE a las rutas del parte. No lo es:
   * esta pantalla no manda el estado a ninguna, y así sigue sin nombrarlo.
   */
  function firmadoYSinFacturar(parte) {
    var contenido = parte && parte.puedeEditarContenido;
    var precios = parte && parte.puedeEditarPrecios;
    if (!contenido || !precios) return false;
    return contenido.ok === false && precios.ok === true;
  }

  // SCRUM-2141 · firmado y ya en un albarán: los precios están cerrados y no se factura ni se valora desde
  // aquí, pero las líneas siguen valiendo para un presupuesto, como antes de cerrarlos.
  function firmadoEnAlbaran(parte) {
    var contenido = parte && parte.puedeEditarContenido;
    var precios = parte && parte.puedeEditarPrecios;
    return !!contenido && !!precios && contenido.ok === false && precios.motivo === 'en_albaran';
  }

  /**
   * SCRUM-915c · UNA SOLA DEFINICIÓN de «este parte da para un presupuesto» y de lo que se le pasa al
   * editor (canon de SCRUM-831: una regla, un sitio). La usan las dos puertas de 915b —pintar el botón
   * y atarlo— y, por `window.partePlantillaDelPresupuesto`, quien ofrezca lo mismo desde fuera de esta
   * pantalla. `null` = no se ofrece. Helper pedido por el orquestador (acta §38); 915b no cambia.
   */
  function plantillaDelPresupuesto(parte) {
    if (!(firmadoYSinFacturar(parte) || firmadoEnAlbaran(parte)) || !tieneTrabajo(parte)) return null;
    var lines = lineasParaElPresupuesto(parte);
    if (!lines.length) return null;
    return {
      deTrabajo: {
        jobId: parte.jobId,
        customerId: parte.customerId !== null && parte.customerId !== undefined ? parte.customerId : null,
      },
      lines: lines,
    };
  }
  if (typeof window !== 'undefined') window.partePlantillaDelPresupuesto = plantillaDelPresupuesto;

  function pintarHacerPresupuesto(parte) {
    if (!plantillaDelPresupuesto(parte)) return '';
    var L = (typeof window !== 'undefined' && window.appLocale) || {};
    // Secundario SIEMPRE: la acción principal de un parte firmado es la firma que falte o volver.
    // Hueco y ancho, en `styles.css` (bloque S4 · SCRUM-915b): sin `style=` en la cadena (SCRUM-1773).
    return '<div class="parte-salida-presupuesto" data-parte-salida-presupuesto="1">' +
      '<button type="button" class="btn btn-secondary" data-parte-presupuesto="1">' +
      esc('+ ' + (L.quoteNew || 'Nuevo presupuesto')) + '</button></div>';
  }

  /** `o.irAlPresupuesto` es la costura del test; en el panel es `renderAppView`. */
  function atarHacerPresupuesto(contenedor, parte, o) {
    if (!contenedor.querySelector) return;
    var boton = contenedor.querySelector('[data-parte-presupuesto]');
    if (!boton) return;
    var ir = typeof o.irAlPresupuesto === 'function'
      ? o.irAlPresupuesto
      : function (template) { if (window.renderAppView) window.renderAppView('quotes-new', { template: template }); };
    boton.addEventListener('click', function () {
      var plantilla = plantillaDelPresupuesto(parte);
      if (plantilla) ir(plantilla);
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════════════════
  // 🔴 SCRUM-1780 · «+ Nueva factura» DEL PARTE FIRMADO — y el clic EMITE.
  //
  // A diferencia de «+ Nuevo presupuesto», que abre un editor, la ruta (`POST /admin/partes/:id/facturar`,
  // #3454) emite una F1 en un solo paso, y una factura emitida no se edita ni se borra (regla 29). Por
  // eso el botón NO emite: abre una confirmación EN LA PÁGINA —el patrón de SCRUM-993, `.alert.info`
  // + fila de botones, sin modal ni título— y sólo «Emitir factura» llama a la ruta.
  //
  // Decisiones del orquestador por delegación del fundador (SCRUM-1656 c.21978), TODAS literales:
  //   · nº15 · el rótulo «+ Nueva factura»; sin estado deshabilitado con texto propio.
  //   · nº18 B · VISIBILIDAD FAIL-CLOSED: sólo el admin, sólo con `appDocumentoSuelto === 'factura'`
  //     ESTRICTO (el mismo veredicto que el 409 `facturacion_no_disponible` de la ruta; `undefined` NO
  //     pinta, al revés que `rotulosDelDocumento`, que elige continuidad para un RÓTULO, no para emitir),
  //     firmado y sin facturar (los dos candados: desde 1780i `puedeEditarPrecios` cierra con `invoiceId`),
  //     `invoiceId === null` y `sinValorar === false` (los manda 1780i SÓLO al admin). Cualquier dato que
  //     falte o venga de otra forma = no se ofrece.
  //   · nº18 C · la pregunta, «Emitir factura» (`rotulosDelDocumento.accionPrimaria`) y «Cancelar»; al
  //     emitir, «Factura emitida» (`avisoEmitido`) y se abre la factura. Error = `errorAlEmitir`: con la
  //     visibilidad de B sólo queda la carrera (otro lo facturó, alguien quitó un precio).
  // ═══════════════════════════════════════════════════════════════════════════════════════
  function puedeFacturarse(parte) {
    if (typeof window === 'undefined') return false;
    if (window.appUserRole !== 'admin') return false;
    if (window.appDocumentoSuelto !== 'factura') return false;
    if (!firmadoYSinFacturar(parte)) return false;
    // SCRUM-1695 · ya en un albarán, el trabajo se factura por SU ALBARÁN: ofrecerlo también aquí serían dos
    // facturas del mismo trabajo (SCRUM-1986), y ninguna se borra. Sin la clave, como siempre.
    if (parte.situacionAlbaran === 'en_albaran') return false;
    return parte.invoiceId === null && parte.sinValorar === false;
  }
  if (typeof window !== 'undefined') window.partePuedeFacturarse = puedeFacturarse;

  // ═══════════════════════════════════════════════════════════════════════════════════════
  // SCRUM-1899 P1 · EL PARTE FIRMADO SIN VALORAR ENSEÑA EL CAMINO A LA FACTURA.
  // Versión: Hotfix del piloto (SCRUM-1893).
  //
  // El técnico cierra el parte SIN precios por diseño (parteOficinaView.js, cabecera), así que el caso
  // NORMAL es «firmado y sin valorar»: ahí `puedeFacturarse` dice que no y el hueco de «+ Nueva factura»
  // se quedaba vacío, sin decir adónde ir. Los precios se ponen en «Partes por valorar» (`partes-oficina`),
  // a la que sólo se llegaba por el menú. Ahora, en ESE hueco, «Poner precios» abre esa pantalla con ESTE
  // parte ya abierto; y allí, al guardar los precios, sale la «+ Nueva factura» de siempre.
  //
  // · LA MISMA REGLA que `puedeFacturarse` (admin, modo factura ESTRICTO, firmado y sin facturar,
  //   `invoiceId === null`) salvo la última: aquí `sinValorar === true`, también ESTRICTO. Un servidor que
  //   no mande el campo no pinta nada (fail-closed, nº18 B de 1780).
  // · Rótulo «Poner precios»: FIRMADO por el orquestador por delegación del fundador, SCRUM-1656
  //   comentario 23161 (uso nº41, 3-dic-2026; opción A de la propuesta de S4). Es la única cadena nueva.
  //   Registro: docs/microcopy/2026-12-03-SCRUM-1899-poner-precios.md.
  // · No escribe nada: sólo navega. Secundario: la primaria del parte es otra (sesion-4, canon 823).
  // ═══════════════════════════════════════════════════════════════════════════════════════
  function faltanPreciosParaFacturar(parte) {
    if (typeof window === 'undefined') return false;
    if (window.appUserRole !== 'admin') return false;
    if (window.appDocumentoSuelto !== 'factura') return false;
    if (!firmadoYSinFacturar(parte)) return false;
    return parte.invoiceId === null && parte.sinValorar === true;
  }

  /** El botón «Poner precios» como NODO (mismo contrato que `salidaFacturaDelParte`). `null` = no se ofrece. */
  function salidaValorarDelParte(parte, o) {
    o = o || {};
    if (!faltanPreciosParaFacturar(parte) || typeof document === 'undefined') return null;
    var ir = typeof o.irAValorar === 'function' ? o.irAValorar : function (id) {
      if (window.renderAppView) window.renderAppView('partes-oficina', { parteId: id });
    };
    var caja = document.createElement('div');
    caja.setAttribute('data-parte-salida-valorar', String(parte.id));
    var boton = document.createElement('button');
    boton.type = 'button';
    boton.className = o.claseBoton || 'btn btn-secondary';
    boton.setAttribute('data-parte-valorar', String(parte.id));
    boton.textContent = 'Poner precios';
    boton.addEventListener('click', function () { ir(parte.id); });
    caja.appendChild(boton);
    return caja;
  }

  /**
   * La salida entera —botón y confirmación— como NODO, para la lateral del parte y para la fila de la
   * lista de Partes (`jobDetailView.js`): una sola definición (canon 831). `null` = no se ofrece.
   * `o.apiRequest` y `o.irALaFactura` son las costuras del test; `o.claseBoton` deja a la fila su tamaño.
   *
   * SCRUM-1899 P1 · si al parte sólo le faltan los precios, la salida es «Poner precios»
   * (`salidaValorarDelParte`): así el detalle y la fila la reciben sin tocar a sus llamadores.
   * `o.soloEmitir` la apaga: lo pide «Partes por valorar», que ES la pantalla de poner precios.
   *
   * SCRUM-1986h · `o.releerElParte` lo pone cada pantalla: vuelve a leer el parte, se repinta y devuelve el nodo
   * donde va el aviso de que ha cambiado. Sin nada que devolver (no se pudo leer), el aviso se queda aquí.
   */
  function salidaFacturaDelParte(parte, o) {
    o = o || {};
    if (!puedeFacturarse(parte)) {
      if (o.soloEmitir) return null;
      return salidaValorarDelParte(parte, o);
    }
    if (typeof document === 'undefined') return null;
    var R = window.rotulosDelDocumento;
    if (!R) return null;
    var pedir = o.apiRequest || window.apiRequest;
    var ir = typeof o.irALaFactura === 'function' ? o.irALaFactura : function (id) {
      if (window.appState) window.appState.invoiceId = id;
      if (window.renderAppView) window.renderAppView('invoice-detail');
    };
    var avisar = typeof o.avisar === 'function' ? o.avisar : function (t, tipo) { if (window.showToast) window.showToast(t, tipo); };

    var caja = document.createElement('div');
    caja.setAttribute('data-parte-salida-emision', String(parte.id));
    var boton = document.createElement('button');
    boton.type = 'button';
    boton.className = o.claseBoton || 'btn btn-secondary';
    boton.setAttribute('data-parte-emision', String(parte.id));
    boton.textContent = '+ Nueva factura';
    // El patrón de SCRUM-993: `.alert.info` con la pregunta y `.alb-confirmar-fila` con los dos botones.
    var confirmar = document.createElement('div');
    confirmar.className = 'alert info';
    confirmar.hidden = true;
    confirmar.setAttribute('data-parte-emision-confirmar', String(parte.id));
    var pregunta = document.createElement('p');
    pregunta.id = 'parte-emision-pregunta-' + parte.id;
    // Literal firmado (nº18 C), EN LÍNEA y no en una constante: así el censo de SCRUM-601 lo LEE.
    pregunta.textContent = '¿Emitir la factura de este parte? Una factura emitida no se puede cambiar.';
    var fila = document.createElement('div');
    fila.className = 'alb-confirmar-fila';
    var emitir = document.createElement('button');
    emitir.type = 'button';
    // La PRIMARIA de este gesto: sin `btn-sm` (DESIGN.md §5, SCRUM-412). 44 px como su «Cancelar».
    emitir.className = 'btn btn-primary job-toolbar-btn-44';
    emitir.setAttribute('data-parte-emision-emitir', String(parte.id));
    emitir.textContent = R.accionPrimaria();
    var cancelar = document.createElement('button');
    cancelar.type = 'button';
    cancelar.className = 'btn-ghost btn-sm job-toolbar-btn-44';
    cancelar.setAttribute('data-parte-emision-cancelar', String(parte.id));
    cancelar.setAttribute('aria-describedby', pregunta.id); // SCRUM-1535f · con el foco aquí, el lector lee la pregunta
    cancelar.textContent = 'Cancelar';
    fila.appendChild(emitir);
    fila.appendChild(cancelar);
    confirmar.appendChild(pregunta);
    confirmar.appendChild(fila);
    caja.appendChild(boton);
    caja.appendChild(confirmar);

    boton.addEventListener('click', function () {
      boton.hidden = true;
      confirmar.hidden = false;
      cancelar.focus(); // SCRUM-1535f · a la salida que no emite, como `preguntarJuntoA`: un Enter de más no factura
    });
    cancelar.addEventListener('click', function () {
      confirmar.hidden = true;
      boton.hidden = false;
      boton.focus({ preventScroll: true }); // SCRUM-1535e · «Cancelar» se esconde con el foco puesto: sin esto se pierde
    });
    // SCRUM-1986h · lo que se iba a emitir ya no es lo que se está viendo. La confirmación se cierra y el botón NO
    // vuelve: el que se ofrezca después nace del repintado, con el parte recién leído. Si no se pudo leer, no hay.
    var elParteHaCambiado = async function () {
      confirmar.hidden = true;
      var sitio = null;
      try {
        sitio = typeof o.releerElParte === 'function' ? await o.releerElParte() : null;
      } catch (_e) { /* no se pudo releer: el aviso sale igual, aquí mismo */ }
      avisarDeQueCambio(sitio || caja);
    };
    var enVuelo = false;
    emitir.addEventListener('click', async function () {
      // Los dos se apagan ANTES de pedir, y además una bandera: un segundo clic no puede salir mientras
      // el primero vuela (la ruta lo rechazaría con `parte_ya_facturado`, pero el profesional no tiene
      // por qué verlo). `disabled` solo no basta: medido en el banco, un `click()` lo atraviesa.
      if (enVuelo) return;
      enVuelo = true;
      emitir.disabled = true;
      cancelar.disabled = true;
      var d;
      try {
        d = await pedir('/admin/partes/' + parte.id + '/facturar', { method: 'POST' });
      } catch (e) {
        if (e && e.code === 'parte_cambiado') { await elParteHaCambiado(); return; }
        avisar(R.errorAlEmitir(), 'error');
        emitir.disabled = false;
        cancelar.disabled = false;
        enVuelo = false;
        return;
      }
      avisar(R.avisoEmitido());
      var id = d && d.factura && d.factura.id;
      if (id !== undefined && id !== null) ir(id);
    });
    return caja;
  }
  if (typeof window !== 'undefined') window.parteSalidaFactura = salidaFacturaDelParte;

  /** SCRUM-1986h · el aviso, dentro de `sitio` y arriba, a la vista y con el foco: el botón que lo tenía ya no está. */
  function avisarDeQueCambio(sitio) {
    var aviso = document.createElement('div');
    aviso.className = 'alert warning';
    aviso.setAttribute('role', 'alert');
    aviso.setAttribute('tabindex', '-1');
    aviso.setAttribute('data-parte-cambiado', '1');
    aviso.textContent = TEXTOS.parteCambiadoAlEmitir;
    sitio.insertBefore(aviso, sitio.firstChild);
    aviso.focus({ preventScroll: true });
    aviso.scrollIntoView({ block: 'center' }); // sin animación: la pantalla acaba de repintarse
  }

  /** En el detalle, la salida va en la lateral, DETRÁS de «+ Nuevo presupuesto». */
  function atarHacerFactura(contenedor, parte, o) {
    if (!contenedor.querySelector) return;
    var lateral = contenedor.querySelector('[data-parte-lateral]');
    // SCRUM-1986h · primero se lee y luego se pinta: si la lectura falla, la ficha no se tapa con un error.
    var releer = async function () {
      var fresco = await ((o && o.apiRequest) || window.apiRequest)('/admin/partes/' + parte.id);
      if (contenedor.querySelector('[data-parte-lateral]') !== lateral) return null; // ya se está en otra pantalla
      await renderParteDetailView(contenedor, parte.id, o, fresco);
      return contenedor.querySelector('[data-parte-salida-emision]') || contenedor.querySelector('[data-parte-lateral]');
    };
    var nodo = lateral && salidaFacturaDelParte(parte, Object.assign({}, o, { releerElParte: releer }));
    if (!nodo) return;
    nodo.className = 'parte-salida-presupuesto'; // el mismo hueco y ancho que su gemelo (915b)
    lateral.appendChild(nodo);
  }

  // ═══════════════════════════════════════════════════════════════════════════════════════
  // SCRUM-683 · EL DICTADO. Un TEXTAREA, y nada más.
  //
  // 🔴 AQUÍ NO HAY API DE VOZ DEL NAVEGADOR, Y ES LA DECISIÓN ENTERA. El técnico dicta con el
  // MICRÓFONO DEL TECLADO DE SU MÓVIL: funciona en iPhone y Android, en todos los navegadores, es
  // gratis y **el audio no sale del teléfono**. `SpeechRecognition` haría lo contrario —mandar voz
  // de la obra, con el nombre del cliente y los detalles de su sistema de seguridad, a un
  // proveedor— y encima no funciona igual en todos los navegadores.
  //
  // Para este campo, «no hacer nada» ES la funcionalidad: un `<textarea>` normal ya tiene el micro
  // del teclado. A YaQu solo viaja TEXTO, y eso es lo que sostiene el argumento de protección de
  // datos con un cliente que instala sistemas de seguridad.
  //
  // 🔴 Y LO PROPUESTO SE PROPONE: nada de esto escribe en el parte. El técnico corrige, confirma,
  // y entonces se guarda por el camino de siempre.
  // ═══════════════════════════════════════════════════════════════════════════════════════

  /**
   * El campo del dictado: un TEXTAREA NORMAL. Ver el bloque de arriba — el micrófono lo pone el
   * teclado del móvil, no nosotros, y por eso aquí no hay nada que arrancar ni permiso que pedir.
   */
  function pintarDictado(textoGuardado) {
    return '' +
      // SCRUM-1722 · el dictado es un paso con su tarjeta: el rótulo del campo hace de título del paso.
      '<div class="parte-dictado" data-parte-dictado="1">' +
      '<label for="parte-dictado" class="parte-paso-titulo">' +
      esc(TEXTOS.dictado) + '</label>' +
      '<textarea id="parte-dictado" data-dictado-texto="1" rows="3">' +
      esc(textoGuardado || '') + '</textarea>' +
      '<p class="parte-pista">' +
      esc(TEXTOS.pistaDictado) + '</p>' +
      '<button type="button" data-dictado-ordenar="1">' +
      esc(TEXTOS.ordenarDictado) + '</button>' +
      // SCRUM-1302 (C) · el sitio del aviso de «no se ha podido ordenar»: bajo el botón y FUERA del
      // hueco de la propuesta, para poder decirlo sin pintar encima de lo que el técnico corrigió.
      '<div data-dictado-aviso="1"></div>' +
      '<div data-dictado-propuesta="1"></div></div>';
  }

  // ═══════════════════════════════════════════════════════════════════════════════════════
  // 🔴 SCRUM-1675 · LO DICTADO NO SE PIERDE AL RECARGAR.
  //
  // Medido en yaqu.app (SCRUM-1658, parte #13 a 390): dictar, «Ordenar en líneas», recargar antes
  // de «Añadir al parte» → el cuadro volvía VACÍO y la propuesta desaparecía, sin aviso. En una obra
  // recargar es lo normal (el móvil se bloquea, entra una llamada). Y no sólo al recargar: cualquier
  // repintado del parte (un campo que no se guardó, quitar una línea) también se lo llevaba.
  //
  // Se guarda EN EL MÓVIL (localStorage), por parte, y NO en el servidor: la ruta del dictado no
  // escribe a propósito (SCRUM-683b ④). Lo que se guarda es lo que ya está en pantalla: el texto,
  // la propuesta que devolvió el servidor y lo que el técnico corrigió en ella. Se borra al
  // «Añadir al parte», cuando el parte ya no se puede tocar (firmado) y a los 7 días.
  //
  // Sin texto nuevo (regla 39): lo recuperado se pinta igual que lo recién dictado.
  // Si el almacén no está (ventana privada, bloqueado, lleno), todo sigue como antes: el dictado
  // sigue en pantalla mientras no se recargue.
  // ═══════════════════════════════════════════════════════════════════════════════════════
  //
  // 🔴 LA CLAVE SE ESCRIBE EN LA LLAMADA, CON `window.localStorage` A LA VISTA, y no a través de una
  // variable. El censo de SCRUM-457 (`tests/_censo-almacenamiento-publico.mjs`) reconoce las
  // escrituras por su receptor: un `a.setItem(k, …)` con `a = window.localStorage` no lo ve, y
  // entonces el cierre de sesión dejaría lo dictado —cliente, obra— en el móvil sin que nadie lo
  // supiera. Por eso la clave está registrada para purgarse en `almacenLocal.js`.
  var VIDA_DEL_BORRADOR_MS = 7 * 24 * 60 * 60 * 1000;

  /** Una clave por parte. Sin id válido, nada: no se mezclan dos partes en la misma clave. */
  function idDelBorrador(parteId) {
    var n = Number(parteId);
    return Number.isInteger(n) && n > 0 ? n : null;
  }

  /** SCRUM-2198z · ¿la dejó otra persona en este móvil? Una de antes de esto no lo dice, y vale como hasta ahora. */
  function esDeOtraCuenta(g) { return g.cuenta !== undefined && g.cuenta !== cuentaDeAhora(); }
  /**
   * SCRUM-2198z · dónde va la copia de esta cuenta. En el nombre de siempre, salvo que ahí haya la de otra persona: entonces, en uno con
   * la cuenta puesta. Así nadie pisa ni borra lo de otro. La de otro que ya ha caducado se quita. `null`: no se puede tocar.
   */
  function sitioEnEsteMovil(prefijo, n) {
    if (n === null) return null;
    try {
      var suyo = n + ':' + cuentaDeAhora();
      if (window.localStorage.getItem(prefijo + suyo) !== null) return suyo;
      var g = JSON.parse(window.localStorage.getItem(prefijo + n) || 'null');
      if (!g || !esDeOtraCuenta(g)) return n;
      if (Number(g.guardadoEn) > Date.now() - VIDA_DEL_BORRADOR_MS) return cuentaDeAhora() === null ? null : suyo;
      window.localStorage.removeItem(prefijo + n);
    } catch (_e) { /* sin almacén, o no se entiende */ }
    return n;
  }
  /** SCRUM-2198aa · las que llevan la cuenta en el nombre solo las abre su dueño: si no vuelve, caducan igual, al abrir cualquier parte. */
  function tirarLasCaducadas() {
    try {
      var claves = [];
      for (var i = 0; i < window.localStorage.length; i++) claves.push(String(window.localStorage.key(i)));
      claves.filter(function (k) { return /^yaqu_parte_(dictado|lista)_\d+:/.test(k); }).forEach(function (k) {
        try {
          var g = JSON.parse(window.localStorage.getItem(k));
          if (g && !(Number(g.guardadoEn) > Date.now() - VIDA_DEL_BORRADOR_MS)) window.localStorage.removeItem(k);
        } catch (_e) { /* no se entiende: no se sabe de cuándo es */ }
      });
    } catch (_e) { /* sin almacén no hay nada que tirar */ }
  }
  function leerBorradorDelDictado(parteId) {
    var n = sitioEnEsteMovil('yaqu_parte_dictado_', idDelBorrador(parteId));
    if (n === null) return null;
    try {
      var b = JSON.parse(window.localStorage.getItem(`yaqu_parte_dictado_${n}`) || 'null');
      if (!b || typeof b !== 'object') return null;
      if (!(Number(b.guardadoEn) > Date.now() - VIDA_DEL_BORRADOR_MS)) {
        window.localStorage.removeItem(`yaqu_parte_dictado_${n}`);
        return null;
      }
      LO_DICTADO[cuentaDeAhora() + ':' + parteId] = b.texto;
      return b;
    } catch (e) {
      // Sin almacén (ventana privada, bloqueado): no hay nada que recuperar, y no se lanza.
      return null;
    }
  }

  function guardarBorradorDelDictado(parteId, cambios) {
    var n = sitioEnEsteMovil('yaqu_parte_dictado_', idDelBorrador(parteId));
    if (n === null) return;
    // SCRUM-2198t · un «Ordenar» que acaba después de «Salir» no vuelve a dejar lo dictado en el móvil.
    if (typeof window.sesionCerradaEnEsteMovil === 'function' && window.sesionCerradaEnEsteMovil()) return;
    try {
      var b = leerBorradorDelDictado(parteId) || {};
      // SCRUM-2198aa · lo que se mandó era lo de antes: con otro texto u otra corrección, ya no dice nada de lo que hay.
      if (cambios && !cambios.mandado && !('intento' in cambios) && Object.keys(cambios).some(function (p) { return JSON.stringify(b[p]) !== JSON.stringify(cambios[p]); })) delete b.mandado;
      Object.keys(cambios || {}).forEach(function (p) { b[p] = cambios[p]; });
      if (!String(b.texto || '').trim() && !b.respuesta) {
        window.localStorage.removeItem(`yaqu_parte_dictado_${n}`);
        return;
      }
      b.guardadoEn = Date.now();
      if (cuentaDeAhora() !== null) b.cuenta = cuentaDeAhora();
      window.localStorage.setItem(`yaqu_parte_dictado_${n}`, JSON.stringify(b));
      LO_DICTADO[cuentaDeAhora() + ':' + parteId] = b.texto;
    } catch (e) {
      // Lleno o bloqueado: no se lanza. Lo dictado sigue en pantalla, como antes de SCRUM-1675.
    }
  }

  function borrarBorradorDelDictado(parteId) {
    var n = sitioEnEsteMovil('yaqu_parte_dictado_', idDelBorrador(parteId));
    if (n === null) return;
    try { window.localStorage.removeItem(`yaqu_parte_dictado_${n}`); } catch (e) { /* sin almacén, nada */ }
  }

  /** Lo que el técnico ha corregido en la propuesta, campo a campo y en el orden en que se pinta. */
  function fotoDeLaPropuesta(caja) {
    var todos = function (sel) {
      return caja && caja.querySelectorAll ? Array.prototype.slice.call(caja.querySelectorAll(sel)) : [];
    };
    return {
      desc: todos('[data-propuesta-desc="1"]').map(function (c) { return String(c.value == null ? '' : c.value); }),
      unds: todos('[data-propuesta-unds="1"]').map(function (c) { return String(c.value == null ? '' : c.value); }),
      colocar: todos('[data-colocar]').map(function (c) { return !!c.checked; }),
    };
  }

  /**
   * Devuelve a la propuesta recuperada lo que el técnico había corregido. Sólo si la propuesta
   * pintada tiene los mismos campos que la foto: si no casan, se queda la propuesta tal cual vino
   * antes que poner una cantidad en la línea que no es.
   */
  function aplicarFotoDeLaPropuesta(caja, foto) {
    if (!caja || !caja.querySelectorAll || !foto) return;
    var poner = function (sel, valores, prop) {
      var campos = caja.querySelectorAll(sel);
      if (!Array.isArray(valores) || campos.length !== valores.length) return;
      for (var i = 0; i < campos.length; i++) campos[i][prop] = valores[i];
    };
    poner('[data-propuesta-desc="1"]', foto.desc, 'value');
    poner('[data-propuesta-unds="1"]', foto.unds, 'value');
    poner('[data-colocar]', foto.colocar, 'checked');
  }

  function avisoFaltaCantidad(texto) {
    return '<em class="parte-falta-cantidad" data-falta-cantidad="1">' +
      esc(texto) + '</em>';
  }

  /**
   * SCRUM-1230 · el aviso «falta la cantidad» sigue a la línea COMO ESTÁ AHORA, no como nació.
   *
   * Antes sólo se pintaba si la propuesta llegaba sin cantidad. Si el técnico BORRABA a mano una
   * cantidad que sí venía, esa línea no entraba al confirmar (`lineasConfirmadas`) y no lo decía en
   * ningún sitio. Mismo texto del servidor, en la misma línea: se pone al quedarse sin cantidad y se
   * quita al ponérsela.
   */
  function sincronizarAvisosDeCantidad(caja, texto) {
    if (!caja || !caja.querySelectorAll || !texto) return;
    var filas = caja.querySelectorAll('[data-propuesta="1"]');
    Array.prototype.forEach.call(filas, function (fila) {
      var campo = fila.querySelector('[data-propuesta-unds="1"]');
      var unds = Number(campo && campo.value);
      var falta = !isFinite(unds) || unds <= 0;
      var aviso = fila.querySelector('[data-falta-cantidad]');
      if (falta && !aviso) {
        var descripcion = fila.querySelector('[data-propuesta-desc="1"]');
        if (descripcion && descripcion.insertAdjacentHTML) descripcion.insertAdjacentHTML('afterend', avisoFaltaCantidad(texto));
      } else if (!falta && aviso) {
        aviso.remove();
      }
    });
  }

  function pintarLineaPropuesta(linea, bloque, indice, avisos, inventado) {
    var sinCantidad = !(typeof linea.unds === 'number' && linea.unds > 0);
    // El aviso sale si el servidor señaló la línea, traiga o no la lista de tokens (SCRUM-725).
    var conInventado = !!(inventado && Object.prototype.hasOwnProperty.call(inventado, linea.descripcion));
    var marca = conInventado ? inventado[linea.descripcion] : [];
    return '' +
      '<li class="parte-propuesta-linea" data-propuesta="1" data-bloque="' + esc(bloque) + '" data-indice="' + indice + '"' +
      // SCRUM-1266 · la marca VIAJA en la fila para que `lineasConfirmadas` la mande con la línea.
      // Separados por espacios: un token nace de partir la descripción por espacios, así que no lleva.
      (marca.length ? ' data-datos-no-respaldados="' + esc(marca.join(' ')) + '"' : '') +
      '>' +
      '<input type="number" step="any" min="0" data-propuesta-unds="1" ' +
      'value="' + (sinCantidad ? '' : esc(linea.unds)) + '" ' +
      'aria-label="' + esc(TEXTOS.unds) + '">' +
      // SCRUM-1266 · la descripción se corrige AQUÍ, antes de que entre en el parte: era un texto de
      // sólo lectura y un dato inventado sólo se podía arreglar ya dentro, a un paso del congelado.
      // Mismo rótulo accesible que el campo de descripción de la tabla del parte.
      //
      // SCRUM-1493 c.19818/19819 · nombrado sin ticket: salía como caja estrecha de borde fino,
      // distinta de las casillas de las líneas YA guardadas. Mismo arreglo: la clase que ya usan
      // esas casillas (`parte-linea-desc`). Su ancho y su letra de 14 px en la propuesta, en
      // `styles.css` (`.parte-propuesta-linea`, SCRUM-1637c).
      //
      // SCRUM-2136 · `textarea` de una fila que crece (`conectarDescripcion`), como la de las líneas
      // guardadas (SCRUM-1287): en el `input`, a 390 px, una descripción larga se cortaba.
      '<textarea class="parte-linea-desc" rows="1" data-propuesta-desc="1" ' +
      'aria-label="' + esc(TEXTOS.descripcion) + '">' +
      esc(linea.descripcion) + '</textarea>' +
      // 🔴 La cantidad retirada NO desaparece: se dice, en la línea a la que le falta. Texto
      // APROBADO (regla 30) y en SINGULAR porque el aviso es de línea, no un resumen — viene del
      // servidor para no reteclearlo aquí.
      (sinCantidad ? avisoFaltaCantidad(avisos.cantidadesRetiradas) : '') +
      // 🔴 SCRUM-725 · EL DATO QUE EL DICTADO NO DICE, DICHO EN SU LÍNEA.
      //
      // El servidor ya sabe cuál sobra (`datosRetirados`) y hasta hoy la pantalla se lo callaba:
      // un mecanismo que detecta y no avisa es medio mecanismo. Va en la línea que lo lleva, no
      // como resumen, por lo mismo que su hermana de arriba — un aviso de cabecera no dice CUÁL.
      //
      // El texto viene del SERVIDOR (`avisos.datosRetirados`), no reteclado aquí: un texto
      // aprobado que se reescribe en cada pantalla deja de ser el aprobado sin que nadie lo decida.
      (conInventado
        ? '<em data-dato-inventado="1">' + esc(avisos.datosRetirados) + '</em>'
        : '') +
      (bloque === 'sinBloque' ? pintarColocar(indice) : '') +
      '</li>';
  }

  /**
   * 🔴 SCRUM-1230 · LO QUE LA MÁQUINA NO SUPO COLOCAR, LO COLOCA EL TÉCNICO — AQUÍ, EN SU LÍNEA.
   *
   * El grupo se rotula «Sin colocar — elige mano de obra o materiales», y hasta hoy la línea no
   * tenía con qué elegir: `lineasConfirmadas` la descartaba al confirmar y lo dictado se perdía sin
   * aviso. Son las mismas fichas del tipo de intervención (`.parte-tipo-ficha`, 48 px, ya con su CSS)
   * y los mismos dos rótulos de los bloques: ni un texto ni una clase nuevos.
   */
  function pintarColocar(indice) {
    return (
      '<div class="parte-tipo" role="radiogroup" data-colocar-linea="' + indice + '">' +
      BLOQUES.map(function (b) {
        return (
          '<label class="parte-tipo-ficha">' +
          '<input type="radio" name="parte-colocar-' + indice + '" value="' + esc(b) + '" data-colocar="1">' +
          esc(ETIQUETA_BLOQUE[b]) + '</label>'
        );
      }).join('') +
      '</div>'
    );
  }

  /** El bloque que el técnico eligió para una línea «Sin colocar», o null si aún no eligió. */
  function bloqueElegido(fila) {
    var opciones = fila.querySelectorAll ? fila.querySelectorAll('[data-colocar]') : [];
    for (var i = 0; i < opciones.length; i++) {
      if (opciones[i].checked && BLOQUES.indexOf(opciones[i].value) !== -1) return opciones[i].value;
    }
    return null;
  }

  /** Cuántas líneas «Sin colocar» siguen sin bloque elegido. Con alguna, no se confirma. */
  function lineasSinColocar(caja) {
    if (!caja || !caja.querySelectorAll) return 0;
    var filas = caja.querySelectorAll('[data-propuesta="1"][data-bloque="sinBloque"]');
    var n = 0;
    Array.prototype.forEach.call(filas, function (fila) { if (!bloqueElegido(fila)) n += 1; });
    return n;
  }

  /** Lo que el servidor dice de una propuesta vacía, por SU motivo. La vista no elige el texto. */
  function textoDePropuestaVacia(respuesta) {
    var avisos = (respuesta && respuesta.avisos) || {};
    var motivo = respuesta && respuesta.propuesta && respuesta.propuesta.motivo;
    return avisos[motivo] || avisos.sin_lineas_reconocidas || '';
  }

  /**
   * Pinta la propuesta del dictado. Devuelve `false` si no hay nada que pintar, y entonces el
   * llamador enseña el motivo — que llega resuelto del servidor, no se decide aquí.
   */
  /**
   * SCRUM-1682 · Los minutos dichos que FALTAN en el parte. Las horas dictadas van a su tiempo, no a una
   * línea (Javier, c.21938). 0 si ya hay tiempo —tramos, o entrada y salida—: sumarlas lo contaría dos
   * veces. Y 0 si el servidor no pudo leer los tramos: «no pude mirar» no es «no hay».
   */
  function minutosPorAnadir(parte, propuesta) {
    var minutos = Number(propuesta && propuesta.minutosDichos);
    if (!(minutos > 0) || !vistaDelTiempo(parte) || hayTramos(parte)) return 0;
    var a = minutosDelDia(parte.entrada);
    var b = minutosDelDia(parte.salida);
    return a !== null && b !== null && b > a ? 0 : minutos;
  }

  function pintarPropuesta(contenedor, respuesta, parte) {
    if (!contenedor || !respuesta || !respuesta.propuesta) return false;
    var p = respuesta.propuesta;
    var avisos = respuesta.avisos || {};

    // 🔴 SUELO: propuesta vacía → el parte se queda EN BLANCO Y SE DICE. No se rellena con nada.
    if (p.vacia) {
      contenedor.innerHTML = '<p class="parte-propuesta-vacia" data-propuesta-vacia="1">' +
        esc(textoDePropuestaVacia(respuesta)) + '</p>';
      return false;
    }

    // Qué líneas llevan un dato que el dictado no respalda, y CUÁLES. Se arma UNA vez, no por línea.
    var inventado = {};
    (p.datosRetirados || []).forEach(function (d) {
      if (d && d.descripcion) inventado[d.descripcion] = Array.isArray(d.tokens) ? d.tokens : [];
    });

    var bloques = BLOQUES.map(function (b) {
      var suyas = (p[b] || []).map(function (l, i) { return pintarLineaPropuesta(l, b, i, avisos, inventado); });
      if (!suyas.length) return '';
      return '<h4 class="parte-propuesta-titulo">' +
        esc(ETIQUETA_BLOQUE[b]) + '</h4><ul class="parte-propuesta-lista">' +
        suyas.join('') + '</ul>';
    }).join('');

    // Lo que el modelo no supo colocar tampoco se tira: se propone aparte para que él lo coloque.
    var sueltas = (p.sinBloque || []).map(function (l, i) {
      return pintarLineaPropuesta(l, 'sinBloque', i, avisos, inventado);
    });
    var resto = sueltas.length
      ? '<h4 class="parte-propuesta-titulo">' +
        esc(TEXTOS.sinBloque) + '</h4><ul class="parte-propuesta-lista">' +
        sueltas.join('') + '</ul>'
      : '';

    // SCRUM-1682 · el tiempo dicho se ENSEÑA antes de añadirlo, con el rótulo que ya tiene en la ficha.
    var minutos = minutosPorAnadir(parte, p);
    var tiempo = minutos
      ? '<div class="parte-duracion" data-propuesta-minutos="' + minutos + '">' +
        '<span class="parte-duracion-rotulo">' + esc(TEXTOS.tiempoEnLaObra) + '</span>' +
        '<b>' + esc(enHorasYMinutos(minutos)) + '</b></div>'
      : '';

    contenedor.innerHTML = tiempo + bloques + resto +
      // El texto del aviso de cantidad viaja en el botón para que `sincronizarAvisosDeCantidad`
      // pinte EL DEL SERVIDOR cuando el técnico vacía una cantidad, sin reteclearlo aquí.
      '<button type="button" data-propuesta-confirmar="1" data-aviso-cantidad="' +
      esc(avisos.cantidadesRetiradas || '') + '">' +
      esc(TEXTOS.confirmarPropuesta) + '</button>';
    return true;
  }

  /**
   * Lo que el técnico ha confirmado, leído de la pantalla.
   *
   * 🔴 Se lee de los CAMPOS, no de la propuesta que vino del servidor: si se leyera de la
   * propuesta, corregir una cantidad en pantalla no cambiaría nada y se guardaría lo que dijo la
   * máquina. Y una línea a la que el técnico no le haya puesto cantidad NO SALE: `aLineaDelParte`
   * la rechazaría igual en el servidor, pero decírselo aquí le ahorra el viaje.
   */
  function lineasConfirmadas(contenedor) {
    if (!contenedor) return { lineas: [], sinCantidad: 0, filas: [] };
    var filas = contenedor.querySelectorAll('[data-propuesta="1"]');
    var lineas = [];
    var deQueFila = []; // SCRUM-2198ac
    var sinCantidad = 0;
    Array.prototype.forEach.call(filas, function (fila, i) {
      var campoUnds = fila.querySelector('[data-propuesta-unds="1"]');
      // SCRUM-1266 · la descripción es un CAMPO: se guarda lo que el técnico dejó escrito, no lo
      // que dijo la máquina. Vacía no se descarta aquí: el servidor la rechaza con su motivo, que es
      // mejor que perder la línea en silencio.
      var descripcion = String((fila.querySelector('[data-propuesta-desc="1"]') || {}).value || '').trim();
      var unds = Number(campoUnds && campoUnds.value);
      var bloque = fila.getAttribute('data-bloque');
      // SCRUM-1230 · la línea «Sin colocar» entra en el bloque que el técnico eligió en ella.
      if (bloque === 'sinBloque') bloque = bloqueElegido(fila) || bloque;
      if (!isFinite(unds) || unds <= 0) { sinCantidad += 1; return; }
      // `sinBloque` no es un bloque del dominio: sin decidirlo el técnico, esa línea no entra. Y no
      // se llega aquí en silencio: con una sin colocar, confirmar está bloqueado (`lineasSinColocar`).
      if (BLOQUES.indexOf(bloque) === -1) { sinCantidad += 1; return; }
      var linea = { bloque: bloque, unds: unds, descripcion: descripcion };
      // SCRUM-1266 · la marca del dato inventado ENTRA con la línea, y sólo lo que siga escrito.
      var marca = marcaQueSigue(descripcion, marcaDeLaFila(fila));
      if (marca.length) linea.datosNoRespaldados = marca;
      lineas.push(linea);
      deQueFila.push(i);
    });
    return { lineas: lineas, sinCantidad: sinCantidad, filas: deQueFila };
  }

  /** Los tokens que el servidor marcó en esta fila de la propuesta (SCRUM-725), o []. */
  function marcaDeLaFila(fila) {
    var crudo = fila && fila.getAttribute ? fila.getAttribute('data-datos-no-respaldados') : null;
    return crudo ? String(crudo).split(/\s+/).filter(Boolean) : [];
  }

  /**
   * SCRUM-1266 · de los tokens marcados, los que SIGUEN en la descripción. Mismo corte que el
   * servidor (`marcaQueSigue` en `parteTrabajo.ts`) y que el saneador del dictado: palabras separadas
   * por espacios, sin la puntuación de los extremos. Corregir el dato quita la marca; dejarlo, no.
   */
  function marcaQueSigue(descripcion, tokens) {
    if (!Array.isArray(tokens)) return [];
    var limpiar = function (s) { return String(s).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''); };
    var palabras = String(descripcion || '').split(/\s+/).map(limpiar).filter(Boolean);
    var quedan = [];
    tokens.forEach(function (t) {
      if (typeof t !== 'string') return;
      var limpio = limpiar(t.trim());
      if (limpio && palabras.indexOf(limpio) !== -1 && quedan.indexOf(limpio) === -1) quedan.push(limpio);
    });
    return quedan;
  }

  /**
   * SCRUM-1266 · el aviso del dato inventado sigue al estado ACTUAL de la descripción, como el de la
   * cantidad (SCRUM-1230): si el técnico quita el dato, el aviso se oculta; si lo vuelve a escribir,
   * vuelve. Es el mismo texto aprobado de SCRUM-725, que ya estaba pintado: ni un texto nuevo.
   */
  function sincronizarAvisosDeDatos(caja) {
    if (!caja || !caja.querySelectorAll) return;
    var filas = caja.querySelectorAll('[data-propuesta="1"][data-datos-no-respaldados]');
    Array.prototype.forEach.call(filas, function (fila) {
      var aviso = fila.querySelector('[data-dato-inventado]');
      if (!aviso) return;
      var desc = (fila.querySelector('[data-propuesta-desc="1"]') || {}).value || '';
      aviso.hidden = marcaQueSigue(desc, marcaDeLaFila(fila)).length === 0;
    });
  }

  /**
   * Manda el dictado a `/admin/partes/:id/dictado` y pinta lo que vuelva.
   *
   * 🔴 NO GUARDA NADA. La ruta tampoco: devuelve una propuesta. Lo que escribe en el parte es el
   * `PATCH` de siempre, y solo cuando el técnico le da a confirmar.
   *
   * 🔴 Y SI FALLA, NO BLOQUEA: se pinta el aviso y el técnico sigue escribiendo a mano. El dictado
   * del teclado de su móvil funciona sin nosotros; ordenar es el extra que puede faltar.
   *
   * 🔴 SCRUM-1302 (C) · Y SI FALLA, NO BORRA. Un intento que no sale pintaba una propuesta vacía
   * encima de la que hubiera: tres líneas, una corregida a mano, y un 500 se las llevaba sin una
   * palabra (medido en yaqu.app, c.18486). Aquí no se toca el hueco de la propuesta: lo que el
   * técnico tenía sigue ahí. Tres salidas, firmadas en c.18491:
   *   · no llega o 5xx → el aviso, en su sitio bajo el botón. Repetir puede funcionar: el dictado
   *     sigue escrito en su casilla;
   *   · 409 y 404 → se relee el parte, como hace un campo que no se guarda. Ahí repetir no va a
   *     funcionar nunca: la ficha sale firmada, o dice que no se ha podido cargar;
   *   · cualquier otro rechazo → nada. No hay texto firmado para él y el de arriba no se estira.
   *
   * 🔴 SCRUM-1493 · Y SI CONTESTA SIN LÍNEAS, TAMPOCO: un 200 con la propuesta vacía (la IA caída)
   * no es un fallo de la petición, y con una propuesta en pantalla se dice arriba sin tocarla.
   */
  async function ordenarElDictado(parte, contenedor, opciones) {
    var o = opciones || {};
    var pedir = o.apiRequest || window.apiRequest;
    var destino = contenedor && contenedor.querySelector('[data-dictado-propuesta="1"]');
    var campo = contenedor && contenedor.querySelector('[data-dictado-texto="1"]');
    if (typeof pedir !== 'function' || !destino || !campo) return false;

    var dictado = String(campo.value || '').trim();
    var respuesta;
    try {
      respuesta = await pedir('/admin/partes/' + parte.id + '/dictado', {
        method: 'POST',
        body: JSON.stringify({ dictado: dictado }),
      });
    } catch (e) {
      if (campo.isConnected === false && !seVeElParte(contenedor, parte.id)) return false; // SCRUM-1762ca · el dictado sigue en el móvil
      var codigo = e && e.status;
      if (codigo === 409 || codigo === 404) {
        await repintarElParte(contenedor, parte.id, o);
        return false;
      }
      if (!codigo || codigo >= 500) avisarEnElDictado(contenedor, 'data-dictado-no-ordenado', TEXTOS.noSePudoOrdenar);
      return false;
    }
    // 🔴 SCRUM-1493 · Y SI CONTESTA «NINGUNA LÍNEA», TAMPOCO BORRA. Con la IA caída la ruta contesta
    // 200 con la propuesta vacía (a propósito), y eso NO es un fallo de la petición: no pasaba por el
    // `catch` de arriba y se pintaba vacía encima de la que el técnico estaba corrigiendo. Con una
    // propuesta en pantalla el hueco no se toca, y lo que manda el servidor se dice en el sitio del
    // aviso. Sin propuesta que proteger, todo sigue como siempre (`pintarPropuesta`).
    var vacia = !!(respuesta && respuesta.propuesta && respuesta.propuesta.vacia);
    // SCRUM-1856b · LA IA NO CONTESTÓ (Google caído en todos los modelos): se dice con su texto, suave,
    // en el sitio del aviso, y NADA más cambia: ni se pinta el «escríbelas tú» ni se toca la propuesta
    // que hubiera. Lo decide el SERVIDOR (`noContesto`), no esta pantalla.
    if (vacia && respuesta.noContesto === true) {
      avisarEnElDictado(contenedor, 'data-dictado-no-contesto', TEXTOS.noContesto, 'suave');
      return false;
    }
    if (vacia && destino.querySelector('[data-propuesta-confirmar]')) {
      avisarEnElDictado(contenedor, 'data-dictado-sin-lineas', textoDePropuestaVacia(respuesta));
      return false;
    }
    // Contestó: lo que hubiera que decir del intento anterior ya no es verdad.
    if (campo.isConnected !== false || seVeElParte(contenedor, parte.id)) quitarAvisoDelDictado(contenedor);
    var pintada = pintarPropuesta(destino, respuesta, parte);
    // SCRUM-1675 · lo que queda en pantalla es lo que se guarda: una propuesta nueva sin corregir
    // todavía, o ninguna si la que vino estaba vacía.
    guardarBorradorDelDictado(parte.id, {
      texto: String(campo.value || ''),
      respuesta: pintada ? respuesta : null,
      correcciones: null,
    });
    var intento = intentoDelDictado(parte.id);
    if (intento) apuntarIntentoDelDictado(parte.id, Object.assign({}, intento, { otraPropuesta: true })); // SCRUM-2198ac
    return pintada;
  }

  /** SCRUM-1493 · en el sitio del aviso del dictado hay UNO, el del último intento: se vacía entero. */
  function quitarAvisoDelDictado(contenedor) {
    var sitio = contenedor.querySelector && contenedor.querySelector('[data-dictado-aviso]');
    var previos = sitio && sitio.children ? Array.prototype.slice.call(sitio.children) : [];
    previos.forEach(function (previo) { if (previo.remove) previo.remove(); });
  }

  /**
   * Un aviso del dictado, en su sitio (bajo el botón de ordenar, FUERA del hueco de la propuesta) y
   * traído a la vista (como SCRUM-1475). `marca` dice cuál es: `data-dictado-no-ordenado` (SCRUM-1302
   * C), `data-dictado-no-guardado` o `data-dictado-sin-lineas` (SCRUM-1493). Sustituye al que hubiera.
   */
  function avisarEnElDictado(contenedor, marca, texto, tono) {
    var sitio = contenedor.querySelector && contenedor.querySelector('[data-dictado-aviso]');
    // Sin sitio donde colgarlo no se cuelga, y no se lanza: ordenar es un extra y su aviso también.
    if (!sitio || !sitio.appendChild) return;
    quitarAvisoDelDictado(contenedor);
    // Sin texto que decir no se cuelga una caja vacía: un `role="alert"` en blanco no dice nada.
    if (!texto) return;
    var aviso = document.createElement('div');
    // SCRUM-1856b · `'suave'` = «Aviso» de DESIGN.md (`.alert.warning`, ámbar) y `role="status"`: no
    // es un fallo de nadie y no interrumpe al lector de pantalla. Sin tono, el de siempre.
    var suave = tono === 'suave';
    aviso.className = suave ? 'alert warning' : 'alert error';
    aviso.setAttribute('role', suave ? 'status' : 'alert');
    aviso.setAttribute(marca, '1');
    aviso.style.marginTop = '8px';
    aviso.textContent = texto;
    sitio.appendChild(aviso);
    if (aviso.scrollIntoView) aviso.scrollIntoView({ block: 'nearest' });
  }

  /**
   * 🔴 LOS DOS RECUADROS DEL PAPEL: «FIRMA CLIENTE» y «FIRMA TÉCNICO».
   *
   * Se pintan **los dos SIEMPRE**, igual que los dos bloques de líneas y por el mismo motivo: el
   * impreso los lleva impresos aunque falte uno, y esconder el que falta haría que «no ha firmado
   * todavía» se viera igual que «esta pantalla no tiene esa firma».
   *
   * Cada uno es un botón si su ranura está libre, y un texto si ya se firmó. **El orden no se
   * exige** (`ordenDeFirmaExigido()` en el dominio): en la obra firma quien esté libre primero.
   */
  /**
   * La pista que abre el paso de las firmas mientras no ha firmado nadie: con el parte vacío, qué va
   * antes de firmar (SCRUM-1676); con líneas, que la primera firma lo deja fijo (SCRUM-653).
   *
   * SCRUM-916b · Sale de `pintarLasDosFirmas` SIN cambiar una letra, porque ahora la pinta también
   * quien asienta la PRIMERA línea de un parte vacío sin repintar la ficha (`ponerFirmasAlDia`): dos
   * copias de este marcado serían dos pistas que pueden acabar diciendo cosas distintas.
   */
  function pistaDeLasFirmas(enEspera) {
    return enEspera
      ? '<p class="parte-pista" data-parte-apunta-primero="1">' +
        esc(TEXTOS.apuntaPrimero) + '</p>'
      : '<p class="parte-pista" data-parte-primera-firma-fija="1">' +
        esc(TEXTOS.conLaPrimeraFirmaQuedaFijo) + '</p>';
  }

  // ═══════════════════════════════════════════════════════════════════════════════════
  // SCRUM-1952 · LA FIRMA, VISTA. Pedido del fundador (4-dic-2026): «que en el parte se vea la firma».
  //
  // Lo que se pinta viene RESUELTO del servidor (`firmas`, `GET /admin/partes/:id`, `firmasParaVer`):
  // el trazo SÓLO si es una imagen PNG/JPEG en base64 (si no, `null`), la calidad ya con su etiqueta, y
  // la fecha y la hora en la zona del negocio. Aquí no se decide nada de eso; sólo se compone.
  //   · Sin trazo (los partes firmados antes de SCRUM-653 lo tiraban) NO se pinta imagen: ni un hueco.
  //   · Sin `firmas` (un servidor viejo, o la respuesta de una escritura) no se pinta nada más que lo
  //     de siempre: «Firmado por…».
  // Lo fija `tests/scrum1952-firma-y-pdf-del-parte.test.mjs`.
  // ═══════════════════════════════════════════════════════════════════════════════════
  function pintarLaFirmaHecha(vista, alt) {
    if (!vista || typeof vista !== 'object') return '';
    var trazo = typeof vista.trazo === 'string' && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(vista.trazo)
      ? vista.trazo : '';
    var html = '<div class="parte-firma-vista" data-parte-firma-vista="1">';
    if (trazo) {
      html += '<img class="parte-firma-trazo" data-parte-firma-trazo="1" src="' + esc(trazo) + '" alt="' + esc(alt) + '">';
    }
    if (typeof vista.calidad === 'string' && vista.calidad) {
      html += '<p class="parte-firma-dato">' + esc(TEXTOS.enCalidadDe + vista.calidad) + '</p>';
    }
    if (typeof vista.fecha === 'string' && vista.fecha && typeof vista.hora === 'string' && vista.hora) {
      html += '<p class="parte-firma-dato">' +
        esc(TEXTOS.firmadoElALas.replace('{fecha}', vista.fecha).replace('{hora}', vista.hora)) + '</p>';
    }
    return html + '</div>';
  }

  // SCRUM-1952 · «Descargar PDF», con el parte FIRMADO (no editable): en borrador el servidor da 409.
  // Secundario: la acción principal de un parte firmado es la firma que falte o volver al trabajo.
  function pintarDescargarPdf(parte, editable) {
    if (editable || !parte || parte.id === null || parte.id === undefined) return '';
    return '<div class="parte-salida-pdf" data-parte-salida-pdf="1">' +
      '<button type="button" class="btn btn-secondary" data-parte-pdf="1">' + esc(TEXTOS.descargarPdf) + '</button></div>';
  }

  /** Abre el PDF en otra pestaña, como el del albarán (`albaranDetailView.js`, `btnPdf`). */
  function atarDescargarPdf(contenedor, parte) {
    if (!contenedor.querySelector) return;
    var boton = contenedor.querySelector('[data-parte-pdf]');
    if (!boton) return;
    boton.addEventListener('click', function () {
      window.open('/admin/partes/' + encodeURIComponent(parte.id) + '/pdf', '_blank');
    });
  }

  // SCRUM-1688 · La copia firmada, al cliente. Sólo con su firma, y sólo si el servidor ha dicho a quién va
  // (`envioWhatsApp`, en el detalle). Ya enviado a ese teléfono: la constancia, en vez del botón.
  function pintarEnviarPorWhatsApp(parte) {
    var envio = parte && parte.firmoElCliente ? parte.envioWhatsApp : null;
    if (!envio) return '';
    return '<div class="parte-salida-pdf" data-parte-salida-whatsapp="1">' + (envio.enviado
      ? '<p class="parte-firma-dato" data-parte-enviado="1">' +
        esc(TEXTOS.enviadoPorWhatsApp.replace('{fecha}', envio.enviado.fecha).replace('{hora}', envio.enviado.hora)) + '</p>'
      : '<button type="button" class="btn btn-secondary" data-parte-whatsapp="1">' + esc(TEXTOS.enviarPorWhatsApp) + '</button>' +
        '<p class="alert error" role="alert" data-parte-whatsapp-aviso="1" hidden></p>') + '</div>';
  }

  /** El botón NO envía: pregunta con el cliente y el teléfono delante, y sólo «Sí, enviar» deja salir el POST. */
  function atarEnviarPorWhatsApp(contenedor, parte, parteId, pedir, o) {
    var boton = contenedor.querySelector && contenedor.querySelector('[data-parte-whatsapp]');
    if (!boton) return;
    var aviso = contenedor.querySelector('[data-parte-whatsapp-aviso]');
    var decir = function (texto) { aviso.className = 'alert error'; aviso.textContent = texto; aviso.hidden = !texto; };
    // SCRUM-2202h · no se sabe si salió: lo dice el servidor, o no ha dado motivo y se lee `envioSinConfirmar`. En ámbar, no en rojo.
    var enDuda = function (data) {
      return !!data && data.error === 'envio_sin_confirmar' || !window.mensajeParaPersona({ data: data }, '');
    };
    var envio = parte.envioWhatsApp;
    boton.addEventListener('click', async function () {
      if (boton.disabled) return;
      decir('');
      if (!envio.telefono) { decir(TEXTOS.sinWhatsApp); return; }
      var si = typeof window.confirmarEnvio === 'function' && await window.confirmarEnvio({
        que: 'parte', canal: 'whatsapp', nombre: envio.nombre, contacto: envio.telefono, junto: boton,
      });
      if (!si || boton.disabled) return;
      boton.disabled = true;
      try {
        var d = await pedir('/admin/partes/' + parteId + '/enviar-whatsapp', { method: 'POST' });
        if (window.waSendFailed(d)) { decir(window.mensajeParaPersona({ data: d }, TEXTOS.envioSinConfirmar)); if (enDuda(d)) window.avisoDeNoSeSabe(aviso); window.avisarSiNoSeVe(aviso); boton.disabled = false; return; }
      } catch (e) {
        // SCRUM-1233n · sin frase del servidor (un 500, un corte) no se sabe si salió: no se dice que no.
        decir(window.mensajeParaPersona(e, TEXTOS.envioSinConfirmar));
        if (enDuda(e && e.data)) window.avisoDeNoSeSabe(aviso);
        window.avisarSiNoSeVe(aviso); // SCRUM-1762ca
        boton.disabled = false;
        return;
      }
      // La constancia la dice el servidor. Si se cambió de ficha mientras tanto, no se pinta encima.
      if (contenedor.querySelector('[data-parte-whatsapp]') === boton) await renderParteDetailView(contenedor, parteId, o);
    });
  }

  function pintarLasDosFirmas(parte) {
    // 🔴 SCRUM-1676 · UN PARTE VACÍO NO TIENE LA FIRMA COMO ACCIÓN PRINCIPAL. «Vacío» es la MISMA
    // pregunta que hace el servidor (`puedeFirmarse` en `parteTrabajo.ts`: cero líneas), no otra: con
    // horas pero sin líneas el servidor rechaza la firma igual (409 `parte_vacio`), así que pintarla
    // como siguiente paso sería mandar al operario contra un rechazo. Con una línea vuelve a serlo.
    // El botón SIGUE ahí y con su mismo camino (SCRUM-890 ya no abre el pad y dice por qué): solo
    // pierde el verde, que es lo que se pulsa sin leer (canon de SCRUM-823).
    var enEspera = parteVacio(parte);
    var firmas = parte.firmas || {};
    var recuadro = function (firmado, marca, rotulo, hecho, quien, vista, alt) {
      return firmado
        // SCRUM-1722 · sin `style=`: el botón es la ZONA de firmar y lo firmado una constancia (styles.css).
        ? '<p class="parte-firma-hecha" data-parte-' + marca + '-hecha="1">' +
          esc(hecho) + (quien ? ' ' + esc(quien) : '') + '</p>' +
          // SCRUM-1952 · y debajo, la FIRMA: el trazo, en calidad de qué y cuándo.
          pintarLaFirmaHecha(vista, alt)
        // (sin `class`: la zona se pinta por `data-*`, y SCRUM-902 usa este botón como su positivo).
        : '<button type="button" data-parte-' + marca + '="1"' +
          (enEspera ? ' data-parte-firma-en-espera="1"' : '') + '>' +
          esc(rotulo) + '</button>';
    };
    // SCRUM-1175 (PR-B) · UN PASO PROPIO Y UNA CAJA POR FIRMA. Cada aviso «falta» vive DENTRO de la
    // caja de su firma, así el botón «Firmar aquí mismo» —que no dice de quién es— queda al lado del
    // texto que sí lo dice. Mismos botones, mismos atributos y mismo camino de firma: la cola sin
    // conexión (SCRUM-890/919) no se toca.
    return (
      '<section data-parte-firmas="1" class="parte-firmas">' +
      '<h4 class="parte-firmas-titulo">' + esc(TEXTOS.firmasTitulo) + '</h4>' +
      // SCRUM-653 c.17354 · el paso irreversible se enseña ANTES de darlo, y solo entonces.
      // SCRUM-1676 · con el parte vacío, en su sitio, el que dice además qué va antes de firmar.
      (!parte.firmoElCliente && !parte.firmoElTecnico ? pistaDeLasFirmas(enEspera) : '') +
      '<div class="parte-firma-caja" data-parte-caja-firma="cliente">' +
      recuadro(parte.firmoElCliente, 'firmar', TEXTOS.firmar, TEXTOS.yaFirmoElCliente, parte.firmadoPorNombre, firmas.cliente, TEXTOS.tituloFirma) +
      // 🔴 EL AVISO NOMBRA LA QUE FALTA, y si faltan las dos se dicen las dos: fundir ambas en
      // «falta una firma» era exactamente el defecto — el técnico tendría que adivinar cuál.
      (!parte.firmoElCliente
        ? '<p class="parte-firma-falta" data-parte-falta-firma="cliente">' +
          esc(TEXTOS.faltaLaFirmaDelCliente) + '</p>'
        : '') +
      '</div>' +
      '<div class="parte-firma-caja" data-parte-caja-firma="tecnico">' +
      recuadro(parte.firmoElTecnico, 'firmar-tecnico', TEXTOS.firmarAquiTecnico, TEXTOS.yaFirmoElTecnico, parte.firmadoTecnicoNombre, firmas.tecnico, TEXTOS.firmarTecnico) +
      (!parte.firmoElTecnico
        ? '<p class="parte-firma-falta" data-parte-falta-firma="tecnico">' +
          esc(TEXTOS.faltaLaFirmaDelTecnico) + '</p>'
        : '') +
      '</div>' +
      '</section>'
    );
  }

  /**
   * Abre el pad de firma y firma CON LA RED DE SEGURIDAD QUE YA EXISTE.
   *
   * 🔴 No se construye una segunda cola: es `firmarConRedDeSeguridad` (`colaDeFirmas.js`), la
   * misma del albarán, con un cuarto argumento que dice de qué documento es la firma. Sin ese
   * argumento la cola seguiría subiendo todo a `/admin/albaranes/:id/firmar`, que es donde este
   * parte no está.
   *
   * Lo que ve el firmante se arma AQUÍ y sin importes: descripción y unidades, que es lo que la
   * pantalla tiene.
   */
  /**
   * `quien` es 'cliente' o 'tecnico'. Una sola función y no dos: lo único que cambia es la ruta, el
   * tipo con el que se encola y qué campo lleva el nombre. Duplicarla habría duplicado también el
   * cuidado de SCRUM-404 (que el error SUBA para que el trazo siga en pantalla), y esa clase de
   * copia se separa en cuanto una de las dos se toca.
   */
  var FIRMAS = {
    cliente: { tipo: 'parte', ruta: function (id) { return '/admin/partes/' + id + '/firmar'; } },
    tecnico: { tipo: 'parte-tecnico', ruta: function (id) { return '/admin/partes/' + id + '/firmar-tecnico'; } },
  };

  /**
   * El mensaje de fallo al firmar es EL DEL ALBARÁN (`mensajeDeFalloAlFirmar`, en
   * `albaranDetailView.js`, que `index.html` carga antes que este fichero). No se copia: dos copias
   * de un literal se separan en cuanto se toca una. Si no estuviera cargado, el pad pone su aviso por
   * defecto — que tampoco cierra.
   */
  function mensajeDelAlbaran(e, estado) {
    return typeof window.mensajeDeFalloAlFirmar === 'function' ? window.mensajeDeFalloAlFirmar(e, estado) : '';
  }

  /** SCRUM-1742 · el nombre del técnico del parte si hay EXACTAMENTE uno; si no, ''. */
  function elUnicoTecnico(parte) {
    var t = parte && Array.isArray(parte.tecnicos) ? parte.tecnicos : [];
    return t.length === 1 && typeof t[0] === 'string' ? t[0].trim() : '';
  }

  /**
   * SCRUM-1977 · LO QUE EL CLIENTE CONFIRMA, ENTERO. El pad enseñaba cliente, fecha, obra y líneas; el
   * sello del parte (`contenidoCanonicoParte`, v:2) cubre ADEMÁS la referencia, el tipo, los técnicos,
   * las horas, los desplazamientos, los km y las notas, y el PDF los imprime. «No se enseña menos de lo
   * que se sella» (signaturePad.js): aquí van, en el orden del PDF y con los rótulos que ya pinta esta
   * pantalla (cero texto nuevo). Lo vacío no se pinta. Sin importes: el parte no tiene ninguno.
   */
  function datosDelParteParaFirmar(parte) {
    var p = parte || {};
    var tecnicos = Array.isArray(p.tecnicos) ? p.tecnicos.filter(function (t) { return typeof t === 'string' && t.trim(); }) : [];
    var km = p.kilometros === null || p.kilometros === undefined || p.kilometros === '' ? '' : numeroParaLeer(p.kilometros) + ' ' + TEXTOS.km;
    return [
      { rotulo: TEXTOS.referencia, valor: p.referencia },
      { rotulo: TEXTOS.tituloTipo, valor: ETIQUETA_TIPO[p.tipo] || '' },
      { rotulo: TEXTOS.tecnicos, valor: tecnicos.join(', ') },
      { rotulo: TEXTOS.entrada, valor: p.entrada },
      { rotulo: TEXTOS.salida, valor: p.salida },
      { rotulo: TEXTOS.desplazamiento, valor: p.desplazamientos },
      { rotulo: TEXTOS.kilometros, valor: km },
      { rotulo: TEXTOS.notas, valor: p.notas },
    ].concat(window.parteLista ? window.parteLista.paraFirmar(p) : []).filter(function (d) { return d.valor !== null && d.valor !== undefined && String(d.valor).trim() !== ''; });
  }

  /** El parte que se está enseñando en cada sitio: para saber qué ha cambiado tras una relectura. */
  var LO_QUE_SE_VE = typeof WeakMap === 'function' ? new WeakMap() : null;
  var DONDE_SE_VE = [
    ['.parte-horas', ['entrada', 'salida', 'desplazamientos', 'kilometros']],
    ['[data-parte-bloque="mano_obra"]', 'mano_obra'],
    ['[data-parte-bloque="materiales"]', 'materiales'],
    ['[data-parte-datos-del-parte]', ['obra', 'referencia', 'tipo', 'tecnicos', 'notas']],
    ['[data-parte-lista]', ['checklist']], // SCRUM-2198 · al final: `DONDE_SE_VE[3]` son los datos del parte
  ];
  /**
   * SCRUM-307 · el primer bloque de la ficha, de arriba abajo, que dice algo distinto en `antes` y `ahora`. Lo
   * que haya cambiado dentro de una línea plegada se abre. Si no se sabe qué fue, «Datos del parte».
   */
  function bloqueQueHaCambiado(contenedor, antes, ahora) {
    var datos = contenedor.querySelector('[data-parte-datos-del-parte]');
    if (!antes || !ahora) return datos;
    var distinto = function (que) {
      var de = function (p) {
        if (Array.isArray(que)) return que.map(function (campo) { return p[campo] === undefined ? null : p[campo]; });
        return (p.lineas || []).filter(function (l) { return l && l.bloque === que; })
          .map(function (l) { return [l.unds, l.descripcion]; });
      };
      return JSON.stringify(de(antes)) !== JSON.stringify(de(ahora));
    };
    DONDE_SE_VE[3][1].forEach(function (campo) {
      var casilla = distinto([campo]) && contenedor.querySelector(campo === 'tipo' ? 'input[name="parte-tipo"]' : '[data-parte-campo="' + campo + '"]');
      var linea = casilla && casilla.closest ? casilla.closest('[data-parte-plegable]') : null;
      if (linea) linea.setAttribute('open', '');
    });
    for (var i = 0; i < DONDE_SE_VE.length; i++) {
      var bloque = distinto(DONDE_SE_VE[i][1]) ? contenedor.querySelector(DONDE_SE_VE[i][0]) : null;
      if (bloque) return bloque;
    }
    return datos;
  }

  /** SCRUM-1977 ② · firmado, el siguiente paso es VER el PDF firmado (botón de SCRUM-1952): se lleva el foco allí. */
  function llevarAlPdfFirmado(contenedor) {
    var boton = contenedor && contenedor.querySelector ? contenedor.querySelector('[data-parte-pdf]') : null;
    if (!boton) return false;
    if (typeof boton.scrollIntoView === 'function') boton.scrollIntoView({ block: 'center' });
    if (typeof boton.focus === 'function') boton.focus();
    return true;
  }

  function firmarParte(parte, opciones, quien) {
    var o = opciones || {};
    var cual = FIRMAS[quien || 'cliente'];
    var abrirPad = o.abrirPad || window.openSignaturePad;
    var firmar = o.firmar || window.firmarConRedDeSeguridad;
    var pedir = o.apiRequest || window.apiRequest;
    if (typeof abrirPad !== 'function' || typeof firmar !== 'function') return false;

    var lineas = lineasOCeguera(parte);
    if (lineas === null) return false;

    // 🔴 SCRUM-890 · UN PARTE VACÍO NO ABRE EL PAD. El servidor lo rechaza seguro (409
    // `parte_vacio`), así que abrirlo era pedirle al cliente que firmara delante del profesional
    // para nada. Se dice por qué y qué hacer, junto al botón.
    if (parteVacio(parte)) {
      if (typeof o.avisar === 'function') o.avisar(TEXTOS.parteVacioNoSeFirma);
      return false;
    }

    // 🔴 SCRUM-1229 · CUANDO FIRMA EL TÉCNICO, EL PAD NO ES EL DEL CLIENTE. Medido ejecutando la
    // vista: le decía «Pide al cliente que firme…», le ofrecía el «en calidad de qué» (que SCRUM-653
    // c.14494 le quitó a propósito) y mandaba su nombre en el campo del CLIENTE → 400 siempre.
    var esTecnico = quien === 'tecnico';
    var descartada = false;
    // SCRUM-307 (T6) · para que el pad se entere si esta firma sube desde la cola.
    var documento = { tipo: cual.tipo, id: parte.id };
    // SCRUM-2198p · la de AHORA: con el pad abierto la lista puede subir sola al volver la red, y eso no se ha enseñado.
    var huellaDeLoQueSeEnsena = parte.huella;
    // SCRUM-2198ae · y, si algo de la lista aún no ha subido, lo que se enseña de ella: va con la firma.
    var listaDeLoQueSeEnsena = window.parteLista ? window.parteLista.sinSubirAlFirmar(parte) : null;
    abrirPad({
      documento: documento,
      title: esTecnico ? TEXTOS.firmarTecnico : TEXTOS.tituloFirma,
      // Cada uno lee la suya: la del cliente habla del cliente, y la del técnico (SCRUM-1215
      // c.18205) no nombra a nadie.
      hint: esTecnico ? TEXTOS.pistaFirmaTecnico : TEXTOS.pistaFirma,
      // SCRUM-919 · la ayuda bajo el nombre del firmante es la DEL PARTE (servida por /admin/me), no la del albarán.
      ayudas: window.appParteAyudas || null,
      // Mismo contrato que el albarán: {cliente, fecha, lugar, lineas:[{concepto,cantidad}]}, más `grupo`
      // (SCRUM-1683): la ETIQUETA DEL BLOQUE encabeza sus líneas. Iba en `unidad` y se leía «1 Materiales».
      // En el orden del papel: mano de obra y después materiales. Lo que no sea de ninguno de los dos no se
      // calla: va al final, sin rótulo. Y no hay ni un campo de dinero que mapear.
      albaran: {
        cliente: parte.clienteNombre || '',
        fecha: parte.fecha ? new Date(parte.fecha).toLocaleDateString('es-ES') : '',
        lugar: parte.obra || '',
        lineas: BLOQUES.concat([null]).reduce(function (todas, b) {
          return todas.concat(lineas.filter(function (l) {
            return b === null ? BLOQUES.indexOf(l && l.bloque) === -1 : !!l && l.bloque === b;
          }).map(function (l) {
            return { concepto: l && l.descripcion, cantidad: l && l.unds, grupo: b === null ? '' : ETIQUETA_BLOQUE[b] };
          }));
        }, []),
        // SCRUM-1977 · que el cliente VEA el parte antes de firmar: lo demás que imprime su PDF.
        datos: datosDelParteParaFirmar(parte),
        // SCRUM-2198as · sin conceptos solo se llega aquí con una lista contestada (`parteVacio`): no se dice «Sin líneas.» debajo de ella.
        ...(lineas.length ? {} : { soloSuLista: true }), // no viaja con la firma
        // SCRUM-307 · y si lo escrito en la ficha no está todo guardado, se dice ANTES de trazar.
        aviso: o.hayCambioSinGuardar === true ? TEXTOS.cambioSinGuardarAlFirmar : '',
        ...(o.soloFaltaLaLista === true ? { aviso: TEXTOS.listaSinGuardarAlFirmar } : {}),
      },
      // SCRUM-1742 · el campo del TÉCNICO nace con su nombre cuando el parte nombra a UNO solo: es
      // quien usa la app y el documento ya lo dice («Técnicos»). Con dos o con ninguno no se sabe
      // quién firma, y nace vacío. El del CLIENTE no se toca (SCRUM-300: nace vacío siempre).
      firmante: esTecnico
        ? { sugerencia: '', sinCalidad: true, nombreInicial: elUnicoTecnico(parte) }
        : { sugerencia: parte.clienteNombre || '' },
      onConfirm: async function (dataUri, declaracion) {
        // El pad declara siempre `firmadoPorNombre`; cada ruta lee SU campo (`partes.routes.ts`:
        // `/firmar` → `firmadoPorNombre`, `/firmar-tecnico` → `firmadoTecnicoNombre`). Se traduce
        // AQUÍ, en quien llama: el servidor no aprende a aceptar dos nombres para lo mismo.
        var cuerpo = esTecnico
          ? { signatureData: dataUri, firmadoTecnicoNombre: (declaracion && declaracion.firmadoPorNombre) || '' }
          : Object.assign({ signatureData: dataUri }, declaracion || {});
        // SCRUM-307 (T2) · la huella de lo que se está enseñando. Un servidor de antes no la manda.
        if (typeof parte.huella === 'string') cuerpo.huella = parte.huella;
        if (cuerpo.huella) cuerpo.huella = huellaDeLoQueSeEnsena;
        if (listaDeLoQueSeEnsena) cuerpo.lista = listaDeLoQueSeEnsena;
        // El error SUBE (SCRUM-404): el pad no cierra hasta que esto resuelve, así que un fallo
        // deja el trazo en pantalla y se reintenta sin pedirle al cliente que firme otra vez.
        var r;
        try {
          r = await firmar(parte.id, cuerpo, function () {
            var mandar = function () {
              return pedir(cual.ruta(parte.id), { method: 'POST', body: JSON.stringify(cuerpo) });
            };
            return cuerpo.lista ? window.subirConSuLista(parte.id, cuerpo.lista, pedir, mandar) : mandar();
          }, cual.tipo);
        } catch (e) {
          throw new Error(mensajeDelAlbaran(e));
        }
        // 🔴 SCRUM-890 · UN RECHAZO SUBE. `firmar` lo devuelve DENTRO del resultado y el pad sólo
        // avisa si esto lanza: sin el `throw` se cerraba como si el cliente hubiera firmado. La
        // pantalla traía líneas y el servidor ya no (las quitó la oficina): el 409 llega aquí, y
        // se repinta porque el servidor SÍ ha dicho algo nuevo del parte.
        if (r && r.rechazada) {
          if (typeof o.alFirmar === 'function') { try { await o.alFirmar(); } catch (_e) {} }
          var codigo = r.error && r.error.code;
          // SCRUM-307 (T2) · el parte ya no es el que enseña ESTE pad: reintentar aquí daría el mismo no.
          // Se cierra, detrás ya está el parte releído, y se dice que hay que firmar otra vez.
          if (codigo === 'parte_cambiado') {
            descartada = true;
            if (typeof o.avisarDeLoQueCambio === 'function') o.avisarDeLoQueCambio(parte);
            return r;
          }
          // SCRUM-1233e · el resto de rechazos dicen lo mismo que el albarán ante el mismo rechazo
          // (`albaranDetailView.js`, `mensajeDeFalloAlFirmar(resultado.error)`), con la frase del
          // servidor si la mandó. Antes subía `r.error.message` crudo («API 409: …») a un contrato
          // —el del pad— que espera un texto ya traducido.
          throw new Error(codigo === 'parte_vacio' ? TEXTOS.parteVacioNoSeFirma : mensajeDelAlbaran(r.error));
        }
        // 🔴 SCRUM-890 (PR 2) · SIN ③ EL PAD NO SE CIERRA, igual que el albarán (SCRUM-358). Sin red
        // la firma está en la cola, pero cerrar en silencio deja al profesional creyendo que subió.
        // Se relanza el MISMO mensaje y NO se repinta: sin red, pedir el parte fallaría y taparía la
        // pantalla con «no se pudo cargar» detrás del pad.
        if (!r || r.estado !== window.FIRMA_A_SALVO) {
          throw new Error(mensajeDelAlbaran(r && r.error, { encolada: !!(r && r.encolada), quedaAlgoSinSubir: !!(o.hayCambioSinGuardar === true && !o.soloFaltaLaLista) }));
        }
        // Confirmada: se repinta con lo que dice el SERVIDOR.
        if (typeof o.alFirmar === 'function') { try { await o.alFirmar(); } catch (_e) {} }
        return r;
      },
      // SCRUM-1422 · el pad avisa al cerrarse, por el camino que sea (contrato en
      // `docs/master/SCRUM-1420.md`). Viaja en el mismo objeto, así que le llega igual al pad
      // inyectado. Si no es una función, el pad lo ignora.
      // Una firma descartada no es una firma confirmada: no se lleva a nadie al PDF.
      onClose: typeof o.alCerrarElPad !== 'function' ? o.alCerrarElPad : function (cierre) {
        return o.alCerrarElPad(descartada ? Object.assign({}, cierre, { confirmada: false }) : cierre);
      },
    });
    return true;
  }

  /**
   * 🔴 LA PIEZA QUE FALTABA, Y NO ERA SÓLO LA PUERTA.
   *
   * `renderParte` pinta un parte que alguien ya trajo, y `firmarParte` firma uno que alguien ya
   * tiene. **Entre el botón que se pintaba y la función que firma no había NADA**: `renderParte`
   * escribía `data-parte-firmar` en el marcado y este fichero no tenía ni un `addEventListener`.
   * O sea que el botón estaba pintado y MUERTO, y eso no se ve en un test que mire el marcado.
   *
   * Esto es lo que `app.js` llama: trae el parte de `/admin/partes/:id`, lo pinta, y engancha el
   * botón a `firmarParte`. Tras firmar, **vuelve a traerlo del servidor** en vez de retocar el
   * objeto en memoria: el estado, el sello y los dos candados los decide el servidor, y una
   * pantalla que se los inventa acaba enseñando algo que la base no dice.
   *
   * `opciones` existe para el banco de pruebas (`apiRequest`, `firmar`, `abrirPad`); en producción
   * no se le pasa nada.
   */
  /**
   * 🔴 LO QUE EL TÉCNICO CONFIRMA ENTRA EN EL PARTE. Y NADA MÁS.
   *
   * Las líneas se leen de los CAMPOS de la pantalla (`lineasConfirmadas`), no de la propuesta que
   * vino del servidor: si se leyeran de la propuesta, corregir una cantidad no cambiaría nada y se
   * guardaría lo que dijo la máquina. Y una línea a la que él no le haya puesto cantidad NO SALE.
   *
   * ⚠️ Se MANDAN LAS QUE YA HABÍA MÁS LAS NUEVAS: el `PATCH` reemplaza la lista entera, así que
   * enviar sólo las nuevas borraría en silencio lo que el técnico ya tenía apuntado.
   *
   * ⛔ NI UN IMPORTE, en ninguna dirección: lo que viaja es {id, bloque, unds, descripcion}, que es lo
   * único que esta pantalla tiene. Los precios los pone la oficina, en otra pantalla.
   *
   * 🔴 SCRUM-1824 · TODO LO QUE PASA TRAS GUARDAR, PASA DENTRO DEL TURNO, Y LO DICTADO SE ASIENTA.
   *
   * Medido en navegador real (`docs/master/evidencias/SCRUM-1824/`, 6 secuencias de 6): con este
   * `PATCH` en el aire, completar una fila a mano, corregir una línea guardada o quitarla BORRABA
   * del servidor las líneas dictadas. Aquí no se apuntaba lo guardado en `parte.lineas` y la ficha
   * se repintaba FUERA del turno: el guardado que esperaba detrás corría antes que el repintado y
   * armaba su lista ENTERA con las líneas de antes. Es la familia que SCRUM-916b curó en «Añadir
   * línea» y en la «×», y la cura es la misma:
   *   · lo guardado se apunta en `parte.lineas` DENTRO del turno: el siguiente arma su lista con ello;
   *   · `asentar` (lo pone `renderParteDetailView`, que es quien sabe cablear una línea) pinta las
   *     líneas nuevas en su bloque SIN repintar la ficha: lo que el técnico tenga a medias en otra
   *     casilla sigue en el mismo nodo;
   *   · si no hay `asentar` o la respuesta no cuadra con lo mandado, se repinta desde el servidor,
   *     como antes — pero también dentro del turno.
   * Y con ESTA propuesta ya de camino, un segundo toque no manda nada: desde que lo guardado se
   * apunta, repetirla la metería dos veces en un documento que se firma.
   */
  /** SCRUM-1682 · los minutos que la propuesta enseña y se añadirán al confirmar. */
  function minutosDeLaPropuesta(caja) {
    var hueco = caja && caja.querySelector && caja.querySelector('[data-propuesta-minutos]');
    return hueco ? Number(hueco.getAttribute('data-propuesta-minutos')) || 0 : 0;
  }

  /**
   * SCRUM-1682 · ¿Sólo horas, sin ninguna línea? Entonces se puede añadir. Con líneas a la espera de su
   * cantidad NO: añadir vacía la propuesta, y se perderían.
   */
  function soloTraeTiempo(caja) {
    return minutosDeLaPropuesta(caja) > 0 && caja.querySelectorAll('[data-propuesta="1"]').length === 0;
  }

  async function confirmarLoDictado(parte, parteId, contenedor, opciones, asentar) {
    var o = opciones || {};
    var pedir = o.apiRequest || window.apiRequest;
    if (typeof pedir !== 'function') return false;
    pedir = apuntandoLoQueSube(pedir); // SCRUM-2198t

    var caja = contenedor.querySelector && contenedor.querySelector('[data-dictado-propuesta]');
    if (caja && caja.hasAttribute && caja.hasAttribute('data-propuesta-viajando')) return false;
    // SCRUM-1230 · con una línea «Sin colocar» sin decidir NO se guarda: el `PATCH` la dejaría
    // fuera y lo dictado se perdería. El botón ya está bloqueado; esto es el respaldo.
    if (lineasSinColocar(caja) > 0) return false;
    var confirmadas = lineasConfirmadas(caja);
    var minutos = minutosDeLaPropuesta(caja);
    if (!confirmadas.lineas.length && !soloTraeTiempo(caja)) return false;   // nada que añadir: no se manda una petición vacía
    if (caja && caja.setAttribute) caja.setAttribute('data-propuesta-viajando', '1');
    // Lo que hay en el cuadro al pulsar: si al volver es otra cosa, el técnico ha seguido dictando.
    var cuadro = contenedor.querySelector && contenedor.querySelector('[data-dictado-texto]');
    var dictadoAlPulsar = cuadro && typeof cuadro.value === 'string' ? cuadro.value : null;

    var guardado = false;
    var sinMandar = false;
    var anterior = null;
    var mandando = false;
    var sinLinea = false;
    try {
      // SCRUM-1266 · en su turno: lo que ya había se lee DESPUÉS de que vuelva el guardado anterior.
      await enOrdenDelParte(parte, async function () {
        // SCRUM-2198ac · lo de antes se quedó sin respuesta: se mira qué hay en YaQu y solo se manda lo que falte. Si no se puede mirar, nada.
        anterior = intentoDelDictado(parteId);
        var porMandar = confirmadas.lineas;
        var que = { entro: 'no' };
        var hayQueRepintar = false;
        var alli;
        if (anterior) {
          alli = await pedir('/admin/partes/' + parteId);
          if (!alli || !Array.isArray(alli.lineas) || (anterior.minutos && !vistaDelTiempo(alli))) throw new Error('no se ha podido mirar qué hay en YaQu');
          que = queFueDelIntento(anterior, alli, confirmadas);
          // Con varios seguidos sin respuesta puede haber entrado solo uno de los primeros: lo que falta es lo que cambió después.
          for (var otro = anterior.antes; otro && !que.exacto; otro = otro.antes) {
            var deAquel = queFueDelIntento(otro, alli, confirmadas);
            if (deAquel.exacto) que = deAquel;
          }
          var seToca = !!(alli.puedeEditarContenido && alli.puedeEditarContenido.ok);
          if (!seToca || que.entro === 'duda') {
            if (seToca) apuntarIntentoDelDictado(parteId, null); // se le enseña lo que hay: si lo vuelve a pulsar, es que lo quiere
            sinMandar = true;
            await repintarElParte(contenedor, parteId, o, alli);
            if (decirSiSeHaIdo(contenedor, parteId, TEXTOS.noSeGuardo)) return;
            if (seToca) avisarEnElDictado(contenedor, 'data-dictado-no-guardado', TEXTOS.noSeGuardo);
            return;
          }
          hayQueRepintar = que.entro === 'si' || !mismasLineas(alli, parte);
          parte.lineas = alli.lineas;
          if (que.entro === 'si') {
            porMandar = que.nuevas;
            parte.lineas = alli.lineas.map(function (l) { return que.corregidas[l.id] ? Object.assign({}, que.corregidas[l.id], { id: l.id }) : l; });
          }
          if (alli.tiempo) repintarElTiempo(contenedor, parte, parteId, pedir, alli.tiempo);
        }
        var hayLineasQueMandar = porMandar.length > 0 || Object.keys(que.corregidas || {}).length > 0;
        var faltaElTiempo = que.entro !== 'si' && minutosPorAnadir(parte, { minutosDichos: minutos }) > 0;
        apuntarIntentoDelDictado(parteId, que.entro === 'si' ? que.intento
          : { lineas: porMandar, filas: confirmadas.filas, minutos: faltaElTiempo ? minutos : 0, sabidas: idsDeLasLineas(parte) });
        mandando = true;
        sinLinea = !!window.navigator && window.navigator.onLine === false;
        // SCRUM-1682 · el tiempo dicho, ANTES que las líneas: si falla, no se ha guardado nada y la
        // propuesta sigue; y si lo que falla son las líneas, `parte.tiempo` ya lo tiene y el segundo
        // toque no lo repite (se vuelve a preguntar aquí, no al pintar).
        if (faltaElTiempo) {
          var t = await pedir('/admin/partes/' + parteId + '/tramos', {
            method: 'POST',
            body: JSON.stringify({ minutos: minutos }),
          });
          if (t && t.tiempo) repintarElTiempo(contenedor, parte, parteId, pedir, t.tiempo);
        }
        var yaHabia = (Array.isArray(parte.lineas) ? parte.lineas : []).map(lineaQueSeGuarda);
        var lista = yaHabia.concat(porMandar);
        // SCRUM-2198aa · por si la respuesta no vuelve. Solo si va entero: lo que se queda sin cantidad no ha entrado.
        if (confirmadas.lineas.length && !confirmadas.sinCantidad) guardarBorradorDelDictado(parteId, { mandado: que.entro === 'si' ? (leerBorradorDelDictado(parteId) || {}).mandado : { lineas: confirmadas.lineas, sabidas: idsDeLasLineas(parte) } });
        var r = !hayLineasQueMandar ? { lineas: parte.lineas || [] } : await pedir('/admin/partes/' + parteId, {
          method: 'PATCH',
          body: JSON.stringify({ lineas: lista }),
        });
        guardado = true;
        apuntarHuella(parte, r);
        var lineas = r && Array.isArray(r.lineas) ? r.lineas : null;
        // SCRUM-1675 · ya está en el parte: lo guardado en el móvil sobra, y recuperarlo lo añadiría
        // dos veces. Lo que el técnico haya empezado a dictar mientras viajaba NO es de esta
        // propuesta: se queda en el cuadro y en el móvil.
        borrarBorradorDelDictado(parteId);
        delete LO_INTENTADO[cuentaDeAhora() + ':' + parteId];
        var sigueDictando = !!cuadro && typeof cuadro.value === 'string' && cuadro.value !== dictadoAlPulsar;
        if (sigueDictando) guardarBorradorDelDictado(parteId, { texto: cuadro.value });
        if (!hayQueRepintar && lineas && typeof asentar === 'function' && asentar(lineas, lista, yaHabia.length, !sigueDictando)) return;
        // No se pudo asentar: se vuelve a traer del servidor en vez de adivinar. Lo que se enseña es
        // lo que quedó guardado, no lo que creemos que mandamos (mismo criterio que tras firmar).
        // Y lo guardado se apunta igual (como `guardarLineasEnOrden`): un guardado de ESTA ficha que
        // esperase detrás arma su lista con `parte.lineas`.
        parte.lineas = lineas || lista;
        await repintarElParte(contenedor, parteId, o, hayLineasQueMandar ? undefined : alli);
      });
    } catch (e) {
      if (guardado || sinMandar) throw e;   // se guardó; lo que falló fue repintar, y eso no es «no se guardó»
      // SCRUM-2198ac · YaQu ha dicho que no, o el móvil ya estaba sin línea al pulsar: esto no ha entrado. Lo demás (se cortó, un 5xx, sin respuesta) no se sabe.
      if (mandando && e && (e.sinRed === true ? sinLinea : e.status >= 400 && e.status < 500)) {
        LO_INTENTADO[cuentaDeAhora() + ':' + parteId] = anterior;
        guardarBorradorDelDictado(parteId, { intento: anterior, mandado: null });
      }
      if (caja && caja.removeAttribute) caja.removeAttribute('data-propuesta-viajando');
      if (decirSiSeHaIdo(contenedor, parteId, TEXTOS.noSeGuardo, e)) return false; // SCRUM-1762ca
      // SCRUM-1493b · 409 y 404, lo mismo que «Ordenar» ante esos dos (conducta 2 de SCRUM-1302 C):
      // se RELEE el parte y no se dice nada nuevo. El 409 del `PATCH` es `parte_locked` (firmado desde
      // otro sitio): «vuelve a intentarlo» era falso, porque reintentar no va a funcionar nunca; la
      // relectura enseña el parte como está, sin el botón. El 404, la ficha de «no se ha podido cargar».
      var codigo = e && e.status;
      if (codigo === 409 || codigo === 404) {
        await repintarElParte(contenedor, parteId, o);
        return false;
      }
      // Si no se pudo guardar NO se repinta como si sí: el técnico creería que ya está apuntado.
      // 🔴 SCRUM-1493 · Y TAMPOCO SE PINTA ENCIMA DE LA PROPUESTA. El aviso se escribía DENTRO del
      // hueco: se llevaba las líneas, lo corregido a mano y el botón, y decía «vuelve a intentarlo»
      // sin dejar con qué (medido en yaqu.app el 6-oct). Va al sitio del aviso, y la propuesta se
      // queda: el segundo toque es el mismo botón, que ya tiene su escucha.
      avisarEnElDictado(contenedor, 'data-dictado-no-guardado', TEXTOS.noSeGuardo);
      return false;
    }
    return !sinMandar;
  }

  /**
   * 🔴 SCRUM-890 (PR 2) · UNA FIRMA ENCOLADA QUE EL SERVIDOR RECHAZÓ AL VACIAR LA COLA, DICHO AQUÍ.
   *
   * El vaciado corre al abrir la app y nadie mira su resultado; la firma ya no está en la cola. Lo
   * que queda es la constancia por documento que deja `colaDeFirmas.js` en localStorage, y que se borra
   * cuando ese recuadro se vuelve a firmar con éxito.
   *
   * Sólo cuenta un recuadro SIN firmar: si el servidor dice que ya está firmado, el rechazo es viejo
   * y no pide nada. Si no se puede leer el almacén no se pinta nada — no hay qué afirmar. Un solo
   * aviso: el del cliente va primero y el del técnico sale cuando ése se resuelva.
   */
  async function avisarDeUnRechazo(parte, avisar) {
    if (typeof window.leerRechazosDeFirma !== 'function') return;
    var r;
    try { r = await window.leerRechazosDeFirma(); } catch (_e) { return; }
    if (!r || r.estado !== window.GUARDADO || !Array.isArray(r.rechazos)) return;
    var sinFirmar = [];
    if (!parte.firmoElCliente) sinFirmar.push(FIRMAS.cliente.tipo);
    if (!parte.firmoElTecnico) sinFirmar.push(FIRMAS.tecnico.tipo);
    for (var i = 0; i < sinFirmar.length; i++) {
      var clave = 'firma:' + sinFirmar[i] + ':' + String(parte.id);
      for (var j = 0; j < r.rechazos.length; j++) {
        if (r.rechazos[j] && r.rechazos[j].clave === clave) {
          avisar(r.rechazos[j].codigo === 'parte_vacio' ? TEXTOS.parteVacioNoSeFirma : TEXTOS.firmaRechazada);
          return;
        }
      }
    }
  }

  function quitarAvisoDeCampoNoGuardado(contenedor, nombre) {
    var previo = contenedor.querySelector &&
      contenedor.querySelector('[data-parte-campo-no-guardado="' + nombre + '"]');
    if (previo && previo.remove) previo.remove();
  }

  /** SCRUM-2198z · con otro fallo que no es la red, «Sin conexión» ya no es verdad. */
  function yaHayConexion(aviso, texto) { if (aviso && aviso.textContent === TEXTOS.sinConexionSeQuedaAqui) aviso.textContent = texto; }
  /**
   * SCRUM-1302 (B) · el aviso de UN campo de la cabecera que no se guardó, sobre la ficha ya
   * repintada desde el servidor. Va en el paso de ese campo —las horas, o su línea plegada, que
   * se abre— y no arriba: el dato que ha vuelto atrás está ahí. Si la relectura también falló ya
   * no hay casilla, y la ficha dice entera que no se ha podido cargar: no se añade nada.
   *
   * 🔴 SCRUM-1475 · Y SE TRAE A LA VISTA. Colgarlo no basta: con el campo al borde inferior de la
   * ventana el aviso caía casi fuera (medido en yaqu.app: asomaban 13 px en móvil y 5 en
   * escritorio). `nearest` y no `start`: si ya se ve entero la página no se mueve, y si no, se mueve
   * lo justo. Va DESPUÉS de colgarlo y de abrir su línea, que antes no hay nada que traer. Que no
   * acabe bajo el botón de ayuda ni bajo la cabecera fija lo pone la reserva de la página
   * (`scroll-padding` de `html`, SCRUM-1464): las dos mitades van juntas.
   *
   * SCRUM-1491 · `fallo` es el error del `PATCH`. El texto sólo cambia si la ruta rechazó el valor
   * con uno de sus códigos (`TEXTO_POR_CODIGO_DE_LA_RUTA`): se decide por el CÓDIGO (`err.code`, lo
   * pone `apiRequest`), nunca por el mensaje. Cualquier otro fallo —500, sin red— sigue con el general.
   */
  function avisarCampoNoGuardado(contenedor, nombre, fallo, solo, seGuardaraSolo) {
    if (!contenedor || !contenedor.querySelector) return;
    // SCRUM-2198r · un reintento que nadie ha pedido no repite el aviso ni mueve la página. Si YaQu ha dicho que no, sí se dice por qué.
    var dicho = solo && !noLoQuiere(fallo) && contenedor.querySelector('[data-parte-campo-no-guardado="' + nombre + '"]');
    if (dicho) { if (!fallo || !fallo.sinRed) yaHayConexion(dicho, solo); return; } // sin fallo: se ha llegado a YaQu y hay otra cosa
    var casilla = contenedor.querySelector(nombre === 'tipo'
      ? 'input[name="parte-tipo"]' : '[data-parte-campo="' + nombre + '"]');
    if (!casilla || !casilla.closest) return;
    var linea = casilla.closest('[data-parte-plegable]');
    if (linea) linea.setAttribute('open', '');
    var paso = linea ? linea.querySelector('.parte-plegable-cuerpo') : casilla.closest('.parte-horas');
    if (!paso) return;
    quitarAvisoDeCampoNoGuardado(contenedor, nombre);
    var texto = solo && !noLoQuiere(fallo) ? solo : textoDeCampoNoGuardado(nombre, fallo, seGuardaraSolo);
    if (!texto) return;   // sin texto que decir no se cuelga una caja en blanco
    var aviso = document.createElement('div');
    aviso.className = 'alert error';
    aviso.setAttribute('role', 'alert');
    aviso.setAttribute('data-parte-campo-no-guardado', nombre);
    aviso.style.marginTop = '8px';
    aviso.textContent = texto;
    // SCRUM-2198z · en las horas hay cuatro casillas: detrás de su pareja y con su nombre (lo pone la hoja de estilos). Apilados al final no se sabía de cuál era cada uno.
    var pareja = casilla.closest('.parte-horas-par');
    if (pareja) {
      aviso.setAttribute('data-de-que-casilla', ROTULO_DEL_CAMPO[nombre]);
      var trasEl = contenedor.querySelector('[data-parte-campo-no-guardado="' + (nombre === 'salida' ? 'entrada' : nombre === 'kilometros' ? 'desplazamientos' : '') + '"]') || pareja;
      trasEl.insertAdjacentElement('afterend', aviso);
    } else {
      // SCRUM-1762cc · pegado a SU campo: al final del paso, a 390 el de «Dirección de la obra» caía debajo de «REF».
      var suCampo = casilla.closest('.parte-datos') && casilla.closest('.parte-campo');
      if (suCampo) { aviso.style.marginTop = ''; suCampo.insertAdjacentElement('afterend', aviso); } // el hueco es el de la rejilla
      else paso.appendChild(aviso);
    }
    if (!solo && aviso.scrollIntoView) aviso.scrollIntoView({ block: 'nearest' });
  }

  /**
   * SCRUM-1492 · qué se dice cuando lo tecleado en una casilla numérica NO ES UN NÚMERO. Una
   * entrada por casilla numérica de la cabecera: una casilla numérica sin la suya no tendría qué
   * decir, y el general («No se ha podido guardar el cambio») ahí sería falso.
   */
  var TEXTO_SI_NO_ES_UN_NUMERO = {
    desplazamientos: TEXTOS.desplazamientoEsEntero,
    kilometros: TEXTOS.kilometrosEsUnNumero,
  };

  /**
   * SCRUM-1491 / SCRUM-1492 · qué se dice cuando la RUTA rechaza el valor por lo que es, no por
   * un fallo. Un código, una causa, un texto (`parteRango.ts`, SCRUM-1488). Un código que no esté
   * aquí cae en el general, y el general manda a reintentar: si la ruta estrena un código de
   * rechazo, su texto entra aquí o esa frase vuelve a ser falsa.
   */
  var TEXTO_POR_CODIGO_DE_LA_RUTA = {
    desplazamientos_invalido: TEXTOS.desplazamientoEsEntero,
    desplazamientos_negativo: TEXTOS.desplazamientoEsCeroOMas,
    desplazamientos_no_cabe: TEXTOS.desplazamientoDemasiadoGrande,
    kilometros_invalido: TEXTOS.kilometrosEsUnNumero,
    kilometros_negativo: TEXTOS.kilometrosEsCeroOMas,
    kilometros_no_cabe: TEXTOS.kilometrosDemasiadoGrande,
  };

  function textoDeCampoNoGuardado(nombre, fallo, seGuardaraSolo) {
    if (fallo && fallo.noEsUnNumero) return TEXTO_SI_NO_ES_UN_NUMERO[nombre];
    if (seGuardaraSolo && fallo && fallo.sinRed === true) return TEXTOS.sinConexionSeQuedaAqui;
    var codigo = fallo && fallo.code;
    return Object.prototype.hasOwnProperty.call(TEXTO_POR_CODIGO_DE_LA_RUTA, codigo)
      ? TEXTO_POR_CODIGO_DE_LA_RUTA[codigo] : TEXTOS.noSeGuardoElCambio;
  }

  // ═══════════════════════════════════════════════════════════════════════════════════════
  // SCRUM-1939 · EL CABLE DEL TIEMPO. Cada gesto es UNA petición a su ruta (`/admin/partes/:id/tramos…`),
  // y lo que vuelve (`tiempo`, la vista entera) es lo que se pinta: la pantalla no calcula tramos por su
  // cuenta. Si falla, se dice junto al botón (el texto general de siempre, o el firmado del fin antes
  // que el inicio) y lo de la pantalla NO se da por guardado.
  //
  // Un 409 «ya corría» / «ya no corría» (otra pestaña, dos toques) no es un error del técnico: trae la
  // vista de lo que hay, y se repinta en silencio.
  // ═══════════════════════════════════════════════════════════════════════════════════════
  var relojDelTiempo = null;

  function avisarDelTiempo(contenedor, texto) {
    var hueco = contenedor.querySelector && contenedor.querySelector('[data-tramo-aviso]');
    if (hueco) hueco.textContent = texto || '';
    // SCRUM-2198ad · parado desde las firmas y no ha podido ser: lo que se dice está más arriba, y se trae a la vista.
    var deAbajo = texto && hueco && contenedor.querySelector('[data-parar-para-firmar][data-pulsado]');
    if (deAbajo) { deAbajo.removeAttribute('data-pulsado'); traerALaVista(hueco, 'center'); }
  }
  function traerALaVista(nodo, donde) {
    var quieto = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (nodo && nodo.scrollIntoView) nodo.scrollIntoView({ block: donde, behavior: quieto ? 'instant' : 'smooth' });
  }

  /**
   * SCRUM-2198ad · «PARAR», TAMBIÉN JUNTO A «Para el tiempo antes de firmar». A 390 el de siempre queda más arriba, fuera de la vista, y había que
   * buscarlo. Este pulsa aquél: es el mismo gesto, con su hora real si el tiempo es de otro día. Al parar se van los dos, y se sigue en «Firmar».
   */
  function ponerPararJuntoAlAviso(contenedor, aviso, selectorDeFirmar) {
    if (!aviso || !aviso.insertAdjacentHTML) return;
    aviso.insertAdjacentHTML('afterend', '<button type="button" class="parte-parar-para-firmar" data-parar-para-firmar="' + esc(selectorDeFirmar) + '">' +
      esc(TEXTOS.tramoParar) + '</button>');
    var boton = contenedor.querySelector('[data-parar-para-firmar]');
    if (!boton) return;
    boton.addEventListener('click', function () {
      var elDeSiempre = contenedor.querySelector('[data-tramo-parar]');
      if (!elDeSiempre) return;
      boton.setAttribute('data-pulsado', '1');
      elDeSiempre.click();
    });
    traerALaVista(boton, 'nearest');
  }
  function quitarPararJuntoAlAviso(contenedor) {
    var boton = contenedor.querySelector && contenedor.querySelector('[data-parar-para-firmar]');
    if (!boton) return;
    var aviso = contenedor.querySelector('[data-parte-firma-rechazada]');
    if (aviso && aviso.textContent === TEXTOS.pararAntesDeFirmar) aviso.remove();
    var firmar = boton.hasAttribute('data-pulsado') && contenedor.querySelector(boton.getAttribute('data-parar-para-firmar'));
    // SCRUM-2198af · su sitio, por si el paro se queda en este móvil: ahí se dice.
    if (boton.hasAttribute('data-pulsado') && boton.insertAdjacentHTML) boton.insertAdjacentHTML('afterend', '<p class="parte-tiempo-desde" data-parado-aqui="1" hidden></p>');
    boton.remove();
    if (firmar && firmar.focus) firmar.focus({ preventScroll: true });
  }
  /**
   * SCRUM-2198af · parado desde las firmas y sin poder subirlo: el aviso se quitaba como si ya estuviera, y lo que pasaba se
   * decía arriba, fuera de la vista. Se dice también aquí, con la frase de siempre, y se va cuando sube. Lo lee en voz alta la de arriba.
   */
  function decirElParoDondeSePulso(contenedor, parte) {
    var aqui = contenedor.querySelector && contenedor.querySelector('[data-parado-aqui]');
    if (!aqui) return;
    var arriba = contenedor.querySelector('[data-tramo-sin-subir]');
    if (!arriba) { aqui.remove(); return; }
    aqui.textContent = arriba.textContent;
    if (!aqui.hidden) return;
    aqui.hidden = false;
    traerALaVista(aqui, 'nearest');
  }

  /**
   * SCRUM-1762cd · ¿tiene YaQu ese tiempo ya como se corrigió aquí? Corregir dice cómo TIENE que quedar un tiempo que ya existe: si la respuesta se
   * perdió, al releerlo se ve sin duda. `null`: ese tiempo ya no está.
   */
  function tiempoCorregidoYaEsta(parte, id, c) {
    var t = vistaDelTiempo(parte);
    var suyo = ((t && t.tramos) || []).filter(function (x) { return String(x.id) === String(id); })[0];
    if (!suyo) return null;
    return c.minutos ? suyo.minutos === c.minutos : suyo.inicioHora === c.de && suyo.finHora === c.a;
  }

  /** SCRUM-2198ad · de 8 a 64 letras, cifras, `-` o `_`, como la pide YaQu. */
  function claveDeUnTiempo() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    var azar = function () { return Math.random().toString(36).slice(2, 12); };
    return 't-' + Date.now().toString(36) + '-' + azar() + azar();
  }

  // SCRUM-1762ce · MIENTRAS SE ESCRIBE UNA HORA, NADA SE LA REPINTA. Una casilla de hora avisa con la primera cifra que ya hace una hora («11» es
  // 11:00), y la respuesta a eso cerraba el editor con el resto por teclear. Lo que haya que pintar se pinta al salir de la casilla, al levantar el
  // dedo (repintar entre apretar y soltar se come el botón) o cuando acaba lo que está en marcha.
  var TIEMPO_A_LA_VISTA = null;
  var TIEMPOS_EN_MARCHA = {}; // por cuenta y parte: lo comparten las secciones que se vayan pintando de ese parte
  var DEDO_PUESTO = false;
  var MANDAR_SIN_SALIR_MS = 2000; // el selector de hora del móvil puede no dejar la casilla
  var LO_DE_A_MANO = ['[data-a-mano-de]', '[data-a-mano-a]', '[data-a-mano-h]', '[data-a-mano-min]', '[data-a-mano-dia]'];
  function laMarchaDelTiempo(parteId) {
    var clave = cuentaDeAhora() + ':' + parteId;
    if (!TIEMPOS_EN_MARCHA[clave]) TIEMPOS_EN_MARCHA[clave] = { porMandar: {}, viajando: null, loQueViaja: null, mandando: null, esperando: 0, parando: false, delBoton: null, mandarYa: null };
    return TIEMPOS_EN_MARCHA[clave];
  }
  function casillaDeTiempoEnUso(seccion) {
    var foco = document.activeElement;
    if (!foco || !foco.closest || foco.closest('[data-parte-tiempo]') !== seccion) return null;
    return foco.tagName === 'SELECT' || (foco.tagName === 'INPUT' && foco.getAttribute('type') !== 'radio') ? foco : null;
  }
  function hayQueEsperarParaPintar(v) {
    return DEDO_PUESTO || v.marcha.esperando > 0 || Object.keys(v.marcha.porMandar).length > 0 || !!casillaDeTiempoEnUso(v.seccion);
  }
  function pintarElTiempoQueSeDebe() {
    var v = TIEMPO_A_LA_VISTA;
    if (!v || !v.debe || hayQueEsperarParaPintar(v)) return;
    var pintar = v.debe;
    var luego = v.luego;
    v.debe = null;
    pintar();
    if (luego) luego();
  }
  var ESCUCHANDO_EL_DEDO = false;
  function escucharElDedoYLaSalida() {
    if (ESCUCHANDO_EL_DEDO || !document.addEventListener) return;
    ESCUCHANDO_EL_DEDO = true;
    var tope = null;
    var soltar = function () { clearTimeout(tope); DEDO_PUESTO = false; pintarElTiempoQueSeDebe(); };
    var enSeguida = function (ms) { clearTimeout(tope); tope = setTimeout(soltar, ms); if (tope && tope.unref) tope.unref(); };
    document.addEventListener('pointerdown', function () { DEDO_PUESTO = true; enSeguida(3000); }, true);
    document.addEventListener('pointerup', function () { enSeguida(80); }, true); // el toque llega como clic un momento después
    document.addEventListener('pointercancel', function () { enSeguida(0); }, true);
    document.addEventListener('click', function () { DEDO_PUESTO = false; enSeguida(0); }, true);
    // Cerrar la app, o irse a otra, con el cursor en la casilla: sale ya. Si no llega, queda en el móvil.
    var salir = function () { Object.keys(TIEMPOS_EN_MARCHA).forEach(function (k) { if (TIEMPOS_EN_MARCHA[k].mandarYa) TIEMPOS_EN_MARCHA[k].mandarYa(true); }); };
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') salir(); });
    if (window.addEventListener) window.addEventListener('pagehide', salir);
  }
  /** Lo que hay en «Añadir tiempo a mano», para que un repintado que no es suyo no se lo lleve. */
  function loDeAMano(seccion) {
    var caja = seccion.querySelector('[data-tramo-a-mano]');
    if (!caja) return null;
    var rango = seccion.querySelector('[data-a-mano-modo="rango"]');
    return { abierto: caja.open === true, rango: !!(rango && rango.checked), valores: LO_DE_A_MANO.map(function (s) { return (seccion.querySelector(s) || {}).value; }) };
  }
  function ponerLoDeAMano(seccion, lo) {
    var caja = seccion.querySelector('[data-tramo-a-mano]');
    if (!caja || !lo) return;
    if (lo.abierto) caja.open = true;
    var modo = seccion.querySelector('[data-a-mano-modo="' + (lo.rango ? 'rango' : 'rato') + '"]');
    if (lo.rango && modo) modo.checked = true;
    LO_DE_A_MANO.forEach(function (s, i) { var x = seccion.querySelector(s); if (x && lo.valores[i] !== undefined) x.value = lo.valores[i]; });
  }

  /** La sección del tiempo con la vista que acaba de dar el servidor. También la usa el dictado (SCRUM-1682). */
  function repintarElTiempo(contenedor, parte, parteId, pedir, tiempo) {
    alDiaLaCopia(parte, { tiempo: tiempo });
    ponerElTiempo(parte, tiempo);
    pintarOtraVezElTiempo(contenedor, parte, parteId, pedir);
  }
  function pintarOtraVezElTiempo(contenedor, parte, parteId, pedir) {
    if (!seVeElParte(contenedor, parteId)) return; // SCRUM-1762ca · la sección que haya es de otro parte
    var seccion = contenedor.querySelector && contenedor.querySelector('[data-parte-tiempo]');
    if (!seccion) return;
    var v = TIEMPO_A_LA_VISTA && TIEMPO_A_LA_VISTA.seccion === seccion ? TIEMPO_A_LA_VISTA : null;
    if (v && hayQueEsperarParaPintar(v)) { v.debe = function () { pintarOtraVezElTiempo(contenedor, parte, parteId, pedir); }; return; } // SCRUM-1762ce
    var aMano = loDeAMano(seccion);
    var horaReal = (seccion.querySelector('[data-tramo-fin]') || {}).value; // la de un tiempo de otro día, si aún hace falta
    if (v && v.aMano.entro === JSON.stringify(aMano)) { v.aMano.entro = null; aMano = null; } // ya está arriba, con los demás
    var editable = !!(parte.puedeEditarContenido && parte.puedeEditarContenido.ok);
    var molde = document.createElement('div');
    molde.innerHTML = pintarTiempo(parte, editable);
    var nueva = molde.firstChild;
    if (nueva) seccion.replaceWith(nueva); else seccion.remove();
    // «Tiempo en la obra» calla en cuanto hay tramos, y vuelve si se quitan todos (diseño §2.4).
    var hueco = contenedor.querySelector('[data-parte-duracion]');
    if (hueco) {
      var callada = hayTramos(parte);
      if (callada) hueco.setAttribute('data-parte-duracion-callada', '1');
      else hueco.removeAttribute('data-parte-duracion-callada');
      var e = contenedor.querySelector('[data-parte-campo="entrada"]');
      var s = contenedor.querySelector('[data-parte-campo="salida"]');
      hueco.innerHTML = pintarDuracion(e ? e.value : parte.entrada, s ? s.value : parte.salida, editable, callada);
    }
    if (nueva) ponerLoDeAMano(nueva, aMano);
    var casillaDeLaHora = horaReal && nueva && nueva.querySelector('[data-tramo-fin]');
    if (casillaDeLaHora) casillaDeLaHora.value = horaReal;
    atarElTiempo(contenedor, parte, parteId, pedir, v);
    if (!elTiempoImpideFirmar(parte)) quitarPararJuntoAlAviso(contenedor); // SCRUM-2198ad
    decirElParoDondeSePulso(contenedor, parte); // SCRUM-2198af
  }

  function atarElTiempo(contenedor, parte, parteId, pedir, deAntes) {
    if (relojDelTiempo) { clearInterval(relojDelTiempo); relojDelTiempo = null; }
    var seccion = contenedor.querySelector && contenedor.querySelector('[data-parte-tiempo]');
    if (!seccion) return;
    var editable = !!(parte.puedeEditarContenido && parte.puedeEditarContenido.ok);
    var de = function (sel) { return seccion.querySelector(sel); };

    var repintar = function (tiempo) { repintarElTiempo(contenedor, parte, parteId, pedir, tiempo); };

    var marcha = laMarchaDelTiempo(parteId);
    // `rechazado`: lo que YaQu no ha querido, a la vista mientras se siga aquí. `aMano`: el envío que no se sabe si entró.
    var v = TIEMPO_A_LA_VISTA = { seccion: seccion, marcha: marcha, debe: null, luego: null, rechazado: (deAntes && deAntes.rechazado) || {}, aMano: (deAntes && deAntes.aMano) || { envio: null, entro: null } };
    if (!deAntes) marcha.delBoton = null;
    escucharElDedoYLaSalida();
    seccion.addEventListener('focusout', function () { setTimeout(pintarElTiempoQueSeDebe, 0); });

    var ocupado = false;
    // SCRUM-1762ce · un botón va DESPUÉS de lo que se estaba escribiendo: eso sale ya, y él espera a que acabe, entre o no.
    var trasLoEscrito = function () {
      var casilla = casillaDeTiempoEnUso(seccion);
      if (casilla && casilla.blur) casilla.blur();
      var antes = marcha.mandarYa();
      if (!antes) return null;
      ocupado = true;
      marcha.esperando += 1;
      return antes.then(function () { marcha.esperando -= 1; });
    };
    var acabar = function () {
      ocupado = false;
      mandarLoListo();
      pintarElTiempoQueSeDebe();
    };
    var accion = async function (ruta, metodo, cuerpo, alFallar, alEntrar) {
      if (ocupado) return false;   // dos toques seguidos son UN gesto
      marcha.delBoton = null;
      var antes = trasLoEscrito();
      if (antes) await antes;
      ocupado = true;
      try {
        // Con un paro por subir, primero él: allí ese tramo sigue corriendo.
        if (parte.paroPendiente && typeof window.subirParosPendientes === 'function') await window.subirParosPendientes();
        var r = await pedir(ruta, cuerpo === undefined
          ? { method: metodo }
          : { method: metodo, body: JSON.stringify(cuerpo) });
        if (alEntrar) alEntrar();
        if (r && r.tiempo) repintar(r.tiempo);
        return true;
      } catch (e) {
        if (alFallar) alFallar(e);
        decirQueNoAlBoton(e);
        return false;
      } finally {
        acabar();
      }
    };
    // SCRUM-1762ce · lo que no ha podido un botón sigue dicho aunque la sección se repinte por otra cosa, hasta que se pulse otro.
    var decirQueNoAlBoton = function (e) {
      porQueNo = null;
      decirQueNo(e);
      marcha.delBoton = porQueNo;
    };
    var ponerElBotonDeParar = function () {
      var boton = contenedor.querySelector('[data-tramo-parar]');
      if (!boton) return;
      boton.disabled = marcha.parando;
      if (marcha.parando) boton.setAttribute('aria-busy', 'true'); else boton.removeAttribute('aria-busy');
    };
    var decirQueNo = function (e) {
      if (e && e.data && e.data.tiempo) repintar(e.data.tiempo);
      if (e && (e.code === 'tramo_ya_corriendo' || e.code === 'tramo_no_corriendo')) return;
      if (e && e.code === 'tramo_pide_hora_de_fin' && seVeElParte(contenedor, parteId)) { pedirLaHora(); return; }
      if (decirSiSeHaIdo(contenedor, parteId, e && e.code === 'tramo_fin_antes_que_inicio' ? TEXTOS.tramoFinAntesQueInicio : TEXTOS.noSeGuardoElCambio, e)) return; // SCRUM-1762ca
      var suFrase = e && e.code === 'parte_locked' && e.data && e.data.message; // SCRUM-2198aa · firmado: repetirlo no va a servir
      if (hayOtroDia() && e && (e.code === 'tramo_dia_invalido' || e.code === 'tramo_hora_invalida')) {
        porQueNo = e.code === 'tramo_dia_invalido' ? TEXTOS.aManoDiaNoVale : TEXTOS.aManoHoraNoVale;
        avisarDelTiempo(contenedor, porQueNo);
        return;
      }
      porQueNo = e && e.code === 'tramo_fin_antes_que_inicio'
        ? TEXTOS.tramoFinAntesQueInicio : suFrase || TEXTOS.noSeGuardoElCambio;
      avisarDelTiempo(contenedor, porQueNo);
    };
    var pedirLaHora = function () {
      if (TIEMPO_A_LA_VISTA && TIEMPO_A_LA_VISTA.debe) { TIEMPO_A_LA_VISTA.luego = pedirLaHora; return; } // aún no está pintada
      var fin = contenedor.querySelector('[data-tramo-fin]');
      if (fin && fin.focus) fin.focus();
    };
    // SCRUM-307 (T4) · «Parar» vale también sin cobertura: queda guardado con la hora a la que se pulsó.
    var pararlo = async function (horaReal) {
      var corre = tramoQueCorre(vistaDelTiempo(parte));
      if (typeof window.pararConRedDeSeguridad !== 'function') {
        accion('/admin/partes/' + parteId + '/tramos/parar', 'POST', horaReal ? { fin: horaReal } : undefined);
        return;
      }
      if (ocupado || marcha.parando) return;
      var antes = trasLoEscrito();
      ocupado = true;
      // SCRUM-1762ce · la hora es la del toque y queda en el móvil YA. Subir, sube detrás del cambio de hora que esté en marcha. Hasta que YaQu
      // conteste, o falle la red, el tiempo corre: el botón está ocupado y no se puede firmar.
      marcha.delBoton = null;
      marcha.parando = true;
      ponerElBotonDeParar();
      var haAcabado = function () {
        marcha.parando = false;
        // Se ha podido salir y volver a entrar: el parte es el que se ve ahora.
        var otro = LO_QUE_SE_VE && LO_QUE_SE_VE.get(contenedor);
        if (otro && String(otro.id) === String(parte.id)) parte = otro;
        ponerElBotonDeParar();
      };
      try {
        var r = await window.pararConRedDeSeguridad({ parteId: parte.id, tramoId: corre.id, fin: horaReal }, pedir, { antes: antes });
        haAcabado();
        if (r.tiempo) { repintar(r.tiempo); return; }
        // Ficha abierta desde ayer: el servidor pediría la hora real, así que se pide ya y no se guarda ese paro.
        var dia = paredDelNegocio(new Date(r.pendiente.pulsadoEn), parte.tiempo).slice(0, 10);
        if (!horaReal && dia > corre.dia) {
          await window.olvidarElParo(r.pendiente.clave);
          parte.tiempo.hoy = dia;
          if (decirSiSeHaIdo(contenedor, parteId, TEXTOS.noSeGuardoElCambio)) return; // SCRUM-1762ca · falta la hora: no está parado
        } else {
          parte.paroPendiente = r.pendiente;
          ponerElTiempo(parte, parte.tiempoDeYaqu || parte.tiempo);
          // SCRUM-1762cd · ya en otra pantalla, lo que diría la ficha se dice en el aviso flotante. No es un fallo: queda parado y subirá.
          if (!seVeElParte(contenedor, parteId) && typeof window.showToast === 'function') window.showToast(TEXTOS.paradoSinSubir.replace('{hora}', horaDelParo(r.pendiente, parte.tiempo)), 'warn');
        }
        pintarOtraVezElTiempo(contenedor, parte, parteId, pedir);
        if (seVeElParte(contenedor, parteId)) pedirLaHora();
      } catch (e) {
        if (marcha.parando) haAcabado();
        if (e && e.paroRechazado) parte.paroPendiente = e.paroRechazado;
        decirQueNoAlBoton(e);
      } finally {
        acabar();
      }
    };

    // ── El botón grande ──
    var empezar = de('[data-tramo-empezar]');
    if (empezar) empezar.addEventListener('click', function () { accion('/admin/partes/' + parteId + '/tramos/iniciar', 'POST'); });
    var parar = de('[data-tramo-parar]');
    if (parar) {
      if (marcha.parando) ponerElBotonDeParar();
      parar.addEventListener('click', function () {
        var fin = de('[data-tramo-fin]');
        if (!fin) { pararlo(); return; }
        // Tramo de otro día: la hora real, o nada (opción (a)). Vacía → se señala la casilla.
        if (!fin.value) { if (fin.focus) fin.focus(); return; }
        if (fin.min && fin.value <= fin.min) { avisarDelTiempo(contenedor, TEXTOS.tramoFinAntesQueInicio); return; }
        pararlo(fin.value);
      });
    }

    // ── A mano ──
    var leerRato = function (casillaH, casillaMin) {
      var h = casillaH && casillaH.value !== '' ? Number(casillaH.value) : 0;
      var m = casillaMin && casillaMin.value !== '' ? Number(casillaMin.value) : 0;
      if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
      return Math.round(h * 60 + m);
    };
    var ponerRato = function (casillaH, casillaMin, total) {
      if (casillaH) casillaH.value = String(Math.floor(total / 60));
      if (casillaMin) casillaMin.value = String(total % 60);
    };
    var chips = seccion.querySelectorAll('[data-a-mano-mas]');
    for (var c = 0; c < chips.length; c++) {
      (function (chip) {
        chip.addEventListener('click', function () {
          var h = de('[data-a-mano-h]');
          var m = de('[data-a-mano-min]');
          ponerRato(h, m, (leerRato(h, m) || 0) + Number(chip.getAttribute('data-a-mano-mas')));
          var rato = de('[data-a-mano-modo="rato"]');
          if (rato) rato.checked = true;
        });
      }(chips[c]));
    }
    // SCRUM-2198ad · cada tiempo lleva su clave, y el reintento del mismo, la misma: así YaQu sabe si ya lo tiene. Se queda mientras no se sepa si
    // entró: con un sí la sección se pinta de nuevo y empieza sin clave; con un no de YaQu se olvida aquí.
    // SCRUM-1762ce · y si la sección se repinta por otra cosa, la clave sigue: es el mismo tiempo, todavía en sus casillas.
    var envio = v.aMano.envio;
    var apuntarAMano = async function (cuerpo) {
      if (ocupado) return false;
      var puesto = JSON.stringify(loDeAMano(seccion));
      var dia, clave; // apagado no van: sale lo mismo que antes
      if (hayOtroDia()) {
        dia = (de('[data-a-mano-dia]') || {}).value || undefined;
        var que = JSON.stringify([dia, cuerpo]);
        if (!envio || envio.que !== que) envio = { que: que, clave: claveDeUnTiempo() };
        clave = envio.clave;
        v.aMano.envio = envio;
      }
      return accion('/admin/partes/' + parteId + '/tramos', 'POST', { de: cuerpo.de, a: cuerpo.a, minutos: cuerpo.minutos, dia: dia, claveEnvio: clave }, function (e) {
        if (e && (e.status === 400 || e.status === 409)) envio = null;
        v.aMano.envio = envio;
      }, function () {
        v.aMano.envio = envio = null;
        v.aMano.entro = puesto;
      });
    };
    var anadir = de('[data-a-mano-anadir]');
    if (anadir) {
      anadir.addEventListener('click', function () {
        var rango = de('[data-a-mano-modo="rango"]');
        if (rango && rango.checked) {
          var desde = de('[data-a-mano-de]');
          var hasta = de('[data-a-mano-a]');
          if (!desde.value) { desde.focus(); return; }
          if (!hasta.value) { hasta.focus(); return; }
          if (hasta.value <= desde.value) { avisarDelTiempo(contenedor, TEXTOS.tramoFinAntesQueInicio); return; }
          apuntarAMano({ de: desde.value, a: hasta.value });
          return;
        }
        var h = de('[data-a-mano-h]');
        var total = leerRato(h, de('[data-a-mano-min]'));
        if (!total || total < 1) { if (h && h.focus) h.focus(); return; }
        apuntarAMano({ minutos: total });
      });
    }

    // ── Corregir (✎) y quitar ──
    // SCRUM-1762cd · lo corregido se queda en este móvil hasta que YaQu lo tenga, como los demás datos del parte. No se manda solo: al volver está
    // en sus casillas, con el aviso, y se manda al salir de ellas.
    // SCRUM-1762ce · con el cursor en la casilla no sale a cada cifra: sale al salir de ella, al pulsar un botón, al dejar la app o si se deja de tocar.
    var escrito = loEscritoEn(parteId);
    var porQueNo = null;
    var olvidarTiempo = function (id) { delete escrito.tiempos[id]; copiarLoEscrito(parteId, escrito); };
    var igual = function (a, b) { return JSON.stringify(a) === JSON.stringify(b); };
    var vale = function (c) { return !!c.minutos || c.a > c.de; };
    var dejarDeMandar = function (id) { if (marcha.porMandar[id] && marcha.porMandar[id].reloj) clearTimeout(marcha.porMandar[id].reloj); delete marcha.porMandar[id]; };
    var apuntarTiempo = function (id, c, enLaCasilla) {
      dejarDeMandar(id);
      delete v.rechazado[id];
      escrito.tiempos[id] = c;
      copiarLoEscrito(parteId, escrito);
      var suyo = marcha.porMandar[id] = { c: c, listo: false };
      if (enLaCasilla) suyo.reloj = setTimeout(function () { if (vale(c)) mandarTiempo(id); }, MANDAR_SIN_SALIR_MS);
    };
    /** Manda lo último escrito en ese tiempo. Devuelve lo que hay que esperar, o `null` si no hay nada que mandar. */
    var mandarTiempo = function (id, callado) {
      var c = (marcha.porMandar[id] || {}).c || escrito.tiempos[id];
      if (!c) return marcha.mandando;
      if (marcha.viajando === id && igual(marcha.loQueViaja, c)) { dejarDeMandar(id); return marcha.mandando; } // ya va: se espera a ése
      if (!vale(c)) {
        if (callado) return marcha.mandando;
        dejarDeMandar(id);
        avisarDelTiempo(contenedor, TEXTOS.tramoFinAntesQueInicio);
        return marcha.mandando;
      }
      dejarDeMandar(id);
      marcha.porMandar[id] = { c: c, listo: true };
      return mandarLoListo();
    };
    marcha.mandarYa = function (callado) {
      Object.keys(marcha.porMandar).forEach(function (id) { mandarTiempo(id, callado); });
      return marcha.mandando;
    };
    /** De uno en uno, y de cada tiempo lo último: lo que se escriba mientras viaja sale detrás. */
    var mandarLoListo = function () {
      var elQueToca = function () { return Object.keys(marcha.porMandar).filter(function (id) { return marcha.porMandar[id].listo; })[0]; };
      if (marcha.mandando || (ocupado && !marcha.esperando) || elQueToca() === undefined) return marcha.mandando;
      var esta = (async function () {
        for (var id = elQueToca(); id !== undefined; id = elQueToca()) {
          var c = marcha.porMandar[id].c;
          delete marcha.porMandar[id];
          await mandarUno(id, c);
        }
      }());
      var fin = function () { marcha.mandando = null; pintarElTiempoQueSeDebe(); };
      return marcha.mandando = esta.then(fin, fin);
    };
    var mandarUno = async function (id, c) {
      marcha.viajando = id;
      marcha.loQueViaja = c;
      try {
        if (parte.paroPendiente && typeof window.subirParosPendientes === 'function') await window.subirParosPendientes();
        var como = { method: 'PATCH', body: JSON.stringify(c) };
        if (document.visibilityState === 'hidden') como.keepalive = true;
        var r = await pedir('/admin/partes/' + parteId + '/tramos/' + id, como);
        marcha.viajando = null;
        if (igual(escrito.tiempos[id], c)) olvidarTiempo(id);
        if (r && r.tiempo) repintar(r.tiempo);
      } catch (e) {
        marcha.viajando = null;
        var esElUltimo = igual(escrito.tiempos[id], c);
        if (esElUltimo && (noLoQuiere(e) || (e && e.code === 'not_found'))) olvidarTiempo(id);
        if (marcha.porMandar[id]) return; // se está escribiendo otra cosa encima: la que cuenta es ésa
        porQueNo = null;
        decirQueNo(e);
        if (esElUltimo && !escrito.tiempos[id] && porQueNo) v.rechazado[id] = { c: c, frase: porQueNo };
      }
    };
    var loQueHayQueDecir = null;
    var lapices = seccion.querySelectorAll('[data-tramo-editar]');
    for (var l = 0; l < lapices.length; l++) {
      (function (lapiz) {
        var id = lapiz.getAttribute('data-tramo-editar');
        var editor = de('[data-tramo-editor="' + id + '"]');
        if (!editor) return;
        lapiz.addEventListener('click', function () {
          editor.hidden = !editor.hidden;
          lapiz.setAttribute('aria-expanded', editor.hidden ? 'false' : 'true');
        });
        var desde = editor.querySelector('[data-tramo-ed-de]');
        var hasta = editor.querySelector('[data-tramo-ed-a]');
        var suyo = escrito.tiempos[id];
        var yaEsta = suyo && tiempoCorregidoYaEsta(parte, id, suyo);
        if (yaEsta) { olvidarTiempo(id); suyo = null; }
        var h = editor.querySelector('[data-tramo-ed-h]');
        var m = editor.querySelector('[data-tramo-ed-min]');
        var loQueSeVe = function () {
          if (desde && hasta) return desde.value && hasta.value ? { de: desde.value, a: hasta.value } : null;
          var total = leerRato(h, m);
          return total && total >= 1 ? { minutos: total } : null;
        };
        var visto = null;
        // El cursor se apunta aquí: al pasar de la hora a los minutos, dentro de la misma casilla, `activeElement` es el <body> un instante.
        var conElCursor = false;
        var alEscribir = function () {
          var c = loQueSeVe();
          // A medias no hay hora: la de antes ya no se ve, así que tampoco sale, ni ahora ni al salir.
          if (!c) {
            visto = null;
            dejarDeMandar(id);
            delete v.rechazado[id];
            if (escrito.tiempos[id]) { olvidarTiempo(id); if (!Object.keys(escrito.tiempos).length) avisarDelTiempo(contenedor, ''); }
            return;
          }
          if (visto && igual(visto, c)) return;
          visto = c;
          apuntarTiempo(id, c, conElCursor);
        };
        /** Se ha dejado a medias o vacía: se ve la hora que tiene YaQu, que es la que hay. */
        var ponerLoDeYaqu = function () {
          var suya = ((vistaDelTiempo(parte) || {}).tramos || []).filter(function (x) { return String(x.id) === String(id); })[0];
          if (!suya) return;
          if (desde && hasta) { desde.value = suya.inicioHora || ''; hasta.value = suya.finHora || ''; } else ponerRato(h, m, suya.minutos || 0);
        };
        // Sin volver a teclear: salir de la casilla lo intenta otra vez. De una casilla a su pareja no: aún falta la otra.
        var alSalir = function (ev) {
          conElCursor = false;
          var va = ev && ev.relatedTarget;
          var aSuPareja = !!va && [desde, hasta, h, m].indexOf(va) !== -1;
          if (aSuPareja && (marcha.porMandar[id] || !loQueSeVe())) return;
          if (!loQueSeVe()) { ponerLoDeYaqu(); return; }
          mandarTiempo(id);
        };
        var noEntro = v.rechazado[id];
        if (!suyo && noEntro) suyo = noEntro.c;
        if (suyo && (suyo.minutos ? h && m : desde && hasta)) {
          if (suyo.minutos) ponerRato(h, m, suyo.minutos); else { desde.value = suyo.de; hasta.value = suyo.a; }
          editor.hidden = false;
          lapiz.setAttribute('aria-expanded', 'true');
          // Lo que está saliendo ahora mismo todavía no ha fallado.
          if (!marcha.porMandar[id] && marcha.viajando !== id) loQueHayQueDecir = noEntro ? noEntro.frase : vale(suyo) ? TEXTOS.noSeGuardoElCambio : TEXTOS.tramoFinAntesQueInicio;
        }
        [desde, hasta, h, m].forEach(function (casilla) {
          if (!casilla) return;
          casilla.addEventListener('focus', function () { conElCursor = true; });
          casilla.addEventListener('input', alEscribir);
          casilla.addEventListener('change', function () {
            alEscribir();
            if (!conElCursor) mandarTiempo(id);
          });
          casilla.addEventListener('blur', alSalir);
        });
        var quitar = editor.querySelector('[data-tramo-quitar]');
        if (quitar) quitar.addEventListener('click', function () { accion('/admin/partes/' + parteId + '/tramos/' + id, 'DELETE'); });
      }(lapices[l]));
    }

    if (editable && !parte.copiaDe) Object.keys(escrito.tiempos).forEach(function (id) { if (tiempoCorregidoYaEsta(parte, id, escrito.tiempos[id]) === null) olvidarTiempo(id); });
    if (!loQueHayQueDecir) loQueHayQueDecir = marcha.delBoton;
    if (loQueHayQueDecir) avisarDelTiempo(contenedor, loQueHayQueDecir);

    // ── El cronómetro: SIEMPRE desde el `inicio` del servidor ──
    var t = vistaDelTiempo(parte);
    if (!t || !tramoQueCorre(t) || typeof setInterval !== 'function') return;
    var tic = function () {
      var vivo = contenedor.querySelector('[data-parte-tiempo]');
      if (vivo !== seccion || seccion.isConnected === false) { clearInterval(relojDelTiempo); relojDelTiempo = null; return; }
      var cifra = de('[data-tramo-crono]');
      if (cifra) cifra.textContent = crono(cifra.getAttribute('data-tramo-crono'));
      var total = de('[data-tramos-total]');
      if (total) total.textContent = enHorasYMinutos(totalVivo(t));
    };
    relojDelTiempo = setInterval(tic, 15000);
    if (relojDelTiempo && relojDelTiempo.unref) relojDelTiempo.unref();
  }

  // SCRUM-1422 · una sola escucha de la cola viva para esta vista: cada pintado suelta la anterior.
  var dejarDeEscucharLaColaDelParte = null;
  var dejarDeEscucharLosParos = null; // SCRUM-307 (T4)
  var dejarDeEscucharLosRechazos = null; // SCRUM-2198ae
  function soltarLosRechazos() { if (dejarDeEscucharLosRechazos) dejarDeEscucharLosRechazos(); dejarDeEscucharLosRechazos = null; }

  /** ¿Hay un pad de firma en pantalla? Se mira el DOM, igual que en el albarán (SCRUM-1374). */
  function hayPadDeFirmaAbierto() {
    return !!(document.querySelector && document.querySelector('[data-sp-aviso]'));
  }

  // SCRUM-1762ca · EL HUECO ES EL MISMO PARA TODAS LAS PANTALLAS. Lo pintado lleva de qué parte es (`data-ficha`, como las otras fichas), y lo que
  // llega tarde lo mira antes de pintar. Mientras carga no la lleva: esa ficha todavía no la ha pintado nadie.
  function seVeElParte(contenedor, parteId) {
    return !!(contenedor && contenedor.querySelector && contenedor.querySelector('[data-ficha="parte:' + parteId + '"]'));
  }
  /** Volver a pintar este parte, solo si se sigue en él. Abrirlo es otra cosa: `renderParteDetailView`. */
  async function repintarElParte(contenedor, parteId, o, fresco) {
    return seVeElParte(contenedor, parteId) ? renderParteDetailView(contenedor, parteId, o, fresco) : false;
  }
  /**
   * Lo que NO se ha guardado se dice aunque ya se esté en otra pantalla: el mismo texto, en el aviso flotante. `true` si ya no se ve el parte
   * (con él a la vista no dice nada: su aviso va en su sitio).
   */
  function decirSiSeHaIdo(contenedor, parteId, texto, fallo) {
    if (seVeElParte(contenedor, parteId)) return false;
    if (!(fallo && fallo.handled === true) && typeof window.showToast === 'function') {
      window.showToast(fallo && fallo.code === 'parte_locked' ? window.mensajeParaPersona(fallo, texto) : texto, 'error');
    }
    return true;
  }

  function pintarQueNoSePudoCargar(contenedor, parteId) {
    contenedor.innerHTML = '<div data-parte-error="1" data-ficha="parte:' + esc(parteId) + '">' + esc(TEXTOS.noSePudoCargar) + '</div>';
    return false;
  }

  /**
   * `parteYaTraido` es para quien YA lo ha leído del servidor y sólo quiere pintarlo (SCRUM-1422):
   * así una lectura que falla no tapa la ficha. No viaja en `opciones` a propósito — las opciones
   * se heredan en cada repintado, y un parte heredado sería un parte viejo.
   */
  async function renderParteDetailView(contenedor, parteId, opciones, parteYaTraido) {
    var o = opciones || {};
    var pedir = o.apiRequest || window.apiRequest;
    if (!contenedor || typeof pedir !== 'function') return false;
    var yaSeVe = seVeElParte(contenedor, parteId);
    // SCRUM-1762ca · con el parte ya leído se repinta, no se abre: si en el hueco ya no hay ningún parte, la pantalla que haya no se toca.
    if (parteYaTraido && !yaSeVe && contenedor.querySelector && !contenedor.querySelector('[data-parte-firmas]')) return false;
    pedir = apuntandoLoQueSube(pedir); // SCRUM-2198t
    tirarLasCaducadas();
    // SCRUM-1762ca · abrir un parte quita ya la pantalla de antes; repintar el que se ve no, que lleva lo que se está escribiendo.
    var hoja = null;
    if (!yaSeVe) {
      contenedor.innerHTML = '<div data-parte-cargando="1"></div>';
      hoja = contenedor.querySelector && contenedor.querySelector('[data-parte-cargando]');
      if (hoja && typeof window.uiSkeletonCards === 'function') window.uiSkeletonCards(hoja, 3);
    }
    var seHaSalido = function () {
      return yaSeVe ? !seVeElParte(contenedor, parteId) : !!hoja && contenedor.querySelector('[data-parte-cargando]') !== hoja;
    };
    if (dejarDeEscucharLaColaDelParte) { dejarDeEscucharLaColaDelParte(); dejarDeEscucharLaColaDelParte = null; }
    if (dejarDeReleer) dejarDeReleer();
    if (dejarDeSubirSolo) dejarDeSubirSolo();
    if (dejarDeEscucharLosParos) { dejarDeEscucharLosParos(); dejarDeEscucharLosParos = null; }
    soltarLosRechazos();

    var parte;
    try {
      parte = parteYaTraido || await pedir('/admin/partes/' + parteId);
      if (!parte.copiaDe) guardarLaCopia(parte); // SCRUM-307 (T3)
    } catch (e) {
      // SCRUM-307 (T3) · sin llegar a YaQu se enseña la copia de este móvil, si la hay, diciendo que lo es.
      if (yaNoEsSuyo(e) && typeof window.olvidarCopiaDeParte === 'function') sinEstorbar(function () { return window.olvidarCopiaDeParte(parteId); });
      if (yaNoEsSuyo(e) && e.code === 'not_found') copiarLoEscrito(parteId, Object.assign(loEscritoEn(parteId), nadaEscrito())); // SCRUM-2198r
      parte = noSeLlegaAYaqu(e) ? await parteDeLaCopia(parteId) : null;
    }
    if (parte) await buscarElParo(parte); // SCRUM-307 (T4)
    if (seHaSalido()) return false; // SCRUM-1762ca · se ha salido mientras cargaba: ni el parte ni su error
    if (!parte) {
      // 🔴 SUELO: si el parte no se pudo traer NO se pinta un parte vacío. Un técnico que ve
      // un parte en blanco cree que no apuntó nada, y lo que pasa es que la respuesta no llegó.
      return pintarQueNoSePudoCargar(contenedor, parteId);
    }

    // SCRUM-916b · lo que el técnico tenía POR ESCRIBIR se recoge aquí, pegado al repintado (sin un
    // `await` en medio), y se vuelve a poner más abajo, junto al cable de «Añadir línea».
    var porEscribir = filasPorEscribirDe(contenedor, parteId);
    var suelto = loSueltoDe(contenedor, parteId);
    var yaEscrito = loEscritoEn(parteId);
    if (!(parte.puedeEditarContenido && parte.puedeEditarContenido.ok)) {
      olvidarLoQuitadoEnOtraPestana(parteId, yaEscrito, suelto);
      guardarLoSuelto(parte, yaEscrito, suelto, porEscribir);
    }
    else if (yaEscrito.sueltos) { // se puede volver a tocar: cada cosa, a su casilla
      if (yaEscrito.sueltos.dictado && !leerBorradorDelDictado(parteId)) guardarBorradorDelDictado(parteId, yaEscrito.sueltos.dictado);
      suelto.punto = suelto.punto || yaEscrito.sueltos.punto;
      yaEscrito.sueltos = null;
      copiarLoEscrito(parteId, yaEscrito);
    }
    // SCRUM-2198ac · lo dictado que se mandó sin respuesta y ya está en el parte, sin tocar desde entonces: no se vuelve a ofrecer.
    if (parte.puedeEditarContenido && parte.puedeEditarContenido.ok && !parte.copiaDe && loDictadoYaEntro(leerBorradorDelDictado(parteId), parte)) {
      borrarBorradorDelDictado(parteId);
      delete LO_INTENTADO[cuentaDeAhora() + ':' + parteId];
    }
    if (!renderParte(contenedor, parte)) return pintarQueNoSePudoCargar(contenedor, parteId);
    var seccionDeFirmas = contenedor.querySelector && contenedor.querySelector('[data-parte-firmas]');
    /** ¿Se ve ESTA ficha? El contenedor es el mismo para todas las pantallas, y un guardado puede acabar después de salir. */
    var sigueEnPantalla = function () {
      return !!seccionDeFirmas && contenedor.querySelector('[data-parte-firmas]') === seccionDeFirmas;
    };
    if (LO_QUE_SE_VE) LO_QUE_SE_VE.set(contenedor, parte);
    if (parte.copiaDe) pintarQueEsUnaCopia(contenedor, parte);
    atarSalidasAlTrabajo(contenedor, parte, o);
    atarHacerAlbaran(contenedor, parte); // SCRUM-1695
    atarHacerPresupuesto(contenedor, parte, o);
    atarDescargarPdf(contenedor, parte); // SCRUM-1952
    atarEnviarPorWhatsApp(contenedor, parte, parteId, pedir, o); // SCRUM-1688
    atarHacerFactura(contenedor, parte, o); // SCRUM-1780
    atarEditar(contenedor); // SCRUM-1822
    atarElTiempo(contenedor, parte, parteId, pedir); // SCRUM-1939
    if (parte.paroPendiente && parte.paroPendiente.rechazado) avisarDelTiempo(contenedor, TEXTOS.noSeGuardoElCambio); // SCRUM-307 (T4)
    var elPunto = loEscritoEn(parteId);
    o.elPuntoDelParte = { // SCRUM-2198r
      leer: function () { return elPunto.punto; },
      poner: function (texto) { elPunto.punto = texto; return copiarLoEscrito(parteId, elPunto); },
      /** `true` si la ficha se ha repintado: el parte ya no se puede tocar. */
      noSubio: async function (e) {
        if (e && e.code === 'parte_locked') return repintarSiSePuedeLeer(e, true, true);
        subirCuandoSePueda(subirLoEscrito, sigueEnPantalla);
        return false;
      },
      reintentar: null,
    };
    atarPuntosPropios(contenedor, parte, parteId, pedir, o.elPuntoDelParte); // SCRUM-1940
    var dondeElPunto = suelto.punto && !elPunto.punto ? contenedor.querySelector('[data-parte-punto-nuevo]') : null;
    if (dondeElPunto && !dondeElPunto.value) dondeElPunto.value = suelto.punto; // SCRUM-2198z · sin añadir todavía: no se lo lleva un repintado
    // SCRUM-1938 · la cámara, la subida y el texto de cada foto (solo en borrador; `parteFotos.js`).
    var fotosDelParte = typeof window.parteAtarFotos === 'function' ? window.parteAtarFotos(contenedor, parte, { apiRequest: pedir }) : null;
    atarGastoDelParte(contenedor, parte, pedir, o); // SCRUM-1982 · SCRUM-1994 (el resumen)
    // SCRUM-1697 · «Visita n de m»: el parte ya trae `visitaN`/`visitaM` del servidor (SCRUM-1697 (b));
    // `parteVisita.js` solo los comprueba y los pinta, sin leer el trabajo.
    if (typeof window.partePintarVisita === 'function') window.partePintarVisita(contenedor, parte);
    // SCRUM-1675 · un parte que ya no se puede tocar (firmado) no tiene dictado que recuperar: lo
    // que quedara en este móvil se borra, y no se queda guardado un texto con datos de la obra.
    if (!(parte.puedeEditarContenido && parte.puedeEditarContenido.ok)) borrarBorradorDelDictado(parteId);

    // ═══════════════════════════════════════════════════════════════════════════════════
    // SCRUM-818 · EL CABLE DE LOS SIETE CAMPOS Y DE LAS LÍNEAS.
    //
    // 🔴 Un campo pintado y sin `addEventListener` es exactamente lo que este árbol lleva tres
    // tickets cerrando: parece que se puede escribir, se escribe, y no se guarda nada. Se ata
    // aquí, en la misma función y con la misma forma que la firma y el dictado.
    //
    // Se guarda en `change` y no en cada tecla: `change` salta al salir del campo, así que es UNA
    // petición por campo tocado y no una por letra. Y sólo se manda SI CAMBIÓ, para que abrir y
    // cerrar un campo sin tocarlo no escriba nada.
    //
    // ⚠️ Si el `PATCH` falla NO se deja el valor nuevo en pantalla como si se hubiera guardado: se
    // repinta desde el servidor, que es lo que quedó. Es el mismo criterio que tras firmar.
    //
    // 🔴 SCRUM-1302 (B) · Y SE DICE. Repintar a secas devolvía el valor viejo y cerraba la línea
    // plegada sin una palabra: el profesional veía desaparecer lo que acababa de escribir y no
    // sabía si lo había tecleado mal. El aviso va junto a la casilla, con su línea abierta. Si ese
    // mismo campo se guarda después, el aviso se quita: seguir diciéndolo sería ya mentira.
    //
    // 🔴 SCRUM-307 (T1) · DOS COSAS MÁS, medidas en `docs/master/SCRUM-307.md`:
    //   · LO GUARDADO SE APUNTA EN `parte`, que es de donde sale lo que enseña el pad. Sin eso el
    //     cliente leía la obra de antes y se sellaba la nueva. Se apunta lo que dice el SERVIDOR.
    //   · SIN COBERTURA NO SE REPINTA: releer también falla, y la ficha entera —con el botón de
    //     firmar— se cambiaba por «No se ha podido cargar el parte». Se queda como está, con lo
    //     tecleado y el aviso, y se reintenta al salir otra vez de la casilla o al ir a firmar.
    // Los guardados del parte van EN FILA, campos y líneas: si no, el que llegara tarde pisaría al
    // último, y la huella (T2) no sabría de cuál de los dos parte.
    // Viaja en `o`, que se hereda en cada repintado: quitar una línea no puede llevarse lo tecleado.
    if (!o.sinGuardarDelParte || o.sinGuardarDelParte.id !== String(parteId)) o.sinGuardarDelParte = { id: String(parteId), valores: {} };
    var sinGuardar = o.sinGuardarDelParte.valores;
    var escrito = loEscritoEn(parteId); // SCRUM-2198r
    var sePuedeEscribir = !!(parte.puedeEditarContenido && parte.puedeEditarContenido.ok);
    Object.keys(escrito.campos).forEach(function (nombre) { sinGuardar[nombre] = escrito.campos[nombre].valor; });
    if (sePuedeEscribir) delete escrito.yaNoSube;
    var yaSeDijo = escrito.yaNoSube;
    if (!sePuedeEscribir) pintarLoQueNoSubio(contenedor, parte, escrito);
    if (escrito.yaNoSube && !yaSeDijo) o.sinSubirPorEnsenar = true;
    var enElMovil = true;
    var apuntarLoEscrito = function () { enElMovil = copiarLoEscrito(parteId, escrito); };
    var textoDelReintento = function () {
      var t = window.PARTE_LISTA_TEXTOS || {};
      return (enElMovil ? t.sinSubir : t.sinSubirNiCopia) || TEXTOS.noSeGuardoElCambio;
    };
    /** ¿Se está escribiendo en la ficha? Repintarla se lo llevaría. */
    var seEstaEscribiendo = function () {
      var foco = document.activeElement;
      return !!(foco && /^(INPUT|TEXTAREA|SELECT)$/.test(foco.tagName || '') && foco.type !== 'radio' && contenedor.contains && contenedor.contains(foco));
    };
    /**
     * SCRUM-2198z · el parte ya no se puede tocar, pero se está escribiendo algo que no se manda solo (el dictado, un punto): no se le quita
     * de debajo a mitad de una frase. Se dice al salir de ahí. `true` si toca esperar.
     */
    var esperandoEn = null;
    var esperarAQueAcabe = function () {
      var donde = seEstaEscribiendo() ? document.activeElement : null;
      if (!donde || ['data-parte-campo', 'data-linea-unds', 'data-linea-desc', 'data-nueva-unds', 'data-nueva-desc'].some(function (a) { return donde.hasAttribute(a); })) return false;
      if (donde === esperandoEn) return true;
      esperandoEn = donde;
      donde.addEventListener('blur', async function () {
        esperandoEn = null;
        try {
          var fresco = await pedir('/admin/partes/' + parteId);
          if (!fresco || (fresco.puedeEditarContenido && fresco.puedeEditarContenido.ok) || !sigueEnPantalla() || hayPadDeFirmaAbierto() || esperarAQueAcabe()) return;
          await renderParteDetailView(contenedor, parteId, o, fresco);
        } catch (_e) { /* no se llega: el reintento de siempre lo vuelve a mirar */ }
      }, { once: true });
      return true;
    };
    /**
     * Antes de mandar lo que se quedó atrás se mira qué hay en YaQu. `si`: sigue como estaba. `repintada`: hay otra
     * cosa, la ficha ya la enseña y es ella quien sigue. `luego`: hay otra cosa y ahora no se puede enseñar.
     */
    var sigueComoEstaba = async function (esIgual) {
      var fresco = await pedir('/admin/partes/' + parteId);
      if (fresco && fresco.puedeEditarContenido && fresco.puedeEditarContenido.ok && esIgual(fresco)) return 'si';
      // Si ya no se puede tocar se dice aunque se esté escribiendo: nada de eso va a entrar, y sale arriba.
      if (!fresco || !sigueEnPantalla()) return 'luego';
      var yaNoSeToca = !(fresco.puedeEditarContenido && fresco.puedeEditarContenido.ok) && !hayPadDeFirmaAbierto();
      if (yaNoSeToca && esperarAQueAcabe()) return 'luego';
      if (!yaNoSeToca) if (seEstaEscribiendo() || hayPadDeFirmaAbierto()) return 'luego';
      await renderParteDetailView(contenedor, parteId, o, fresco);
      return 'repintada';
    };
    var casillaDe = function (nombre) {
      return contenedor.querySelector ? contenedor.querySelector('[data-parte-campo="' + nombre + '"]') : null;
    };
    var viajando = {}; // los campos con un guardado en marcha: `parte` aún no es lo que habrá en YaQu
    /** Hay dos versiones a la vista: hasta que se elija una, esa casilla no se toca. */
    var porElegir = function (nombre) { return !!(escrito.campos[nombre] && escrito.campos[nombre].choque); };
    /** ¿Se ha repintado este mismo parte? Entonces lo pendiente lo sigue la ficha nueva, con lo que acaba de leer, y ésta no manda nada. */
    var laLlevaOtraFicha = function () {
      var otra = LO_QUE_SE_VE && LO_QUE_SE_VE.get(contenedor);
      return !sigueEnPantalla() && !!otra && otra !== parte && String(otra.id) === String(parte.id) && !!contenedor.querySelector('[data-parte-firmas]');
    };
    /**
     * Apunta lo escrito en un campo. `tarde`: ha habido un guardado que no llegó, o que no se sabe; mientras lo diga, antes de mandar NADA de ese
     * campo se mira qué hay en YaQu. Lo hereda lo que se escriba después, y se lee cuando le toca el turno, no al pulsar.
     */
    var apuntarCampo = function (nombre, valor) {
      var previo = escrito.campos[nombre];
      var nuevo = { valor: valor, antes: previo && !previo.choque ? previo.antes : (parte[nombre] === undefined ? null : parte[nombre]) };
      if (parte.copiaDe || (previo && (previo.tarde || previo.choque))) nuevo.tarde = true;
      if (previo && !previo.choque && previo.mandados) nuevo.mandados = previo.mandados;
      escrito.campos[nombre] = nuevo;
      return nuevo;
    };
    /** Al móvil en cada tecla: si la app se cierra con el cursor en la casilla no hay `change`. No manda nada. */
    var apuntarLoTecleado = function (casilla) {
      var nombre = casilla.getAttribute('data-parte-campo');
      var previo = escrito.campos[nombre];
      if ((casilla.validity && casilla.validity.badInput) || porElegir(nombre)) return;
      // Con la lista del equipo puesta, la casilla solo lleva a los de fuera: el valor son todos.
      var valor = nombre === 'tecnicos' && tecnicosDelEquipo ? tecnicosDelEquipo.nombres() : casilla.value;
      if (String(valor).trim() === '' && !mismoCampo(nombre, parte[nombre], '')) return; // vaciar para volver a escribir no es borrar: eso lo dice `change`
      if (!viajando[nombre] && !(previo && previo.tarde) && mismoCampo(nombre, parte[nombre], cuerpoDeCampo(nombre, valor)[nombre])) delete escrito.campos[nombre];
      else if (SUBE_AL_SALIR_DE_ELLA.indexOf(nombre) !== -1) apuntarCampo(nombre, valor).aMedias = true;
      else apuntarCampo(nombre, valor);
      apuntarLoEscrito();
    };
    var tieneSinGuardar = function (nombre) { return Object.prototype.hasOwnProperty.call(sinGuardar, nombre) || !!(escrito.campos[nombre] && escrito.campos[nombre].aMedias); };
    var guardarCampo = function (nombre, valor, solo) {
      delete sinGuardar[nombre];
      quitarSoloAqui(casillaDe(nombre));
      var mio = apuntarCampo(nombre, valor);
      apuntarLoEscrito();
      viajando[nombre] = (viajando[nombre] || 0) + 1;
      return enOrdenDelParte(parte, async function () {
        var cuerpo = cuerpoDeCampo(nombre, valor);
        var deAhora = function () { return escrito.campos[nombre] || mio; };
        try {
          if (porElegir(nombre) || (escrito.campos[nombre] && laLlevaOtraFicha())) return;
          var como = !deAhora().tarde ? 'si' : await sigueComoEstaba(function (f) { return eraDeAqui(deAhora(), function (x) { return mismoCampo(nombre, f[nombre], x); }) || mismoCampo(nombre, f[nombre], cuerpo[nombre]); });
          if (como === 'repintada') return;
          if (como === 'luego') {
            if (!sigueEnPantalla()) { if (!solo) decirSiSeHaIdo(contenedor, parteId, enElMovil ? textoDelReintento() : TEXTOS.noSeGuardoElCambio); return; } // queda en el móvil
            sinGuardar[nombre] = valor;
            avisarCampoNoGuardado(contenedor, nombre, null, textoDelReintento());
            subirCuandoSePueda(subirLoEscrito, sigueEnPantalla);
            return;
          }
          apuntarMandado(deAhora(), cuerpo[nombre]);
          apuntarLoEscrito();
          var r = await pedir('/admin/partes/' + parteId, { method: 'PATCH', body: JSON.stringify(cuerpo) });
          parte[nombre] = r && Object.prototype.hasOwnProperty.call(r, nombre) ? r[nombre] : cuerpo[nombre];
          apuntarHuella(parte, r);
          delete sinGuardar[nombre];
          // Lo que se ha escrito mientras viajaba es otro y sigue pendiente, sobre lo que acaba de entrar.
          if (escrito.campos[nombre] === mio) delete escrito.campos[nombre];
          else if (escrito.campos[nombre]) { escrito.campos[nombre].antes = parte[nombre]; delete escrito.campos[nombre].tarde; delete escrito.campos[nombre].mandados; }
          apuntarLoEscrito();
          if (sigueEnPantalla()) quitarAvisoDeCampoNoGuardado(contenedor, nombre);
        } catch (e) {
          var esUnNo = noLoQuiere(e);
          if (esUnNo && escrito.campos[nombre] === mio) delete escrito.campos[nombre];
          else if (!esUnNo && escrito.campos[nombre]) escrito.campos[nombre].tarde = true;
          apuntarLoEscrito();
          if (esUnNo && solo) { // nadie lo ha pedido: se dice, sin repintar ni mover el cursor
            if (!sigueEnPantalla()) { decirSiSeHaIdo(contenedor, parteId, textoDeCampoNoGuardado(nombre, e), e); return; }
            volverALoGuardado(nombre, valor);
            avisarCampoNoGuardado(contenedor, nombre, e, true);
            return;
          }
          var que = await repintarSiSePuedeLeer(e, solo);
          if (que === NO_SE_VE) { if (!solo) decirSiSeHaIdo(contenedor, parteId, textoDeCampoNoGuardado(nombre, e, enElMovil && !!escrito.campos[nombre]), e); return; }
          if (que && !esUnNo && (!escrito.campos[nombre] || porElegir(nombre))) return; // al releer se ha visto que sí llegó, o ya se está preguntando
          if (!que) { sinGuardar[nombre] = valor; subirCuandoSePueda(subirLoEscrito, sigueEnPantalla); }
          avisarCampoNoGuardado(contenedor, nombre, e, solo && textoDelReintento(), enElMovil && !!escrito.campos[nombre]);
        } finally {
          viajando[nombre] -= 1;
        }
      });
    };
    /** La casilla vuelve a lo que hay en YaQu. Si se está en ella, al salir; y si ya dice otra cosa, no se toca. */
    var volverALoGuardado = function (nombre, valor) {
      var casilla = casillaDe(nombre);
      if (!casilla || !ponerEnLaCasilla[nombre] || (nombre === 'tecnicos' && tecnicosDelEquipo)) return;
      var poner = function () {
        if (escrito.campos[nombre] || !mismoDato(casilla.value, valor)) return;
        ponerEnLaCasilla[nombre](parte[nombre]);
        refrescarResumen(nombre === 'referencia' ? 'obra' : nombre);
        if (nombre === 'entrada' || nombre === 'salida') refrescarDuracion();
      };
      if (document.activeElement === casilla) casilla.addEventListener('blur', poner, { once: true }); else poner();
    };
    /**
     * Tras un guardado que falla: se relee y se repinta, como siempre. Pero si lo que pasa es que NO HAY
     * COBERTURA —al guardar, o al releer— la ficha no se toca y devuelve `false`. Con un 5xx, lo mismo: el
     * fallo es de YaQu, no de lo escrito, y repintar se lo llevaba. Un 4xx sí habla de lo escrito: se relee.
     */
    var NO_SE_VE = 'no se ve'; // ya hay otra pantalla: no se pinta encima. Lo que no se haya guardado se dice con `decirSiSeHaIdo`
    var siSeVaAlReleer = null; // SCRUM-1762ca · lo que hay que decir de una línea si se sale mientras se relee
    var repintarSiSePuedeLeer = async function (fallo, solo, aunqueSeEscriba) {
      var alSalir = siSeVaAlReleer;
      siSeVaAlReleer = null;
      var noSeVe = function () { if (alSalir) decirSiSeHaIdo(contenedor, parteId, alSalir, fallo); return NO_SE_VE; };
      if (!sigueEnPantalla() || (fallo && fallo.handled === true)) return NO_SE_VE;
      if (fallo && (fallo.sinRed === true || fallo.status >= 500)) return false;
      var fresco;
      try {
        fresco = await pedir('/admin/partes/' + parteId);
      } catch (e) {
        if (!sigueEnPantalla() || (e && e.handled === true)) return noSeVe();
        if (solo) return false;
        if (e && e.sinRed === true) return false;
        pintarQueNoSePudoCargar(contenedor, parteId);
        return true;
      }
      if (!sigueEnPantalla()) return noSeVe();
      // SCRUM-2198r · un reintento que nadie ha pedido no cambia la ficha, salvo que el parte ya no se pueda tocar.
      if (solo && (hayPadDeFirmaAbierto() || !fresco || (fresco.puedeEditarContenido && fresco.puedeEditarContenido.ok))) return false;
      if (!aunqueSeEscriba && fresco && !(fresco.puedeEditarContenido && fresco.puedeEditarContenido.ok) && esperarAQueAcabe()) return false;
      await renderParteDetailView(contenedor, parteId, o, fresco);
      return true;
    };
    // SCRUM-2146 · «Técnicos» con la lista del equipo ya puesta (`parteTecnicos.js`): lo que se guarda son
    // las casillas marcadas MÁS lo escrito a mano. Sigue a null mientras no haya lista: manda la casilla de texto.
    // Los guardados van EN FILA: marcar a dos seguidos son dos listas enteras, y la última tiene que ganar.
    var tecnicosDelEquipo = null;
    var tecnicosGuardados = '';
    var colaDeTecnicos = Promise.resolve();
    var guardarTecnicos = function () {
      tecnicosDelEquipo.reconciliar();
      refrescarResumen('tecnicos');
      var nombres = tecnicosDelEquipo.nombres();
      if (tieneSinGuardar('tecnicos')) tecnicosGuardados = ''; // SCRUM-307 · no llegaron: se mandan otra vez
      if (JSON.stringify(nombres) === tecnicosGuardados) return;
      tecnicosGuardados = JSON.stringify(nombres);
      apuntarCampo('tecnicos', nombres); apuntarLoEscrito(); // SCRUM-2198r · al móvil ya: puede tener a otro delante
      colaDeTecnicos = colaDeTecnicos.then(function () { return guardarCampo('tecnicos', nombres); });
      apuntarGuardado(parte, colaDeTecnicos); // SCRUM-307 · y firmar espera también a la fila
    };
    // SCRUM-307 · tras un repintado, lo que seguía sin guardar vuelve a su casilla y se reintenta.
    // Antes de cablear las casillas: cada una toma como suyo lo que tiene puesto en ese momento.
    var enDuda = [];
    Object.keys(sinGuardar).forEach(function (nombre) {
      if (!(parte.puedeEditarContenido && parte.puedeEditarContenido.ok)) { delete sinGuardar[nombre]; return; }
      var valor = sinGuardar[nombre];
      var suyo = escrito.campos[nombre];
      // En una copia no se sabe si ha cambiado, salvo que ya se hubiera preguntado: entonces se vuelve a preguntar.
      if (suyo && (!parte.copiaDe || suyo.choque) && !mismoCampo(nombre, parte[nombre], suyo.antes)) {
        delete sinGuardar[nombre];
        if (mismoCampo(nombre, parte[nombre], cuerpoDeCampo(nombre, valor)[nombre])) { delete escrito.campos[nombre]; apuntarLoEscrito(); return; }
        if (!eraDeAqui(suyo, function (x) { return mismoCampo(nombre, parte[nombre], x); })) {
          enDuda.push(nombre); // se pinta más abajo, con las casillas ya atadas
          return;
        }
      }
      var casilla = contenedor.querySelector(nombre === 'tipo'
        ? 'input[name="parte-tipo"][value="' + valor + '"]' : '[data-parte-campo="' + nombre + '"]');
      if (casilla && nombre === 'tipo') casilla.checked = true;
      else if (casilla) casilla.value = Array.isArray(valor) ? valor.join(', ') : valor;
      sinGuardar[nombre] = valor;
      if (suyo && suyo.aMedias) {
        delete sinGuardar[nombre]; // no lo manda nadie más que quien pase por su casilla
        if (mismoCampo(nombre, parte[nombre], valor)) { delete escrito.campos[nombre]; apuntarLoEscrito(); } else ponerSoloAqui(casilla);
        return;
      }
      guardarCampo(nombre, valor, true);
    });
    var casillas = contenedor.querySelectorAll ? contenedor.querySelectorAll('[data-parte-campo]') : [];
    var guardarLaCasilla = {};
    var ponerEnLaCasilla = {}; // SCRUM-2198r · pone un valor que no ha escrito nadie: no cuenta como un cambio
    for (var c = 0; c < casillas.length; c++) {
      (function (casilla) {
        var original = casilla.value;
        ponerEnLaCasilla[casilla.getAttribute('data-parte-campo')] = function (v) {
          casilla.value = Array.isArray(v) ? v.join(', ') : String(v === null || v === undefined ? '' : v);
          original = casilla.value;
        };
        var alCambiar = function () {
          if (porElegir(casilla.getAttribute('data-parte-campo'))) { casilla.value = original; return; }
          if (tecnicosDelEquipo && casilla.getAttribute('data-parte-campo') === 'tecnicos') return guardarTecnicos(); // SCRUM-2146
          // 🔴 SCRUM-1492 · LO QUE NO ES UN NÚMERO NO ES UN BORRADO. Una casilla `type="number"`
          // con «1e», «-» o «,» entrega `value === ''`, igual que una casilla vacía, y se mandaba
          // `null`: el dato guardado se borraba con un 200 y la casilla seguía enseñando lo
          // tecleado (medido en yaqu.app el 6-oct). Lo que distingue los dos vacíos es
          // `validity.badInput`. No se manda nada, la casilla vuelve a lo guardado y se dice.
          if (casilla.validity && casilla.validity.badInput) {
            casilla.value = original;
            apuntarLoTecleado(casilla); // lo que quedara a medias en el móvil tampoco vale
            avisarCampoNoGuardado(contenedor, casilla.getAttribute('data-parte-campo'), { noEsUnNumero: true });
            return;
          }
          // Abrir y cerrar sin tocar no escribe nada… salvo lo que quedó sin guardar (SCRUM-307).
          if (casilla.value === original && !tieneSinGuardar(casilla.getAttribute('data-parte-campo'))) return;
          original = casilla.value;
          guardarCampo(casilla.getAttribute('data-parte-campo'), casilla.value);
        };
        casilla.addEventListener('change', alCambiar);
        casilla.addEventListener('input', function () { apuntarLoTecleado(casilla); });
        casilla.addEventListener('blur', function () {
          if (tieneSinGuardar(casilla.getAttribute('data-parte-campo'))) alCambiar();
        });
        // SCRUM-1754 · con la casilla VACÍA, «1e» o «-» no disparan `change` («» → «»): se quedaba escrito, sin
        // guardar y sin decirlo. Sólo las numéricas: una hora a medias también da `badInput` y no tiene texto.
        if (casilla.getAttribute('type') === 'number') casilla.addEventListener('blur', function () {
          if (casilla.validity && casilla.validity.badInput) alCambiar();
        });
        guardarLaCasilla[casilla.getAttribute('data-parte-campo')] = alCambiar;
      }(casillas[c]));
    }

    /** Las dos versiones: elegida una, el recuadro se va y el foco vuelve a su sitio (`hacer` dice cuál). */
    var alElegir = function (caja, hacer) {
      var botones = caja.querySelectorAll('[data-escrito-elegir]');
      for (var i = 0; i < botones.length; i++) {
        (function (boton) {
          boton.addEventListener('click', function () {
            if (!caja.parentNode) return;
            caja.remove();
            var foco = hacer(boton.getAttribute('data-escrito-elegir'));
            if (foco && foco.focus) foco.focus();
          });
        }(botones[i]));
      }
    };

    // 🔴 SCRUM-1189 · EL TIPO DE INTERVENCIÓN SE GUARDA. Los radios se pintaban editables y nadie
    // los escuchaba: el profesional lo marcaba, se veía marcado, y al recargar volvía vacío. El
    // servidor ya lo acepta (`PATCH /admin/partes/:id`, `tipo`); se manda por el MISMO
    // `guardarCampo` que los demás campos, y si falla se repinta desde el servidor.
    var radiosTipo = contenedor.querySelectorAll ? contenedor.querySelectorAll('input[name="parte-tipo"]') : [];
    for (var r = 0; r < radiosTipo.length; r++) {
      (function (radio) {
        radio.addEventListener('change', function () {
          if (!radio.checked || porElegir('tipo')) return;
          guardarCampo('tipo', radio.value);
          refrescarResumen('tipo');
        });
      }(radiosTipo[r]));
    }

    // SCRUM-1175 (PR-C) · el resumen de cada línea plegada, al día mientras se escribe. Se lee de
    // las casillas y se calcula con `resumenDe`, la misma función que lo pinta.
    var refrescarResumen = function (clave) {
      var hueco = contenedor.querySelector ? contenedor.querySelector('[data-parte-resumen="' + clave + '"]') : null;
      if (!hueco) return;
      var valorDe = function (nombre) { var c = casillaDe(nombre); return c ? c.value : ''; };
      var marcado = '';
      for (var i = 0; i < radiosTipo.length; i++) if (radiosTipo[i].checked) marcado = radiosTipo[i].value;
      hueco.textContent = resumenDe(clave, {
        obra: valorDe('obra'), referencia: valorDe('referencia'),
        tecnicos: tecnicosDelEquipo ? tecnicosDelEquipo.nombres().join(', ') : valorDe('tecnicos'),
        notas: valorDe('notas'), tipo: marcado,
      });
    };
    // SCRUM-2198r · lo recuperado también se lee en su línea plegada.
    if (sePuedeEscribir && Object.keys(escrito.campos).length) ['obra', 'tipo', 'tecnicos', 'notas'].forEach(refrescarResumen);
    /** Con las dos versiones a la vista primero se elige: lo que se tecleara encima no se sabría de cuál es. */
    var cerrarCampo = function (nombre, si) {
      if (nombre === 'tipo') { for (var i = 0; i < radiosTipo.length; i++) radiosTipo[i].disabled = si; return; }
      casillaDe(nombre).readOnly = si;
      var ahora = contenedor.querySelector('[data-parte-ahora="' + nombre + '"]');
      if (ahora) ahora.disabled = si;
    };
    enDuda.forEach(function (nombre) {
      var suyo = escrito.campos[nombre];
      var casilla = contenedor.querySelector(nombre === 'tipo' ? 'input[name="parte-tipo"]' : '[data-parte-campo="' + nombre + '"]');
      var linea = casilla && casilla.closest ? casilla.closest('[data-parte-plegable]') : null;
      var paso = linea ? linea.querySelector('.parte-plegable-cuerpo') : casilla && casilla.closest && casilla.closest('.parte-horas');
      if (!paso) return;
      suyo.choque = true;
      if (linea) linea.setAttribute('open', '');
      cerrarCampo(nombre, true);
      paso.insertAdjacentHTML('beforeend', pintarLasDos('data-parte-campo-por-elegir="' + nombre + '"', ROTULO_DEL_CAMPO[nombre],
        valorParaLeer(nombre, parte[nombre]), valorParaLeer(nombre, suyo.valor)));
      alElegir(paso.querySelector('[data-parte-campo-por-elegir="' + nombre + '"]'), function (cual) {
        cerrarCampo(nombre, false);
        if (cual === 'suya') {
          delete escrito.campos[nombre];
          apuntarLoEscrito();
        } else {
          if (nombre === 'tipo') {
            casilla = contenedor.querySelector('input[name="parte-tipo"][value="' + suyo.valor + '"]') || casilla;
            casilla.checked = true;
          } else ponerEnLaCasilla[nombre](suyo.valor);
          guardarCampo(nombre, suyo.valor);
          refrescarResumen(linea ? linea.getAttribute('data-parte-plegable') : nombre);
          if (nombre === 'entrada' || nombre === 'salida') refrescarDuracion();
        }
        if (nombre === 'tecnicos') pedirElEquipo();
        return casilla;
      });
    });
    if (enDuda.length) apuntarLoEscrito(); // que se ha preguntado también se recuerda
    [['obra', 'obra'], ['referencia', 'obra'], ['tecnicos', 'tecnicos'], ['notas', 'notas']].forEach(function (par) {
      var casilla = casillaDe(par[0]);
      if (casilla) casilla.addEventListener('input', function () { refrescarResumen(par[1]); });
    });

    // SCRUM-2146 · el equipo se pide AL ABRIR la línea «Técnicos», no al abrir la ficha: la ficha pide UNA cosa
    // (contrato de SCRUM-1697). Si no llega, se queda la casilla de texto y se vuelve a pedir al abrirla otra vez.
    // Una lectura por ficha (`o` se hereda en cada repintado). Si cuando llega se
    // está escribiendo en la casilla, se monta al salir de ella: cambiarle el texto al que teclea se lo borraría.
    var casillaTecnicos = casillaDe('tecnicos');
    var lineaTecnicos = casillaTecnicos && casillaTecnicos.closest ? casillaTecnicos.closest('[data-parte-plegable]') : null;
    var pedirElEquipo = function () {
      if (!lineaTecnicos || !window.parteTecnicos || tecnicosDelEquipo || porElegir('tecnicos')) return;
      if (!o.equipoDelParte) o.equipoDelParte = window.parteTecnicos.nombresDelEquipo(pedir);
      var montarElEquipo = function (equipo) {
        if (tecnicosDelEquipo || !equipo.length || porElegir('tecnicos') || casillaDe('tecnicos') !== casillaTecnicos) return;
        if (document.activeElement === casillaTecnicos) {
          casillaTecnicos.addEventListener('blur', function () { montarElEquipo(equipo); }, { once: true });
          return;
        }
        var deAhora = casillaTecnicos.value === (parte.tecnicos || []).join(', ')
          ? (parte.tecnicos || []) : casillaTecnicos.value.split(',');
        tecnicosDelEquipo = window.parteTecnicos.montar(casillaTecnicos, equipo, deAhora,
          { titulo: TEXTOS.tecnicos, alCambiar: guardarTecnicos });
        tecnicosGuardados = JSON.stringify(tecnicosDelEquipo.nombres());
      };
      o.equipoDelParte.then(montarElEquipo).catch(function () { o.equipoDelParte = null; });
    };
    if (lineaTecnicos) lineaTecnicos.addEventListener('toggle', pedirElEquipo);

    // SCRUM-1175 · la duración se recalcula mientras se elige la hora, no al guardar.
    var refrescarDuracion = function () {
      var hueco = contenedor.querySelector ? contenedor.querySelector('[data-parte-duracion]') : null;
      var e = casillaDe('entrada');
      var s = casillaDe('salida');
      if (!hueco || !e || !s) return;
      hueco.innerHTML = pintarDuracion(e.value, s.value, true,
        !!(hueco.getAttribute && hueco.getAttribute('data-parte-duracion-callada') === '1'));
    };
    ['entrada', 'salida'].forEach(function (nombre) {
      var casilla = casillaDe(nombre);
      if (!casilla) return;
      casilla.addEventListener('input', refrescarDuracion);
      casilla.addEventListener('blur', refrescarDuracion); // SCRUM-2198v · una hora a medias vuelve a la de antes sin que nadie la escriba
    });
    // SCRUM-2198v · la sección se pintó con lo que hay en YaQu: con una hora recuperada, el tiempo es el de las casillas.
    if (escrito.campos.entrada || escrito.campos.salida) refrescarDuracion();
    // «Ahora»: pone la hora del móvil y la guarda por el MISMO camino que un cambio a mano.
    var botonesAhora = contenedor.querySelectorAll ? contenedor.querySelectorAll('[data-parte-ahora]') : [];
    for (var a = 0; a < botonesAhora.length; a++) {
      (function (boton) {
        boton.addEventListener('click', function () {
          var nombre = boton.getAttribute('data-parte-ahora');
          var casilla = casillaDe(nombre);
          if (!casilla || typeof guardarLaCasilla[nombre] !== 'function') return;
          var n = new Date();
          casilla.value = String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0');
          guardarLaCasilla[nombre]();
          refrescarDuracion();
        });
      }(botonesAhora[a]));
    }

    // Las líneas: cantidad y descripción. El `PATCH` reemplaza la lista ENTERA, así que se manda
    // la lista completa con la línea tocada cambiada — mandar sólo una borraría las demás.
    //
    // 🔴 SCRUM-1266 · LA LISTA SALE DE LO QUE HAY EN PANTALLA, y lo guardado se apunta. Antes se
    // armaba desde `parte.lineas` tal y como vino al abrir, cambiando sólo la casilla tocada: tras
    // corregir una descripción, el siguiente guardado —otra cantidad, o «Es correcto»— mandaba la
    // descripción VIEJA y deshacía la corrección sin que la pantalla lo enseñara. Y los guardados van
    // EN ORDEN: el `blur` de una casilla y el clic de «Es correcto» salen a la vez, y el que llegara
    // segundo pisaría al primero con su lista.
    var casillaDeLinea = function (atributo, i) {
      return contenedor.querySelector ? contenedor.querySelector('[' + atributo + '="' + i + '"]') : null;
    };
    /** Lo que YaQu no admite en una línea (`validarLineasDelTecnico`). Con una así, no entra ninguna. */
    var noVale = function (c) { return String(c.descripcion || '').trim() === '' || !isFinite(Number(c.unds)); };
    var listaDePantalla = function () {
      var seVe = sigueEnPantalla();
      return (Array.isArray(parte.lineas) ? parte.lineas : []).map(function (l, i) {
        var base = lineaQueSeGuarda(l);
        if (!seVe) { // SCRUM-2198r · en las casillas ya hay otra cosa: sale de lo apuntado
          var c = escrito.corregidas[l.id];
          if (c && !c.choque && !noVale(c)) { if (!c.aMedias) base.unds = c.unds === '' ? null : Number(c.unds); base.descripcion = c.descripcion; }
          return base;
        }
        var unds = casillaDeLinea('data-linea-unds', i);
        var desc = casillaDeLinea('data-linea-desc', i);
        if (unds && typeof unds.value === 'string' && !unds.hasAttribute('data-a-medias')) base.unds = unds.value === '' ? null : Number(unds.value);
        if (desc && typeof desc.value === 'string') base.descripcion = desc.value;
        return base;
      });
    };
    var quitarAvisoDeCorreccion = function () {
      var avisos = contenedor.querySelectorAll ? contenedor.querySelectorAll('[data-correccion-no-guardada]') : [];
      for (var k = 0; k < avisos.length; k++) avisos[k].remove();
    };
    /** SCRUM-2198r · lo que hay en las casillas y no en YaQu, al móvil. Sale de la pantalla, no se lleva aparte. */
    var apuntarLineas = function (tecleando) {
      if (!sigueEnPantalla()) return;
      // Una casilla vacía a medio escribir no es un cambio: cuenta lo último que tuvo. Al salir de ella (`change`), sí lo es.
      var aMedias = function (c) { return c.value === '' && (tecleando === true || (tecleando === undefined && document.activeElement === c)); };
      var quedan = {};
      Object.keys(escrito.corregidas).forEach(function (id) { if (escrito.corregidas[id].choque) quedan[id] = escrito.corregidas[id]; });
      (Array.isArray(parte.lineas) ? parte.lineas : []).forEach(function (l, i) {
        var unds = casillaDeLinea('data-linea-unds', i);
        var desc = casillaDeLinea('data-linea-desc', i);
        if (!l.id || quedan[l.id] || !unds || !desc) return;
        var previa = escrito.corregidas[l.id];
        var cuantas = aMedias(unds) ? (previa ? previa.unds : l.unds) : unds.value;
        var que = aMedias(desc) ? (previa ? previa.descripcion : l.descripcion) : desc.value;
        if (mismaLinea(l, cuantas, que)) return;
        quedan[l.id] = { bloque: l.bloque, unds: cuantas, descripcion: que, antes: previa ? previa.antes : { unds: l.unds, descripcion: l.descripcion } };
        if (previa && previa.mandados) quedan[l.id].mandados = previa.mandados;
        if (aMedias(unds) ? previa && previa.aMedias : unds.hasAttribute('data-a-medias')) quedan[l.id].aMedias = true;
      });
      escrito.corregidas = quedan;
      if (!escrito.nuevas.length) escrito.sabidas = idsDeLasLineas(parte);
      escrito.nuevas = filasNuevas().map(function (fila) {
        var f = loQueDice(fila);
        if (f) fila.ultimaCompleta = { bloque: f.bloque, unds: f.crudoUnds, desc: f.crudoDesc, aMedias: camposDeNueva(fila).unds.hasAttribute('data-a-medias') };
        // Si se queda a medias mientras se corrige, sigue en el móvil como estaba.
        return fila.ultimaCompleta && Object.assign({ dudosa: fila.hasAttribute('data-nueva-dudosa') }, fila.ultimaCompleta);
      }).filter(Boolean);
      apuntarLoEscrito();
    };
    /**
     * La lista va ENTERA, así que si la de aquí puede ser vieja se llevaría lo que otro haya apuntado. Se mira cuando le toca el turno: lo que estaba
     * viajando al pulsar puede no haber llegado.
     */
    var puedeSerVieja = function () { return escrito.lineasTarde || lineasSinGuardar || !!parte.copiaDe || !sigueEnPantalla(); };
    var noLlegaron = function () { escrito.lineasTarde = true; apuntarLoEscrito(); };
    var quitarLasCorregidas = function (menosLoAMedias) {
      Object.keys(escrito.corregidas).forEach(function (id) { if (!escrito.corregidas[id].choque && !(menosLoAMedias && escrito.corregidas[id].aMedias)) delete escrito.corregidas[id]; });
    };
    /** Lo que YaQu ya tiene deja de estar pendiente; lo que se ha escrito después sigue, sobre lo que acaba de entrar. */
    var quitarLasConfirmadas = function (lineas) {
      lineas.forEach(function (l) {
        var c = escrito.corregidas[l.id];
        if (!c || c.choque) return;
        if (mismaLinea(l, c.unds, c.descripcion)) delete escrito.corregidas[l.id];
        else { c.antes = { unds: l.unds, descripcion: l.descripcion }; delete c.mandados; }
      });
    };
    /** YaQu acaba de contestar con sus líneas: lo que no esté en ellas es lo que sigue pendiente. */
    var lineasAlDia = function () {
      escrito.lineasTarde = false;
      if (!sigueEnPantalla()) { // sin casillas que leer: se quita lo que YaQu acaba de confirmar, y nada más
        quitarLasConfirmadas(parte.lineas);
        apuntarLoEscrito();
        return;
      }
      quitarLasCorregidas();
      escrito.sabidas = idsDeLasLineas(parte);
      apuntarLineas();
    };
    /** SCRUM-2198r · la corrección que YaQu no admite: su casilla vuelve a lo guardado y se dice. Volver a mandarla daría lo mismo. */
    var soltarCorregidas = function (cuales) {
      if (!sigueEnPantalla()) return;
      Object.keys(escrito.corregidas).forEach(function (id) {
        var c = escrito.corregidas[id];
        var i = idsDeLasLineas(parte).indexOf(id);
        var unds = casillaDeLinea('data-linea-unds', i);
        var desc = casillaDeLinea('data-linea-desc', i);
        if (c.choque || (cuales && !cuales(c)) || !unds || !desc || (c.aMedias && mismoDato(c.descripcion, parte.lineas[i].descripcion))) return;
        delete escrito.corregidas[id];
        var poner = function () {
          if (escrito.corregidas[id] || !mismaLinea(c, unds.value, desc.value)) return; // ya se ha escrito otra cosa
          quitarSoloAqui(unds);
          unds.value = parte.lineas[i].unds === null || parte.lineas[i].unds === undefined ? '' : String(parte.lineas[i].unds);
          desc.value = parte.lineas[i].descripcion || '';
          crecerDescripcion(desc);
        };
        var dentro = [unds, desc].filter(function (x) { return x === document.activeElement; })[0];
        if (dentro) dentro.addEventListener('blur', poner, { once: true }); else poner();
        avisarDeLaCorreccion(unds, 'data-correccion-rechazada');
      });
    };
    /** SCRUM-2198z · como en los campos: lo que sale en esta lista puede llegar aunque no vuelva la respuesta. */
    var apuntarMandadas = function (lista) {
      lista.forEach(function (l) {
        var c = l.id && escrito.corregidas[l.id];
        if (c && !c.choque) apuntarMandado(c, { unds: l.unds, descripcion: l.descripcion });
      });
      apuntarLoEscrito();
    };
    var LAS_LLEVA_LA_FICHA_NUEVA = {};
    /** Guarda la lista de pantalla (tocada por `ajustar`) y apunta lo guardado. Nunca lanza. */
    var falloDeLasLineas = null;
    var lineasSinGuardar = false; // SCRUM-307 · una corrección que se quedó en pantalla sin cobertura
    var guardarLineasEnOrden = function (ajustar) {
      return enOrdenDelParte(parte, async function () {
        if (laLlevaOtraFicha()) { falloDeLasLineas = LAS_LLEVA_LA_FICHA_NUEVA; return false; }
        var lista = listaDePantalla();
        var quedaba = lineasSinGuardar;
        var vieja = puedeSerVieja();
        lineasSinGuardar = false;
        try {
          // SCRUM-2198r · la lista va ENTERA: la que se quedó atrás se llevaría lo que otro haya apuntado entre medias.
          var como = !vieja ? 'si' : await sigueComoEstaba(function (f) { return mismasLineas(f, parte); });
          if (como !== 'si') {
            lineasSinGuardar = quedaba;
            falloDeLasLineas = como === 'repintada' ? LAS_LLEVA_LA_FICHA_NUEVA : { sinRed: true, hayOtraCosa: true }; // no es falta de red: hay otra cosa y ahora no se puede enseñar
            return false;
          }
          if (vieja) { soltarCorregidas(noVale); lista = listaDePantalla(); }
          if (ajustar) ajustar(lista);
          apuntarMandadas(lista);
          var r = await pedir('/admin/partes/' + parteId, {
            method: 'PATCH',
            body: JSON.stringify({ lineas: lista }),
          });
          parte.lineas = r && Array.isArray(r.lineas) ? r.lineas : lista;
          apuntarHuella(parte, r);
          lineasAlDia();
          if (sigueEnPantalla()) quitarAvisoDeCorreccion(); // la lista va ENTERA: con ella ha entrado también lo que quedaba
          return true;
        } catch (e) {
          lineasSinGuardar = quedaba && !noLoQuiere(e);
          if (!noLoQuiere(e)) noLlegaron();
          // Recién escritas, quien llama relee. Las que se quedaron atrás vuelven a lo guardado, y se dice en su línea.
          if (noLoQuiere(e)) { if (quedaba) soltarCorregidas(); quitarLasCorregidas(true); apuntarLoEscrito(); }
          falloDeLasLineas = e;
          return false;
        }
      });
    };

    /** SCRUM-1266 · el aviso de UNA línea, repintado con la marca que quedó tras guardar. */
    var repintarAvisoNoDictado = function (indice) {
      var viejo = casillaDeLinea('data-no-dictado', indice);
      if (viejo && viejo.remove) viejo.remove();
      var desc = casillaDeLinea('data-linea-desc', indice);
      var html = avisoNoDictado((parte.lineas || [])[indice], indice);
      if (!desc || !html || !desc.insertAdjacentHTML) return;
      desc.insertAdjacentHTML('afterend', html);
      conectarEsCorrecto(casillaDeLinea('data-es-correcto', indice));
    };

    var avisarDeLaCorreccion = function (casilla, marca, texto) {
      var renglon = casilla.closest ? casilla.closest('[data-parte-linea]') : null;
      if (!renglon) return;
      renglon.insertAdjacentHTML('afterend', AVISO_DE_FILA_NO_GUARDADA);
      ponerElTexto(renglon, texto);
      if (renglon.nextSibling) renglon.nextSibling.setAttribute(marca || 'data-correccion-no-guardada', '1');
    };
    // El cable de UNA casilla de línea guardada. Es una función (y no el cuerpo del bucle) desde
    // SCRUM-916b: la fila que se acaba de escribir se asienta en su sitio y pasa a escucharse igual
    // que las que vinieron pintadas. `original` es lo que tiene el SERVIDOR en esa casilla.
    var escucharCasillaGuardada = function (casilla, original) {
      var alCorregir = async function () {
        var esUnds = casilla.hasAttribute('data-linea-unds');
        if (esUnds) quitarSoloAqui(casilla);
        var indice = Number(casilla.getAttribute(esUnds ? 'data-linea-unds' : 'data-linea-desc'));
        var guardada = (parte.lineas || [])[indice];
        // `original` es lo último que se mandó desde aquí; YaQu puede tener ya otra cosa (SCRUM-2198r).
        if (guardada && escrito.corregidas[guardada.id] && escrito.corregidas[guardada.id].choque) { casilla.value = original; return; } // primero se elige
        var comoEnYaqu = !guardada || (esUnds ? mismasUnds(casilla.value, guardada.unds) : mismoDato(casilla.value, guardada.descripcion));
        if (casilla.value === original && !lineasSinGuardar && comoEnYaqu) return;
        original = casilla.value;
        var suRenglon = casilla.closest ? casilla.closest('[data-parte-linea]') : null;
        var rechazo = suRenglon && suRenglon.nextSibling;
        if (rechazo && rechazo.hasAttribute && rechazo.hasAttribute('data-correccion-rechazada')) rechazo.remove();
        apuntarLineas(false);
        var rechazadasDeAntes = lineasSinGuardar;
        if (!(await guardarLineasEnOrden(null))) {
          if (falloDeLasLineas === LAS_LLEVA_LA_FICHA_NUEVA) return;
          var seQueda = textoDeLaLinea(falloDeLasLineas, guardada && escrito.corregidas[guardada.id]);
          if (decirSiSeHaIdo(contenedor, parteId, seQueda, falloDeLasLineas)) return; // SCRUM-1762ca
          // SCRUM-307 · sin cobertura la corrección se queda en pantalla y se dice detrás de su línea.
          if (rechazadasDeAntes && noLoQuiere(falloDeLasLineas)) return; // ya está dicho en su línea
          siSeVaAlReleer = seQueda;
          if (await repintarSiSePuedeLeer(falloDeLasLineas)) return;
          lineasSinGuardar = true;
          quitarAvisoDeCorreccion();
          avisarDeLaCorreccion(casilla, null, seQueda);
          subirCuandoSePueda(subirLoEscrito, sigueEnPantalla);
          return;
        }
        // La marca se acorta sola al corregir la descripción: el servidor sólo deja lo que sigue escrito.
        if (!esUnds) repintarAvisoNoDictado(indice);
      };
      casilla.addEventListener('change', alCorregir);
      casilla.addEventListener('input', function () { if (casilla.hasAttribute('data-linea-unds')) casilla.setAttribute('data-a-medias', '1'); });
      casilla.addEventListener('input', function () { apuntarLineas(true); });
      casilla.addEventListener('blur', function () { if (lineasSinGuardar || casilla.hasAttribute('data-a-medias')) alCorregir(); });
    };
    var deLinea = contenedor.querySelectorAll
      ? contenedor.querySelectorAll('[data-linea-unds],[data-linea-desc]') : [];
    for (var d = 0; d < deLinea.length; d++) {
      if (deLinea[d].hasAttribute('data-linea-desc')) conectarDescripcion(deLinea[d]);
      escucharCasillaGuardada(deLinea[d], deLinea[d].value);
    }

    // SCRUM-1266 · «Es correcto»: la lista entera, con ESA línea mandando la marca vacía —que el
    // servidor lee como «ya no hay nada marcado» (`casarLineasPorIdentidad`)— y su descripción tal
    // cual está. Si falla, el aviso se queda y se dice con el literal ya aprobado `noSeGuardo`.
    function conectarEsCorrecto(boton) {
      if (!boton || !boton.addEventListener) return;
      boton.addEventListener('click', async function () {
        var indice = Number(boton.getAttribute('data-es-correcto'));
        if (!(parte.lineas || [])[indice]) return;
        boton.disabled = true;
        quitarAvisoNoGuardada();
        var ok = await guardarLineasEnOrden(function (lista) {
          if (lista[indice]) lista[indice].datosNoRespaldados = [];
        });
        if (ok) {
          repintarAvisoNoDictado(indice);
          return;
        }
        if (falloDeLasLineas === LAS_LLEVA_LA_FICHA_NUEVA) return;
        if (decirSiSeHaIdo(contenedor, parteId, TEXTOS.noSeGuardo, falloDeLasLineas)) return; // SCRUM-1762ca
        boton.disabled = false;
        var filas = contenedor.querySelector('[data-parte-filas="' + parte.lineas[indice].bloque + '"]');
        if (filas) {
          filas.insertAdjacentHTML('beforeend',
            '<tr><td colspan="3" data-linea-no-guardada="1">' + esc(TEXTOS.noSeGuardo) + '</td></tr>');
        }
      });
    }
    var botonesEsCorrecto = contenedor.querySelectorAll ? contenedor.querySelectorAll('[data-es-correcto]') : [];
    for (var ec = 0; ec < botonesEsCorrecto.length; ec++) conectarEsCorrecto(botonesEsCorrecto[ec]);

    // ═══════════════════════════════════════════════════════════════════════════════════
    // SCRUM-889 · EL CABLE DE «AÑADIR LÍNEA». Se pintaba y nada lo escuchaba: el técnico no podía
    // apuntar ni una línea a mano, y sin el dictado no le quedaba otra.
    //
    // El patrón es el de «Añadir al parte» del dictado (`confirmarLoDictado`), no uno nuevo:
    //   · pulsar AÑADE UNA FILA en su bloque y no escribe nada — vacía no hay nada que guardar;
    //   · se guarda cuando tiene cantidad (> 0) Y descripción, igual que `lineasConfirmadas`: una
    //     línea sin cantidad no sale, y así no se viaja para volver con un 400;
    //   · se manda la lista ENTERA —las que había más la nueva—, porque el `PATCH` la reemplaza;
    //   · y se RELEE del servidor. Si el guardado falla NO se relee: se perdería lo tecleado. Se
    //     dice con el texto aprobado y la fila se queda como estaba.
    //
    // La «×» de la fila NUEVA sólo la quita de la pantalla, porque nunca llegó al servidor. La de una
    // línea YA GUARDADA va más abajo (segundo PR de SCRUM-889).
    // ═══════════════════════════════════════════════════════════════════════════════════
    //
    // ═══════════════════════════════════════════════════════════════════════════════════
    // 🔴 SCRUM-916b · «AÑADIR LÍNEA» AÑADE SIEMPRE, Y LA FILA SE ASIENTA EN SU SITIO.
    //
    // Orden del fundador, dos veces: «esto de añadir lineas sigue roto cogelo como lo tenemos en
    // presupuesto». Medido en navegador real, 4 de 4 (390 con el dedo y 1280 con el ratón, servidor
    // a 0 y a 150 ms; `docs/master/evidencias/SCRUM-916/b-anadir-linea/`): había UNA sola fila por
    // escribir y, al guardarse, la ficha se REPINTABA entera. Con la fila escrita, pulsar «Añadir
    // línea» guardaba y repintaba: no abría fila, el foco no quedaba en ningún sitio y lo tecleado
    // después se perdía; a 1280 el repintado le cambiaba el botón al ratón entre bajar y subir, y
    // el clic ni llegaba. Y una fila a medias dejaba los DOS botones sin hacer nada.
    //
    // Lo que cambia respecto a lo de arriba (lo demás de SCRUM-889 sigue: qué es una línea
    // completa, la lista ENTERA en el `PATCH`, y que un fallo se dice y no se lleva lo tecleado):
    //   · CADA pulsación pone una fila vacía en su bloque, con el cursor en su UNDS. Conviven
    //     todas las que se pidan, como en el editor de presupuestos. Ninguna bloquea ningún botón.
    //   · Cada fila se guarda POR SU CUENTA al salir de sus casillas, y al volver la respuesta NO
    //     se repinta la ficha: ESA fila pasa a ser una línea guardada sin dejar de ser el mismo
    //     nodo (`asentar`). Lo que se ve es lo que devuelve el servidor, salvo en la casilla que
    //     el técnico haya seguido escribiendo mientras tanto: ésa no se pisa, y se guarda al salir.
    //   · El aviso de «no se guardó» va detrás de SU fila, y cada pulsación reintenta las que
    //     estén completas y sin guardar.
    //   · Si la respuesta no cuadra con lo mandado (otro largo, otro orden), no se adivina: se
    //     repinta entera, como antes. Y un repintado, venga de donde venga, ya no se lleva las
    //     filas por escribir (`filasPorEscribirDe`, y su vuelta al final de este bloque).
    //
    // La fila asentada NO se mueve de donde está: si se guardan en otro orden que el de pantalla,
    // el orden del servidor se ve en el siguiente repintado. Los índices van en los atributos, no
    // en la posición, así que nada de lo que se guarda depende de eso.
    // ═══════════════════════════════════════════════════════════════════════════════════
    /** SCRUM-2198z · como en los campos: que se queda en el móvil solo se dice sin red y con la copia guardada de verdad. */
    var textoDeLaLinea = function (fallo, guardada) {
      return fallo && fallo.sinRed === true && !fallo.hayOtraCosa && enElMovil && guardada ? TEXTOS.sinConexionSeQuedaAqui : TEXTOS.noSeGuardo;
    };
    var AVISO_DE_FILA_NO_GUARDADA = '<tr data-aviso-de-fila="1"><td colspan="3" data-linea-no-guardada="1">' +
      esc(TEXTOS.noSeGuardo) + '</td></tr>';
    var ponerElTexto = function (fila, texto) {
      var suyo = texto && avisoDe(fila);
      if (suyo) suyo.querySelector('td').textContent = texto;
    };
    var quitarAvisoNoGuardada = function () {
      var avisos = contenedor.querySelectorAll('[data-linea-no-guardada]');
      for (var a = 0; a < avisos.length; a++) {
        // Con su renglón: cada aviso va solo en el suyo, y quitar sólo la celda dejaba un `<tr>` hueco.
        var renglon = avisos[a].parentNode;
        // Ni lo que falta por elegir ni el aviso de una fila sin guardar son de este botón (SCRUM-2198r).
        if (renglon && renglon.hasAttribute && (renglon.hasAttribute('data-escrito-linea') || renglon.hasAttribute('data-aviso-de-fila'))) continue;
        if (renglon && renglon !== contenedor && renglon.remove) renglon.remove();
        else avisos[a].remove();
      }
    };
    var esNueva = function (fila) {
      return !!(fila && fila.hasAttribute && fila.hasAttribute('data-parte-linea-nueva'));
    };
    // ¿Sigue en ESTA ficha? Un repintado deja la fila vieja colgando de un árbol que ya no se ve.
    var estaEnLaFicha = function (nodo) {
      for (var p = nodo; p; p = p.parentNode) { if (p === contenedor) return true; }
      return false;
    };
    var filasNuevas = function () {
      var todas = contenedor.querySelectorAll ? contenedor.querySelectorAll('[data-parte-linea-nueva]') : [];
      return Array.prototype.slice.call(todas);
    };
    var camposDeNueva = function (fila) {
      return { unds: fila.querySelector('[data-nueva-unds]'), desc: fila.querySelector('[data-nueva-desc]') };
    };
    /** Lo que la fila dice AHORA, o `null` si no está para guardarse: cantidad (> 0) Y descripción. */
    var loQueDice = function (fila) {
      var c = camposDeNueva(fila);
      var bloque = fila.getAttribute('data-parte-linea-nueva');
      if (!c.unds || !c.desc || BLOQUES.indexOf(bloque) === -1) return null;
      var unds = Number(c.unds.value);
      var descripcion = String(c.desc.value || '').trim();
      if (c.unds.value === '' || !isFinite(unds) || unds <= 0 || descripcion === '') return null;
      return { bloque: bloque, unds: unds, descripcion: descripcion, crudoUnds: c.unds.value, crudoDesc: c.desc.value };
    };
    var avisoDe = function (fila) {
      var detras = fila.nextSibling;
      return detras && detras.hasAttribute && detras.hasAttribute('data-aviso-de-fila') ? detras : null;
    };
    var quitarAvisoDe = function (fila) { var aviso = avisoDe(fila); if (aviso) aviso.remove(); };
    var ponerAvisoDe = function (fila, texto) {
      quitarAvisoDe(fila);
      fila.insertAdjacentHTML('afterend', AVISO_DE_FILA_NO_GUARDADA);
      ponerElTexto(fila, texto);
    };
    var quitarNueva = function (fila) {
      // Mientras viaja no se quita: un instante después es una línea guardada, y entonces su «×» la
      // quita DEL SERVIDOR. Quitarla ahora sólo de la pantalla escondería una línea que sí se guardó.
      if (!esNueva(fila) || fila.getAttribute('data-nueva-guardando') === 'enviando') return;
      quitarAvisoDe(fila);
      fila.remove();
      apuntarLineas();
    };
    /** ¿La respuesta es lo mandado, línea a línea? Mismo largo, mismo bloque y, donde había `id`, el mismo. */
    var cuadraConLoMandado = function (lineas, lista) {
      if (!Array.isArray(lineas) || lineas.length !== lista.length) return false;
      for (var i = 0; i < lista.length; i++) {
        if (!lineas[i] || lineas[i].bloque !== lista[i].bloque) return false;
        if (lista[i].id !== undefined && lista[i].id !== null && lineas[i].id !== lista[i].id) return false;
      }
      return true;
    };
    // Lo único de la ficha que depende de «¿hay alguna línea?» es el paso de las firmas (SCRUM-1676):
    // con el parte vacío la firma no es la acción principal y la pista dice qué va antes. Antes lo
    // ponía al día el repintado; ahora, quien asienta la primera línea. Los botones y su cable no se
    // tocan: sólo dejan de estar «en espera».
    var ponerFirmasAlDia = function () {
      if (parteVacio(parte)) return;
      var pista = contenedor.querySelector('[data-parte-apunta-primero]');
      if (pista && pista.insertAdjacentHTML) {
        pista.insertAdjacentHTML('afterend', pistaDeLasFirmas(false));
        pista.remove();
      }
      var enEspera = contenedor.querySelectorAll('[data-parte-firma-en-espera]');
      for (var e = 0; e < enEspera.length; e++) enEspera[e].removeAttribute('data-parte-firma-en-espera');
    };
    /** La fila que se acaba de guardar pasa a ser la línea `indice`, sin dejar de ser el mismo nodo. */
    var asentar = function (fila, indice, enviada) {
      var c = camposDeNueva(fila);
      var equis = fila.querySelector('[data-quitar-nueva]');
      var linea = parte.lineas[indice] || {};
      var unds = linea.unds !== undefined && linea.unds !== null ? String(linea.unds) : '';
      var desc = linea.descripcion ? String(linea.descripcion) : '';
      quitarAvisoDe(fila);
      fila.removeAttribute('data-parte-linea-nueva');
      fila.removeAttribute('data-nueva-del-parte');
      fila.removeAttribute('data-nueva-guardando');
      fila.removeAttribute('data-nueva-dudosa');
      fila.setAttribute('data-parte-linea', String(indice));
      c.unds.removeAttribute('data-nueva-unds');
      c.unds.setAttribute('data-linea-unds', String(indice));
      c.desc.removeAttribute('data-nueva-desc');
      c.desc.setAttribute('data-linea-desc', String(indice));
      // Lo que se ve es lo que devolvió el servidor… salvo que el técnico haya seguido escribiendo
      // en esa casilla mientras viajaba: eso no se pisa. Como `original` es lo del servidor, su
      // `change` al salir del campo lo guarda por el camino de cualquier línea guardada.
      if (c.unds.value === enviada.crudoUnds) c.unds.value = unds;
      if (c.desc.value === enviada.crudoDesc) { c.desc.value = desc; crecerDescripcion(c.desc); }
      escucharCasillaGuardada(c.unds, unds);
      escucharCasillaGuardada(c.desc, desc);
      if (equis) {
        equis.removeAttribute('data-quitar-nueva');
        equis.setAttribute('data-indice', String(indice));
        conectarEquisGuardada(equis);
      }
      repintarAvisoNoDictado(indice);
    };
    var quedarsePendiente = function (fila, fallo) {
      noLlegaron();
      fila.removeAttribute('data-nueva-guardando');
      ponerAvisoDe(fila, textoDeLaLinea(fallo, !!loQueDice(fila)));
      subirCuandoSePueda(subirLoEscrito, sigueEnPantalla);
    };
    /**
     * Guarda UNA fila por escribir, si está completa. Nunca lanza. Su marca va en la fila
     * (`data-nueva-guardando`): `espera` mientras le llega el turno y `enviando` con el `PATCH` fuera.
     */
    var guardarNueva = function (fila) {
      if (!esNueva(fila) || fila.hasAttribute('data-nueva-guardando') || !loQueDice(fila) || camposDeNueva(fila).unds.hasAttribute('data-a-medias')) return Promise.resolve();
      fila.setAttribute('data-nueva-guardando', 'espera');
      var seQuedoAtras = !!avisoDe(fila) || fila.hasAttribute('data-nueva-del-movil');
      apuntarLineas();
      quitarAvisoDe(fila);
      // SCRUM-1266 · en su turno, con las guardadas tal y como están en pantalla. Y TODO lo que
      // cambia `parte.lineas` y los índices de la pantalla pasa DENTRO del turno: el siguiente
      // guardado arma su lista con ellos.
      return enOrdenDelParte(parte, async function () {
        // Mientras esperaba: se quitó con su «×», o un repintado la volvió a poner en la ficha nueva,
        // que es quien la guarda. En los dos casos, ésta ya no es de nadie.
        if (esNueva(fila) && fila.parentNode && !seQuedoAtras) if (decirSiSeHaIdo(contenedor, parteId, TEXTOS.noSeGuardo)) return; // SCRUM-1762ca · se ha salido: queda en el móvil
        if (!esNueva(fila) || !estaEnLaFicha(fila)) return;
        // SCRUM-2198z · se ha vuelto a la cantidad mientras esperaba: «1» puede ser la mitad de «12». Va al salir de ella.
        var aMedias = function () {
          if (!camposDeNueva(fila).unds.hasAttribute('data-a-medias')) return false;
          fila.removeAttribute('data-nueva-guardando');
          return true;
        };
        if (aMedias()) return;
        if (seQuedoAtras || puedeSerVieja()) {
          var como = 'luego';
          var alMirar = null;
          try { como = await sigueComoEstaba(function (f) { return mismasLineas(f, parte); }); } catch (e) { alMirar = e; /* no se llega: se queda */ }
          if (como !== 'repintada' && !seQuedoAtras) if (decirSiSeHaIdo(contenedor, parteId, textoDeLaLinea(alMirar, true), alMirar)) return; // SCRUM-1762ca
          if (como === 'repintada' || !estaEnLaFicha(fila)) return;
          if (como === 'luego') { quedarsePendiente(fila, alMirar); return; }
          if (aMedias()) return;
          soltarCorregidas(noVale);
        }
        var dice = loQueDice(fila);
        if (!dice) { fila.removeAttribute('data-nueva-guardando'); return; }   // la dejó a medias esperando
        fila.setAttribute('data-nueva-guardando', 'enviando');
        var lista = listaDePantalla().concat([{ bloque: dice.bloque, unds: dice.unds, descripcion: dice.descripcion }]);
        var guardada = false;
        var lineas = null;
        var fresco = null;
        var fallo = null;
        fila.setAttribute('data-nueva-dudosa', '1'); // hasta saber que no llegó
        apuntarLineas();
        apuntarMandadas(lista); // y lo corregido que viaja con ella
        try {
          var r = await pedir('/admin/partes/' + parteId, { method: 'PATCH', body: JSON.stringify({ lineas: lista }) });
          guardada = true;
          apuntarHuella(parte, r);
          lineas = r && Array.isArray(r.lineas) ? r.lineas : null;
        } catch (e) {
          fallo = e;
          if (e && (e.sinRed === true || (e.status >= 400 && e.status < 500))) { fila.removeAttribute('data-nueva-dudosa'); apuntarLineas(); }
          // No se guardó: se dice abajo, detrás de su fila. Si es que ya no se puede tocar, lo dice la ficha entera.
          var releida = e && e.code === 'parte_locked' && await repintarSiSePuedeLeer(e, true);
          if (releida === NO_SE_VE) decirSiSeHaIdo(contenedor, parteId, TEXTOS.noSeGuardo, e); // SCRUM-1762ca
          if (releida) return;
        }
        // Un `PATCH` que no trae las líneas obliga a releer: sin eso, la pantalla enseñaría lo que
        // creemos que mandamos (SCRUM-889). El de verdad las trae y no hace falta.
        if (guardada && !lineas) {
          try {
            fresco = await pedir('/admin/partes/' + parteId);
            lineas = fresco && Array.isArray(fresco.lineas) ? fresco.lineas : null;
          } catch (e2) { fresco = null; }
        }
        // Otro camino repintó la ficha con esta fila viajando: quien la volvió a poner dejó dicho
        // qué hacer con el desenlace (ver la vuelta de las filas, al final de este bloque).
        if (!estaEnLaFicha(fila)) {
          var dudosa = fila.hasAttribute('data-nueva-dudosa');
          var enElMovilEsta = escrito.nuevas.filter(function (f) { return f.bloque === dice.bloque && f.unds === dice.crudoUnds && f.desc === dice.crudoDesc; })[0];
          if (guardada) { // ya está en YaQu: ni el guardado que espere detrás se la lleva, ni sigue pendiente
            if (lineas) parte.lineas = lineas;
            if (enElMovilEsta) escrito.nuevas.splice(escrito.nuevas.indexOf(enElMovilEsta), 1);
          } else if (enElMovilEsta) enElMovilEsta.dudosa = dudosa;
          apuntarLoEscrito();
          if (typeof fila.alAcabarDeGuardarse === 'function') fila.alAcabarDeGuardarse(guardada, dudosa, fallo);
          else if (!guardada && (!seQuedoAtras || noLoQuiere(fallo))) decirSiSeHaIdo(contenedor, parteId, textoDeLaLinea(fallo, !!enElMovilEsta), fallo); // SCRUM-1762ca
          return;
        }
        if (!guardada) { quedarsePendiente(fila, fallo); return; }
        if (cuadraConLoMandado(lineas, lista)) {
          parte.lineas = lineas;
          lineasSinGuardar = false; // la lista de pantalla ha entrado entera, con lo corregido
          quitarAvisoDeCorreccion();
          asentar(fila, lista.length - 1, dice);
          lineasAlDia();
          ponerFirmasAlDia();
          return;
        }
        // No cuadra (o no se pudo releer): no se adivina cuál es cuál. Se repinta entera, como antes;
        // esta fila ya está guardada y vuelve pintada desde el servidor, las demás por escribir se conservan.
        quitarAvisoDe(fila);
        fila.remove();
        apuntarLineas();
        await renderParteDetailView(contenedor, parteId, o, fresco || undefined);
      });
    };
    /** Pone una fila por escribir al final de su bloque, cableada. `escrito` = lo que ya llevaba tecleado. */
    var ponerFilaNueva = function (bloque, escrito) {
      var filas = contenedor.querySelector('[data-parte-filas="' + bloque + '"]');
      if (!filas) return null;
      var huecos = contenedor.querySelectorAll('[data-parte-sin-lineas]');
      for (var h = 0; h < huecos.length; h++) {
        if (huecos[h].getAttribute('data-parte-sin-lineas') === bloque) huecos[h].remove();
      }
      filas.insertAdjacentHTML('beforeend', filaNueva(bloque));
      var fila = filas.lastElementChild;
      if (!esNueva(fila)) return null;
      fila.setAttribute('data-nueva-del-parte', String(parteId));
      var c = camposDeNueva(fila);
      if (escrito) {
        if (escrito.dudosa) fila.setAttribute('data-nueva-dudosa', '1');
        fila.ultimaCompleta = escrito.ultima;
        if (c.unds) c.unds.value = escrito.unds;
        if (c.desc) c.desc.value = escrito.desc;
      }
      [c.unds, c.desc].forEach(function (x) { if (x) x.addEventListener('input', function () { if (x === c.unds && esNueva(fila)) x.setAttribute('data-a-medias', '1'); apuntarLineas(true); }); });
      if (c.unds) {
        var alSalirDeLaCantidad = function () { if (esNueva(fila)) quitarSoloAqui(c.unds); apuntarLineas(); guardarNueva(fila); };
        c.unds.addEventListener('change', alSalirDeLaCantidad);
        c.unds.addEventListener('blur', function () { if (c.unds.hasAttribute('data-a-medias')) alSalirDeLaCantidad(); });
      }
      if (c.desc) {
        conectarDescripcion(c.desc);
        c.desc.addEventListener('change', function () { guardarNueva(fila); });
      }
      var equis = fila.querySelector('[data-quitar-nueva]');
      if (equis) equis.addEventListener('click', function () { quitarNueva(fila); });
      return fila;
    };
    var anadirLinea = function (bloque) {
      // Las que estén completas y sin guardar se reintentan: tras un fallo no hay otro `change` que
      // lo haga. La que acaba de perder el cursor por este mismo clic ya va de camino y no se repite.
      filasNuevas().forEach(function (pendiente) { guardarNueva(pendiente); });
      var fila = ponerFilaNueva(bloque, null);
      if (!fila) return;
      // Al campo de la cantidad: es la primera columna del papel y abre el teclado numérico.
      var unds = camposDeNueva(fila).unds;
      if (unds && unds.focus) unds.focus();
    };
    var botonesAnadir = contenedor.querySelectorAll ? contenedor.querySelectorAll('.parte-anadir') : [];
    for (var b = 0; b < botonesAnadir.length; b++) {
      (function (boton) {
        boton.addEventListener('click', function () { anadirLinea(boton.getAttribute('data-bloque')); });
      }(botonesAnadir[b]));
    }

    // SCRUM-889 (segundo PR) · LA «×» DE UNA LÍNEA GUARDADA. Lista entera SIN ella —con los ids de las
    // demás, que es lo que deja cada precio de la oficina en SU línea— y se relee del servidor. Si
    // falla no se relee: la línea sigue ahí y se dice con el literal ya aprobado `noSeGuardo`.
    //
    // SCRUM-916b · Es una función (y no el cuerpo del bucle) porque la fila recién asentada estrena
    // esta misma «×». Y EL REPINTADO VA DENTRO DEL TURNO: quitar una línea corre los índices de las de
    // detrás, y fuera del turno el guardado siguiente —una fila por escribir que esperaba— armaba su
    // lista con los índices viejos y devolvía al servidor la línea recién quitada. Dentro, cuando le
    // toca ya no está en la ficha vieja: la guarda la nueva, con la lista que hay.
    var quitando = false;
    var conectarEquisGuardada = function (equis) {
      equis.addEventListener('click', async function () {
        // La «×» de una fila asentada conserva el escuchador de cuando era nueva, que ya no hace nada.
        if (quitando || !equis.hasAttribute('data-indice')) return;
        var indice = Number(equis.getAttribute('data-indice'));
        var todas = Array.isArray(parte.lineas) ? parte.lineas : [];
        if (!todas[indice]) return;
        quitando = true;
        quitarAvisoNoGuardada();
        var quitada = false;
        try {
          // SCRUM-1266 · en su turno, con las demás tal y como están en pantalla.
          await enOrdenDelParte(parte, async function () {
            if (laLlevaOtraFicha()) throw new Error('la ficha es otra');
            if (puedeSerVieja()) {
              var como = await sigueComoEstaba(function (f) { return mismasLineas(f, parte); });
              if (como === 'repintada') throw new Error('hay otra cosa en YaQu');
              if (como === 'luego') throw new Error('hay otra cosa en YaQu');
            }
            var sinElla = listaDePantalla().filter(function (_, i) { return i !== indice; });
            apuntarMandadas(sinElla);
            await pedir('/admin/partes/' + parteId, { method: 'PATCH', body: JSON.stringify({ lineas: sinElla }) });
            quitada = true;
            escrito.lineasTarde = false;
            delete escrito.corregidas[todas[indice].id];
            quitarLasConfirmadas(sinElla); // las demás han entrado con la lista
            apuntarLoEscrito();
            await repintarElParte(contenedor, parteId, o);
          });
        } catch (e) {
          if (quitada) throw e;   // se quitó; lo que falló fue repintar, y eso no es «no se guardó»
          quitando = false;
          noLlegaron();
          if (decirSiSeHaIdo(contenedor, parteId, TEXTOS.noSeGuardo, e)) return; // SCRUM-1762ca
          var filas = contenedor.querySelector('[data-parte-filas="' + todas[indice].bloque + '"]');
          if (filas) {
            filas.insertAdjacentHTML('beforeend',
              '<tr><td colspan="3" data-linea-no-guardada="1">' + esc(TEXTOS.noSeGuardo) + '</td></tr>');
          }
        }
      });
    };
    var equisGuardadas = contenedor.querySelectorAll ? contenedor.querySelectorAll('.parte-quitar-linea[data-indice]') : [];
    for (var q = 0; q < equisGuardadas.length; q++) conectarEquisGuardada(equisGuardadas[q]);

    // ═══════════════════════════════════════════════════════════════════════════════════
    // 🔴 SCRUM-1824 · LO DICTADO SE ASIENTA EN SU SITIO, igual que la fila escrita a mano (916b).
    //
    // Lo llama `confirmarLoDictado` DENTRO de su turno, con el `PATCH` ya contestado. `lineas` es
    // lo que devolvió el servidor, `lista` lo mandado y `desde` cuántas había ya: las de `desde`
    // en adelante son las dictadas. Cada una entra al final de su bloque —delante de las filas
    // por escribir, que siguen abajo— con el cable de cualquier línea guardada.
    //
    // Devuelve `false` SIN TOCAR NADA si la respuesta no cuadra con lo mandado o si a la ficha le
    // falta el sitio de alguna: entonces quien llama repinta entera. No se adivina.
    //
    // Lo que el repintado dejaba hecho y aquí hay que hacer a mano: el hueco de «sin líneas», el
    // paso de las firmas (`ponerFirmasAlDia`), y el dictado limpio — sin propuesta, sin su aviso y
    // con el cuadro vacío, salvo que el técnico haya seguido dictando (`vaciarElCuadro`).
    // ═══════════════════════════════════════════════════════════════════════════════════
    var asentarLoDictado = function (lineas, lista, desde, vaciarElCuadro) {
      if (!cuadraConLoMandado(lineas, lista) || !seVeElParte(contenedor, parteId)) return false;
      var hueco = contenedor.querySelector('[data-dictado-propuesta]');
      if (!hueco) return false;
      var sitios = {};
      var i;
      for (i = desde; i < lineas.length; i++) {
        var sitio = contenedor.querySelector('[data-parte-filas="' + lineas[i].bloque + '"]');
        if (!sitio || !sitio.insertAdjacentHTML) return false;
        sitios[lineas[i].bloque] = sitio;
      }
      parte.lineas = lineas;
      var porEscribirAhora = filasNuevas().filter(esNueva);
      for (i = desde; i < lineas.length; i++) {
        var filas = sitios[lineas[i].bloque];
        var huecos = contenedor.querySelectorAll('[data-parte-sin-lineas]');
        for (var h = 0; h < huecos.length; h++) {
          if (huecos[h].getAttribute('data-parte-sin-lineas') === lineas[i].bloque) huecos[h].remove();
        }
        var primeraPorEscribir = null;
        for (var n = 0; n < porEscribirAhora.length && !primeraPorEscribir; n++) {
          if (porEscribirAhora[n].parentNode === filas) primeraPorEscribir = porEscribirAhora[n];
        }
        if (primeraPorEscribir) primeraPorEscribir.insertAdjacentHTML('beforebegin', filaDeLinea(lineas[i], i, true));
        else filas.insertAdjacentHTML('beforeend', filaDeLinea(lineas[i], i, true));
        var unds = casillaDeLinea('data-linea-unds', i);
        var desc = casillaDeLinea('data-linea-desc', i);
        if (unds) escucharCasillaGuardada(unds, unds.value);
        if (desc) { conectarDescripcion(desc); escucharCasillaGuardada(desc, desc.value); }
        var asentada = casillaDeLinea('data-parte-linea', i);
        var equis = asentada && asentada.querySelector ? asentada.querySelector('.parte-quitar-linea') : null;
        if (equis) conectarEquisGuardada(equis);
        conectarEsCorrecto(casillaDeLinea('data-es-correcto', i));
      }
      ponerFirmasAlDia();
      quitarAvisoDelDictado(contenedor);
      hueco.innerHTML = '';
      if (hueco.removeAttribute) hueco.removeAttribute('data-propuesta-viajando');
      var cuadro = contenedor.querySelector('[data-dictado-texto]');
      if (vaciarElCuadro && cuadro) cuadro.value = '';
      return true;
    };

    /** SCRUM-2198r · lo corregido en líneas guardadas que no subió vuelve a su casilla; o se pregunta, si allí hay otra cosa. */
    var ponerLasCorregidas = function () {
      var ultima = null;
      Object.keys(escrito.corregidas).forEach(function (id) {
        var c = escrito.corregidas[id];
        var i = idsDeLasLineas(parte).indexOf(id);
        var l = i === -1 ? null : parte.lineas[i];
        var unds = casillaDeLinea('data-linea-unds', i);
        var desc = casillaDeLinea('data-linea-desc', i);
        if (l && mismaLinea(l, c.unds, c.descripcion)) { delete escrito.corregidas[id]; return; }
        if (l && eraDeAqui(c, function (x) { return mismaLinea(l, x.unds, x.descripcion); })) c.antes = { unds: l.unds, descripcion: l.descripcion };
        if (!l || ((!parte.copiaDe || c.choque) && !mismaLinea(l, c.antes.unds, c.antes.descripcion))) {
          c.choque = true;
          preguntarPorLaLinea(id, c, l, unds, desc);
          return;
        }
        delete c.choque;
        unds.value = c.unds;
        desc.value = c.descripcion;
        crecerDescripcion(desc);
        if (c.aMedias) ponerSoloAqui(unds);
        if (!c.aMedias || !mismoDato(c.descripcion, l.descripcion)) ultima = unds;
      });
      if (!ultima) return;
      lineasSinGuardar = true;
      subirLasCorregidas(ultima);
    };
    var preguntarPorLaLinea = function (id, c, l, unds, desc) {
      var filas = contenedor.querySelector('[data-parte-filas="' + c.bloque + '"]');
      if (!filas) return;
      var html = '<tr data-escrito-linea="' + esc(id) + '"><td colspan="3" data-linea-no-guardada="1">' +
        pintarLasDos('', c.bloque === 'materiales' ? TEXTOS.materiales : TEXTOS.manoObra, lineaParaLeer(l), lineaParaLeer(c)) + '</td></tr>';
      var renglon = unds && unds.closest ? unds.closest('[data-parte-linea]') : null;
      if (renglon) renglon.insertAdjacentHTML('afterend', html); else filas.insertAdjacentHTML('beforeend', html);
      var cerrar = function (si) {
        if (!renglon) return;
        unds.readOnly = si; desc.readOnly = si;
        renglon.querySelector('.parte-quitar-linea').disabled = si;
      };
      cerrar(true);
      var caja = contenedor.querySelector('[data-escrito-linea="' + id + '"]');
      alElegir(caja, function (cual) {
        cerrar(false);
        delete escrito.corregidas[id];
        if (cual === 'suya') { apuntarLoEscrito(); return unds; }
        if (!l) { // la quitaron en otro sitio: vuelve como línea nueva
          var fila = ponerFilaNueva(c.bloque, { unds: c.unds, desc: c.descripcion });
          if (fila) guardarNueva(fila);
          return fila && camposDeNueva(fila).unds;
        }
        unds.value = c.unds;
        desc.value = c.descripcion;
        crecerDescripcion(desc);
        lineasSinGuardar = true;
        apuntarLineas();
        subirLasCorregidas(unds);
        return unds;
      });
    };
    /** Vuelve a mandar las corregidas. Si no se puede, siguen en su casilla y se dice detrás de `junto`. */
    var subirLasCorregidas = async function (junto) {
      if (await guardarLineasEnOrden(null) || falloDeLasLineas === LAS_LLEVA_LA_FICHA_NUEVA) return;
      if (noLoQuiere(falloDeLasLineas)) { decirSiSeHaIdo(contenedor, parteId, TEXTOS.noSeGuardo, falloDeLasLineas); return; } // SCRUM-1762ca · ya no queda en el móvil
      if (!sigueEnPantalla()) return;
      if (falloDeLasLineas.code === 'parte_locked' && await repintarSiSePuedeLeer(falloDeLasLineas, true)) return;
      lineasSinGuardar = true;
      var renglon = junto && junto.closest && junto.closest('[data-parte-linea]');
      var suLinea = renglon && parte.lineas[Number(renglon.getAttribute('data-parte-linea'))];
      var dicho = contenedor.querySelector('[data-correccion-no-guardada]');
      if (junto && !dicho) avisarDeLaCorreccion(junto, null, textoDeLaLinea(falloDeLasLineas, suLinea && escrito.corregidas[suLinea.id]));
      else if (dicho && (!falloDeLasLineas.sinRed || falloDeLasLineas.hayOtraCosa)) yaHayConexion(dicho.querySelector('td'), TEXTOS.noSeGuardo);
      subirCuandoSePueda(subirLoEscrito, sigueEnPantalla);
    };
    // SCRUM-916b · LA VUELTA DE LAS FILAS POR ESCRIBIR tras un repintado (las recogió
    // `filasPorEscribirDe` justo antes). Sólo si el parte se sigue pudiendo tocar: firmado, no hay
    // dónde ponerlas. Qué se hace con cada una depende de dónde la pilló el repintado:
    //   · sin marca → vuelve tal cual, con su aviso si lo tenía;
    //   · `espera` → estaba en cola y su turno viejo ya no la manda (no está en la ficha): se guarda aquí;
    //   · `enviando` → su `PATCH` está fuera y NO se repite (saldría duplicada). Vuelve bloqueada y se
    //     le deja dicho a la fila vieja qué hacer cuando sepa el desenlace: si llegó, se relee el parte
    //     —que ya la trae— y esta copia sobra; si no, se desbloquea con su aviso.
    if (parte.puedeEditarContenido && parte.puedeEditarContenido.ok) {
      // SCRUM-2198r · al volver a abrir el parte no hay filas en pantalla: salen de las que se quedaron en el móvil.
      if (!porEscribir.length) porEscribir = escrito.nuevas.map(function (f) { return Object.assign({ guardando: 'espera', delMovil: true }, f); });
      if (escrito.nuevas.length) {
        porEscribir = sinLasQueLlegaron(porEscribir, parte, escrito.sabidas);
        if (!parte.copiaDe) escrito.sabidas = idsDeLasLineas(parte);
      }
      ponerLasCorregidas(); // antes que las filas: al guardarse una se apunta lo que haya en las casillas
      porEscribir.forEach(function (escrito) {
        var fila = ponerFilaNueva(escrito.bloque, escrito);
        if (!fila) return;
        if (escrito.delMovil) fila.setAttribute('data-nueva-del-movil', '1');
        if (escrito.guardando === 'enviando') {
          fila.setAttribute('data-nueva-guardando', 'enviando');
          escrito.vieja.alAcabarDeGuardarse = function (guardada, dudosa, fallo) {
            if (!dudosa) fila.removeAttribute('data-nueva-dudosa');
            if (!estaEnLaFicha(fila)) {   // repintada otra vez mientras tanto: el recado sigue a su copia
              if (typeof fila.alAcabarDeGuardarse === 'function') fila.alAcabarDeGuardarse(guardada, dudosa, fallo);
              else if (!guardada) decirSiSeHaIdo(contenedor, parteId, textoDeLaLinea(fallo, true), fallo); // SCRUM-1762ca
              return;
            }
            if (!guardada) {
              quedarsePendiente(fila, fallo);
              return;
            }
            fila.remove();
            renderParteDetailView(contenedor, parteId, o);
          };
        } else if (escrito.aMedias) {
          ponerSoloAqui(camposDeNueva(fila).unds);
        } else if (escrito.guardando === 'espera') {
          guardarNueva(fila);
        } else if (escrito.avisada) {
          ponerAvisoDe(fila, escrito.avisada);
          if (!parte.copiaDe) guardarNueva(fila); // SCRUM-2198r · se ha vuelto a leer de YaQu: se llega
        }
        var conCursor = escrito.cursor ? camposDeNueva(fila)[escrito.cursor] : null;
        if (conCursor && conCursor.focus) conCursor.focus();
      });
      apuntarLineas();
    }

    // ═══════════════════════════════════════════════════════════════════════════════════
    // SCRUM-706 · EL CABLE DEL DICTADO. Es el salto 4 de la cadena, y era el único roto.
    //
    // 🔴 Lo que faltaba no era la función: era el `addEventListener`. `ordenarElDictado` estaba
    // escrita, probada y colgada de `window` — que es como la alcanzaban los tests—, y **entre el
    // botón que se pinta y ella no había NADA**. La suite entera en verde, y el técnico dictaba,
    // pulsaba y no pasaba nada. Es el mismo hueco que SCRUM-652 fase D cerró para firmar, y por eso
    // esto se ata aquí, en la misma función y con la misma forma.
    // ═══════════════════════════════════════════════════════════════════════════════════
    // ⚠️ El botón de confirmar NACE con la propuesta, así que se ata DESPUÉS de pintarla. Si se
    // atara antes no existiría todavía, y volveríamos a tener un botón pintado y muerto — el
    // defecto que SCRUM-706 vino a cerrar. SCRUM-1675: es una función porque la propuesta nace por
    // dos caminos — al ordenar y al recuperarla del móvil — y los dos tienen que quedar atados igual.
    var atarLaPropuesta = function () {
      var confirmar = contenedor.querySelector('[data-propuesta-confirmar]');
      if (!(confirmar && confirmar.addEventListener)) return;
      confirmar.addEventListener('click', function () {
        confirmarLoDictado(parte, parteId, contenedor, o, asentarLoDictado);
      });
      // SCRUM-1230 · «Añadir al parte» espera a que cada línea «Sin colocar» tenga bloque.
      // Sin texto nuevo: lo que falta lo dice el rótulo del grupo, que ahora sí se puede cumplir.
      // Y con NINGUNA línea lista (todas sin cantidad) también se apaga: antes se pulsaba y no
      // pasaba nada ni se decía nada (`confirmarLoDictado` no manda una petición vacía), y el
      // técnico no sabía si había fallado él, la aplicación o la red. Lo que falta lo dice el
      // aviso de cada línea, que ahora sigue a la cantidad que hay en pantalla.
      var caja = contenedor.querySelector('[data-dictado-propuesta]');
      var textoCantidad = confirmar.getAttribute ? confirmar.getAttribute('data-aviso-cantidad') : '';
      var sincronizar = function () {
        sincronizarAvisosDeCantidad(caja, textoCantidad);
        sincronizarAvisosDeDatos(caja);
        confirmar.disabled = lineasSinColocar(caja) > 0 ||
          (lineasConfirmadas(caja).lineas.length === 0 && !soloTraeTiempo(caja));
      };
      // SCRUM-1675 · y lo corregido a mano también se guarda en el móvil, al corregirlo.
      var alCorregir = function () {
        sincronizar();
        guardarBorradorDelDictado(parteId, { correcciones: fotoDeLaPropuesta(caja) });
      };
      // SCRUM-1266 · la descripción ahora se corrige aquí: el aviso del dato inventado la sigue.
      var descripciones = caja && caja.querySelectorAll ? caja.querySelectorAll('[data-propuesta-desc="1"]') : [];
      Array.prototype.forEach.call(descripciones, function (d) {
        // Antes que `alCorregir`: un salto pegado ya es un espacio cuando se guarda la corrección.
        conectarDescripcion(d); // SCRUM-2136
        if (d.addEventListener) d.addEventListener('input', alCorregir);
      });
      var fichas = caja && caja.querySelectorAll ? caja.querySelectorAll('[data-colocar]') : [];
      Array.prototype.forEach.call(fichas, function (f) {
        if (f.addEventListener) f.addEventListener('change', alCorregir);
      });
      var cantidades = caja && caja.querySelectorAll ? caja.querySelectorAll('[data-propuesta-unds="1"]') : [];
      Array.prototype.forEach.call(cantidades, function (c) {
        if (c.addEventListener) c.addEventListener('input', alCorregir);
      });
      sincronizar();
    };

    // SCRUM-1675 · el texto del dictado se guarda en el móvil según se escribe (o se dicta).
    var campoDictado = contenedor.querySelector && contenedor.querySelector('[data-dictado-texto]');
    if (campoDictado && campoDictado.addEventListener) {
      campoDictado.addEventListener('input', function () {
        guardarBorradorDelDictado(parteId, { texto: String(campoDictado.value || '') });
      });
    }

    // SCRUM-1675 · la propuesta que quedó sin añadir vuelve a su hueco, con lo corregido, y atada.
    var huecoDeLaPropuesta = contenedor.querySelector && contenedor.querySelector('[data-dictado-propuesta]');
    var borradorDelDictado = huecoDeLaPropuesta ? leerBorradorDelDictado(parteId) : null;
    var hayPropuestaRecuperada = false;
    if (borradorDelDictado && borradorDelDictado.respuesta &&
        pintarPropuesta(huecoDeLaPropuesta, borradorDelDictado.respuesta, parte)) {
      aplicarFotoDeLaPropuesta(huecoDeLaPropuesta, borradorDelDictado.correcciones);
      atarLaPropuesta();
      hayPropuestaRecuperada = true;
    }

    var botonDictado = contenedor.querySelector && contenedor.querySelector('[data-dictado-ordenar]');

    // SCRUM-1925 P5 · «Ordenar en líneas» se enseña SOLO si su tarea de IA se sirve. Sin él, la
    // tarjeta entera promete lo que ya no hace («Luego lo ordenamos») y lo escrito no va a ningún
    // sitio: se cierra el hueco, no se inventa un rótulo. Si quedó una propuesta recuperada sin
    // añadir (SCRUM-1675), la tarjeta se queda —es trabajo del técnico— y solo se apagan el botón y
    // la pista que lo anuncia. Falla cerrado: sin respuesta, oculto.
    var tarjetaDictado = contenedor.querySelector && contenedor.querySelector('[data-parte-dictado]');
    var pistaDictado = tarjetaDictado && tarjetaDictado.querySelector ? tarjetaDictado.querySelector('.parte-pista') : null;
    var ordenarSinIA = hayPropuestaRecuperada ? [botonDictado, pistaDictado] : [tarjetaDictado];
    if (typeof iaMostrarSoloSiDisponible === 'function') iaMostrarSoloSiDisponible(TAREAS_IA_DE_PANTALLA.ordenarDictadoParte, ordenarSinIA);
    else ordenarSinIA.forEach(function (el) { if (el) el.hidden = true; });
    if (botonDictado && botonDictado.addEventListener) {
      botonDictado.addEventListener('click', async function () {
        // Se desactiva mientras viaja: dos pulsaciones seguidas son dos llamadas al modelo, y la
        // segunda pisaría la propuesta que el técnico ya está corrigiendo.
        botonDictado.disabled = true;
        var hayPropuestaNueva = false;
        try {
          // 🔴 SIN RED NO SE BLOQUEA EL PARTE. `ordenarElDictado` ya pinta el aviso y devuelve
          // `false` cuando no hay propuesta: el técnico sigue escribiendo a mano, que es lo que
          // funciona sin nosotros. Ordenar es el extra que puede faltar.
          hayPropuestaNueva = await ordenarElDictado(parte, contenedor, o);
        } finally {
          botonDictado.disabled = false;
        }
        // 🔴 SCRUM-1302 (C) · SÓLO SE ATA LO QUE ACABA DE NACER. Desde que un intento fallido deja
        // en pantalla la propuesta de antes, su botón de añadir YA tiene escucha: atarle otra aquí
        // guardaría las líneas dos veces con un solo toque, en un documento que se firma.
        if (!hayPropuestaNueva) return;
        atarLaPropuesta();
      });
    }


    // Cada recuadro a SU ruta. Se enganchan los dos por separado: con un solo escuchador que
    // mirara un atributo, un fallo de selector mandaría la firma del técnico a la ranura del
    // cliente — y eso, en un documento firmado, no se deshace.
    // SCRUM-890 · el aviso va DENTRO de la sección de firmas, junto al botón que se pulsó.
    // `.alert warning` y no `error`: no se ha roto nada, al parte le falta contenido.
    var seQuiereFirmarEn = '[data-parte-firmar]'; // el botón que se ha pulsado
    var avisar = function (texto, arribaDe) {
      var seccion = contenedor.querySelector && contenedor.querySelector('[data-parte-firmas]');
      if (!seccion || LO_QUE_SE_VE && String(LO_QUE_SE_VE.get(contenedor).id) !== String(parte.id)) return; // SCRUM-1762ca · o es la de otro parte
      var previo = seccion.querySelector('[data-parte-firma-rechazada]') || contenedor.querySelector('[data-parte-firma-rechazada]');
      if (previo && previo.remove) previo.remove();
      var elParar = seccion.querySelector('[data-parar-para-firmar]');
      if (elParar && elParar.remove) elParar.remove(); // SCRUM-2198ad
      var aviso = document.createElement('div');
      aviso.className = 'alert warning';
      aviso.setAttribute('role', 'alert');
      aviso.setAttribute('data-parte-firma-rechazada', '1');
      aviso.style.marginTop = '8px';
      aviso.textContent = texto;
      if (arribaDe) arribaDe.insertBefore(aviso, arribaDe.firstChild);
      else seccion.appendChild(aviso);
      if (texto === TEXTOS.pararAntesDeFirmar) ponerPararJuntoAlAviso(contenedor, aviso, seQuiereFirmarEn); // SCRUM-2198ad
      return aviso;
    };
    // SCRUM-307 · la firma recién hecha no ha valido porque el parte cambió: el aviso va en lo que ha cambiado, y
    // eso se trae a la vista. Junto al botón no servía: lo nuevo quedaba fuera de la pantalla.
    var avisarDeLoQueCambio = function (loQueSeFirmaba) {
      if (decirSiSeHaIdo(contenedor, parteId, TEXTOS.parteCambiadoAlFirmar)) return; // SCRUM-1762ca · la firma no ha valido
      var bloque = bloqueQueHaCambiado(contenedor, loQueSeFirmaba, LO_QUE_SE_VE && LO_QUE_SE_VE.get(contenedor));
      var aviso = avisar(TEXTOS.parteCambiadoAlFirmar, bloque);
      var quieto = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (aviso && aviso.scrollIntoView) aviso.scrollIntoView({ block: 'start', behavior: quieto ? 'auto' : 'smooth' });
    };
    // ═══════════════════════════════════════════════════════════════════════════════════
    // SCRUM-1422 · LA FICHA ABIERTA SE ENTERA DE QUE SU FIRMA HA SUBIDO.
    //
    // Se firmaba sin red, volvía la señal, la cola subía la firma y avisaba (`alConfirmarseFirmas`,
    // SCRUM-1373), y esta ficha no escuchaba: seguía ofreciendo firmar lo que el servidor ya tenía.
    //
    // Sólo escucha por los recuadros que aún no están firmados. Con el pad abierto NO se repinta
    // —alguien está firmando, o leyendo su aviso—: se apunta, y se pone al día cuando el pad se
    // cierra. Y se LEE antes de pintar: si la lectura falla, la ficha se queda como estaba en vez
    // de taparse con un error que el técnico no ha provocado.
    // ═══════════════════════════════════════════════════════════════════════════════════
    var subioConElPadAbierto = false;
    var laRechazo = false;
    var ponerseAlDia = async function () {
      try {
        var fresco = await pedir('/admin/partes/' + parteId);
        if (laRechazo && seEstaEscribiendo()) return; // SCRUM-1762bn · no se le quita la casilla: se dice sin repintar
        // SCRUM-307t9 · mientras se esperaba se ha podido abrir el pad: entonces, al cerrarlo.
        if (hayPadDeFirmaAbierto()) { subioConElPadAbierto = true; return; }
        if (sigueEnPantalla()) await renderParteDetailView(contenedor, parteId, o, fresco);
      } catch (_e) { /* la firma ya subió; lo que ha fallado es leer. La ficha sigue como estaba. */
        if (hayPadDeFirmaAbierto()) subioConElPadAbierto = true; // y se vuelve a leer al cerrarlo
      }
    };
    /**
     * SCRUM-1762bn · si no se ha podido repintar, el rechazo se dice sobre la ficha tal como está: ya no es verdad que la firma esté
     * guardada en este móvil. Lo que haya cambiado en YaQu se lee al ir a firmar.
     */
    var decirElRechazoAqui = async function () {
      if (!sigueEnPantalla()) return;
      if (hayPadDeFirmaAbierto()) { subioConElPadAbierto = true; return; }
      laRechazo = false;
      await avisarDeUnRechazo(parte, avisar);
      var guardadas = await firmasGuardadasAqui();
      var leidos = typeof window.leerRechazosDeFirma === 'function' ? await window.leerRechazosDeFirma() : null;
      if (!guardadas || !leidos || !Array.isArray(leidos.rechazos)) return;
      parte.hayQueReleer = true;
      seccionDeFirmas.querySelectorAll('[data-parte-firma-guardada]').forEach(function (n) {
        var quien = n.getAttribute('data-parte-firma-guardada');
        var clave = 'firma:' + FIRMAS[quien].tipo + ':' + String(parte.id);
        if (guardadas[quien] || !leidos.rechazos.some(function (x) { return x && x.clave === clave; })) return;
        if (n.enLugarDe) n.parentNode.insertBefore(n.enLugarDe, n); // vuelve a faltar
        n.remove();
      });
    };
    /** SCRUM-1762bn · la página no se mueve con el recuadro de firma delante, ni mientras se escribe: entonces, al salir de la casilla. */
    var sinMoverANadie = function (mover) {
      if (hayPadDeFirmaAbierto()) return;
      if (!seEstaEscribiendo()) { mover(); return; }
      // El toque que saca de la casilla puede ser en un botón: primero que llegue a él.
      document.activeElement.addEventListener('blur', function () { setTimeout(function () { sinMoverANadie(mover); }, 300); }, { once: true });
    };
    var ensenarElRechazo = function () {
      sinMoverANadie(function () {
        var aviso = contenedor.querySelector('[data-parte-firma-rechazada]');
        if (aviso && aviso.scrollIntoView) aviso.scrollIntoView({ block: 'center' });
      });
    };
    /** Quien ha firmado está abajo, en «Firmas», y lo que no ha entrado se dice arriba. Una vez: después ya se sabe. */
    var ensenarLoQueNoSubio = function () {
      if (o.sinSubirPorEnsenar) sinMoverANadie(function () {
        o.sinSubirPorEnsenar = false;
        traerALaVista(contenedor.querySelector('[data-parte-sin-subir]'), 'center');
      });
    };
    // SCRUM-307 (T3) · lo que se ve es una copia: en cuanto se llegue a YaQu, se pone lo que haya allí. Sin
    // quitarle nada de las manos a nadie: con el pad abierto, escribiendo o con una línea corregida sin
    // guardar, se espera a la siguiente. Los campos sin guardar no se pierden: el repintado los reintenta.
    if (parte.copiaDe && seccionDeFirmas) {
      var releyendo = false;
      releerCuandoSePueda(async function () {
        if (!sigueEnPantalla()) { if (dejarDeReleer) dejarDeReleer(); return; }
        if (releyendo || hayAlgoEntreManos()) return;
        releyendo = true;
        try {
          // La misma señal vacía la cola de firmas: primero ella. Si no, la ficha diría que la firma sigue en
          // este móvil justo cuando el servidor la está aceptando o rechazando.
          if (typeof window.esperarDrenadosEnVuelo === 'function') await window.esperarDrenadosEnVuelo();
          var fresco = await pedir('/admin/partes/' + parteId);
          if (sigueEnPantalla() && !hayAlgoEntreManos()) await renderParteDetailView(contenedor, parteId, o, fresco);
        } catch (e) {
          if (yaNoEsSuyo(e) && sigueEnPantalla()) await renderParteDetailView(contenedor, parteId, o);
        } finally {
          releyendo = false;
        }
      });
    }
    var hayAlgoEntreManos = function () {
      var foco = document.activeElement;
      return hayPadDeFirmaAbierto() || lineasSinGuardar || !!guardadosEnMarcha(parte)
        || !!(foco && /^(INPUT|TEXTAREA|SELECT)$/.test(foco.tagName || '') && contenedor.contains && contenedor.contains(foco));
    };
    // SCRUM-307 (T4) · el paro de este parte ha subido, o el servidor ha dicho que no: se pone lo que haya allí.
    if (seccionDeFirmas && typeof window.alSubirseUnParo === 'function') {
      dejarDeEscucharLosParos = window.alSubirseUnParo(function (que) {
        if (!sigueEnPantalla() || String(que.parteId) !== String(parte.id)) return;
        if (que.noVale && parte.paroPendiente) parte.paroPendiente.rechazado = que.noVale;
        repintarElTiempo(contenedor, parte, parteId, pedir, que.tiempo || parte.tiempoDeYaqu);
        if (que.noVale) avisarDelTiempo(contenedor, TEXTOS.noSeGuardoElCambio);
      });
    }
    var tiposQueEspera = [];
    if (!parte.firmoElCliente) tiposQueEspera.push(FIRMAS.cliente.tipo);
    if (!parte.firmoElTecnico) tiposQueEspera.push(FIRMAS.tecnico.tipo);
    if (seccionDeFirmas && tiposQueEspera.length && typeof window.alConfirmarseFirmas === 'function') {
      var dejar = window.alConfirmarseFirmas(async function (confirmadas) {
        // Esta ficha ya no es la que está en pantalla (se navegó, o se repintó): se suelta sola.
        if (!sigueEnPantalla()) { dejar(); return; }
        var esDeEsteParte = (Array.isArray(confirmadas) ? confirmadas : []).some(function (c) {
          return c && tiposQueEspera.indexOf(c.tipo) !== -1 && String(c.documentoId) === String(parte.id);
        });
        if (!esDeEsteParte) return;
        if (hayPadDeFirmaAbierto()) { subioConElPadAbierto = true; return; }
        await ponerseAlDia();
      });
      dejarDeEscucharLaColaDelParte = dejar;
    }
    // SCRUM-2198ae · y si YaQu la ha rechazado, la ficha lo dice sin esperar a que se vuelva a abrir.
    if (seccionDeFirmas && tiposQueEspera.length && typeof window.alRechazarseFirmas === 'function') {
      soltarLosRechazos(); // dos repintados a la vez: solo escucha el último
      dejarDeEscucharLosRechazos = window.alRechazarseFirmas(async function (rechazadas) {
        if (!rechazadas.some(function (c) { return tiposQueEspera.indexOf(c.tipo) !== -1 && String(c.documentoId) === String(parte.id); })) return;
        laRechazo = true;
        if (hayPadDeFirmaAbierto()) { subioConElPadAbierto = true; return; }
        // Detrás de lo que se esté guardando: leído antes, la ficha enseñaría sin contestar lo que acaba de entrar.
        await enOrdenDelParte(parte, ponerseAlDia);
        await decirElRechazoAqui();
        ensenarElRechazo();
      });
    }
    // ═══════════════════════════════════════════════════════════════════════════════════
    // SCRUM-1426 · LO QUE ESTE MÓVIL SABE Y EL SERVIDOR TODAVÍA NO.
    //
    // Con una firma de este parte en la cola, la ficha se veía igual que si nadie hubiera
    // firmado: decía «falta» y dejaba firmar encima sin avisar. Es lo que SCRUM-1353 arregló en
    // el albarán; aquí hay DOS firmas, y la cola guarda cada una con su clave.
    //
    // 🔴 Tres respuestas y no dos: `null` = no se pudo leer el almacén, y entonces NO se afirma
    // nada — ni caja, ni pregunta, y «falta» se sigue diciendo.
    // ═══════════════════════════════════════════════════════════════════════════════════
    var firmasGuardadasAqui = async function () {
      try {
        if (typeof window.leerFirmasPendientes !== 'function') return null;
        var cola = await window.leerFirmasPendientes();
        // SCRUM-307 (T5) · no ha contestado a tiempo: cuando conteste, se dice lo que haya.
        if (cola && cola.alFinal) cola.alFinal.then(function () { return pintarLoGuardadoAqui(); }).catch(function () {});
        if (!cola || cola.estado !== window.GUARDADO) return null;
        var enCola = function (tipo) {
          var clave = 'firma:' + tipo + ':' + String(parte.id);
          return (cola.firmas || []).some(function (f) { return f && f.claveIdempotencia === clave; });
        };
        return { cliente: enCola(FIRMAS.cliente.tipo), tecnico: enCola(FIRMAS.tecnico.tipo) };
      } catch (_e) {
        return null;
      }
    };
    // La caja es la del albarán, tal cual (`estadoFirma.js`), y va DENTRO de la caja de su firma:
    // el literal no dice de quién es, lo dice el sitio (c.18232). Donde hay firma guardada no se
    // dice «falta». Se puede llamar más de una vez: no repite la caja.
    var pintarLoGuardadoAqui = async function () {
      var guardadas = await firmasGuardadasAqui();
      if (!guardadas || !sigueEnPantalla() || typeof window.pintarEstadoDeFirma !== 'function') return;
      [['cliente', parte.firmoElCliente], ['tecnico', parte.firmoElTecnico]].forEach(function (par) {
        if (par[1] || !guardadas[par[0]]) return;
        var caja = seccionDeFirmas.querySelector('[data-parte-caja-firma="' + par[0] + '"]');
        if (!caja || caja.querySelector('[data-parte-firma-guardada]')) return;
        var falta = caja.querySelector('[data-parte-falta-firma]');
        if (falta && falta.remove) falta.remove();
        var guardada = document.createElement('div');
        guardada.setAttribute('data-parte-firma-guardada', par[0]);
        guardada.enLugarDe = falta;
        guardada.style.marginTop = '8px';
        guardada.innerHTML = window.pintarEstadoDeFirma(window.FIRMA_SOLO_EN_ESTE_MOVIL);
        caja.appendChild(guardada);
      });
    };

    var alCerrarElPad = async function () {
      if (subioConElPadAbierto) {
        subioConElPadAbierto = false;
        if (sigueEnPantalla()) await ponerseAlDia();
        await decirElRechazoAqui();
        ensenarElRechazo();
        return;
      }
      // SCRUM-1426 · se firmó sin red y se cierra el pad: la firma está en la cola y esta ficha
      // se pintó cuando aún no había nada. No se pide nada al servidor: sólo se mira el móvil.
      await pintarLoGuardadoAqui();
      ensenarLoQueNoSubio();
    };

    // SCRUM-2198 · la lista de comprobación. Guarda en la misma fila que los campos y las líneas, y firmar la espera.
    var laLista = !window.parteLista ? null : window.parteLista.atar(contenedor, parte, {
      pedir: pedir,
      fotos: fotosDelParte,
      enOrden: function (fn) { return enOrdenDelParte(parte, fn); },
      alGuardar: function (r) { apuntarHuella(parte, r); ponerFirmasAlDia(); },
      alCambiar: function () { ponerFirmasAlDia(); }, // SCRUM-2198ae · contestado sin cobertura, ya se puede firmar
      releer: function () { return repintarSiSePuedeLeer(null); },
      decirSiSeHaIdo: function (texto, e) { return decirSiSeHaIdo(contenedor, parteId, texto, e); },
      // SCRUM-2198ae · `o` pasa de un repintado al siguiente: lo que no se guardó se dice hasta que se salga de la ficha.
      visita: o,
    });

    var cuantosSinGuardar = function () {
      return !contenedor.querySelectorAll ? 0 : contenedor.querySelectorAll('[data-parte-campo-no-guardado],[data-parte-campo-por-elegir],[data-linea-no-guardada]').length;
    };
    // Lo que está en la ficha y NO en el servidor. No se cuentan los avisos de campo: el de un rechazo se
    // queda puesto cuando la casilla ya ha vuelto a lo guardado, y ahí no hay nada pendiente.
    var hayAvisoDeLineaPendiente = function () {
      var avisos = contenedor.querySelectorAll ? contenedor.querySelectorAll('[data-linea-no-guardada]') : [];
      return Array.prototype.some.call(avisos, function (a) {
        return !(a.parentNode && a.parentNode.hasAttribute && a.parentNode.hasAttribute('data-correccion-rechazada'));
      });
    };
    /** Sin contar la lista de comprobación. */
    var hayOtroCambioSinGuardar = function () {
      return Object.keys(sinGuardar).length > 0 || lineasSinGuardar || !!escrito.punto || !!contenedor.querySelector('[data-a-medias]') || !!contenedor.querySelector('[data-escrito-elegir]') || hayAvisoDeLineaPendiente();
    };
    var hayCambioSinGuardar = function () {
      return hayOtroCambioSinGuardar() || !!(laLista && laLista.haySinGuardar());
    };
    /** SCRUM-2198r · solo, al volver la red y cada poco. No toca la casilla en la que se está escribiendo. */
    var subirLoEscrito = function () {
      if (!sigueEnPantalla() || !(Object.keys(sinGuardar).length || lineasSinGuardar || filasNuevas().some(avisoDe) || escrito.punto)) {
        if (dejarDeSubirSolo) dejarDeSubirSolo();
        return;
      }
      if (hayPadDeFirmaAbierto() || guardadosEnMarcha(parte)) return;
      // Con una copia delante, quien relee es ella; aquí solo lo que la tiene esperando.
      if (parte.copiaDe && !lineasSinGuardar) return;
      var foco = document.activeElement;
      // Lo que espera a que se salga de su casilla no se ha intentado: con el móvil otra vez en línea, «Sin conexión» no se deja puesto.
      var enLinea = navigator.onLine !== false;
      Object.keys(sinGuardar).forEach(function (nombre) {
        if (foco && foco === casillaDe(nombre) && !mismoCampo(nombre, foco.value, sinGuardar[nombre])) {
          if (enLinea) yaHayConexion(contenedor.querySelector('[data-parte-campo-no-guardado="' + nombre + '"]'), textoDelReintento());
          return;
        }
        guardarCampo(nombre, sinGuardar[nombre], true);
      });
      if (escrito.punto && o.elPuntoDelParte.reintentar) o.elPuntoDelParte.reintentar();
      // Con el cursor en una línea se espera: a medio escribir puede no valer, y se le quitaría de debajo.
      if (foco && foco.hasAttribute && (foco.hasAttribute('data-linea-unds') || foco.hasAttribute('data-linea-desc'))) {
        if (enLinea) Array.prototype.forEach.call(contenedor.querySelectorAll('td[data-linea-no-guardada]'), function (td) { yaHayConexion(td, TEXTOS.noSeGuardo); });
        return;
      }
      if (lineasSinGuardar) subirLasCorregidas(null);
      filasNuevas().filter(avisoDe).forEach(function (fila) { guardarNueva(fila); });
    };
    var reintentarLoQueNoSeGuardo = function () {
      Object.keys(sinGuardar).forEach(function (nombre) { guardarCampo(nombre, sinGuardar[nombre]); });
      if (lineasSinGuardar) guardarLineasEnOrden(null);
      if (laLista) laLista.reintentar();
    };

    var PREGUNTA_ANTES_DE_REEMPLAZAR = { cliente: TEXTOS.yaHayFirmaGuardadaCliente, tecnico: TEXTOS.yaHayFirmaGuardadaTecnico };

    /**
     * SCRUM-2198aa · el tiempo puede haberse puesto en marcha, o parado, desde otro móvil con esta ficha ya abierta. Se pregunta antes de
     * decidir si se puede firmar. Sin cobertura, si no contesta o si tarda, se decide con lo que hay aquí, como siempre.
     */
    var releerElTiempo = async function () {
      var elDeAntes = parte.tiempo;
      if (navigator.onLine === false || typeof window.esperarLoQueLaRed !== 'function') return;
      var r = await window.esperarLoQueLaRed(pedir('/admin/partes/' + parteId), ESPERA_ANTES_DE_FIRMAR_MS);
      var enYaqu = r.valor && vistaDelTiempo(r.valor) ? r.valor.tiempo : null;
      // Si mientras tanto se ha pulsado «Parar» aquí, lo de aquí es más nuevo.
      if (!enYaqu || !sigueEnPantalla() || parte.tiempo !== elDeAntes) return;
      if (JSON.stringify(enYaqu) !== JSON.stringify(parte.tiempoDeYaqu || elDeAntes)) repintarElTiempo(contenedor, parte, parteId, pedir, enYaqu);
    };
    var abriendoLaFirma = false;

    [['[data-parte-firmar]', 'cliente'], ['[data-parte-firmar-tecnico]', 'tecnico']].forEach(function (par) {
      var boton = contenedor.querySelector && contenedor.querySelector(par[0]);
      if (!boton || !boton.addEventListener) return;
      var abrirLaFirma = async function () {
        seQuiereFirmarEn = par[0];
        // 🔴 SCRUM-307 (T1) · EL PAD ENSEÑA LO GUARDADO. Primero se reintenta lo que se quedó sin guardar
        // y se espera a lo que está de camino (el toque en «Firmar» es el que saca el cursor de la
        // casilla). Si con eso ha salido un aviso NUEVO, el pad no se le pone encima: se lee antes. Con
        // el aviso ya visto se puede firmar igual, y el pad enseña lo que tiene el servidor. Sin nada
        // pendiente no se espera: todo sigue en el mismo clic.
        var avisosDeAntes = cuantosSinGuardar();
        reintentarLoQueNoSeGuardo();
        var enMarcha = guardadosEnMarcha(parte);
        if (enMarcha) {
          boton.disabled = true;
          try { await enMarcha; } finally { boton.disabled = false; }
          if (!sigueEnPantalla() || cuantosSinGuardar() > avisosDeAntes) return;
        }
        // SCRUM-307 (T2) · alguien más ha tocado el parte mientras se escribía aquí: se relee y se firma
        // lo que hay. Si no se puede releer se sigue: con la huella vieja, el servidor no firmará lo que no se vio.
        var acabaDePreguntarse = parte.tiempoRecienLeido === true;
        delete parte.tiempoRecienLeido;
        if (parte.hayQueReleer) {
          boton.disabled = true;
          var fresco = null;
          try { fresco = await pedir('/admin/partes/' + parteId); } catch (_e) { /* se sigue con lo que hay */ }
          boton.disabled = false;
          if (!sigueEnPantalla()) return;
          acabaDePreguntarse = true;
          if (fresco) {
            fresco.tiempoRecienLeido = true;
            await renderParteDetailView(contenedor, parteId, o, fresco);
            var otraVez = seVeElParte(contenedor, parteId) && contenedor.querySelector(par[0]);
            if (otraVez) otraVez.click();
            return;
          }
        }
        if (!acabaDePreguntarse && vistaDelTiempo(parte) && lineasOCeguera(parte) && !parteVacio(parte)) {
          boton.disabled = true;
          try { await releerElTiempo(); } finally { boton.disabled = false; }
          if (!sigueEnPantalla()) return;
        }
        // 🔴 SCRUM-1939 (diseño §2.5) · CON EL TIEMPO CORRIENDO NO SE FIRMA. Un papel firmado con un
        // cronómetro en marcha es un dato que sigue creciendo después de cerrado. Primero «Parar» (o
        // quitar el tramo), luego firmar. Aviso suave, junto al botón, y el pad ni se abre.
        if (elTiempoImpideFirmar(parte)) { avisar(TEXTOS.pararAntesDeFirmar); return; }
        var firmar = function () {
          firmarParte(parte, Object.assign({}, o, {
            hayCambioSinGuardar: hayCambioSinGuardar(),
            soloFaltaLaLista: !!laLista && laLista.vaTodoEnLaFirma() && !hayOtroCambioSinGuardar(), // SCRUM-2198ae
            alFirmar: function () { return (seccionDeFirmas ? repintarElParte : renderParteDetailView)(contenedor, parteId, o); },
            avisar: avisar,
            avisarDeLoQueCambio: avisarDeLoQueCambio,
            // SCRUM-1977 ② · cerrado el pad CON la firma, a «Descargar PDF» — después de lo de siempre.
            alCerrarElPad: function (cierre) {
              return Promise.resolve(alCerrarElPad(cierre)).then(function () {
                if (seccionDeFirmas && !seVeElParte(contenedor, parteId)) return; // SCRUM-1762ca
                if (cierre && cierre.confirmada) llevarAlPdfFirmado(contenedor);
              });
            },
          }), par[1]);
        };
        // Un parte que no va a abrir el pad (vacío, o sin líneas legibles) no tiene nada que
        // reemplazar: va por el camino de siempre, EN EL MISMO CLIC. Su aviso sale junto al botón
        // sin esperar a la cola (SCRUM-890).
        if (!lineasOCeguera(parte) || parteVacio(parte)) { firmar(); return; }
        // Firmar encima de una firma guardada la REEMPLAZA (la clave de la cola es por parte y
        // tipo). Se puede, pero no en silencio. Se pregunta EN EL CLIC y no al pintar: quien firma
        // sin red y cierra el pad sigue en esta pantalla, pintada cuando no había nada.
        await firmasGuardadasAqui().then(function (guardadas) {
          if (seccionDeFirmas && !sigueEnPantalla()) return; // SCRUM-1762ca · el recuadro no se abre encima de otra pantalla
          if (guardadas && guardadas[par[1]] && !window.confirm(PREGUNTA_ANTES_DE_REEMPLAZAR[par[1]])) return;
          firmar();
        });
      };
      // SCRUM-2198aa · hasta que el pad está delante, otro toque —en este botón o en el de la otra firma— no abre otro.
      boton.addEventListener('click', async function () {
        if (abriendoLaFirma || hayPadDeFirmaAbierto()) return;
        abriendoLaFirma = true;
        try { await abrirLaFirma(); } finally { abriendoLaFirma = false; }
      });
    });

    if (sePuedeEscribir && escrito.punto) o.elPuntoDelParte.reintentar(); // SCRUM-2198r
    // SCRUM-307 (T5) · con los botones ya enganchados: si el almacén tarda, «Firma aquí» responde desde el principio.
    await pintarLoGuardadoAqui();
    await avisarDeUnRechazo(parte, avisar);
    // SCRUM-2198ae · con una firma por repetir, lo que no se guardó de la lista se dice a su lado: arriba no se ve.
    var porRepetir = contenedor.querySelector && contenedor.querySelector('[data-parte-firma-rechazada]');
    var deLaLista = porRepetir && o.listaSinGuardar && contenedor.querySelector('[data-lista-aviso]');
    if (deLaLista) porRepetir.parentNode.insertBefore(deLaLista, porRepetir);
    ensenarLoQueNoSubio();
    return true;
  }

  // SCRUM-307 (T3) · una firma que estaba esperando cobertura sube sola, casi siempre con otra pantalla delante.
  // La copia de ese parte seguiría diciendo que falta: se vuelve a pedir. Solo si hay copia.
  if (typeof window.alConfirmarseFirmas === 'function') {
    window.alConfirmarseFirmas(function (confirmadas) {
      (confirmadas || []).forEach(function (c) {
        if (!c || (c.tipo !== FIRMAS.cliente.tipo && c.tipo !== FIRMAS.tecnico.tipo)) return;
        sinEstorbar(async function () {
          if (typeof window.leerCopiaDeParte !== 'function' || !(await window.leerCopiaDeParte(c.documentoId)).copia) return;
          await window.guardarCopiaDeParte(await window.apiRequest('/admin/partes/' + c.documentoId));
        });
      });
    });
  }

  window.renderParte = renderParte;
  window.renderParteDetailView = renderParteDetailView;
  window.partePintarPropuesta = pintarPropuesta;
  window.parteOrdenarDictado = ordenarElDictado;
  window.parteLineasConfirmadas = lineasConfirmadas;
  window.firmarParte = firmarParte;
  window.hayCosasDelParteSinSubir = hayCosasDelParteSinSubir; // SCRUM-2198t · lo pregunta el cierre de sesión (`app.js`)
  window.parteApuntarLoQueSube = apuntarLoQueSube;
  window.parteGuardadoEnEsteMovil = guardadoEnEsteMovil;
  window.parteEsDeOtraCuenta = esDeOtraCuenta;
  window.parteSitioEnEsteMovil = sitioEnEsteMovil;
  window.PARTE_TEXTOS = TEXTOS;
  window.parteLineasOCeguera = lineasOCeguera;
  window.parteCuerpoDeCampo = cuerpoDeCampo;
  // SCRUM-2046 · la duración del Historial del trabajo se escribe como aquí, sin copiar el formato.
  window.parteEnHorasYMinutos = enHorasYMinutos;
  // SCRUM-1939 · para el banco de pruebas: el cable del tiempo y la regla de no firmar corriendo.
  window.parteAtarElTiempo = atarElTiempo;
  window.parteElTiempoImpideFirmar = elTiempoImpideFirmar;
  // SCRUM-1940 · para el banco de pruebas: el cable de los puntos propios del parte.
  window.parteAtarPuntosPropios = atarPuntosPropios;
})();
