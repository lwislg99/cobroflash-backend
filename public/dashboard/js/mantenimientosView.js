// public/dashboard/js/mantenimientosView.js — SCRUM-2198i · LA PANTALLA «MANTENIMIENTOS»
//
// Cuatro pestañas: lo que vence, las cuotas que toca facturar, las instalaciones y las listas de revisión. La ficha de una instalación se abre aquí
// dentro. Todo sale de `/admin/maintenance/…` (`maintenance.routes.ts`), que es solo del administrador y con
// `MAINTENANCE_ENABLED` apagado contesta 404: quien decide si esta vista se abre es `app.js`, no este fichero.
//
// No manda nada a nadie y no toca dinero. Los días llegan como `AAAA-MM-DD` del servidor, que los cuenta con la hora de
// la empresa: aquí se pintan y se comparan como texto, sin pasar por `Date`.
(function () {
  'use strict';

  // Ficha: docs/microcopy/2026-12-27-SCRUM-2198-pantalla-mantenimientos.md. Marca, modelo, serie, fechas, «Guardar»,
  // «Cancelar», «Editar» y el error genérico no están aquí: son los de «Equipos» (`equiposCliente.TEXTOS`), ya firmados.
  const TEXTOS = {
    pestanas: 'Mantenimientos', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    vence: 'Lo que vence', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    instalaciones: 'Instalaciones', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    cuotas: 'Cuotas', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    listas: 'Listas de revisión', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    volver: '← Volver', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    verMas: 'Ver más', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)

    vencio: 'Venció el {fecha}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    venceHoy: 'Vence hoy', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    venceEl: 'Vence el {fecha}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    plazoPasado: 'El plazo máximo acabó el {fecha}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    fechaPasada: 'Esta fecha pasa del plazo máximo, que es el {fecha}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    nadaQueVenza: 'Aún no hay revisiones apuntadas', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    nadaQueVenzaAyuda: 'Apunta una instalación y di cuándo le toca. Aquí verás lo que vence.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    traer: 'Traer de un Excel', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    irAInstalaciones: 'Ir a Instalaciones', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    errorVence: 'No se ha podido cargar lo que vence.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)

    nuevaInstalacion: '+ Nueva instalación', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    deQueCliente: 'Cliente', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    sinInstalaciones: 'Aún no hay instalaciones', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    sinInstalacionesAyuda: 'Apunta la primera: de qué cliente es y dónde está.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    errorInstalaciones: 'No se han podido cargar las instalaciones.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    unAparato: '1 aparato', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    variosAparatos: '{n} aparatos', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)

    buscarCliente: 'Buscar cliente', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    sitio: 'Sitio', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    sinSitio: 'Sin sitio', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    tipo: 'Tipo', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    nombre: 'Nombre', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    ubicacion: 'Dónde está', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    contrato: 'Número de contrato', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    referencia: 'Referencia', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    masDatos: 'Más datos', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    tipoDeInstalacion: 'Alarma', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    ejemploInstalacion: 'Alarma de la tienda', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    ejemploUbicacion: 'Cuarto de contadores', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    faltaNombre: 'Escribe el tipo y el nombre.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    editarInstalacion: 'Editar instalación', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    errorFicha: 'No se ha podido abrir la instalación.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)

    revisiones: 'Revisiones', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    sinRevisiones: 'Esta instalación aún no tiene revisiones. Añade una y saldrá en «Lo que vence».', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    anadirRevision: '+ Añadir revisión', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    queRevision: 'Qué revisión le toca', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    ultimaVez: 'Cuándo se hizo la última', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    proximaVez: 'Cuándo toca la próxima', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    proximaAyuda: 'Si la dejas en blanco, se cuenta desde la última.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    faltaFecha: 'Pon la fecha de la última o la de la próxima.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    ultimaFutura: 'La última revisión no puede ser de un día que aún no ha llegado.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    todasPuestas: 'Esta instalación ya tiene todas tus revisiones.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    cadaMeses: 'Cada {n} meses', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    cadaMes: 'Cada mes', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    maximoMeses: 'máximo {n} meses entre una y otra', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    maximoMes: 'máximo 1 mes entre una y otra', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    ultimaHecha: 'Última: {fecha}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    enPausa: 'En pausa', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    enPausaAyuda: 'No sale en «Lo que vence».', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    cambiarFecha: 'Cambiar fecha', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    pausar: 'Pausar', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    reanudar: 'Reanudar', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    faltaProxima: 'Pon la fecha de la próxima.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)

    aparatos: 'Detectores, sirenas y teclados', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    sinAparatos: 'Aún no hay ninguno apuntado.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    anadirAparato: '+ Añadir aparato', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    guardarYOtro: 'Guardar y añadir otro', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    ejemploAparato: 'Detector del pasillo', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    ejemploSitioAparato: 'Planta baja, junto a la puerta', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    tiposDeAparato: ['Detector', 'Sirena', 'Teclado', 'Central', 'Contacto de puerta', 'Pulsador de atraco'], // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)

    tusListas: 'Tus listas', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    sinListas: 'Aún no tienes ninguna. Haz tu copia de una de serie y cámbiala a tu gusto.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    deSerie: 'De serie', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    deSerieAyuda: 'No se pueden cambiar. Haz tu copia y edítala.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    verPuntos: 'Ver los {n} puntos', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    verUnPunto: 'Ver el punto', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    hacerCopia: 'Hacer mi copia', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    yaTienesCopia: 'Ya tienes tu copia.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    normaDeReferencia: 'Norma de referencia: {norma}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    enCadaAparato: 'Se contesta en cada aparato', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    errorListas: 'No se han podido cargar las listas.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)

    nombreDeLista: 'Nombre de la lista', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    cadaCuantos: 'Cada cuántos meses', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    maximoEntre: 'Máximo de meses entre una y otra', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    listaAyuda: 'Los cambios valen para lo que hagas desde ahora. Lo ya hecho y las fechas ya puestas no cambian.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    punto: 'Punto {n}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    quitar: 'Quitar', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    quitarPunto: 'Quitar el punto {n}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    anadirPunto: '+ Añadir punto', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    cadaAparatoCasilla: 'Contestarlo en cada aparato', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    faltaNombreLista: 'Escribe el nombre de la lista.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    mesesNoValidos: 'Los meses tienen que ir de 1 a 60.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    maximoCorto: 'El máximo no puede ser menor que cada cuántos meses se hace.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    puntoVacio: 'Hay un punto sin escribir. Escríbelo o quítalo.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    sinPuntos: 'La lista necesita al menos un punto.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    demasiadosPuntos: 'Una lista puede tener 100 puntos como mucho.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    cambiadaPorOtro: 'Alguien ha cambiado esta lista mientras la editabas, y lo tuyo no se ha guardado. Copia lo que quieras conservar y carga la lista como está ahora.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    cargarLaDeAhora: 'Cargar la de ahora', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    salirSinGuardar: '¿Salir sin guardar los cambios de la lista?', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
    guardado: 'Guardado.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25124)
  };

  // Ficha: docs/microcopy/2026-12-29-SCRUM-2198-editor-de-listas.md. Los de dentro de los bloques están en `listaPorBloques.js`.
  const LISTAS = {
    empezarVacia: 'Empezar una vacía', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    nueva: 'Lista nueva', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    editar: 'Editar lista', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    laUsaUna: 'La usa 1 instalación.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    laUsanVarias: 'La usan {n} instalaciones.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    laUsaUnaEnPausa: 'La usa 1 instalación, que está en pausa.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    laUsanConPausas: 'La usan {n} instalaciones, {pausa} en pausa.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    archivar: 'Archivar', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    seguroArchivar: '¿Archivar «{lista}»? Dejará de salir en tus listas y no podrás recuperarla. Lo ya hecho no cambia.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    archivada: 'Lista archivada.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    noArchivadaUna: 'No se ha archivado: ahora la usa 1 instalación.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    noArchivadaVarias: 'No se ha archivado: ahora la usan {n} instalaciones.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    yaNoEsta: 'Esta lista ya no está: alguien la ha archivado. Copia lo que quieras conservar.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    demasiadas: 'Ya tienes {max} listas, el máximo. Archiva una que no uses para poder crear otra.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
  };

  // Ficha: docs/microcopy/2026-12-27-SCRUM-2198-crear-visita.md. «Fecha y hora» y el aviso de que falta son los de «Agendar».
  const VISITA = {
    crear: 'Crear visita', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    ver: 'Ver la visita', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    puesta: 'Visita puesta', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    cuando: 'El {fecha} a las {hora}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    sinFecha: 'Sin fecha', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    quienVa: 'Quién va', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    siNadie: 'Si no marcas a nadie, va el propietario de la cuenta.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    soloTu: 'Vas tú: no hay nadie más en tu equipo.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    sinAvisos: 'No se avisa a nadie: ni al cliente ni a quien va.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    creada: 'Visita creada.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    yaTenia: 'Esta revisión ya tenía una visita. No se ha creado otra.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    pausada: 'Esta revisión está en pausa. Reanúdala para crear la visita.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    noPuedeIr: 'Una de las personas que has marcado ya no puede ir. Elige otra vez quién va.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    yaNoEsta: 'Esta revisión o su instalación ya no están. Vuelve a entrar en Mantenimientos.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    errorEquipo: 'No se ha podido cargar tu equipo.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
  };

  // Ficha: docs/microcopy/2026-12-27-SCRUM-2198-filtros-de-mantenimientos.md.
  const FILTROS = {
    estado: 'Estado', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    vence: 'Vence', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    empieza: 'El periodo empieza', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    cliente: 'Cliente', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    poblacion: 'Población', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    revision: 'Revisión', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    tecnico: 'Técnico', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    visita: 'Visita', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    tipo: 'Tipo', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    buscar: 'Buscar', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    queBuscar: 'Alarma, cliente o contrato', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    masFiltros: 'Más filtros', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    masFiltrosPuestos: 'Más filtros · {n}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    menosFiltros: 'Menos filtros', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    vencida: 'Vencida', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    aPunto: 'A punto', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    aPuntoDetalle: 'Vence en los próximos 30 días', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    masAdelante: 'Más adelante', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    pausada: 'En pausa', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    sinFecha: 'Sin fecha', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25414)
    conVisita: 'Con visita', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    sinVisita: 'Sin visita', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    elPropietario: 'El propietario', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    sinPoblacion: 'Sin población', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    quitarTodos: 'Quitar filtros', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    quitarUno: 'Quitar', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    ordenar: 'Ordenar', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    porUrgencia: 'Lo más urgente', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    porCliente: 'Por cliente', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    porPoblacion: 'Por población', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    unaVencida: '1 vencida', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    variasVencidas: '{n} vencidas', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    ningunaVencida: 'Ninguna vencida', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    cuantasAPunto: '{n} a punto', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    cuantasMasAdelante: '{n} más adelante', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    cuantasSinFecha: '{n} sin fecha', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25414)
    verUna: 'Ver 1 revisión', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    verVarias: 'Ver {n} revisiones', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    verUnaInstalacion: 'Ver 1 instalación', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    verInstalaciones: 'Ver {n} instalaciones', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    unaInstalacion: '1 instalación', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    variasInstalaciones: '{n} instalaciones', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    nada: 'Ninguna revisión con estos filtros', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    nadaInstalaciones: 'Ninguna instalación con estos filtros', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    quitaAlguno: 'Quita alguno para ver más:', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    filtroPuesto: '{campo}: {valor}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    instalacionYCliente: 'Instalación y cliente', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    accion: 'Acción', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    hoy: 'Hoy', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    ayer: 'Ayer', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    manana: 'Mañana', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    haceDias: 'Hace {n} días', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    enDias: 'En {n} días', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    haceMeses: 'Hace {n} meses', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    enMeses: 'En {n} meses', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    plazoSuperado: 'Plazo máximo superado', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
    aparatos: 'Aparatos', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25190)
  };

  // Ficha: docs/microcopy/2026-12-28-SCRUM-2198-cuota-en-la-ficha.md. «Quitar», «Cargar la de ahora», «Guardado.» y los «Cada {n} meses» son los de arriba.
  const CUOTA = {
    titulo: 'Cuota', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    vacia: 'Esta instalación aún no tiene cuota. Apunta qué cobras por el mantenimiento y cada cuánto.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    anadir: '+ Añadir cuota', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    cambiar: 'Cambiar cuota', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    quitarla: 'Quitar cuota', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    quitada: 'Cuota quitada.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    seguroQuitar: '¿Quitar la cuota de esta instalación?', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    conPeriodos: 'Esta cuota ya tiene periodos facturados o cerrados y no se puede quitar. Si ya no se cobra, pon hasta cuándo.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    errorCargar: 'No se ha podido cargar la cuota.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    sinEfecto: 'Guardar la cuota no hace ninguna factura ni avisa a nadie.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)

    concepto: 'Concepto', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    ejemplo: 'Mantenimiento', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    habituales: ['Conexión con la central', 'Mantenimiento', 'Ampliación por tarjeta de datos'], // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    sinFechas: 'Escribe los conceptos sin fechas. YaQu las pondrá en cada factura.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    cantidad: 'Cantidad', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    precio: 'Precio sin IVA', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    iva: 'IVA %', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    importe: 'Importe', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    conceptoN: 'Concepto {n}', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    quitarConcepto: 'Quitar el concepto {n}', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    anadirConcepto: '+ Añadir concepto', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    porUnidad: '{cantidad} × {precio} · IVA {iva} %', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)

    sinIva: 'Sin IVA', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    ivaDe: 'IVA {iva} %', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    total: 'Total', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    totalMes: 'Total cada mes', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    totalMeses: 'Total cada {n} meses', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)

    cadaCuanto: 'Cada cuánto se cobra', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    desde: 'Desde cuándo se cobra', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    siguiente: 'Desde cuándo hay que cobrar el siguiente periodo', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    hasta: 'Hasta cuándo (si se da de baja)', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    hastaCuando: 'Hasta cuándo', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    cuando: 'Cuándo se factura', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    alEmpezar: 'Al empezar el periodo', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    unaSemanaAntes: 'Aparece para facturar una semana antes.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    alAcabar: 'Al acabar el periodo', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    trasRevision: 'Después de la revisión', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    bateria: 'Batería', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    bateriaDentro: 'Va incluida en la cuota', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    bateriaAparte: 'Se cobra aparte', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    sinDecir: 'Sin decir', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    elige: 'Elige', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    faltaDesde: 'Falta decir desde cuándo se cobra. Sin esa fecha no se sabe qué toca facturar.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)

    faltaConcepto: 'Escribe el concepto.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    malaCantidad: 'La cantidad tiene que ser mayor que cero, con dos decimales como mucho.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    malPrecio: 'Escribe el precio sin IVA, con cuatro decimales como mucho. Si no cobras nada, pon 0.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    malIva: 'Elige el IVA.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    sinConceptos: 'La cuota necesita al menos un concepto.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    demasiados: 'Una cuota puede tener 50 conceptos como mucho.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    faltaCada: 'Elige cada cuánto se cobra.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    faltaCuando: 'Elige cuándo se factura.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    malDia: 'Esa fecha no vale. Mírala otra vez.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    hastaAntes: 'La fecha de «hasta cuándo» no puede ser anterior a la de «desde cuándo».', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    antesDeLoFacturado: 'Esa fecha pisa periodos que ya hay. Lo nuevo puede empezar desde el {fecha}.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25393)
    totalAlto: 'El total es demasiado alto. Revisa las cantidades y los precios.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    cambiadaPorOtro: 'Alguien ha cambiado esta cuota mientras la editabas, y lo tuyo no se ha guardado. Copia lo que quieras conservar y carga la cuota como está ahora.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    cambiadaAntesDeQuitar: 'Alguien ha cambiado esta cuota. Mírala como está ahora antes de quitarla.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    salirSinGuardar: '¿Salir sin guardar los cambios de la cuota?', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
  };

  const MESES_MAX = 60; // el tope de `editarListaSchema`

  const poner = (texto, valores) => texto.replace(/\{(\w+)\}/g, (_, k) => String(valores[k]));
  /** Qué día es hoy para la empresa. Sin su zona no se sabe y va vacío: entonces no se afirma que nada haya vencido. */
  const hoyEnLaEmpresa = () => (window.appZonaDelNegocio ? window.quoteCaducidad.diaNaturalEn(new Date(), window.appZonaDelNegocio) : '');
  const enDia = (ymd) => (ymd ? String(ymd).split('-').reverse().join('/') : '');
  const equipos = () => window.equiposCliente.TEXTOS;

  function boton(accion, b, alPulsar) {
    b.type = 'button';
    b.dataset.mant = accion;
    b.addEventListener('click', () => alPulsar(b));
    return b;
  }
  function vacio(titulo, ayuda, accion) {
    const caja = createElement('div', 'customers-card');
    const dentro = createElement('div', 'empty-state');
    dentro.appendChild(createElement('div', 'empty-state-title', titulo));
    if (ayuda) dentro.appendChild(createElement('div', 'empty-state-desc', ayuda));
    if (accion) dentro.appendChild(accion);
    caja.appendChild(dentro);
    return caja;
  }
  function acciones(...botones) {
    const caja = createElement('div', 'mant-acciones');
    caja.append(...botones);
    return caja;
  }
  /** Quien venía con el teclado sigue donde está lo nuevo, y no al principio de la página. */
  function enfocar(nodo) {
    if (!nodo) return;
    if (!/^(BUTTON|INPUT|SELECT|TEXTAREA)$/.test(nodo.tagName)) nodo.setAttribute('tabindex', '-1');
    nodo.focus();
  }

  /** Lo que se lee cuando el servidor dice que no: sus errores son códigos, y la frase la pone la pantalla. */
  const POR_MOTIVO = { ultima_en_el_futuro: 'ultimaFutura', falta_fecha: 'faltaFecha', maximo_menor_que_intervalo: 'maximoCorto' };
  function fraseDelFallo(err) {
    if (err && err.code === 'demasiadas_listas') return poner(LISTAS.demasiadas, { max: (err.data.details || {}).max });
    const clave = POR_MOTIVO[err && err.data && err.data.details && err.data.details.motivo];
    return clave ? TEXTOS[clave] : window.mensajeParaPersona(err, equipos().generico);
  }

  /**
   * Un formulario. `campos`: `{ clave, rotulo, tipo, valor, max, ejemplo, ayuda, opciones, extra }`; los `extra` van
   * plegados en «Más datos». `guardar(valores, otroMas)` devuelve la promesa; `null` si ha dicho que no con `fallo`.
   */
  function formulario({ id, campos, guardar, cancelar, conOtro, rotuloDeGuardar }) {
    const form = createElement('form', 'sitios-cliente__form mant-form');
    form.noValidate = true;
    const controles = {};
    let plegado = null;
    campos.forEach((c) => {
      const caja = createElement('div', 'field');
      const suId = `mant-${id}-${c.clave}`;
      const rotulo = createElement('label', '', c.rotulo);
      rotulo.htmlFor = suId;
      caja.appendChild(rotulo);
      const control = c.control || document.createElement('input');
      if (!c.control) {
        control.type = c.tipo || 'text';
        if (control.type === 'text') control.maxLength = c.max || 200;
        if (c.tipo === 'number') { control.min = '1'; control.max = String(MESES_MAX); control.setAttribute('inputmode', 'numeric'); }
        if (c.ejemplo) control.placeholder = c.ejemplo;
        control.value = c.valor === null || c.valor === undefined ? '' : String(c.valor);
      }
      control.id = suId;
      control.name = c.clave;
      if (c.opciones) {
        const lista = document.createElement('datalist');
        lista.id = suId + '-opciones';
        c.opciones.forEach((o) => { const op = document.createElement('option'); op.value = o; lista.appendChild(op); });
        control.setAttribute('list', lista.id);
        caja.appendChild(lista);
      }
      caja.appendChild(control);
      if (c.ayuda) {
        const ayuda = createElement('p', 'mant-ayuda', c.ayuda);
        ayuda.id = suId + '-ayuda';
        control.setAttribute('aria-describedby', ayuda.id);
        caja.appendChild(ayuda);
      }
      controles[c.clave] = control;
      if (c.extra && !plegado) {
        plegado = createElement('details', 'mant-mas');
        plegado.appendChild(createElement('summary', '', TEXTOS.masDatos));
        const dentro = createElement('div', 'mant-mas__campos');
        plegado.appendChild(dentro);
        plegado.campos = dentro;
      }
      (c.extra ? plegado.campos : form).appendChild(caja);
    });
    if (plegado) form.appendChild(plegado);

    const aviso = createElement('p', 'sitios-cliente__error');
    aviso.setAttribute('role', 'alert');
    aviso.hidden = true;
    form.appendChild(aviso);
    const fallo = (texto, clave) => {
      aviso.textContent = texto;
      aviso.hidden = false;
      if (clave) window.uiMarkFieldError(controles[clave], form);
      return null;
    };

    const pie = createElement('div', 'sitios-cliente__pie');
    pie.appendChild(boton('cancelar', createElement('button', 'btn btn-secondary', equipos().cancelar), cancelar));
    if (conOtro) pie.appendChild(boton('guardar-y-otro', createElement('button', 'btn btn-secondary', TEXTOS.guardarYOtro), () => enviar(true)));
    const si = createElement('button', 'btn btn-primary', rotuloDeGuardar || equipos().guardar);
    si.type = 'submit';
    si.dataset.mant = 'guardar';
    pie.appendChild(si);
    form.appendChild(pie);

    let enviando = false; // dos toques seguidos son uno
    function enviar(otroMas) {
      if (enviando) return;
      aviso.hidden = true;
      const valores = {};
      Object.keys(controles).forEach((k) => { valores[k] = String(controles[k].value || '').trim(); });
      const peticion = guardar(valores, fallo, otroMas);
      if (!peticion) return;
      enviando = true;
      window.congelarMientrasGuarda(form, () => peticion).finally(() => { enviando = false; }).catch((err) => {
        if (err && err.handled) return;
        fallo(fraseDelFallo(err));
        enfocar(aviso); // mientras guardaba, el botón pulsado estaba apagado y perdió el foco
      });
    }
    form.addEventListener('submit', (e) => { e.preventDefault(); enviar(false); });
    return { form, controles, aviso, pie };
  }

  // ── Dónde estamos. La ficha deja rastro en el historial, así que «atrás» en el móvil vuelve a la lista. ────────────
  let raiz = null;
  let pestana = 'vence';
  let turno = 0; // una respuesta que llega cuando ya se está en otro sitio no pinta nada
  let hayCambios = () => false; // el editor de listas y el de la cuota dicen si se perdería algo

  const puedoIrme = () => {
    if (hayCambios() && !window.confirm(hayCambios.pregunta || TEXTOS.salirSinGuardar)) return false;
    hayCambios = () => false;
    return true;
  };
  function apuntarEnHistorial(estado) {
    try { window.history.pushState(estado, '', direccion()); } catch (_e) { /* sin historial se navega igual */ }
  }
  // ── SCRUM-2198q · Traer instalaciones de un archivo. Cada paso deja rastro en el historial, así que «atrás» en el móvil vuelve
  //    al paso anterior; y la de ahora no se tira al salir, para que «atrás» la encuentre como estaba. ──────────────────────
  let traida = null;
  const traerDelHistorial = () => { const e = window.history && window.history.state; return (e && e.traer) || null; };
  function pintarTraer(guardado) {
    turno += 1; // lo que viniera de camino para la lista ya no pinta
    if (guardado && traida) {
      if (!traida.nodo.isConnected) raiz.replaceChildren(traida.nodo);
      if (traida.irA(guardado.paso)) return;
    }
    traida = window.traerInstalaciones({
      guardado,
      rotuloDeVolver: TEXTOS.volver,
      apuntar: (traer) => apuntarEnHistorial({ traer }),
      salir() {
        pestana = 'instalaciones';
        apuntarEnHistorial(null);
        pintarPestanas().then(() => enfocar(raiz.querySelector('[data-mant="traer"]') || raiz.querySelector('[role="tab"]')));
      },
    });
    raiz.replaceChildren(traida.nodo);
    traida.empezar();
  }
  const botonDeTraer = () => boton('traer', createElement('button', 'btn btn-secondary', TEXTOS.traer), () => {
    if (!puedoIrme()) return;
    pestana = 'instalaciones';
    apuntarFiltros();
    apuntarEnHistorial({ traer: { paso: 1 } });
    pintarTraer(null);
  });

  function instalacionDelHistorial() {
    const estado = window.history && window.history.state;
    return estado && Number.isInteger(estado.instalacion) ? estado.instalacion : null;
  }

  /** Pinta los huesos de carga, pide y pinta. Si falla, el error de la casa con su «Reintentar». */
  function cargar(zona, pedir, pintar, textoDeError) {
    const mio = ++turno;
    window.uiSkeletonCards(zona, 3);
    zona.setAttribute('aria-busy', 'true');
    return pedir().then((datos) => {
      if (mio !== turno) return;
      zona.removeAttribute('aria-busy');
      zona.replaceChildren();
      pintar(datos);
    }).catch((err) => {
      if (mio !== turno) return;
      zona.removeAttribute('aria-busy');
      if (err && err.handled) return;
      window.uiErrorState(zona, textoDeError, () => cargar(zona, pedir, pintar, textoDeError));
    });
  }

  /** «Ver más»: pide la página siguiente y la suma. Si falla, el botón sigue ahí. */
  function botonVerMas(pedirMas) {
    const b = boton('ver-mas', createElement('button', 'btn btn-secondary mant-ver-mas', TEXTOS.verMas), () => {
      b.disabled = true;
      pedirMas().catch((err) => {
        b.disabled = false;
        if (!(err && err.handled)) window.showToast(window.mensajeParaPersona(err, equipos().generico), 'error');
      });
    });
    return b;
  }

  // ── LOS FILTROS. Viven en la dirección, detrás del hash: se conservan al volver de una ficha, al recargar y al
  //    mandarle el enlace a otra persona del negocio. ─────────────────────────────────────────────────────────────────
  // Cada uno: cómo lo llama el servidor, su rótulo y, si se puede escribir en él, con qué nombre viaja lo escrito. El orden
  // es el de uso. En el móvil, los `extra` esperan detrás de «Más filtros».
  const CLIENTE = { k: 'clientes', rotulo: 'cliente', texto: 'clienteTexto' };
  const POBLACION = { k: 'poblaciones', rotulo: 'poblacion', texto: 'poblacionTexto' };
  const DEFINICION = {
    vence: [
      { k: 'estado', rotulo: 'estado' },
      { k: 'fechas', rotulo: 'vence' },
      POBLACION,
      CLIENTE,
      { k: 'listas', rotulo: 'revision', texto: 'listaTexto', extra: true },
      { k: 'tecnicos', rotulo: 'tecnico', texto: 'tecnicoTexto', extra: true },
      { k: 'visita', rotulo: 'visita', extra: true },
    ],
    instalaciones: [POBLACION, CLIENTE, { k: 'tipos', rotulo: 'tipo' }],
    cuotas: [{ k: 'estado', rotulo: 'estado' }, { k: 'fechas', rotulo: 'empieza' }, POBLACION, CLIENTE],
  };
  /** El servidor manda códigos donde no hay un nombre escrito por nadie: el nombre lo pone la pantalla. */
  const NOMBRES = {
    estado: { pasa_del_maximo: FILTROS.plazoSuperado, vencida: FILTROS.vencida, a_punto: FILTROS.aPunto, mas_adelante: FILTROS.masAdelante, en_pausa: FILTROS.pausada, sin_fecha: FILTROS.sinFecha, ...window.cuotasPorFacturar.estados },
    visita: { sin: FILTROS.sinVisita, con: FILTROS.conVisita },
    tecnicos: { 0: FILTROS.elPropietario },
    poblaciones: { '': FILTROS.sinPoblacion },
  };
  const DETALLES = { a_punto: FILTROS.aPuntoDetalle };
  const ORDENES = { vence: FILTROS.porUrgencia, poblacion: FILTROS.porPoblacion, cliente: FILTROS.porCliente };
  const nombreDe = (k, valor, suyo) => (NOMBRES[k] && NOMBRES[k][valor]) || suyo || valor;
  const sinFiltros = () => ({ q: '', orden: 'vence', elegidos: {}, escritos: {}, fechas: { desde: '', hasta: '' } });
  const todosSinFiltros = () => Object.fromEntries(Object.keys(DEFINICION).map((clave) => [clave, sinFiltros()]));
  let filtros = todosSinFiltros();
  const estaPuesto = (f, { k }) => (k === 'fechas' ? Boolean(f.fechas.desde || f.fechas.hasta)
    : Boolean((f.elegidos[k] && f.elegidos[k].size) || (f.escritos[k] && f.escritos[k].texto)));
  const hayFiltros = (clave) => Boolean(filtros[clave].q) || DEFINICION[clave].some((d) => estaPuesto(filtros[clave], d));

  /** Los filtros puestos, como los pide el servidor. Una población puede llevar coma, así que cada valor va codificado. */
  function consulta(clave) {
    const f = filtros[clave];
    const partes = [];
    DEFINICION[clave].forEach(({ k, texto }) => {
      const puestos = f.elegidos[k];
      if (puestos && puestos.size && !(k === 'visita' && puestos.size === 2)) partes.push(k + '=' + [...puestos.keys()].map(encodeURIComponent).join(',')); // con y sin: todas
      if (texto && f.escritos[k] && f.escritos[k].texto) partes.push(texto + '=' + encodeURIComponent(f.escritos[k].texto));
    });
    if (f.fechas.desde) partes.push('desde=' + f.fechas.desde);
    if (f.fechas.hasta) partes.push('hasta=' + f.fechas.hasta);
    if (f.q) partes.push('q=' + encodeURIComponent(f.q));
    if (f.orden !== 'vence') partes.push('orden=' + f.orden);
    return partes;
  }
  function direccion() {
    const partes = (pestana === 'vence' ? [] : ['pestana=' + pestana]).concat(filtros[pestana] ? consulta(pestana) : []);
    return '#mantenimientos' + (partes.length ? '?' + partes.join('&') : '');
  }
  function apuntarFiltros() {
    try { window.history.replaceState(window.history.state, '', direccion()); } catch (_e) { /* se filtra igual */ }
  }
  function leerDireccion() {
    filtros = todosSinFiltros();
    pestana = 'vence';
    const [, detras] = String(window.location.hash || '').split('?');
    const pares = (detras || '').split('&').map((p) => p.split('='));
    const suya = pares.find(([k]) => k === 'pestana');
    if (suya && Object.prototype.hasOwnProperty.call(PESTANAS, suya[1])) pestana = suya[1];
    const f = filtros[pestana];
    if (!f) return;
    const claro = (v) => { try { return decodeURIComponent(v); } catch (_e) { return ''; } };
    pares.forEach(([k, v]) => {
      if (v === undefined || (!v && k !== 'poblaciones')) return; // `poblaciones=` a secas son las que no tienen
      if (k === 'q') f.q = claro(v);
      if (k === 'orden' && Object.prototype.hasOwnProperty.call(ORDENES, v)) f.orden = v;
      if ((k === 'desde' || k === 'hasta') && DEFINICION[pestana].some((d) => d.k === 'fechas') && /^\d{4}-\d{2}-\d{2}$/.test(v)) f.fechas[k] = v;
      const deTexto = DEFINICION[pestana].find((d) => d.texto === k);
      if (deTexto) f.escritos[deTexto.k] = { texto: claro(v) };
      // El nombre llega con la primera respuesta; hasta entonces, la opción se llama como su valor.
      if (k !== 'fechas' && DEFINICION[pestana].some((d) => d.k === k)) f.elegidos[k] = new Map(v.split(',').map(claro).map((x) => [x, nombreDe(k, x)]));
    });
  }

  /**
   * La barra de una lista (buscador y filtros) y la lista debajo. `pintarLista(caja, r)`
   * pinta la primera página y devuelve cómo añadir las siguientes; `vacia()` es lo que se ve si no hay nada apuntado.
   */
  function listaConFiltros(zona, { clave, leer, ver, cifras, ordenes, pintarLista, vacia, nada, error, accion }) {
    const f = filtros[clave];
    const barra = createElement('div', 'mant-filtros mant-filtros--' + clave);
    const buscador = createElement('div', 'filtro filtro--buscar');
    const q = createElement('input', 'filtro__campo mant-buscar');
    q.type = 'search';
    q.id = 'mant-buscar';
    q.autocomplete = 'off';
    q.placeholder = FILTROS.queBuscar;
    q.value = f.q;
    const rotuloDeBuscar = createElement('label', 'filtro__rotulo', FILTROS.buscar);
    rotuloDeBuscar.htmlFor = q.id;
    buscador.append(rotuloDeBuscar, q);
    barra.appendChild(buscador);
    const extras = DEFINICION[clave].filter((d) => d.extra);
    const mas = boton('mas-filtros', createElement('button', 'mant-mas-filtros', ''), () => { f.todos = !f.todos; pintarMas(); });
    if (extras.length) barra.appendChild(mas);
    /** Los que están escondidos pero puestos se cuentan en el botón: una lista corta sin saber por qué confunde. */
    function pintarMas() {
      const n = extras.filter((d) => estaPuesto(f, d)).length;
      mas.textContent = f.todos ? FILTROS.menosFiltros : (n ? poner(FILTROS.masFiltrosPuestos, { n }) : FILTROS.masFiltros);
      mas.setAttribute('aria-expanded', String(Boolean(f.todos)));
      barra.classList.toggle('mant-filtros--todos', Boolean(f.todos));
    }
    const cuerpo = createElement('div', 'mant-cuerpo');
    if (accion) zona.appendChild(accion);
    zona.append(barra, cuerpo);

    let total = 0;
    const desplegables = DEFINICION[clave].map(({ k, rotulo, texto, extra }) => {
      const comun = { clave: k, rotulo: FILTROS[rotulo], alCambiar: () => aplicar(), rotuloDeVer: () => ver(total) };
      let d;
      if (k === 'fechas') d = window.filtroDeFechas({ ...comun, fechas: f.fechas, hoy: hoyEnLaEmpresa() });
      else {
        if (!f.elegidos[k]) f.elegidos[k] = new Map();
        if (texto && !f.escritos[k]) f.escritos[k] = { texto: '' };
        d = window.filtroDesplegable({ ...comun, escrito: texto && f.escritos[k], elegidos: f.elegidos[k] });
      }
      if (extra) d.nodo.classList.add('mant-extra');
      barra.appendChild(d.nodo);
      return [k, d, FILTROS[rotulo]];
    });
    const quitar = boton('quitar-filtros', createElement('button', 'mant-quitar', FILTROS.quitarTodos), quitarTodos);
    const pintarPuestos = () => { quitar.hidden = !hayFiltros(clave); pintarMas(); };
    const trasQuitar = () => aplicar().then(() => enfocar(cuerpo.querySelector('.mant-puestos button, .mant-cifra, .mant-abre')));
    function quitarTodos() {
      desplegables.forEach(([, d]) => d.vaciar());
      f.q = '';
      q.value = '';
      trasQuitar();
    }
    /** Las cifras de arriba son el mismo filtro que «Estado»: ponen ese, o lo quitan si era el único. */
    function soloEstado(estado) {
      const m = f.elegidos.estado;
      const eraEse = m.size === 1 && m.has(estado);
      m.clear();
      if (!eraEse) m.set(estado, nombreDe('estado', estado));
      desplegables.find(([k]) => k === 'estado')[1].pintar();
      aplicar().then(() => enfocar(cuerpo.querySelector(`[data-estado="${estado}"]`)));
    }
    /** Sin resultados: qué hay puesto, y cada cosa con su ×. */
    function sinResultados() {
      const caja = createElement('div', 'mant-ninguna');
      caja.append(createElement('p', 'mant-ninguna__dice', nada), createElement('p', 'mant-ayuda', FILTROS.quitaAlguno));
      const puestos = createElement('div', 'mant-puestos');
      const uno = (campo, valor, alQuitar) => {
        const b = boton('quitar-uno', createElement('button', 'mant-puesto', poner(FILTROS.filtroPuesto, { campo, valor })), () => { alQuitar(); trasQuitar(); });
        b.appendChild(createElement('span', 'mant-puesto__x', '×')).setAttribute('aria-hidden', 'true');
        b.setAttribute('aria-label', `${FILTROS.quitarUno} ${campo}: ${valor}`);
        puestos.appendChild(b);
      };
      if (f.q) uno(FILTROS.buscar, f.q, () => { f.q = ''; q.value = ''; });
      desplegables.forEach(([, d, rotulo]) => { if (d.resumen()) uno(rotulo, d.resumen(), () => d.vaciar()); });
      caja.appendChild(puestos);
      return caja;
    }
    function aplicar() {
      pintarPuestos();
      apuntarFiltros();
      return pedir();
    }
    let espera = 0;
    q.addEventListener('input', () => {
      clearTimeout(espera);
      espera = setTimeout(() => { f.q = q.value.trim(); aplicar(); }, 250);
    });

    const lee = (pagina) => leer(consulta(clave).concat('pagina=' + pagina).join('&'));
    function pintar(r) {
      total = r.total;
      cuerpo.removeAttribute('aria-busy');
      desplegables.forEach(([k, d]) => {
        if (d.alResponder) { d.alResponder(); return; } // las fechas no tienen opciones, pero su hoja dice cuántas hay
        const suyas = (r.opciones && r.opciones[k]) || [];
        const lista = suyas.map((o) => ({ valor: String(o.valor), nombre: nombreDe(k, String(o.valor), o.nombre), detalle: k === 'estado' ? DETALLES[o.valor] : '', n: o.n }));
        if (k === 'estado' && (r.sinFecha || d.elegidos.has('sin_fecha'))) lista.push({ valor: 'sin_fecha', nombre: FILTROS.sinFecha, detalle: '', n: r.sinFecha || 0 }); // solo si hay
        lista.forEach((o) => { if (d.elegidos.has(o.valor)) d.elegidos.set(o.valor, o.nombre); });
        d.ponerOpciones(lista);
      });
      pintarPuestos();
      cuerpo.replaceChildren();
      barra.hidden = !r.total && !hayFiltros(clave);
      if (r.sinFecha) barra.hidden = false; // hay alarmas, aunque a ninguna se le haya puesto fecha
      if (barra.hidden) { cuerpo.appendChild(vacia()); return; }
      const caja = createElement('div', 'data-card mant-caja');
      const cabecera = createElement('div', 'mant-cabecera');
      cabecera.append(cifras(r, soloEstado, f.elegidos.estado), quitar);
      caja.appendChild(cabecera);
      cuerpo.appendChild(caja);
      if (!r.total) { caja.appendChild(hayFiltros(clave) ? sinResultados() : vacia()); return; }
      if (ordenes) {
        const orden = createElement('select', 'mant-orden');
        orden.setAttribute('aria-label', FILTROS.ordenar);
        Object.keys(ordenes).forEach((v) => {
          const o = document.createElement('option');
          o.value = v;
          o.textContent = ordenes[v];
          orden.appendChild(o);
        });
        orden.value = f.orden;
        orden.addEventListener('change', () => { f.orden = orden.value; aplicar().then(() => enfocar(cuerpo.querySelector('.mant-orden'))); });
        cabecera.appendChild(orden);
      }
      const anadir = pintarLista(caja, r, pedir);
      let pagina = 1;
      if (r.total <= r.porPagina) return;
      const mas = botonVerMas(() => lee(pagina + 1).then((otra) => {
        pagina += 1;
        anadir(otra);
        mas.disabled = false;
        if (pagina * r.porPagina >= otra.total) mas.remove();
      }));
      cuerpo.appendChild(mas);
    }
    /** La primera vez, los huesos de carga; al filtrar, la lista de antes se atenúa y no salta nada. */
    function pedir() {
      if (!cuerpo.firstChild || !cuerpo.querySelector('.mant-caja')) return cargar(cuerpo, () => lee(1), pintar, error);
      const mio = ++turno;
      cuerpo.setAttribute('aria-busy', 'true');
      return lee(1).then((r) => { if (mio === turno) pintar(r); }, (err) => {
        if (mio !== turno) return;
        cuerpo.removeAttribute('aria-busy');
        if (!(err && err.handled)) window.uiErrorState(cuerpo, error, pedir);
      });
    }
    pintarPuestos();
    return pedir();
  }

  /** Una tabla de verdad: en el móvil, el CSS coloca las mismas celdas en dos columnas. */
  function tabla(columnas) {
    const t = createElement('table', 'mant-tabla');
    const cabeza = document.createElement('thead');
    const tr = document.createElement('tr');
    columnas.forEach(([clase, texto, callado]) => {
      const th = createElement('th', clase, callado ? '' : texto);
      th.scope = 'col';
      if (callado) th.setAttribute('aria-label', texto);
      tr.appendChild(th);
    });
    cabeza.appendChild(tr);
    const cuerpo = document.createElement('tbody');
    t.append(cabeza, cuerpo);
    return { t, cuerpo };
  }
  function celda(clase, ...dentro) {
    const td = createElement('td', clase);
    td.append(...dentro.filter(Boolean));
    return td;
  }

  // ── 1 · LO QUE VENCE ─────────────────────────────────────────────────────────────────────────────────────────────
  const dondeEs = (i) => [i.customerName, i.site && i.site.name, i.location].filter(Boolean).join(' · ');

  function cuandoVence(plan, hoy) {
    if (plan.nextDueOn < hoy) return poner(TEXTOS.vencio, { fecha: enDia(plan.nextDueOn) });
    return plan.nextDueOn === hoy ? TEXTOS.venceHoy : poner(TEXTOS.venceEl, { fecha: enDia(plan.nextDueOn) });
  }
  /** «Hace 40 días», «En 3 días». Más allá de dos meses, en meses: «en 214 días» no le dice nada a nadie. */
  function cuantoFalta(ymd, hoy) {
    const dias = Math.round((Date.parse(ymd) - Date.parse(hoy)) / 864e5); // dos días sin hora: no hay zona que valga
    if (dias === 0) return FILTROS.hoy;
    if (dias === -1) return FILTROS.ayer;
    if (dias === 1) return FILTROS.manana;
    const n = Math.abs(dias);
    if (n <= 60) return poner(dias < 0 ? FILTROS.haceDias : FILTROS.enDias, { n });
    return poner(dias < 0 ? FILTROS.haceMeses : FILTROS.enMeses, { n: Math.round(n / 30.4) });
  }
  /** El tope se avisa, no se impide: ya pasó, o la fecha puesta se lo salta. */
  function avisoDelTope(plan, hoy) {
    if (!plan.limitOn) return '';
    if (hoy && plan.limitOn < hoy) return poner(TEXTOS.plazoPasado, { fecha: enDia(plan.limitOn) });
    return plan.pastLimit ? poner(TEXTOS.fechaPasada, { fecha: enDia(plan.limitOn) }) : '';
  }

  /** En el móvil la población va en la línea del cliente, y delante: un cliente largo no puede taparla. */
  function clienteYPoblacion(cliente, poblacion) {
    const linea = createElement('span', 'mant-segunda mant-dos-lineas', cliente || '');
    if (poblacion) linea.prepend(createElement('span', 'mant-solo-movil', poblacion + (cliente ? ' · ' : '')));
    return linea;
  }

  function filaDeRevision(r, hoy, recargar) {
    const i = r.installation || {};
    const nombre = i.name || r.title;
    const fila = createElement('tr', 'mant-tr');
    fila.dataset.instalacion = String(r.equipmentId);
    const abre = boton('abrir', createElement('button', 'mant-abre', nombre), () => abrirInstalacion(r.equipmentId));
    const direccion = r.address || '';
    abre.title = [nombre, i.customerName, direccion, r.city].filter(Boolean).join(' · '); // en la fila se recorta
    const cuando = r.active === false
      ? createElement('span', 'badge badge-slate', TEXTOS.enPausa)
      : !r.nextDueOn ? createElement('span', 'mant-cuanto', FILTROS.sinFecha) // una instalación sin ninguna revisión: su ficha se abre y se le pone
      : createElement('span', 'mant-cuanto' + (r.nextDueOn < hoy ? ' mant-cuanto--vencida' : ''), cuantoFalta(r.nextDueOn, hoy));
    const visita = celda('mant-td-visita');
    const accion = celda('mant-td-accion');
    const pintarVisita = () => {
      visita.replaceChildren();
      accion.replaceChildren();
      const v = r.openVisit;
      visita.classList.toggle('mant-td-visita--sin', !v);
      if (v) {
        const puesta = createElement('span', 'mant-puesta', v.scheduledAt ? diaYHora(v.scheduledAt) : VISITA.sinFecha);
        puesta.prepend(createElement('span', 'mant-solo-movil', FILTROS.visita + ' '));
        visita.appendChild(puesta);
        const quien = (r.technicians || []).map((t) => t.name || t).join(', ');
        if (quien) visita.appendChild(createElement('span', 'mant-segunda mant-una-linea', quien)).title = quien;
        accion.appendChild(botonDeVisita(r, nombre));
        return;
      }
      if (r.active === false || !r.nextDueOn) return;
      const raya = createElement('span', 'mant-raya', '–');
      raya.setAttribute('role', 'img');
      raya.setAttribute('aria-label', FILTROS.sinVisita);
      visita.appendChild(raya);
      /** Lo que se abre desde la fila: una hoja en el móvil; si no, justo debajo. Una cosa cada vez. */
      const enSuHueco = (b, titulo, llenar) => {
        const botones = [crear, hecha];
        botones.forEach((x) => { x.disabled = true; });
        const hueco = createElement('div', 'mant-visita__alta');
        let quitarHueco;
        const cancelar = () => { quitarHueco(); botones.forEach((x) => { x.disabled = false; }); b.focus(); };
        if (window.innerWidth <= 640) {
          const hoja = window.hojaInferior({ titulo, debajo: [nombre, i.customerName].filter(Boolean).join(' · '), contenido: [hueco], alCerrar: cancelar });
          quitarHueco = () => { window.removeEventListener('popstate', hoja.cerrar); hoja.cerrar(); };
          window.addEventListener('popstate', hoja.cerrar); // cuelga del `body`: con «atrás» se quedaría encima de la otra pantalla
        } else {
          const debajo = createElement('tr', 'mant-tr-alta');
          const suCelda = celda('mant-td-alta', hueco);
          suCelda.colSpan = 6;
          debajo.appendChild(suCelda);
          fila.after(debajo);
          quitarHueco = () => debajo.remove();
        }
        llenar(hueco, () => quitarHueco(), cancelar);
      };
      const crear = boton('crear-visita', createElement('button', 'mant-crear', VISITA.crear), () => enSuHueco(crear, VISITA.crear, (hueco, quitarHueco, cancelar) => {
        altaDeVisita(hueco, r, (nueva, yaEstaba) => {
          r.openVisit = nueva;
          r.technicians = nueva.tecnicos || [];
          quitarHueco();
          pintarVisita();
          window.showToast(yaEstaba ? VISITA.yaTenia : VISITA.creada, yaEstaba ? 'warn' : undefined);
          enfocar(accion.querySelector('button'));
        }, cancelar);
      }));
      const hecha = window.revisionDeFuera.boton(nombre, 'mant-accion rfuera-abrir', () => enSuHueco(hecha, window.revisionDeFuera.titulo, (hueco, quitarHueco, cancelar) => {
        const quitarYRecargar = () => { quitarHueco(); recargar(fila); };
        abrirDeFuera(hueco, r, quitarYRecargar, quitarYRecargar, cancelar, quitarHueco);
      }));
      crear.setAttribute('aria-label', `${VISITA.crear}: ${nombre}`);
      accion.append(crear, hecha);
    };
    pintarVisita();
    fila.append(
      celda('mant-td-cuando', cuando, r.nextDueOn && createElement('span', 'mant-segunda', enDia(r.nextDueOn))),
      celda('mant-td-quien', abre, clienteYPoblacion(i.customerName, r.city)),
      celda('mant-td-poblacion', r.city || '', direccion && createElement('span', 'mant-segunda mant-una-linea', direccion)),
      celda('mant-td-revision', createElement('span', '', r.title), r.estado === 'pasa_del_maximo' && createElement('span', 'badge badge-red mant-superado', FILTROS.plazoSuperado)),
      visita, accion,
    );
    return fila;
  }

  /**
   * «60 vencidas · 34 a punto · 306 más adelante»: cuántas hay de cada con los demás filtros. Al pulsar una se ven solo
   * esas. No se quitan al elegir, para poder pasar de una a otra; las que no se están viendo se apagan.
   */
  function cuentas(r, soloEstado) {
    const elegidas = filtros.vence.elegidos.estado;
    const caja = createElement('div', 'mant-cuentas');
    const cifra = (k, texto) => {
      const o = k === 'sin_fecha' ? { n: r.sinFecha || 0 } : ((r.opciones && r.opciones.estado) || []).find((x) => x.valor === k);
      const n = o ? o.n : 0;
      const puesta = elegidas.has(k);
      const b = boton('estado', createElement('button', `mant-cifra mant-cifra--${k}` + (n ? '' : ' mant-cifra--cero') + (elegidas.size && !puesta ? ' mant-cifra--apagada' : ''), texto(n)), () => soloEstado(k));
      b.dataset.estado = k;
      b.setAttribute('aria-pressed', String(puesta));
      caja.appendChild(b);
    };
    cifra('vencida', (n) => (n ? (n === 1 ? FILTROS.unaVencida : poner(FILTROS.variasVencidas, { n })) : FILTROS.ningunaVencida));
    cifra('a_punto', (n) => poner(FILTROS.cuantasAPunto, { n }));
    cifra('mas_adelante', (n) => poner(FILTROS.cuantasMasAdelante, { n }));
    if (r.sinFecha || elegidas.has('sin_fecha')) cifra('sin_fecha', (n) => poner(FILTROS.cuantasSinFecha, { n }));
    return caja;
  }

  function pintarVence(zona) {
    return listaConFiltros(zona, {
      clave: 'vence',
      leer: (que) => apiRequest('/admin/maintenance/revisiones/buscar?' + que),
      ver: (n) => (n === 1 ? FILTROS.verUna : poner(FILTROS.verVarias, { n })),
      cifras: cuentas,
      ordenes: ORDENES,
      nada: FILTROS.nada,
      error: TEXTOS.errorVence,
      vacia: () => vacio(TEXTOS.nadaQueVenza, TEXTOS.nadaQueVenzaAyuda, acciones(botonDeTraer(),
        boton('ir-instalaciones', createElement('button', 'btn btn-primary', TEXTOS.irAInstalaciones), () => irAPestana('instalaciones')))),
      pintarLista(caja, r, pedir) {
        const { t, cuerpo } = tabla([['mant-th-cuando', FILTROS.vence], ['', FILTROS.instalacionYCliente], ['mant-th-poblacion', FILTROS.poblacion],
          ['mant-th-revision', FILTROS.revision], ['mant-th-visita', FILTROS.visita], ['mant-th-accion', FILTROS.accion, true]]);
        /** Con la fecha nueva esta revisión va en otro sitio, o fuera del filtro: se vuelve a pedir y se sigue por donde se iba. */
        const recargar = (fila) => {
          const n = [...cuerpo.children].indexOf(fila);
          pedir().then(() => {
            const filas = zona.querySelectorAll('.mant-tr');
            const sigue = filas[Math.min(n, filas.length - 1)];
            enfocar((sigue || zona).querySelector('.mant-abre, .mant-cifra'));
          });
        };
        const anadir = (de) => cuerpo.append(...de.revisiones.map((x) => filaDeRevision(x, de.hoy, recargar)));
        anadir(r);
        caja.appendChild(t);
        return anadir;
      },
    });
  }

  // ── LA VISITA DE UNA REVISIÓN. Es un trabajo: aquí se crea y se abre; el día y quién va se cambian en el trabajo. ──
  const dos = (n) => String(n).padStart(2, '0');
  /** Con la hora de este aparato, como el resto de citas del panel. */
  function cuandoEsLaVisita(visita) {
    if (!visita.scheduledAt) return VISITA.sinFecha;
    const d = new Date(visita.scheduledAt);
    return poner(VISITA.cuando, { fecha: `${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${d.getFullYear()}`, hora: `${dos(d.getHours())}:${dos(d.getMinutes())}` });
  }

  const diaYHora = (cuando) => { const d = new Date(cuando); return `${dos(d.getDate())}/${dos(d.getMonth() + 1)}, ${dos(d.getHours())}:${dos(d.getMinutes())}`; };
  function botonDeVisita(plan, deQue) {
    const ver = boton('ver-visita', createElement('button', 'mant-accion mant-accion--ver', VISITA.ver), () => window.renderAppView('jobs-detail', { jobId: plan.openVisit.jobId }));
    ver.setAttribute('aria-label', `${VISITA.ver}: ${deQue}`);
    return ver;
  }

  /** La visita que ya hay, con su botón para abrirla; o «Crear visita». Nunca las dos: solo cabe una abierta. */
  function visitaDe(plan, deQue, alCambiar, recargar) {
    const caja = createElement('div', 'mant-visita');
    const pintar = () => {
      caja.replaceChildren();
      if (plan.openVisit) {
        const dice = createElement('p', 'mant-visita__dice');
        dice.append(createElement('span', 'badge badge-green', VISITA.puesta), createElement('span', '', cuandoEsLaVisita(plan.openVisit)));
        caja.append(dice, botonDeVisita(plan, deQue));
        return;
      }
      const hueco = createElement('div', 'mant-visita__alta');
      const hecha = window.revisionDeFuera.boton(deQue, 'mant-accion rfuera-abrir', () => {
        const botones = [...caja.children].filter((x) => x !== hueco);
        botones.forEach((x) => { x.hidden = true; });
        abrirDeFuera(hueco, plan, (nuevo) => { plan.hechasALaVista = true; alCambiar({ ...nuevo, hechasALaVista: true }, 'ya-hecha'); }, recargar,
          () => { hueco.replaceChildren(); botones.forEach((x) => { x.hidden = false; }); hecha.focus(); });
      });
      if (!plan.active) { caja.append(hecha, hueco); return; } // en pausa no se crea visita, pero la que se hizo se apunta
      const crear = boton('crear-visita', createElement('button', 'btn btn-secondary', VISITA.crear), () => {
        crear.hidden = true;
        hecha.hidden = true;
        altaDeVisita(hueco, plan, (visita, yaEstaba) => {
          plan.openVisit = visita;
          pintar();
          window.showToast(yaEstaba ? VISITA.yaTenia : VISITA.creada, yaEstaba ? 'warn' : undefined);
          enfocar(caja.querySelector('button'));
        }, () => { hueco.replaceChildren(); crear.hidden = false; hecha.hidden = false; crear.focus(); });
      });
      crear.setAttribute('aria-label', `${VISITA.crear}: ${deQue}`);
      caja.append(crear, hecha, hueco);
    };
    pintar();
    return caja;
  }

  /** SCRUM-2198ao · apuntar la que se hizo a distancia o en papel (`revisionDeFuera.js`). `alSalir`: antes de ir a la visita. */
  function abrirDeFuera(hueco, plan, alApuntar, recargar, cancelar, alSalir) {
    return window.revisionDeFuera.abrir(hueco, plan, {
      hoy: hoyEnLaEmpresa(), alApuntar, recargar, cancelar, textos: VISITA,
      verVisita: (jobId) => boton('ver-visita', createElement('button', 'mant-accion mant-accion--ver', VISITA.ver), () => {
        if (alSalir) alSalir();
        window.renderAppView('jobs-detail', { jobId });
      }),
    });
  }

  const FALLOS_DE_VISITA = { plan_paused: 'pausada', invalid_assignee: 'noPuedeIr', not_found: 'yaNoEsta', installation_not_found: 'yaNoEsta' };
  function altaDeVisita(hueco, plan, alCrear, cancelar) {
    const pedirEquipo = () => apiRequest('/admin/team').then((gente) => gente.filter((m) => m.status !== 'suspended')); // a ésos el servidor no los acepta
    // Sin leer el equipo no se ofrece el alta: sin nadie marcado significa «voy yo», y no se sabría si es verdad.
    return cargar(hueco, pedirEquipo, (miembros) => {
      const grupo = createElement('div', 'mant-ancho');
      grupo.setAttribute('role', 'group');
      const titulo = createElement('div', 'job-asignados-titulo', VISITA.quienVa);
      titulo.id = `mant-quien-${plan.id}`;
      grupo.setAttribute('aria-labelledby', titulo.id);
      let selector = null;
      let gente = [];
      const ponerEquipo = (nueva) => {
        gente = nueva;
        selector = window.construirSelectorAsignados(document, { miembros: gente, puedeEditar: true, sinTitulo: true });
        const hayAQuien = selector.casillas.length > 0;
        grupo.replaceChildren(titulo);
        if (hayAQuien) grupo.appendChild(selector.elemento);
        grupo.appendChild(createElement('p', 'mant-ayuda', hayAQuien ? VISITA.siNadie : VISITA.soloTu));
      };
      ponerEquipo(miembros);
      const { form, controles, aviso } = formulario({
        id: 'visita-' + plan.id,
        rotuloDeGuardar: VISITA.crear,
        campos: [{ clave: 'cuando', rotulo: 'Fecha y hora', tipo: 'datetime-local', valor: window.propuestaDeAgenda(new Date()) }],
        cancelar,
        guardar(v, fallo) {
          const cuando = new Date(v.cuando);
          if (!v.cuando || Number.isNaN(cuando.getTime())) return fallo('Elige fecha y hora primero.', 'cuando');
          return apiRequest(`/admin/maintenance/planes/${plan.id}/visitas`, {
            method: 'POST',
            body: JSON.stringify({ scheduledAt: cuando.toISOString(), ...window.cuerpoDeAsignacion(selector.idsMarcados()) }),
          }).then((visita) => alCrear({ ...visita, tecnicos: gente.filter((m) => selector.idsMarcados().includes(m.id)) }, false), (err) => {
            const codigo = err && err.data && err.data.error;
            if (codigo === 'visit_already_open' && err.data.details) return alCrear(err.data.details, true);
            if (FALLOS_DE_VISITA[codigo]) err.textoAprobado = VISITA[FALLOS_DE_VISITA[codigo]]; // lo lee `mensajeParaPersona`
            // Alguien ha dejado de estar en el equipo: se vuelve a leer para que la lista sea la de ahora.
            if (codigo === 'invalid_assignee') return pedirEquipo().then(ponerEquipo).catch(() => {}).then(() => { throw err; });
            throw err;
          });
        },
      });
      form.insertBefore(grupo, aviso);
      form.insertBefore(createElement('p', 'mant-ayuda mant-ancho mant-sin-avisos', VISITA.sinAvisos), aviso);
      hueco.appendChild(form);
      controles.cuando.focus();
    }, VISITA.errorEquipo);
  }

  // ── 2 · INSTALACIONES ────────────────────────────────────────────────────────────────────────────────────────────
  const nombreDeCliente = (c) => c.name || '#' + (c.numero != null ? c.numero : c.id);
  const pedirClientes = () => apiRequest('/admin/customers').then((r) => (Array.isArray(r) ? r : (r && r.items) || [])
    .sort((a, b) => nombreDeCliente(a).localeCompare(nombreDeCliente(b), 'es')));
  function opciones(select, primera, filas) {
    const valor = select.value;
    select.replaceChildren();
    [['', primera]].concat(filas).forEach(([v, texto]) => {
      const o = document.createElement('option');
      o.value = String(v);
      o.textContent = texto;
      select.appendChild(o);
    });
    select.value = filas.some(([v]) => String(v) === valor) ? valor : '';
  }

  function pintarInstalaciones(zona) {
    const hueco = createElement('div', '');
    const lista = createElement('div', '');
    const nueva = boton('nueva-instalacion', createElement('button', 'btn btn-primary', TEXTOS.nuevaInstalacion), () => {
      lista.hidden = true; // un alta con sus campos y, encima, unos filtros con los mismos nombres: se confundirían
      hueco.replaceChildren(formularioDeInstalacion(null, (ficha) => abrirInstalacion(ficha.id), () => {
        hueco.replaceChildren();
        lista.hidden = false;
        nueva.focus();
      }));
    });
    const arriba = acciones(botonDeTraer(), nueva);
    zona.append(hueco, lista);
    return listaConFiltros(lista, {
      clave: 'instalaciones',
      leer: (que) => apiRequest('/admin/maintenance/instalaciones?' + que),
      ver: (n) => (n === 1 ? FILTROS.verUnaInstalacion : poner(FILTROS.verInstalaciones, { n })),
      cifras(r) {
        const cuantas = createElement('div', 'mant-cuentas');
        cuantas.appendChild(createElement('span', 'mant-cuentas__total', r.total === 1 ? FILTROS.unaInstalacion : poner(FILTROS.variasInstalaciones, { n: r.total })));
        return cuantas;
      },
      nada: FILTROS.nadaInstalaciones,
      error: TEXTOS.errorInstalaciones,
      accion: arriba,
      vacia: () => vacio(TEXTOS.sinInstalaciones, TEXTOS.sinInstalacionesAyuda, arriba),
      pintarLista(caja, r) {
        const { t, cuerpo } = tabla([['', FILTROS.instalacionYCliente], ['mant-th-poblacion', FILTROS.poblacion], ['', TEXTOS.ubicacion],
          ['mant-th-tipo', TEXTOS.tipo], ['mant-th-aparatos', FILTROS.aparatos]]);
        t.classList.add('mant-tabla--instalaciones');
        const anadir = (de) => cuerpo.append(...de.instalaciones.map(filaDeInstalacion));
        anadir(r);
        caja.appendChild(t);
        return anadir;
      },
    });
  }

  function filaDeInstalacion(i) {
    const fila = createElement('tr', 'mant-tr');
    fila.dataset.instalacion = String(i.id);
    fila.append(
      celda('mant-td-quien', boton('abrir', createElement('button', 'mant-abre', i.name), () => abrirInstalacion(i.id)), clienteYPoblacion(i.customerName, i.city)),
      celda('mant-td-poblacion', i.city || ''),
      celda('mant-td-donde', [i.site && i.site.name, i.location].filter(Boolean).join(' · ')),
      celda('mant-td-tipo', i.type || ''),
      celda('mant-td-aparatos', createElement('span', 'mant-solo-mesa', String(i.elementCount)),
        createElement('span', 'mant-solo-movil', i.elementCount === 1 ? TEXTOS.unAparato : poner(TEXTOS.variosAparatos, { n: i.elementCount }))),
    );
    return fila;
  }

  /** Marca, modelo, serie y fechas: los campos de «Equipos», con sus rótulos firmados. */
  const camposDeEquipo = (e) => ['brand', 'modelName', 'serialNumber', 'installedOn', 'warrantyUntil'].map((clave) => ({
    clave, rotulo: equipos().CAMPOS[clave], valor: e[clave], extra: true, tipo: /On$|Until$/.test(clave) ? 'date' : 'text',
  }));

  /** Alta (`ficha` nula) o edición. El cliente se elige una vez: luego no se cambia. */
  function formularioDeInstalacion(ficha, alGuardar, cancelar) {
    const f = ficha || {};
    const sitio = document.createElement('select');
    opciones(sitio, TEXTOS.sinSitio, []);
    let sitiosLeidos = false; // sin leerlos no se manda el sitio: mandarlo vacío borraría el que tiene
    let cliente = null;
    const cajaDelSitio = () => sitio.parentNode;
    let pedidos = 0;
    const cargarSitios = (customerId, elegido) => {
      const mio = ++pedidos;
      sitiosLeidos = false;
      cajaDelSitio().hidden = true;
      if (!customerId) return;
      apiRequest(`/admin/customers/${customerId}/sites`).then((r) => {
        if (mio !== pedidos) return;
        sitiosLeidos = true;
        const sitios = (r && r.sitios) || [];
        opciones(sitio, TEXTOS.sinSitio, sitios.map((s) => [s.id, s.name]));
        sitio.value = elegido ? String(elegido) : '';
        cajaDelSitio().hidden = !sitios.length;
      }, (err) => {
        if (mio === pedidos && !(err && err.handled)) window.showToast(window.sitiosGuardados.TEXTOS.errorCarga, 'warn');
      });
    };
    const campos = [
      { clave: 'name', rotulo: TEXTOS.nombre, valor: f.name, ejemplo: TEXTOS.ejemploInstalacion },
      { clave: 'type', rotulo: TEXTOS.tipo, valor: f.type || TEXTOS.tipoDeInstalacion },
      { clave: 'customerSiteId', rotulo: TEXTOS.sitio, control: sitio },
      { clave: 'location', rotulo: TEXTOS.ubicacion, valor: f.location, ejemplo: TEXTOS.ejemploUbicacion },
      { clave: 'contractRef', rotulo: TEXTOS.contrato, valor: f.contractRef, extra: true },
      ...camposDeEquipo(f),
    ];
    const { form, controles } = formulario({
      id: 'instalacion', campos, cancelar,
      guardar(v, fallo) {
        if (cliente && !cliente.valor()) { cliente.fallo(); return fallo('Elige un cliente.'); }
        if (!v.name || !v.type) return fallo(TEXTOS.faltaNombre, v.name ? 'type' : 'name');
        const { customerSiteId, ...cuerpo } = v;
        if (sitiosLeidos) cuerpo.customerSiteId = customerSiteId ? Number(customerSiteId) : null;
        const peticion = ficha
          ? apiRequest(`/admin/maintenance/instalaciones/${ficha.id}`, { method: 'PUT', body: JSON.stringify(cuerpo) })
          : apiRequest('/admin/maintenance/instalaciones', { method: 'POST', body: JSON.stringify({ ...cuerpo, customerId: cliente.valor() }) });
        return peticion.then(alGuardar);
      },
    });
    if (ficha) {
      cargarSitios(ficha.customerId, ficha.customerSiteId);
      setTimeout(() => controles.name.focus(), 0);
    } else {
      cliente = selectorDeCliente((id) => cargarSitios(id));
      form.insertBefore(cliente.nodo, form.firstChild);
      cajaDelSitio().hidden = true;
      setTimeout(() => cliente.enfocar(), 0);
    }
    return form;
  }

  /** El desplegable de siempre con su buscador encima y «+ Nuevo cliente»: las piezas de «Trabajo nuevo», con sus textos. */
  function selectorDeCliente(alElegir) {
    const ALTA = '__alta__';
    const nodo = createElement('div', 'field mant-cliente');
    const rotulo = createElement('label', '', TEXTOS.deQueCliente);
    rotulo.htmlFor = 'mant-cliente';
    const buscar = document.createElement('input');
    buscar.type = 'search';
    buscar.autocomplete = 'off';
    buscar.hidden = true;
    buscar.placeholder = window.buscadorDeClientes.TEXTOS.placeholder;
    buscar.setAttribute('aria-label', TEXTOS.buscarCliente);
    const select = document.createElement('select');
    select.id = 'mant-cliente';
    const nota = createElement('p', 'sitios-cliente__error');
    nota.setAttribute('role', 'alert');
    nota.hidden = true;
    nodo.append(rotulo, buscar, select, nota);

    let lista = [];
    let elegido = '';
    const pintar = () => {
      const quedan = window.buscadorDeClientes.filtrar(lista, buscar.value, elegido);
      opciones(select, 'Selecciona un cliente…', [[ALTA, '+ Nuevo cliente']].concat(quedan.map((c) => [c.id, nombreDeCliente(c)])));
      select.value = elegido;
    };
    pintar();
    buscar.addEventListener('input', pintar);
    select.addEventListener('change', () => {
      if (select.value !== ALTA) { elegido = select.value; alElegir(elegido); return; }
      select.value = elegido; // «+ Nuevo cliente» es una acción, no un cliente
      window.altaClienteModal.abrirNuevo({
        alGuardar(c) {
          if (!c || !c.id) return;
          lista.unshift(c);
          buscar.value = '';
          elegido = String(c.id);
          pintar();
          alElegir(elegido);
        },
      });
    });
    pedirClientes().then((clientes) => {
      lista = clientes.concat(lista);
      buscar.hidden = lista.length < 8;
      pintar();
    }, (err) => {
      if (err && err.handled) return;
      nota.textContent = 'No se han podido cargar tus clientes.';
      nota.hidden = false;
    });
    return {
      nodo,
      valor: () => Number(elegido) || null,
      fallo: () => window.uiMarkFieldError(select, nodo),
      enfocar: () => select.focus(),
    };
  }

  // ── LA FICHA DE UNA INSTALACIÓN ──────────────────────────────────────────────────────────────────────────────────
  function abrirInstalacion(id) {
    if (!puedoIrme()) return;
    apuntarEnHistorial({ instalacion: id });
    pintarFicha(id);
  }
  function volverALaLista(id) {
    apuntarEnHistorial(null);
    pintarPestanas().then(() => {
      const fila = raiz.querySelector(`[data-instalacion="${id}"] .mant-abre`);
      enfocar(fila || raiz.querySelector('[role="tab"]'));
    });
  }

  function pintarFicha(id) {
    raiz.replaceChildren();
    raiz.appendChild(boton('volver', createElement('button', 'btn btn-ghost mant-volver', TEXTOS.volver), () => { if (puedoIrme()) volverALaLista(id); }));
    const zona = createElement('div', '');
    raiz.appendChild(zona);
    if (window.scrollTo) window.scrollTo(0, 0);
    let cuota = null; // se pide a la vez que la ficha, para no esperar dos veces
    return cargar(zona, () => {
      cuota = apiRequest(`/admin/maintenance/instalaciones/${id}/cuota`);
      cuota.catch(() => {}); // si falla lo dice su bloque
      return apiRequest(`/admin/maintenance/instalaciones/${id}`);
    }, (ficha) => {
      pintarCabecera(zona, ficha);
      pintarPlanes(zona, ficha);
      if (!ficha.parentId) pintarCuota(zona, id, cuota); // un detector no tiene: se cobra la alarma entera
      pintarAparatos(zona, ficha);
      enfocar(zona.querySelector('h2'));
    }, TEXTOS.errorFicha);
  }

  function pintarCabecera(zona, ficha) {
    const caja = createElement('section', 'customers-card mant-bloque');
    const pintar = (f) => {
      caja.replaceChildren();
      const E = equipos();
      caja.appendChild(createElement('h2', 'mant-ficha-titulo', f.name));
      caja.appendChild(createElement('p', 'mant-fila__donde', dondeEs(f)));
      const direccion = f.site && [f.site.address, f.site.city].filter(Boolean).join(', ');
      if (direccion) caja.appendChild(createElement('p', 'mant-fila__donde', direccion));
      const datos = [
        [TEXTOS.tipo, f.type], [TEXTOS.contrato, f.contractRef], [TEXTOS.referencia, f.externalRef],
        [E.CAMPOS.brand, f.brand], [E.CAMPOS.modelName, f.modelName], [E.CAMPOS.serialNumber, f.serialNumber],
        [E.CAMPOS.installedOn, enDia(f.installedOn)], [E.CAMPOS.warrantyUntil, enDia(f.warrantyUntil)],
      ].filter(([, v]) => v);
      const dl = createElement('dl', 'mant-datos');
      datos.forEach(([k, v]) => {
        const par = createElement('div', '');
        par.append(createElement('dt', '', k), createElement('dd', '', v));
        dl.appendChild(par);
      });
      caja.appendChild(dl);
      const editar = boton('editar-instalacion', createElement('button', 'btn btn-secondary', TEXTOS.editarInstalacion), () => {
        caja.replaceChildren(formularioDeInstalacion(f, (nueva) => {
          pintar(nueva);
          window.showToast(TEXTOS.guardado);
          enfocar(caja.querySelector('[data-mant="editar-instalacion"]'));
        }, () => { pintar(f); enfocar(caja.querySelector('[data-mant="editar-instalacion"]')); }));
      });
      caja.appendChild(editar);
    };
    pintar(ficha);
    zona.appendChild(caja);
  }

  const cadaCuanto = (n) => (n === 1 ? TEXTOS.cadaMes : poner(TEXTOS.cadaMeses, { n }));
  const maximo = (n) => (n === 1 ? TEXTOS.maximoMes : poner(TEXTOS.maximoMeses, { n }));
  const plazos = (p) => cadaCuanto(p.intervalMonths) + (p.maxIntervalMonths ? ', ' + maximo(p.maxIntervalMonths) : '');

  function pintarPlanes(zona, ficha) {
    const caja = createElement('section', 'customers-card mant-bloque');
    zona.appendChild(caja);
    // Solo este bloque: en el de la cuota puede haber algo a medio escribir.
    const recargar = () => apiRequest(`/admin/maintenance/instalaciones/${ficha.id}`).then((f) => { ficha.plans = f.plans; pintar(); },
      (err) => { if (!(err && err.handled)) window.showToast(window.mensajeParaPersona(err, equipos().generico), 'error'); });
    const pintar = () => {
      caja.replaceChildren();
      caja.appendChild(createElement('h3', 'mant-titulo', TEXTOS.revisiones));
      if (!ficha.plans.length) caja.appendChild(createElement('p', 'mant-ayuda', TEXTOS.sinRevisiones));
      const lista = createElement('ul', 'sitios-cliente__lista');
      ficha.plans.forEach((p) => lista.appendChild(filaDePlan(p, (nuevo, accion) => {
        ficha.plans = ficha.plans.map((x) => (x.id === nuevo.id ? { ...x, ...nuevo } : x)); // al guardar no vuelve la visita: se conserva
        pintar();
        enfocar(caja.querySelector(`[data-plan="${nuevo.id}"] [data-mant="${accion}"]`));
      }, recargar)));
      if (ficha.plans.length) caja.appendChild(lista);
      const hueco = createElement('div', '');
      const anadir = boton('anadir-revision', createElement('button', ficha.plans.length ? 'btn btn-secondary' : 'btn btn-primary', TEXTOS.anadirRevision), () => {
        anadir.hidden = true;
        cargarListasQueFaltan(hueco, ficha, (nuevo) => {
          ficha.plans = ficha.plans.filter((x) => x.id !== nuevo.id).concat(nuevo);
          pintar();
          window.showToast(TEXTOS.guardado);
          enfocar(caja.querySelector(`[data-plan="${nuevo.id}"] [data-mant="cambiar-fecha"]`));
        }, () => { hueco.replaceChildren(); anadir.hidden = false; anadir.focus(); });
      });
      caja.append(anadir, hueco);
    };
    pintar();
  }

  function filaDePlan(p, alCambiar, recargar) {
    const li = createElement('li', 'sitios-cliente__fila');
    li.dataset.plan = String(p.id);
    const titulo = createElement('div', 'sitios-cliente__nombre mant-plan-titulo', p.title);
    if (!p.active) titulo.appendChild(createElement('span', 'badge badge-slate', TEXTOS.enPausa));
    li.appendChild(titulo);
    const hoy = hoyEnLaEmpresa();
    li.appendChild(createElement('div', 'mant-plan-fecha' + (p.active && p.nextDueOn < hoy ? ' mant-fila__fecha--vencida' : ''), p.active ? cuandoVence(p, hoy) : TEXTOS.enPausaAyuda));
    li.appendChild(createElement('div', 'sitios-cliente__contacto', plazos(p) + '.'));
    if (p.lastDoneOn) li.appendChild(createElement('div', 'sitios-cliente__contacto', poner(TEXTOS.ultimaHecha, { fecha: enDia(p.lastDoneOn) })));
    const tope = p.active ? avisoDelTope(p, hoy) : '';
    if (tope) li.appendChild(createElement('div', 'mant-tope', tope));

    const guardar = (cuerpo) => apiRequest(`/admin/maintenance/planes/${p.id}`, { method: 'PUT', body: JSON.stringify(cuerpo) });
    const acciones = createElement('div', 'sitios-cliente__acciones');
    const hueco = createElement('div', '');
    const cambiar = boton('cambiar-fecha', createElement('button', 'btn btn-secondary', TEXTOS.cambiarFecha), () => {
      acciones.hidden = true;
      const { form, controles } = formulario({
        id: 'plan-' + p.id,
        campos: [{ clave: 'nextDueOn', rotulo: TEXTOS.proximaVez, tipo: 'date', valor: p.nextDueOn }],
        cancelar: () => { hueco.replaceChildren(); acciones.hidden = false; cambiar.focus(); },
        guardar: (v, fallo) => (v.nextDueOn
          ? guardar({ nextDueOn: v.nextDueOn }).then((nuevo) => alCambiar(nuevo, 'cambiar-fecha'))
          : fallo(TEXTOS.faltaProxima, 'nextDueOn')),
      });
      hueco.replaceChildren(form);
      controles.nextDueOn.focus();
    });
    const pausa = p.active ? 'pausar' : 'reanudar';
    const alternar = boton(pausa, createElement('button', 'btn btn-ghost', TEXTOS[pausa]), () => {
      window.congelarMientrasGuarda(acciones, () => guardar({ active: !p.active }))
        .then((nuevo) => alCambiar(nuevo, p.active ? 'reanudar' : 'pausar'))
        .catch((err) => { if (!(err && err.handled)) window.showToast(fraseDelFallo(err), 'error'); });
    });
    acciones.append(cambiar, alternar);
    li.append(visitaDe(p, p.title, alCambiar, recargar), acciones, hueco, window.revisionDeFuera.hechas(p, {
      alDeshacer: (nuevo) => alCambiar(nuevo, 'ya-hecha'), recargar,
      verTrabajo: (jobId) => window.renderAppView('jobs-detail', { jobId }),
    }));
    return li;
  }

  /**
   * Las listas que esta instalación aún no tiene. Las de serie sin copiar también se ofrecen: al guardar se hace la copia
   * de la empresa, que es de la que cuelga el plan, sin mandar a nadie a otra pestaña a hacerla antes.
   */
  function cargarListasQueFaltan(hueco, ficha, alGuardar, cancelar) {
    return cargar(hueco, () => apiRequest('/admin/maintenance/listas'), ({ deSerie, listas }) => {
      const usadas = new Set(ficha.plans.map((p) => p.checklistId));
      const sinCopiar = deSerie.filter((s) => !listas.some((l) => l.standardRef === s.standardRef));
      const libres = listas.filter((l) => !usadas.has(l.id)).map((l) => ({ valor: 'mia:' + l.id, lista: l }))
        .concat(sinCopiar.map((s) => ({ valor: 'serie:' + s.clave, lista: s, copiar: s.clave })));
      if (!libres.length) {
        hueco.appendChild(createElement('p', 'mant-ayuda', TEXTOS.todasPuestas));
        return;
      }
      const cual = document.createElement('select');
      libres.forEach(({ valor, lista }) => {
        const o = document.createElement('option');
        o.value = valor;
        o.textContent = `${lista.name} (${cadaCuanto(lista.intervalMonths).toLowerCase()})`;
        cual.appendChild(o);
      });
      cual.value = libres[0].valor;
      const { form } = formulario({
        id: 'revision',
        campos: [
          { clave: 'cual', rotulo: TEXTOS.queRevision, control: cual },
          { clave: 'lastDoneOn', rotulo: TEXTOS.ultimaVez, tipo: 'date' },
          { clave: 'nextDueOn', rotulo: TEXTOS.proximaVez, tipo: 'date', ayuda: TEXTOS.proximaAyuda },
        ],
        cancelar,
        guardar(v, fallo) {
          if (!v.lastDoneOn && !v.nextDueOn) return fallo(TEXTOS.faltaFecha, 'lastDoneOn');
          const { lista, copiar } = libres.find((l) => l.valor === v.cual);
          const suLista = !copiar ? Promise.resolve(lista.id)
            : apiRequest('/admin/maintenance/listas', { method: 'POST', body: JSON.stringify({ clave: copiar }) }).then((l) => l.id);
          return suLista.then((checklistId) => apiRequest('/admin/maintenance/planes', {
            method: 'POST',
            body: JSON.stringify({
              equipmentId: ficha.id, checklistId,
              lastDoneOn: v.lastDoneOn || undefined, nextDueOn: v.nextDueOn || undefined,
            }),
          })).then(alGuardar);
        },
      });
      hueco.appendChild(form);
      cual.focus();
    }, TEXTOS.errorListas);
  }

  // ── SCRUM-2198ak · LA CUOTA DE LA INSTALACIÓN. Se pide aparte de la ficha y con su propia carga: si falla, lo demás se ve
  //    igual. Solo se apunta: aquí no se factura nada. ─────────────────────────────────────────────────────────────────────
  const CONCEPTOS_MAX = 50; // los topes de `cuotaSchema`
  const SIN_IVA_MAX = 7500000;
  const FRASE_DE_LA_CUOTA = {
    falta_concepto: CUOTA.faltaConcepto, cantidad: CUOTA.malaCantidad, precio: CUOTA.malPrecio, iva: CUOTA.malIva, conceptos: CUOTA.sinConceptos,
    demasiados_conceptos: CUOTA.demasiados, cada_cuanto: CUOTA.faltaCada, desde: CUOTA.malDia, cuando: CUOTA.faltaCuando, hasta: CUOTA.malDia,
    hasta_antes: CUOTA.hastaAntes, total_alto: CUOTA.totalAlto,
  };
  const CUANDO_SE_FACTURA = [['al_empezar', CUOTA.alEmpezar], ['al_acabar', CUOTA.alAcabar], ['tras_revision', CUOTA.trasRevision]];
  const BATERIA = [['si', CUOTA.bateriaDentro], ['no', CUOTA.bateriaAparte]];
  const deBateria = (v) => (v === null ? '' : v ? 'si' : 'no');
  const rotuloDe = (pares, valor) => (pares.find(([v]) => v === valor) || [])[1];

  /** «1.234,5» · «1234,5» · «1234.5» → número; `NaN` si no se entiende. Un punto con tres cifras detrás separa miles. */
  function leerNumero(texto) {
    const t = String(texto).replace(/[\s€]/g, '');
    if (/^[1-9]\d{0,2}(\.\d{3})+(,\d*)?$/.test(t)) return Number(t.replace(/\./g, '').replace(',', '.'));
    return /^(\d+[.,]?\d*|[.,]\d+)$/.test(t) ? Number(t.replace(',', '.')) : NaN;
  }
  /** Con coma y miles, y con todos los decimales que tenga (hasta los 4 que se guardan): lo que se lee es lo que se cobra. */
  function escribirNumero(n, minimo) {
    const [entero, cola] = n.toFixed(4).split('.');
    const decimales = cola.replace(/0+$/, '').padEnd(minimo, '0');
    return window.fmtNumeroEs(Number(entero)) + (decimales ? ',' + decimales : '');
  }
  const cabeEn = (n, decimales) => Number(n.toFixed(decimales)) === n;
  const aCentimos = (n) => Math.round(n * 100) / 100;
  /** La cuenta de `calcVatBreakdown`, que es la que hará la factura: se suma por tipo de IVA y se redondea cada tipo. */
  function cuentaDeLaCuota(lineas) {
    const tipos = new Map();
    lineas.forEach(({ qty, price, tax }) => {
      const t = tipos.get(tax) || { tax, base: 0, cuota: 0 };
      t.base += qty * price;
      t.cuota += qty * price * tax;
      tipos.set(tax, t);
    });
    const ivas = [...tipos.values()].map((t) => ({ tax: t.tax, base: aCentimos(t.base), cuota: aCentimos(t.cuota) })).sort((a, b) => b.tax - a.tax);
    const base = aCentimos(ivas.reduce((s, t) => s + t.base, 0));
    return { ivas, base, total: aCentimos(base + ivas.reduce((s, t) => s + t.cuota, 0)) };
  }
  function resumenDeLaCuota(lineas, meses) {
    const { ivas, base, total } = cuentaDeLaCuota(lineas);
    const dl = createElement('dl', 'cuota-suma');
    const renglon = (rotulo, importe, clase) => {
      const par = createElement('div', clase || '');
      par.append(createElement('dt', '', rotulo), createElement('dd', '', window.fmtMoneyEs(importe)));
      dl.appendChild(par);
    };
    renglon(CUOTA.sinIva, base);
    ivas.forEach((t) => renglon(poner(CUOTA.ivaDe, { iva: window.fmtTipoIvaEs(t.tax) }), t.cuota));
    renglon(!meses ? CUOTA.total : meses === 1 ? CUOTA.totalMes : poner(CUOTA.totalMeses, { n: meses }), total, 'cuota-suma__total');
    return dl;
  }
  /** No hubo respuesta: puede que se haya guardado y puede que no. */
  const sinSaberse = (err) => Boolean(err && (err.incierto || err.sinRed));
  /** El contenido de una cuota, para saber si dos son la misma. */
  const huellaDeCuota = (c) => JSON.stringify([
    c.lines.map((l) => [l.concept, l.qty, l.price, l.tax]), c.intervalMonths, c.firstPeriodStart, c.billWhen, c.batteryIncluded, c.endsOn,
  ]);

  function pintarCuota(zona, id, pedida) {
    const caja = createElement('section', 'customers-card mant-bloque cuota');
    zona.appendChild(caja);
    const titulo = () => createElement('h3', 'mant-titulo', CUOTA.titulo);

    /** `accion`: el botón al que vuelve el foco. */
    const traer = (accion, yaPedida) => {
      const hueco = createElement('div', '');
      caja.replaceChildren(titulo(), hueco);
      window.uiSkeletonCards(hueco, 1);
      caja.setAttribute('aria-busy', 'true');
      return (yaPedida || apiRequest(`/admin/maintenance/instalaciones/${id}/cuota`)).then(({ fee }) => ver(fee, accion), (err) => {
        if (!(err && err.handled)) window.uiErrorState(hueco, CUOTA.errorCargar, () => traer(accion));
      }).finally(() => caja.removeAttribute('aria-busy'));
    };

    const ver = (cuota, accion) => {
      caja.replaceChildren(titulo());
      if (!cuota) {
        caja.append(createElement('p', 'mant-ayuda', CUOTA.vacia), boton('cambiar-cuota', createElement('button', 'btn btn-secondary', CUOTA.anadir), () => editar(null)));
      } else {
        const lista = createElement('ul', 'cuota-lineas');
        cuota.lines.forEach((l) => {
          const li = createElement('li', 'cuota-linea');
          const dice = createElement('div', 'cuota-linea__dice');
          dice.append(createElement('span', 'cuota-linea__concepto', l.concept), createElement('span', 'cuota-linea__detalle', poner(CUOTA.porUnidad, {
            cantidad: escribirNumero(l.qty, 0), precio: window.fmtMoneyEsSinRedondear(l.price, 'EUR', 4), iva: window.fmtTipoIvaEs(l.tax),
          })));
          li.append(dice, createElement('span', 'cuota-linea__importe', window.fmtMoneyEs(aCentimos(l.qty * l.price))));
          lista.appendChild(li);
        });
        const datos = createElement('dl', 'mant-datos cuota-datos');
        [
          [CUOTA.cadaCuanto, cadaCuanto(cuota.intervalMonths)], [CUOTA.cuando, rotuloDe(CUANDO_SE_FACTURA, cuota.billWhen)],
          [CUOTA.desde, enDia(cuota.firstPeriodStart)], [CUOTA.hastaCuando, enDia(cuota.endsOn)],
          [CUOTA.bateria, rotuloDe(BATERIA, deBateria(cuota.batteryIncluded))],
        ].filter(([, v]) => v).forEach(([k, v]) => {
          const par = createElement('div', '');
          par.append(createElement('dt', '', k), createElement('dd', '', v));
          datos.appendChild(par);
        });
        caja.append(lista, resumenDeLaCuota(cuota.lines, cuota.intervalMonths), datos);
        if (!cuota.firstPeriodStart) caja.appendChild(createElement('p', 'mant-tope', CUOTA.faltaDesde));
        caja.appendChild(acciones(
          boton('quitar-cuota', createElement('button', 'btn btn-ghost', CUOTA.quitarla), () => quitar(cuota)),
          boton('cambiar-cuota', createElement('button', 'btn btn-secondary', CUOTA.cambiar), () => editar(cuota)),
        ));
      }
      if (accion) enfocar(caja.querySelector(`[data-mant="${accion}"]`));
    };

    let quitando = false;
    const quitar = (cuota) => {
      if (quitando || !window.confirm(CUOTA.seguroQuitar)) return;
      quitando = true;
      window.congelarMientrasGuarda(caja, () => apiRequest(`/admin/maintenance/instalaciones/${id}/cuota?updatedAt=${encodeURIComponent(cuota.updatedAt)}`, { method: 'DELETE' })).then(() => {
        ver(null, 'cambiar-cuota');
        window.showToast(CUOTA.quitada);
      }, (err) => {
        if (err && err.handled) return;
        if (sinSaberse(err)) { avisarQueNoSeSabe(); traer('cambiar-cuota'); return; }
        if (err && err.code === 'version_conflict') { window.showToast(CUOTA.cambiadaAntesDeQuitar, 'warn'); traer('cambiar-cuota'); return; }
        window.showToast(err && err.code === 'fee_has_periods' ? CUOTA.conPeriodos : fraseDelFallo(err), 'error');
      }).finally(() => { quitando = false; });
    };

    const editar = (cuota) => {
      const { form, empezar } = formularioDeCuota({
        cuota,
        guardar: (cuerpo) => apiRequest(`/admin/maintenance/instalaciones/${id}/cuota`, {
          method: 'PUT',
          body: JSON.stringify({
            lines: cuerpo.lines, intervalMonths: cuerpo.intervalMonths, firstPeriodStart: cuerpo.firstPeriodStart, billWhen: cuerpo.billWhen,
            batteryIncluded: cuerpo.batteryIncluded, endsOn: cuerpo.endsOn, updatedAt: cuerpo.updatedAt,
          }),
        }),
        alGuardar: (nueva) => { ver(nueva, 'cambiar-cuota'); window.showToast(TEXTOS.guardado); },
        cancelar: () => ver(cuota, 'cambiar-cuota'),
        volverATraer: () => traer('cambiar-cuota'),
      });
      caja.replaceChildren(titulo(), form);
      empezar();
    };
    return traer('', pedida);
  }

  let camposDeCuota = 0; // cada campo, con su id
  /** Un campo con el nombre dentro, como los de los filtros. */
  function campoDeCuota(clave, rotulo, control, clase) {
    const caja = createElement('div', 'filtro cuota-campo' + (control.tagName === 'SELECT' ? '' : ' cuota-campo--escrito') + (clase ? ' ' + clase : ''));
    const nombre = createElement('label', 'filtro__rotulo', rotulo);
    control.id = nombre.htmlFor = `cuota-${clave}-${++camposDeCuota}`;
    control.name = clave;
    control.className = 'filtro__campo';
    caja.append(nombre, control);
    return caja;
  }
  function entrada(tipo, valor, atributos) {
    const input = document.createElement('input');
    input.type = tipo;
    Object.assign(input, atributos);
    input.value = valor;
    return input;
  }
  /** Las opciones del desplegable. La primera va vacía, y dice que hay que elegir o que no se ha dicho. */
  function desplegable(primera, pares, valor) {
    const select = document.createElement('select');
    [['', primera], ...pares].forEach(([v, texto]) => { const o = document.createElement('option'); o.value = v; o.textContent = texto; select.appendChild(o); });
    select.value = valor;
    return select;
  }

  function formularioDeCuota({ cuota, guardar, alGuardar, cancelar, volverATraer }) {
    let version = cuota ? cuota.updatedAt : null;
    const dudosas = new Set(); // lo que se mandó sin saber si llegó
    let tocada = false;
    const pendiente = Object.assign(() => tocada, { pregunta: CUOTA.salirSinGuardar });
    hayCambios = pendiente;
    const soltar = () => { if (hayCambios === pendiente) hayCambios = () => false; };

    const filas = createElement('div', 'cuota-filas');
    const suma = createElement('div', 'cuota-pie');
    const todas = () => [...filas.children];

    /** Lo escrito en una fila, y qué le falta: `[control, frase]`. */
    const leerFila = ({ concepto, cantidad, precio, iva }) => {
      const linea = { concept: concepto.value.trim(), qty: leerNumero(cantidad.value), price: leerNumero(precio.value), tax: Math.round(Number(iva.value) * 100) / 10000 };
      const mal = !linea.concept ? [concepto, CUOTA.faltaConcepto]
        : !(linea.qty > 0 && cabeEn(linea.qty, 2)) ? [cantidad, CUOTA.malaCantidad]
          : !(linea.price >= 0 && cabeEn(linea.price, 4)) ? [precio, CUOTA.malPrecio] : null;
      return { linea, mal };
    };
    const refrescar = () => {
      const lineas = [];
      todas().forEach((fila, i, { length }) => {
        fila.setAttribute('aria-label', poner(CUOTA.conceptoN, { n: i + 1 }));
        fila.quitar.setAttribute('aria-label', poner(CUOTA.quitarConcepto, { n: i + 1 }));
        fila.quitar.hidden = length === 1;
        const { linea } = leerFila(fila.controles);
        const vale = linea.qty > 0 && linea.price >= 0;
        if (vale) lineas.push(linea);
        fila.importe.textContent = vale ? window.fmtMoneyEs(aCentimos(linea.qty * linea.price)) : '—';
      });
      antes.hidden = cuando.value !== 'al_empezar';
      suma.replaceChildren(resumenDeLaCuota(lineas, Number(cada.value)));
    };

    function filaDeConcepto(l) {
      const fila = createElement('div', 'cuota-fila');
      fila.setAttribute('role', 'group');
      const controles = {
        concepto: entrada('text', l ? l.concept : '', { maxLength: 200, placeholder: CUOTA.ejemplo, autocomplete: 'off' }),
        cantidad: entrada('text', l ? escribirNumero(l.qty, 0) : '1', { maxLength: 14, inputMode: 'decimal', autocomplete: 'off' }),
        precio: entrada('text', l ? escribirNumero(l.price, 2) : '', { maxLength: 16, inputMode: 'decimal', placeholder: '0,00', autocomplete: 'off' }),
        iva: window.tiposDeIva.montar(l ? Math.round(l.tax * 10000) / 100 : 21),
      };
      controles.concepto.setAttribute('list', 'cuota-habituales');
      controles.concepto.setAttribute('aria-describedby', 'cuota-sin-fechas');
      const conFormato = (control, minimo) => control.addEventListener('change', () => {
        const n = leerNumero(control.value);
        if (Number.isFinite(n) && cabeEn(n, 4)) control.value = escribirNumero(n, minimo);
      });
      conFormato(controles.cantidad, 0);
      conFormato(controles.precio, 2);
      const importe = createElement('span', 'cuota-fila__cifra', '');
      const caja = createElement('div', 'cuota-fila__importe');
      caja.append(createElement('span', 'cuota-fila__rotulo', CUOTA.importe), importe);
      const quitar = boton('quitar-concepto', createElement('button', 'cuota-fila__quitar', '×'), () => {
        const vecina = fila.nextElementSibling || fila.previousElementSibling;
        fila.remove();
        tocada = true;
        refrescar();
        enfocar(vecina && vecina.controles.concepto);
      });
      fila.append(
        campoDeCuota('concepto', CUOTA.concepto, controles.concepto, 'cuota-campo--concepto'), campoDeCuota('cantidad', CUOTA.cantidad, controles.cantidad, 'cuota-campo--numero'),
        campoDeCuota('precio', CUOTA.precio, controles.precio, 'cuota-campo--numero'), campoDeCuota('iva', CUOTA.iva, controles.iva), caja, quitar,
      );
      return Object.assign(fila, { controles, importe, quitar });
    }

    const veces = [1, 2, 3, 4, 6, 12, 24].concat(cuota ? cuota.intervalMonths : []);
    const cada = desplegable(CUOTA.elige, [...new Set(veces)].sort((a, b) => a - b).map((n) => [String(n), cadaCuanto(n)]), cuota ? String(cuota.intervalMonths) : '12'); // lo normal es una cuota al año
    const cuando = desplegable(CUOTA.elige, CUANDO_SE_FACTURA, cuota ? cuota.billWhen : '');
    const desde = entrada('date', (cuota && cuota.firstPeriodStart) || '');
    const fin = entrada('date', (cuota && cuota.endsOn) || '');
    const bateria = desplegable(CUOTA.sinDecir, BATERIA, cuota ? deBateria(cuota.batteryIncluded) : '');

    const nota = (id, texto) => Object.assign(createElement('p', 'mant-ayuda', texto), { id });
    const sinFechas = nota('cuota-sin-fechas', CUOTA.sinFechas);
    const antes = nota('cuota-una-semana-antes', CUOTA.unaSemanaAntes);
    cuando.setAttribute('aria-describedby', antes.id);
    const habituales = document.createElement('datalist');
    habituales.id = 'cuota-habituales';
    CUOTA.habituales.forEach((c) => { const o = document.createElement('option'); o.value = c; habituales.appendChild(o); });

    const conflicto = createElement('div', 'alert warning mant-conflicto');
    conflicto.setAttribute('role', 'alert');
    conflicto.hidden = true;

    const { form, aviso, pie } = formulario({
      id: 'cuota',
      campos: [],
      cancelar: () => {
        if (!puedoIrme()) return;
        if (dudosas.size) volverATraer(); else cancelar(); // si no se sabe qué quedó guardado, se vuelve a mirar
      },
      guardar() {
        conflicto.hidden = true;
        form.insertBefore(aviso, pie);
        /** El aviso, donde está el fallo: con cincuenta conceptos, abajo del todo no se vería. */
        const mal = (control, frase, fila) => {
          aviso.textContent = frase;
          aviso.hidden = false;
          if (fila) fila.appendChild(aviso);
          window.uiMarkFieldError(control, form);
          return null;
        };
        const lines = [];
        for (const fila of todas()) {
          const { linea, mal: falta } = leerFila(fila.controles);
          if (falta) return mal(falta[0], falta[1], fila);
          lines.push(linea);
        }
        if (cuentaDeLaCuota(lines).base > SIN_IVA_MAX) return mal(todas()[0].controles.precio, CUOTA.totalAlto);
        if (!cada.value) return mal(cada, CUOTA.faltaCada);
        if (!cuando.value) return mal(cuando, CUOTA.faltaCuando);
        for (const dia of [desde, fin]) if (dia.validity && dia.validity.badInput) return mal(dia, CUOTA.malDia);
        // Con la cuota ya puesta lo decide el servidor: si hay algo facturado, la baja puede caer dentro de eso (SCRUM-2198an).
        if (!cuota && desde.value && fin.value && fin.value < desde.value) return mal(fin, CUOTA.hastaAntes);
        const cuerpo = {
          lines, intervalMonths: Number(cada.value), firstPeriodStart: desde.value || null, billWhen: cuando.value,
          batteryIncluded: bateria.value === '' ? null : bateria.value === 'si', endsOn: fin.value || null,
        };
        const mandar = () => guardar({ ...cuerpo, updatedAt: version }).then(({ fee }) => { soltar(); alGuardar(fee); }, (err) => {
          const ahora = err && err.code === 'version_conflict' && err.data && err.data.details && err.data.details.fee;
          // Lo que hay es lo nuestro de antes, que sí llegó: no es de otra persona, y se guarda encima.
          if (ahora && dudosas.delete(huellaDeCuota(ahora))) { version = ahora.updatedAt; return mandar(); }
          const noAntesDe = err && err.code === 'fee_start_before_billed' && err.data && err.data.details && err.data.details.from;
          if (noAntesDe) {
            setTimeout(() => enfocar(desde), 0); // cuando vuelva a estar encendido
            return mal(desde, poner(CUOTA.antesDeLoFacturado, { fecha: enDia(noAntesDe) }));
          }
          if (err && err.code === 'version_conflict') { conflicto.hidden = false; enfocar(conflicto); return null; }
          if (sinSaberse(err)) {
            dudosas.add(huellaDeCuota(cuerpo)); avisarQueNoSeSabe();
            setTimeout(() => enfocar(form.querySelector('[data-mant="guardar"]')), 0); // cuando vuelva a estar encendido
            return null;
          }
          if (form.isConnected === false && !(err && err.handled)) window.showToast(fraseDelFallo(err), 'error');
          const frase = FRASE_DE_LA_CUOTA[err && err.data && err.data.details && err.data.details.motivo];
          throw frase ? window.errorParaPersona(frase) : err;
        });
        return mandar();
      },
    });

    const anadir = boton('anadir-concepto', createElement('button', 'btn btn-secondary', CUOTA.anadirConcepto), () => {
      if (todas().length >= CONCEPTOS_MAX) { window.showToast(CUOTA.demasiados, 'warn'); return; }
      const fila = filaDeConcepto(null);
      filas.appendChild(fila);
      tocada = true;
      refrescar();
      fila.controles.concepto.focus();
    });
    const datos = createElement('div', 'cuota-campos');
    const elCuando = createElement('div', '');
    elCuando.append(campoDeCuota('cuando', CUOTA.cuando, cuando), antes);
    datos.append(
      campoDeCuota('cada', CUOTA.cadaCuanto, cada), elCuando, campoDeCuota('desde', CUOTA.siguiente, desde),
      campoDeCuota('bateria', CUOTA.bateria, bateria), campoDeCuota('hasta', CUOTA.hasta, fin),
    );
    conflicto.append(createElement('p', '', CUOTA.cambiadaPorOtro), boton('cargar-la-de-ahora', createElement('button', 'btn btn-secondary', TEXTOS.cargarLaDeAhora), () => { soltar(); volverATraer(); }));
    (cuota ? cuota.lines : [null]).forEach((l) => filas.appendChild(filaDeConcepto(l)));
    form.classList.add('cuota-form');
    [filas, sinFechas, anadir, habituales, datos, suma, createElement('p', 'mant-ayuda', CUOTA.sinEfecto), conflicto].forEach((n) => form.insertBefore(n, aviso));
    form.addEventListener('input', () => { tocada = true; refrescar(); });
    form.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !anadir.disabled) { e.preventDefault(); form.querySelector('[data-mant="cancelar"]').click(); } });
    refrescar();
    return { form, empezar: () => todas()[0].controles.concepto.focus() };
  }

  function pintarAparatos(zona, ficha) {
    const caja = createElement('section', 'customers-card mant-bloque');
    zona.appendChild(caja);
    /** `seguirCon`: el tipo del que se acaba de guardar con «Guardar y añadir otro»; abre el alta otra vez. */
    const pintar = (seguirCon) => {
      caja.replaceChildren();
      const titulo = createElement('h3', 'mant-titulo', TEXTOS.aparatos);
      if (ficha.elements.length) titulo.appendChild(createElement('span', 'badge badge-slate', String(ficha.elements.length)));
      caja.appendChild(titulo);
      if (!ficha.elements.length) caja.appendChild(createElement('p', 'mant-ayuda', TEXTOS.sinAparatos));
      const hueco = createElement('div', '');
      const anadir = boton('anadir-aparato', createElement('button', 'btn btn-secondary', TEXTOS.anadirAparato), () => abrirAlta(''));
      // El alta va arriba, donde está el botón: con cincuenta detectores, abajo no se vería.
      function abrirAlta(tipo) {
        anadir.hidden = true;
        const { form, controles } = formularioDeAparato({ type: tipo }, (v, otroMas) => apiRequest(`/admin/maintenance/instalaciones/${ficha.id}/elementos`, {
          method: 'POST', body: JSON.stringify(v),
        }).then((nuevo) => {
          ficha.elements.push(nuevo);
          pintar(otroMas ? v.type : '');
          window.showToast(TEXTOS.guardado);
          if (!otroMas) enfocar(caja.querySelector('[data-mant="anadir-aparato"]'));
        }), () => { hueco.replaceChildren(); anadir.hidden = false; anadir.focus(); }, true);
        hueco.replaceChildren(form);
        (tipo ? controles.name : controles.type).focus();
      }
      caja.append(anadir, hueco);

      const lista = createElement('ul', 'sitios-cliente__lista');
      ficha.elements.forEach((e) => {
        const li = createElement('li', 'sitios-cliente__fila');
        li.dataset.aparato = String(e.id);
        const ver = () => {
          li.replaceChildren();
          li.appendChild(createElement('div', 'sitios-cliente__nombre', e.name));
          li.appendChild(createElement('div', 'sitios-cliente__direccion', [e.type, e.location].filter(Boolean).join(' · ')));
          const mas = [[e.brand, e.modelName].filter(Boolean).join(' '), e.serialNumber && `${equipos().CAMPOS.serialNumber}: ${e.serialNumber}`].filter(Boolean).join(' · ');
          if (mas) li.appendChild(createElement('div', 'sitios-cliente__contacto', mas));
          const acciones = createElement('div', 'sitios-cliente__acciones');
          const editar = boton('editar-aparato', createElement('button', 'btn btn-ghost', equipos().editar), () => {
            const { form, controles } = formularioDeAparato(e, (v) => apiRequest(`/admin/maintenance/instalaciones/${e.id}`, {
              method: 'PUT', body: JSON.stringify(v),
            }).then((guardado) => {
              Object.assign(e, guardado);
              ver();
              window.showToast(TEXTOS.guardado);
              enfocar(li.querySelector('button'));
            }), () => { ver(); enfocar(li.querySelector('button')); });
            li.replaceChildren(form);
            controles.name.focus();
          });
          editar.setAttribute('aria-label', `${equipos().editar}: ${e.name}`);
          acciones.appendChild(editar);
          li.appendChild(acciones);
        };
        ver();
        lista.appendChild(li);
      });
      if (ficha.elements.length) caja.appendChild(lista);
      if (seguirCon) abrirAlta(seguirCon);
    };
    pintar('');
  }

  function formularioDeAparato(e, guardar, cancelar, conOtro) {
    return formulario({
      id: 'aparato-' + (e.id || 'nuevo'),
      conOtro,
      campos: [
        { clave: 'type', rotulo: TEXTOS.tipo, valor: e.type, opciones: TEXTOS.tiposDeAparato, ejemplo: TEXTOS.tiposDeAparato[0] },
        { clave: 'name', rotulo: TEXTOS.nombre, valor: e.name, ejemplo: TEXTOS.ejemploAparato },
        { clave: 'location', rotulo: TEXTOS.ubicacion, valor: e.location, ejemplo: TEXTOS.ejemploSitioAparato },
        ...camposDeEquipo(e),
      ],
      cancelar,
      guardar: (v, fallo, otroMas) => (v.type && v.name ? guardar(v, otroMas) : fallo(TEXTOS.faltaNombre, v.type ? 'name' : 'type')),
    });
  }

  // ── 3 · LISTAS DE REVISIÓN ───────────────────────────────────────────────────────────────────────────────────────
  /** Los puntos por apartados, en su orden. Uno que ya no esté seguido se junta con los suyos. */
  function porApartados(items) {
    const mapa = new Map();
    items.forEach((p) => { if (!mapa.has(p.seccion)) mapa.set(p.seccion, []); mapa.get(p.seccion).push(p); });
    return [...mapa];
  }
  function puntosPlegados(items) {
    const d = createElement('details', 'mant-puntos');
    d.appendChild(createElement('summary', '', items.length === 1 ? TEXTOS.verUnPunto : poner(TEXTOS.verPuntos, { n: items.length })));
    porApartados(items).forEach(([seccion, puntos]) => {
      d.appendChild(createElement('h4', 'mant-apartado', seccion));
      const ul = createElement('ul', 'mant-puntos__lista');
      puntos.forEach((p) => {
        const li = createElement('li', '', p.texto);
        if (p.ambito === 'elemento') li.appendChild(createElement('span', 'badge badge-slate', TEXTOS.enCadaAparato));
        ul.appendChild(li);
      });
      d.appendChild(ul);
    });
    return d;
  }
  function tarjetaDeLista(l) {
    const caja = createElement('section', 'customers-card mant-bloque');
    caja.appendChild(createElement('h3', 'mant-titulo', l.name));
    caja.appendChild(createElement('p', 'mant-fila__donde', plazos(l) + '.'));
    if (l.standardRef) caja.appendChild(createElement('p', 'mant-fila__donde', poner(TEXTOS.normaDeReferencia, { norma: l.standardRef })));
    caja.appendChild(puntosPlegados(l.items));
    return caja;
  }

  /** «La usan 3 instalaciones.» Vacío si no la usa ninguna o no se sabe. */
  function usoDe({ usedBy }) {
    const { installations: n = 0, paused: pausa = 0 } = usedBy || {};
    if (!n) return '';
    if (n === 1) return pausa ? LISTAS.laUsaUnaEnPausa : LISTAS.laUsaUna;
    return poner(pausa ? LISTAS.laUsanConPausas : LISTAS.laUsanVarias, { n, pausa });
  }

  function archivarLista(l, zona, caja) {
    if (!window.confirm(poner(LISTAS.seguroArchivar, { lista: l.name }))) return;
    window.congelarMientrasGuarda(caja, () => apiRequest(`/admin/maintenance/listas/${l.id}/archivar`, { method: 'POST' })).then(() => {
      window.showToast(LISTAS.archivada);
      pintarListas(zona, 'nueva');
    }, (err) => {
      if (err && err.handled) return;
      const uso = err && err.code === 'lista_en_uso' && err.data.details; // alguien la ha puesto en una instalación entre medias
      window.showToast(uso ? poner(uso.installations === 1 ? LISTAS.noArchivadaUna : LISTAS.noArchivadaVarias, { n: uso.installations }) : fraseDelFallo(err), uso ? 'warn' : 'error');
      if (uso) pintarListas(zona, l.id);
    });
  }

  // ── SCRUM-2198ax · Traer la lista de la empresa (`traerLista.js`). Traerla y el editor dejan rastro en el historial: «atrás» vuelve
  //    a lo pegado, y del editor con algo sin guardar no se sale sin preguntar. ───────────────────────────────────────────────
  let trayendo = null; // lo pegado y el archivo se quedan aquí hasta guardar la lista o cancelar
  const enLaLista = () => { const e = window.history && window.history.state; return (e && e.lista) || null; };
  function soltarRastroDeLista() {
    if (!enLaLista()) return;
    try { window.history.replaceState(null, '', direccion()); } catch (_e) { /* sin historial se navega igual */ }
  }
  function pintarTraerLista(zona) {
    turno += 1; // lo que viniera de camino para las listas ya no pinta
    trayendo = trayendo || window.traerLista({
      boton, enfocar, poner,
      cancelar() { trayendo = null; soltarRastroDeLista(); pintarListas(document.getElementById('mant-panel'), 'traer'); },
      alLeer: (leida, otraHoja) => { apuntarEnHistorial({ lista: 'editor' }); editarLaTraida(leida, otraHoja); },
    });
    zona.replaceChildren(trayendo.nodo);
    trayendo.empezar();
  }
  function editarLaTraida(leida, otraHoja) {
    abrirEditor(document.getElementById('mant-panel'), {
      id: null, name: (leida.nombre || '').slice(0, 120), intervalMonths: '', maxIntervalMonths: null, items: window.traerLista.items(leida),
      traida: { leida, otraHoja, alLeer: (otra) => editarLaTraida(otra, otraHoja) },
    });
  }
  function abrirEditor(zona, l) {
    const { caja, empezar } = editorDeLista(l, (id) => { soltarRastroDeLista(); pintarListas(zona, id || 'nueva'); });
    zona.replaceChildren(caja);
    if (window.scrollTo) window.scrollTo(0, 0);
    empezar();
  }

  /** `enfocarId`: la lista de la que se vuelve, o `'nueva'` o `'traer'`. */
  function pintarListas(zona, enfocarId) {
    if (enLaLista() === 'traer' && trayendo) return pintarTraerLista(zona);
    return cargar(zona, () => apiRequest('/admin/maintenance/listas'), ({ deSerie, listas }) => {
      const editar = (l) => { apuntarEnHistorial({ lista: 'editor' }); abrirEditor(zona, l); };
      const cabeza = createElement('div', 'lista-cabeza');
      cabeza.append(createElement('h2', 'mant-titulo', TEXTOS.tusListas), acciones(
        boton('traer-lista', createElement('button', 'btn btn-secondary', window.traerLista.textos.TEXTOS.titulo), () => { apuntarEnHistorial({ lista: 'traer' }); pintarTraerLista(zona); }),
        boton('lista-vacia', createElement('button', 'btn btn-primary', LISTAS.empezarVacia), () => editar({ id: null, name: '', intervalMonths: '', maxIntervalMonths: null, items: [] })),
      ));
      zona.appendChild(cabeza);
      if (!listas.length) zona.appendChild(createElement('p', 'mant-ayuda', TEXTOS.sinListas));
      listas.forEach((l) => {
        const caja = tarjetaDeLista(l);
        caja.dataset.lista = String(l.id);
        if (usoDe(l)) caja.insertBefore(createElement('p', 'lista-uso', usoDe(l)), caja.lastElementChild);
        // Una que se usa no se puede archivar: entonces no hay botón, y la línea de arriba dice por qué.
        const sinUso = l.usedBy && l.usedBy.installations === 0;
        caja.appendChild(acciones(
          ...(sinUso ? [boton('archivar-lista', createElement('button', 'btn btn-ghost', LISTAS.archivar), () => archivarLista(l, zona, caja))] : []),
          boton('editar-lista', createElement('button', 'btn btn-secondary', equipos().editar), () => editar(l)),
        ));
        zona.appendChild(caja);
      });
      zona.appendChild(createElement('h2', 'mant-titulo mant-titulo--otro', TEXTOS.deSerie));
      zona.appendChild(createElement('p', 'mant-ayuda', TEXTOS.deSerieAyuda));
      deSerie.forEach((s) => {
        const caja = tarjetaDeLista(s);
        if (listas.some((l) => l.standardRef === s.standardRef)) caja.appendChild(createElement('p', 'mant-ayuda', TEXTOS.yaTienesCopia));
        else {
          caja.appendChild(acciones(boton('copiar-lista', createElement('button', 'btn btn-secondary', TEXTOS.hacerCopia), (b) => {
            b.disabled = true;
            apiRequest('/admin/maintenance/listas', { method: 'POST', body: JSON.stringify({ clave: s.clave }) })
              .then((copia) => pintarListas(zona, copia.id))
              .catch((err) => {
                b.disabled = false;
                if (!(err && err.handled)) window.showToast(fraseDelFallo(err), 'error');
              });
          })));
        }
        zona.appendChild(caja);
      });
      if (enfocarId) enfocar(zona.querySelector(`[data-lista="${enfocarId}"] [data-mant="editar-lista"]`) || zona.querySelector(enfocarId === 'traer' ? '[data-mant="traer-lista"]' : '[data-mant="lista-vacia"]') || zona.querySelector('[data-mant="lista-vacia"]'));
    }, TEXTOS.errorListas);
  }

  /** El editor, a pantalla completa. `l.id: null` es una lista que aún no existe. `alSalir(id)`: la que ha quedado, si ha quedado alguna. */
  function editorDeLista(l, alSalir) {
    const nueva = l.id === null;
    const { traida } = l; // SCRUM-2198ax · recién leída: sin guardarla se pierde, aunque aún no se haya tocado
    let tocada = Boolean(traida);
    let retocada = false;
    let repaso = null;
    hayCambios = () => tocada;
    hayCambios.deLista = true;
    const alTocar = () => { tocada = true; retocada = true; if (repaso) repaso.refrescar(); };
    const bloques = window.listaPorBloques({ id: nueva ? 'nueva' : l.id, items: l.items, nueva, rotulos: TEXTOS, boton, enfocar, poner, alCambiar: alTocar });

    const conflicto = createElement('div', 'alert warning mant-conflicto');
    conflicto.setAttribute('role', 'alert');
    conflicto.hidden = true;
    const salir = (id) => { hayCambios = () => false; alSalir(id); };

    const { form, aviso, pie } = formulario({
      id: 'lista-' + (nueva ? 'nueva' : l.id),
      campos: [
        { clave: 'name', rotulo: TEXTOS.nombreDeLista, valor: l.name, max: 120 },
        { clave: 'intervalMonths', rotulo: TEXTOS.cadaCuantos, tipo: 'number', valor: l.intervalMonths },
        { clave: 'maxIntervalMonths', rotulo: TEXTOS.maximoEntre, tipo: 'number', valor: l.maxIntervalMonths },
      ],
      cancelar: () => { if (puedoIrme()) salir(l.id); },
      guardar(v, fallo) {
        form.insertBefore(aviso, pie);
        const cada = Number(v.intervalMonths);
        const maximo = v.maxIntervalMonths === '' ? null : Number(v.maxIntervalMonths);
        const vale = (n) => Number.isInteger(n) && n >= 1 && n <= MESES_MAX;
        if (!v.name) return fallo(TEXTOS.faltaNombreLista, 'name');
        if (!vale(cada)) return fallo(TEXTOS.mesesNoValidos, 'intervalMonths');
        if (maximo !== null && !vale(maximo)) return fallo(TEXTOS.mesesNoValidos, 'maxIntervalMonths');
        if (maximo !== null && maximo < cada) return fallo(TEXTOS.maximoCorto, 'maxIntervalMonths');
        const items = bloques.leer((frase, control) => {
          if (control) control.after(aviso); // donde está el fallo: abajo del todo, con cien puntos, no se vería
          fallo(frase);
          if (control) window.uiMarkFieldError(control, form);
        });
        if (!items) return null;
        const hecho = (guardada) => { if (traida) trayendo = null; window.showToast(TEXTOS.guardado); salir(guardada && guardada.id); };
        if (nueva) {
          return apiRequest('/admin/maintenance/listas/propias', {
            method: 'POST',
            body: JSON.stringify({ name: v.name, intervalMonths: cada, maxIntervalMonths: maximo, items }),
          }).then(hecho);
        }
        return apiRequest(`/admin/maintenance/listas/${l.id}`, {
          method: 'PUT',
          body: JSON.stringify({ version: l.version, name: v.name, intervalMonths: cada, maxIntervalMonths: maximo, items }),
        }).then(() => hecho(l), (err) => {
          if (err && err.status === 404) throw window.errorParaPersona(LISTAS.yaNoEsta);
          if (!(err && err.status === 409)) throw err;
          // Otra persona guardó antes. No se pisa lo suyo ni se tira lo de aquí: sigue en pantalla hasta que se decida.
          conflicto.hidden = false;
          enfocar(conflicto);
        });
      },
    });
    conflicto.append(createElement('p', '', TEXTOS.cambiadaPorOtro), boton('cargar-la-de-ahora', createElement('button', 'btn btn-secondary', TEXTOS.cargarLaDeAhora), () => salir(l.id)));
    form.classList.add('lista-form');
    form.insertBefore(bloques.nodo, aviso);
    form.insertBefore(conflicto, pie);
    form.addEventListener('input', alTocar);

    const caja = createElement('section', 'customers-card mant-bloque lista-editor');
    const titulo = createElement('h2', 'mant-ficha-titulo', traida ? window.traerLista.textos.TEXTOS.repasa : nueva ? LISTAS.nueva : LISTAS.editar);
    caja.appendChild(titulo);
    if (traida) {
      repaso = window.traerLista.repaso({ ...traida, bloques, boton, enfocar, poner, rotulos: TEXTOS, haCambiado: () => retocada });
      caja.appendChild(repaso.nodo);
    }
    if (usoDe(l)) caja.appendChild(createElement('p', 'lista-uso', usoDe(l)));
    if (!nueva) caja.appendChild(createElement('p', 'mant-ayuda', TEXTOS.listaAyuda));
    caja.appendChild(form);
    return { caja, empezar: () => enfocar(nueva && !traida ? form.querySelector('input') : titulo) };
  }

  // ── SCRUM-2198ar · LAS CUOTAS QUE TOCA FACTURAR, de toda la empresa (`cuotasPorFacturar.js`). El repaso deja rastro en el
  //    historial, como traer un archivo, así que «atrás» vuelve a la lista con lo elegido. ───────────────────────────────
  let cuotas = null;
  const enElRepaso = () => { const e = window.history && window.history.state; return Boolean(e && e.repaso); };
  function lasCuotas() {
    cuotas = cuotas || window.cuotasPorFacturar({
      listaConFiltros, tabla, celda, boton, vacio, acciones, poner, enDia, cuantoFalta, clienteYPoblacion, enfocar, abrirInstalacion,
      rotulos: {
        volver: TEXTOS.volver, elegir: CUOTA.elige, instalacionYCliente: FILTROS.instalacionYCliente, poblacion: FILTROS.poblacion, estado: FILTROS.estado,
        accion: FILTROS.accion, ordenes: ORDENES, cancelar: equipos().cancelar, noGuardado: fraseDelFallo,
      },
      irARepaso() { apuntarEnHistorial({ repaso: true }); pintarRepaso(); },
      volver() {
        apuntarEnHistorial(null);
        pintarPestanas().then(() => enfocar(raiz.querySelector('[data-mant="repasar"]') || raiz.querySelector('[role="tab"]')));
      },
    });
    return cuotas;
  }
  function pintarRepaso() {
    const nodo = lasCuotas().elRepaso();
    if (!nodo) { apuntarEnHistorial(null); return pintarPestanas(); }
    turno += 1; // lo que viniera de camino para la lista ya no pinta
    raiz.replaceChildren(nodo);
    if (window.scrollTo) window.scrollTo(0, 0);
    enfocar(nodo.querySelector('h2'));
    return undefined;
  }

  // ── LAS PESTAÑAS ─────────────────────────────────────────────────────────────────────────────────────────────────
  const PESTANAS = { vence: pintarVence, cuotas: (zona) => lasCuotas().pintarLista(zona), instalaciones: pintarInstalaciones, listas: pintarListas };

  function irAPestana(clave) {
    if (!puedoIrme()) return;
    pestana = clave;
    apuntarFiltros();
    soltarRastroDeLista();
    pintarPestanas().then(() => enfocar(raiz.querySelector(`[data-mant="pestana-${clave}"]`)));
  }
  function pintarPestanas() {
    raiz.replaceChildren();
    const tira = createElement('div', 'data-card-tabs pov-pestanas mant-pestanas');
    tira.setAttribute('role', 'tablist');
    tira.setAttribute('aria-label', TEXTOS.pestanas);
    const zona = createElement('div', '');
    zona.id = 'mant-panel';
    zona.setAttribute('role', 'tabpanel');
    Object.keys(PESTANAS).forEach((clave) => {
      const suya = clave === pestana;
      const b = boton('pestana-' + clave, createElement('button', 'data-card-tab' + (suya ? ' active' : ''), TEXTOS[clave]), () => { if (clave !== pestana) irAPestana(clave); });
      b.id = 'mant-pestana-' + clave;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(suya));
      b.setAttribute('aria-controls', zona.id);
      if (suya) zona.setAttribute('aria-labelledby', b.id);
      tira.appendChild(b);
    });
    raiz.append(tira, zona);
    return PESTANAS[pestana](zona);
  }

  /** Entrar desde el menú abre por lo que vence. Volver «atrás» o recargar estando en una ficha la abre otra vez. */
  function renderMantenimientosView(container) {
    hayCambios = () => false;
    leerDireccion();
    raiz = createElement('div', 'mant-pantalla');
    container.replaceChildren(raiz);
    window.removeEventListener('popstate', alVolver);
    window.addEventListener('popstate', alVolver);
    if (traerDelHistorial()) return pintarTraer(traerDelHistorial());
    if (enElRepaso()) return pintarRepaso();
    cuotas = null; // lo elegido no pasa de una visita a otra
    if (!enLaLista()) trayendo = null;
    const id = instalacionDelHistorial();
    return id ? pintarFicha(id) : pintarPestanas();
  }

  // Entre la ficha y la lista el hash no cambia, así que el router no se entera del «atrás»: se atiende aquí. Solo escucha
  // con esta pantalla abierta: quien no entra no lo lleva puesto, y al salir se quita solo.
  function alVolver() {
    if (!raiz.isConnected) { window.removeEventListener('popstate', alVolver); return; }
    if (window.location.hash.split('?')[0] !== '#mantenimientos') return;
    if (hayCambios.deLista && !puedoIrme()) { apuntarEnHistorial({ lista: 'editor' }); return; } // se queda donde estaba
    hayCambios = () => false;
    if (traerDelHistorial()) { pintarTraer(traerDelHistorial()); return; }
    if (enElRepaso()) { pintarRepaso(); return; }
    const id = instalacionDelHistorial();
    if (id) pintarFicha(id); else pintarPestanas();
  }

  window.renderMantenimientosView = renderMantenimientosView;
})();
