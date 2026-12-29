// public/dashboard/js/traerInstalaciones.js — SCRUM-2198q · TRAER INSTALACIONES DE ALARMA DE UN ARCHIVO
//
// Cuatro pasos dentro de «Mantenimientos»: el archivo, qué es cada columna, revisar y listo. El servidor (SCRUM-2198m,
// `/admin/maintenance/import/…`) lee el archivo y decide qué pasa con cada fila; aquí no se abre ni se interpreta nada.
// Es el camino de los importadores de clientes y de productos, y toma de ellos lo que ya decían: el recuadro para soltar
// el archivo, los motivos de una fila y los errores.
//
//  · Nada se crea hasta el botón del paso 3, y lo que se manda es el archivo que se vio (`huella`).
//  · Con miles de filas no se pintan todas: primero lo que no entra, de 50 en 50, y se filtra por qué le pasa.
//  · Lo que el servidor avisa va en dos montones. AVISOS: algo se queda fuera o hay que comprobarlo. NOTAS: qué se ha
//    hecho, sin nada que mirar. Mezclarlos marcaría casi todas las filas y no se miraría ninguna.
//  · No avisa a nadie: ni al cliente ni al equipo.
(function () {
  'use strict';

  // Fichas: docs/microcopy/2026-12-27-SCRUM-2198-traer-instalaciones-*.md.
  const TEXTOS = {
    titulo: 'Traer instalaciones de un Excel', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    pasoArchivo: 'Archivo', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    pasoColumnas: 'Columnas', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    pasoRevisar: 'Revisar', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    pasoListo: 'Listo', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)

    elegir: 'Elegir archivo', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    arrastra: 'o arrástralo hasta aquí', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    formatos: 'Excel (.xlsx), CSV, .ods o Word (.docx). Hasta 2.500 filas.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25145)
    queSube: 'Vale el Excel que ya tienes: da igual el orden de las columnas. Antes de crear nada verás qué hemos entendido.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    hacenFalta: 'Lo que tiene que traer', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    haceFaltaCliente: 'El cliente de cada instalación, por su nombre o su NIF. Tiene que estar ya en YaQu.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    haceFaltaFecha: 'Para saber cuándo le toca: la fecha de la última revisión o de la próxima, y cada cuántos meses se hace.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    haceFaltaResto: 'Si los tienes: dirección, contrato, marca, modelo, número de serie y detectores. Vale una fila por instalación o una por detector.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    clientesPrimero: '¿Te faltan clientes?', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    traerClientes: 'Traer clientes de un Excel', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    leyendo: 'Leyendo el archivo…', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    demasiadasFilas: 'El archivo tiene más de {max} filas. Pártelo en varios, sin separar los detectores de una misma alarma.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25145)
    demasiadosDetectores: 'El archivo trae más de {max} detectores. Pártelo en varios, sin separar los de una misma alarma.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25145)
    tardaDemasiado: 'Ha tardado demasiado y no se ha guardado nada. Vuelve a intentarlo.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25145)
    pesaDemasiado: 'El archivo pesa demasiado. Quítale las fotos y las hojas que no hagan falta, o pártelo en varios.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)

    queEsCadaColumna: '¿Qué es cada columna?', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    revisaColumnas: 'Cambia la que no esté bien. Lo que dejes fuera no se trae.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    queEs: 'Qué es', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    queEsDe: 'Qué es la columna «{titulo}»', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    columna: 'Columna {letra}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    sinTitulo: 'Sin título', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    noReconocida: 'No la hemos reconocido.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    columnaVacia: 'Está vacía', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    puestaDosVeces: '«{rol}» está puesto en dos columnas. Deja solo una.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    faltaCliente: 'Di qué columna es el cliente o su NIF. Sin eso no sabemos de quién es cada instalación.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    filaDeTitulos: 'Los títulos están en', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    fila: 'Fila {n}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    sinFilaDeTitulos: 'No hay títulos', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    faltaContestar: 'Contesta esta pregunta para seguir.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    deQuienEsElNombre: '¿De quién es el nombre de la columna «{titulo}»?', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    queFechaEs: '¿Qué fecha es la de la columna «{titulo}»?', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    porEjemplo: 'Por ejemplo: {muestras}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    delCliente: 'Del cliente', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    deLaAlarma: 'De la alarma', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    laUltima: 'La última revisión hecha', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    laProxima: 'La próxima que toca', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    noTraerla: 'No traerla', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    cadaCuantoSeRevisan: '¿Cada cuánto se revisan?', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    cadaCuantoAyuda: 'Tu Excel no lo dice. Lo pondremos en todas.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    cadaCuanto: 'Cada cuánto', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    cadaMes: 'Cada mes', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    cadaMeses: 'Cada {n} meses', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    trimestral: 'Trimestral', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    anual: 'Anual', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    sinRevision: 'Sin revisión de momento', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    seguir: 'Ver qué se va a crear', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    comprobando: 'Comprobando las filas…', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    otroArchivo: 'Elegir otro archivo', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)

    seCrearanUna: 'Se va a crear 1 instalación', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    seCrearanVarias: 'Se van a crear {n} instalaciones', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    noSeCreaNinguna: 'No se va a crear ninguna instalación', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    conLoSuyo: 'Con {detectores} y {revisiones}.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    unDetector: '1 detector', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    variosDetectores: '{n} detectores', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    unaRevision: '1 revisión', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    variasRevisiones: '{n} revisiones', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    sinAvisos: 'No se avisa a nadie. Al terminar podrás deshacerlo.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    crearUna: 'Crear 1 instalación', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    crearVarias: 'Crear {n} instalaciones', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    creando: 'Creando…', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    cambiarColumnas: 'Cambiar las columnas', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)

    faltaUnaLista: 'Falta tu lista de revisión: {listas}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    faltanListas: 'Faltan tus listas de revisión: {listas}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    faltanListasAyuda: 'Cada revisión usa una lista de puntos. Haz tu copia de las de serie y luego la cambias a tu gusto.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    listaAnual: 'la anual', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    listaTrimestral: 'la trimestral', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    yLista: '{a} y {b}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    crearListas: 'Hacer mi copia y seguir', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    antesLasListas: 'Antes, haz tu copia de las listas.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    errorListas: 'No se ha podido hacer la copia. Vuelve a intentarlo.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)

    unClienteNoEsta: '1 cliente no está en YaQu', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    variosClientesNoEstan: '{n} clientes no están en YaQu', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    unaFilaSinCliente: 'Por eso 1 fila no entra. Tráelo o apúntalo a mano, y comprobamos el archivo otra vez.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    variasFilasSinCliente: 'Por eso {n} filas no entran. Tráelos o apúntalos a mano, y comprobamos el archivo otra vez.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    verTodos: 'Ver los {n}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    comprobarOtraVez: 'Comprobar otra vez', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    enLaFila: 'fila {n}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    enLasFilas: 'filas {filas}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    yFilasMas: '{filas} y {n} más', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)

    unaSinPeriodicidad: '1 fila no dice cada cuánto se revisa', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    variasSinPeriodicidad: '{n} filas no dicen cada cuánto se revisan', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    sinPeriodicidadAyuda: 'Entran sin revisión. Si todas van igual, dilo aquí y se la ponemos.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)

    filas: 'Fila a fila', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    entraUna: '1 entra', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    entran: '{n} entran', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    conAvisoUna: '1 entra con algo que mirar', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    conAviso: '{n} entran con algo que mirar', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    noEntraUna: '1 no entra', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    noEntran: '{n} no entran', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    seSaltaUna: '1 se salta', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    seSaltan: '{n} se saltan', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    buscar: 'Buscar', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    queBuscar: 'Instalación, cliente o fila', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    quePasa: 'Qué pasa', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    quitarFiltros: 'Quitar filtros', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    ningunaFila: 'Ninguna fila con estos filtros', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    verMas: 'Ver más', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    seVen: 'Se ven {n} de {total}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    colFila: 'Fila', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    colInstalacion: 'Instalación y cliente', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    colSeCrea: 'Qué se crea', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    colMirar: 'Qué pasa', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    seSumaA: 'Se suma a la instalación de la fila {n}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    revisionCada: '{cada}, la próxima el {fecha}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    noEntra: 'No entra', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    seSalta: 'Se salta', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)

    creadaUna: 'Se ha creado 1 instalación', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    creadasVarias: 'Se han creado {n} instalaciones', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    creadaNinguna: 'No se ha creado ninguna instalación', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    yaSalen: 'Lo que toca revisar ya sale en «Lo que vence».', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    unaFuera: '1 fila se ha quedado fuera', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    variasFuera: '{n} filas se han quedado fuera', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    verInstalaciones: 'Ver las instalaciones', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    deshacer: 'Deshacer esta importación', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    deshacerAyuda: 'Si algo no está como esperabas, puedes quitar lo que has creado. También otro día, en «Importaciones anteriores».', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25145)
    mirando: 'Mirando qué se puede quitar…', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    seQuitaUna: 'Se quita 1 instalación, con {detectores} y {revisiones}.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    seQuitanVarias: 'Se quitan {n} instalaciones, con {detectores} y {revisiones}.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    seQuedaUna: '1 se queda, porque alguien la ha usado o cambiado:', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    seQuedanVarias: '{n} se quedan, porque alguien las ha usado o cambiado:', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    nadaQueQuitar: 'No se puede quitar ninguna: ya se han usado o cambiado todas.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    noVuelve: 'Lo que se quita no se puede recuperar. Para tenerlo otra vez, vuelve a traer el Excel.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    quitarUna: 'Quitar 1 instalación', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    quitarVarias: 'Quitar {n} instalaciones', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    quitando: 'Quitando…', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    dejarlo: 'Dejarlo como está', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    quitadaUna: 'Se ha quitado 1 instalación.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    quitadasVarias: 'Se han quitado {n} instalaciones.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    yaNoHay: 'De esta importación ya no queda nada que quitar.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    traerOtro: 'Traer otro Excel', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    anteriores: 'Importaciones anteriores', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25145)

    errorComprobar: 'No se han podido comprobar las filas. Vuelve a intentarlo.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    noSabemosSiCreo: 'No sabemos si se han creado. Pulsa «Comprobar otra vez»: las que ya estén no se crean de nuevo.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    errorPrevia: 'No se ha podido mirar qué se quita. Vuelve a intentarlo.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    noSabemosSiQuito: 'No sabemos si se han quitado. Pulsa otra vez «Deshacer esta importación» y verás lo que queda.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
  };

  // Ficha: docs/microcopy/2026-12-29-SCRUM-2198-editor-de-listas.md. Solo con varias listas del mismo plazo.
  const CUAL_LISTA = {
    cadaMes: '¿Con qué lista haces la revisión de cada mes?', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    cadaMeses: '¿Con qué lista haces la revisión de cada {n} meses?', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    unaFila: 'Vale para 1 fila.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    variasFilas: 'Vale para {n} filas.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
    antesElige: 'Antes, elige la lista de revisión.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25421)
  };

  // Ficha: docs/microcopy/2026-12-27-SCRUM-2198-importaciones-anteriores.md.
  const NUEVOS = {
    cuandoFue: 'El {fecha} a las {hora}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25147)
    unaInstalacion: '1 instalación', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25147)
    variasInstalaciones: '{n} instalaciones', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25147)
    loQueQueda: '{instalaciones}, {detectores} y {revisiones}', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25147)
    errorAnteriores: 'No se han podido cargar las importaciones anteriores.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25147)
    mirandoSiCreo: 'Mirando si se han creado…', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25147)
    noSeCreo: 'Se ha cortado la conexión y no se ha creado ninguna. Vuelve a intentarlo.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25147)
  };

  // Ficha: docs/microcopy/2026-12-27-SCRUM-2198-crear-los-sitios.md.
  const SITIOS = {
    unaSinSitio: '1 fila trae un sitio que falta en la ficha de su cliente', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25231)
    variasSinSitio: '{n} filas traen un sitio que falta en la ficha de su cliente', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25231)
    ayuda: 'Guardamos la dirección en la instalación, pero la visita saldrá sin ella. Si creas el sitio, la llevará.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25203)
    casilla: 'Crear los sitios que faltan en la ficha de cada cliente', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25203)
    seCreaUno: 'Se crea también 1 sitio.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25203)
    seCreanVarios: 'Se crean también {n} sitios.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25203)
    enLaFila: 'Sitio nuevo en la ficha del cliente', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25203)
    creadoUno: 'Se ha creado también 1 sitio.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25203)
    creadosVarios: 'Se han creado también {n} sitios.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25203)
    seQuitaUno: 'También se quita 1 sitio que creó esta importación.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25203)
    seQuitanVarios: 'También se quitan {n} sitios que creó esta importación.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25203)
    quitadoUno: 'También se ha quitado 1 sitio.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25203)
    quitadosVarios: 'También se han quitado {n} sitios.', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25203)
  };

  // Ficha: docs/microcopy/2026-12-28-SCRUM-2198-aviso-con-su-columna.md. Delante va `TEXTOS.columna`, ya firmado: «Columna E «Última revisión»».
  const DONDE = {
    titulo: '«{titulo}»', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25310)
  };

  // SCRUM-2198ap · las cuotas de mantenimiento que trae el archivo. Ficha: docs/microcopy/2026-12-28-SCRUM-2198-cuotas-desde-el-*.md.
  const CUOTAS = {
    llevanIva: '¿Las cuotas llevan el IVA incluido?', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    conIva: 'Sí, llevan el IVA', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    sinIva: 'No, son sin IVA', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    queIva: '¿Qué IVA lleva la cuota?', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    iva: '{iva} %', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    cadaCuanto: '¿Cada cuánto se factura la cuota?', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    cadaCuantoAyuda: 'No lo dice ninguna columna. El importe de cada fila será el de cada factura.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    cuando: '¿Cuándo se factura?', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    alEmpezar: 'Al empezar el periodo', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    alAcabar: 'Al acabar el periodo', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    trasRevision: 'Después de la revisión', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378)
    queDiaEs: 'En «Facturado hasta» pone {fecha}. ¿Ese día ya está facturado?', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    cubierto: 'Sí: lo siguiente se factura desde el {dia}', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    empieza: 'No: ese día empieza lo siguiente, el {dia}', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    unaFilaAsi: 'Hay 1 fila así.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    variasFilasAsi: 'Hay {n} filas así. La respuesta vale para todas.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    antesContesta: 'Antes, contesta lo que falta de las cuotas.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    tambienUna: 'Se pone también 1 cuota.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    tambienVarias: 'Se ponen también {n} cuotas.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    deLasTuyas: 'De ellas, {n} en instalaciones que ya tenías sin cuota.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    soloUna: 'Se va a poner 1 cuota', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    soloVarias: 'Se van a poner {n} cuotas', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    enLasTuyas: 'En instalaciones que ya tenías sin cuota.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    sinFactura: 'Poner una cuota no hace ninguna factura.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    ponerUna: 'Poner 1 cuota', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    ponerVarias: 'Poner {n} cuotas', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    poniendo: 'Poniendo…', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    enLaFila: 'Cuota de {total} con IVA, {cada}', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    desde: 'Se factura desde el {fecha}', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    seCompleta: 'Ya la tienes: solo se le pone la cuota', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    puestaTambien: 'Se ha puesto también 1 cuota.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    puestasTambien: 'Se han puesto también {n} cuotas.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    puestaUna: 'Se ha puesto 1 cuota', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    puestasVarias: 'Se han puesto {n} cuotas', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    una: '1 cuota', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    varias: '{n} cuotas', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    loQueQueda: '{instalaciones}, {detectores}, {revisiones} y {cuotas}', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    seQuitaTambien: 'También se quita 1 cuota que puso esta importación.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    seQuitanTambien: 'También se quitan {n} cuotas que puso esta importación.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    seQuitaUna: 'Se quita 1 cuota. Su instalación se queda.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    seQuitanVarias: 'Se quitan {n} cuotas. Sus instalaciones se quedan.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    quitarUna: 'Quitar 1 cuota', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    quitarVarias: 'Quitar {n} cuotas', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    seQuedaUna: '1 cuota se queda, porque ya se ha usado o cambiado:', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    seQuedanVarias: '{n} cuotas se quedan, porque ya se han usado o cambiado:', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    quitadaTambien: 'También se ha quitado 1 cuota.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    quitadasTambien: 'También se han quitado {n} cuotas.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    quitadaUna: 'Se ha quitado 1 cuota.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    quitadasVarias: 'Se han quitado {n} cuotas.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
  };

  // Los papeles del servidor (`ROLES` en leerInstalaciones.ts), en el orden en que se buscan. La prueba compara los dos.
  const ROLES = {
    ignorar: 'Dejar fuera', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    cliente: 'Cliente', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    nif: 'NIF/CIF del cliente', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    ultima: 'Fecha de la última revisión', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    proxima: 'Fecha de la próxima revisión', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    periodicidad: 'Cada cuánto se revisa', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    nombre: 'Nombre de la instalación', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    sitio: 'Sitio o local', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    direccion: 'Dirección', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    cp: 'Código postal', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    ciudad: 'Población', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    detectores: 'Detectores', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    contrato: 'Número de contrato', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    referencia: 'Referencia o número de abonado', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    marca: 'Marca', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    modelo: 'Modelo', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    serie: 'Número de serie', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    instalada: 'Fecha de instalación', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    cuota: 'Cuota de mantenimiento', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    cuota_conexion: 'Cuota de conexión con la central', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    iva: 'IVA de la cuota', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    cada_factura: 'Cada cuánto se factura', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    facturado_hasta: 'Facturado hasta', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    bateria: 'Batería incluida en la cuota', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
  };

  /** Por qué una fila no entra. Lo que no está aquí es de los otros importadores, ya firmado. */
  const MOTIVOS = {
    sin_cliente: 'No dice de qué cliente es', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    cliente_no_encontrado: 'El cliente no está en YaQu', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    cliente_dudoso: 'Hay más de un cliente que encaja: pon su NIF en el Excel', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    ya_existe: 'Ya está en YaQu', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    referencia_de_otro_cliente: 'Su referencia ya la tiene otro cliente', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    misma_instalacion_con_otra_serie: 'Se repite en el Excel con otro número de serie: no sabemos si es otra', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    texto_demasiado_largo: 'Un texto pasa de 200 letras', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
  };

  const AVISOS = {
    fecha_no_se_entiende: 'Fecha que no se entiende', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    fecha_dudosa: 'Fecha que puede ser día/mes o mes/día', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    ultima_en_el_futuro: 'La última revisión es de un día que aún no ha llegado', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    proxima_antes_de_la_ultima: 'Sin revisión: la próxima es anterior a la última', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    sin_fecha_de_revision: 'Sin revisión: no trae fecha', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    sin_periodicidad: 'Sin revisión: no dice cada cuánto', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    periodicidad_no_se_entiende: 'Sin revisión: no se entiende cada cuánto', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    periodicidad_dudosa: 'Sin revisión: puede ser cada tantos meses o tantas veces al año', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    sin_lista_de_esos_meses: 'Sin revisión: no tienes una lista para esos meses', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    nif_no_valido: 'NIF/CIF no válido', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    cliente_con_otro_nombre: 'El NIF es de un cliente que en YaQu se llama de otra forma', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    cliente_sin_nif: 'Encontrado por el nombre: en YaQu no tiene NIF', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    sitio_dudoso: 'Hay más de un sitio que encaja: entra sin sitio', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    detectores_solo_numero: 'Dice cuántos detectores hay, no cuáles: no se crean', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    demasiados_detectores: 'Más de 100 detectores iguales: no se crean', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    texto_demasiado_largo: 'Un detector pasa de 200 letras: no se crea', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    dato_distinto_en_otra_fila: 'Otra fila de esta instalación dice otra cosa: vale la primera', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    fechas_distintas_en_otra_fila: 'Otra fila de esta instalación trae otras fechas: valen las primeras', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    cuota_sin_importe: 'Sin cuota: no trae importe', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    cuota_a_cero: 'Sin cuota: el importe es 0', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    cuota_importe_no_se_entiende: 'Sin cuota: no se entiende el importe', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    cuota_importe_dudoso: 'Sin cuota: el importe puede llevar miles o decimales', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    cuota_con_mas_de_dos_decimales: 'Sin cuota: el importe tiene más de dos decimales', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    cuota_demasiado_alta: 'Sin cuota: el importe es demasiado alto', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    cuota_sin_iva: 'Sin cuota: no dice el IVA', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    cuota_iva_no_admitido: 'Sin cuota: ese IVA no se entiende o no existe', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    cuota_sin_cada: 'Sin cuota: no dice cada cuánto se factura', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    cuota_cada_no_se_entiende: 'Sin cuota: no se entiende cada cuánto se factura', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    cuota_de_otro_periodo: 'Sin cuota: el título de la columna dice otro periodo, y se factura', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    cuota_fecha_no_se_entiende: 'Sin cuota: no se entiende hasta cuándo está facturada', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    cuota_fecha_dudosa: 'Sin cuota: «facturado hasta» puede ser día/mes o mes/día', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    cuota_bateria_no_se_entiende: 'Sin cuota: no se entiende si lleva la batería', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    cuota_en_un_aparato: 'Sin cuota: en YaQu es un aparato de otra instalación', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    cuota_instalacion_dudosa: 'Sin cuota: se parece a más de una instalación tuya. Pon su número de serie', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    cuota_sin_facturado_hasta: 'Cuota sin fecha: no dice hasta cuándo está facturada', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    cuota_fecha_lejos: 'Comprueba el año de «facturado hasta». Se facturaría desde el', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    cuota_desde_fin_de_mes: 'Se factura desde un fin de mes: comprueba que ese día no está ya facturado', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    cuota_no_cuadra: 'Con ese IVA el importe no sale justo. La factura sumará', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    cuota_distinta_en_otra_fila: 'Otra fila de esta instalación trae otra cuota: vale la primera', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
  };

  const NOTAS = {
    detectores_numerados: 'Detectores numerados uno a uno', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    sin_nombre_de_instalacion: 'Sin nombre en el Excel: le ponemos este', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    sitio_no_encontrado: 'Ese sitio no está en la ficha del cliente: guardamos la dirección', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    existe_una_parecida: 'Se parece a una que ya tienes', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    ya_tiene_cuota: 'Ya tiene cuota: no se cambia', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
  };

  /** Por qué una instalación no se quita al deshacer. */
  const SE_QUEDA = {
    tiene_trabajos: 'tiene trabajos', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    tiene_partes: 'tiene partes', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    tiene_albaranes: 'tiene albaranes', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    detectores_anadidos: 'le habéis añadido detectores', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    plan_anadido: 'le habéis añadido una revisión', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    editada: 'la habéis cambiado', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    movido_a_otra_instalacion: 'está en otra instalación', // APROBADO por el orquestador el 27-dic-2026 (SCRUM-2198 comentario 25140)
    cuota_facturada: 'su cuota ya tiene algo facturado o cerrado', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
    cuota_cambiada: 'le habéis cambiado la cuota', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25390)
  };

  const FILAS_POR_TANDA = 50;
  const ANTERIORES_A_LA_VISTA = 5;
  const ESPERA_A_QUE_ACABE_MS = 15000; // el servidor corta a los 5 s, más lo que espere su turno: pasado esto, o está creado o no lo estará
  const CADA_CUANTO_SE_MIRA_MS = 2000;
  const CLIENTES_A_LA_VISTA = 5;
  const FILAS_CON_TITULOS = 50; // las mismas que ofrecen los otros importadores
  const MESES = [3, 12, 1, 2, 4, 6, 24];
  const DE_CUOTA = ['cuota', 'cuota_conexion'];
  const CUANDO = [['al_empezar', 'alEmpezar'], ['al_acabar', 'alAcabar'], ['tras_revision', 'trasRevision']];
  const SIN_CONTESTAR = { conIva: null, iva: null, meses: null, cuando: null, hasta: null, decimal: null };
  const SIN_REVISION = 'ninguna';
  const PREGUNTAS = {
    nombre_de_quien: { texto: 'deQuienEsElNombre', respuestas: [['cliente', 'delCliente'], ['nombre', 'deLaAlarma'], ['ignorar', 'noTraerla']] },
    ultima_o_proxima: { texto: 'queFechaEs', respuestas: [['ultima', 'laUltima'], ['proxima', 'laProxima'], ['ignorar', 'noTraerla']] },
  };
  /** En qué montón cae una fila, y en qué orden se enseñan. */
  const MONTONES = ['no_entra', 'aviso', 'se_salta', 'entra'];

  const poner = (texto, valores) => texto.replace(/\{(\w+)\}/g, (_, k) => String(valores[k]));
  const miles = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
  const enDia = (ymd) => String(ymd).split('-').reverse().join('/');
  const llano = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const cuantos = (n, uno, varios) => (n === 1 ? uno : poner(varios, { n: miles(n) }));
  const detectores = (n) => cuantos(n, TEXTOS.unDetector, TEXTOS.variosDetectores);
  const revisiones = (n) => cuantos(n, TEXTOS.unaRevision, TEXTOS.variasRevisiones);
  const cuotas = (n) => cuantos(n, CUOTAS.una, CUOTAS.varias);
  /** Lo que se enseña de una columna: el archivo guarda «12.1» y «2026-06-30». Con tres cifras tras el punto no se sabe qué es, y se deja. */
  const muestrasDe = (c) => c.muestras.map((v) => (DE_CUOTA.includes(c.rol) && /^\d+\.\d{1,2}$/.test(v) ? Number(v).toFixed(2).replace('.', ',')
    : /^\d{4}-\d{2}-\d{2}$/.test(v) ? enDia(v) : v));
  const enEuros = (n) => window.fmtMoneyEs(Number(n), 'EUR');
  const alDiaSiguiente = (ymd) => new Date(Date.parse(`${ymd}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
  const lineaDeSitios = (n, uno, varios) => (n ? [createElement('p', 'traer-dice', cuantos(n, uno, varios))] : []);
  const cada = (n) => (n === 1 ? TEXTOS.cadaMes : poner(TEXTOS.cadaMeses, { n }));
  const comun = () => window.abrirImportadorVistaPrevia.comun;
  const catalogo = () => window.abrirImportadorCatalogo.textos;
  const motivoDe = (m) => MOTIVOS[m] || catalogo().MOTIVO[m] || comun().MOTIVO[m] || '';

  /** Con la hora de este aparato, como el resto de citas del panel. */
  function diaYHora(iso) {
    const d = new Date(iso);
    const dos = (n) => String(n).padStart(2, '0');
    return poner(NUEVOS.cuandoFue, { fecha: `${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${d.getFullYear()}`, hora: `${dos(d.getHours())}:${dos(d.getMinutes())}` });
  }
  const pedirLotes = () => apiRequest('/admin/maintenance/import/lotes').then((r) => r.lotes);

  function boton(accion, b, alPulsar) {
    b.type = 'button';
    b.dataset.traer = accion;
    b.addEventListener('click', () => alPulsar(b));
    return b;
  }
  function enfocar(nodo) {
    if (!nodo) return;
    if (!/^(BUTTON|INPUT)$/.test(nodo.tagName)) nodo.setAttribute('tabindex', '-1');
    nodo.focus();
  }
  /** El importador de clientes, encima. Se le lleva el foco: si no, el teclado seguiría en lo de debajo. */
  function abrirClientes(alCerrar) {
    window.abrirImportadorVistaPrevia({ alCerrar });
    enfocar(document.getElementById('imp-cerrar'));
  }
  function aviso(tipo, texto) {
    const p = createElement('p', 'alert ' + tipo, texto);
    p.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
    return p;
  }
  /** Lo que se lee cuando una ruta dice que no, por su código. Sin código no se sabe: lo dice `siNo`. */
  function fraseDelError(err, siNo) {
    const codigo = err && err.data && err.data.error;
    if (err && err.status === 413) return TEXTOS.pesaDemasiado;
    if (codigo === 'tiempo_agotado') return TEXTOS.tardaDemasiado;
    const max = err && err.data && err.data.details && err.data.details.max;
    if (max && codigo === 'demasiadas_filas') return poner(TEXTOS.demasiadasFilas, { max: miles(max) });
    if (max && codigo === 'demasiados_detectores') return poner(TEXTOS.demasiadosDetectores, { max: miles(max) });
    if (!codigo || codigo === 'internal_error' || codigo === 'validation_error') return siNo;
    return catalogo().textoError({ mapeoNoValido: TEXTOS.faltaCliente }, err, false);
  }

  /**
   * `guardado`: el paso que había en el historial al recargar. Solo sirve el último, que lleva dentro lo que hace falta
   * para deshacer; los otros necesitan el archivo, que ya no está. `apuntar(paso)` deja rastro; `salir()` vuelve a la lista.
   */
  function traerInstalaciones({ guardado, rotuloDeVolver, apuntar, salir }) {
    const nodo = createElement('div', 'traer');
    const cabeza = createElement('div', 'traer-cabeza');
    const zona = createElement('div', 'traer-zona');
    nodo.append(cabeza, zona);

    let paso = 1;
    let fichero = null; // en base64: viaja en cada llamada
    let codificacion = null;
    let origen = null;
    let hoja = null;
    let nFilas = 0;
    let filaCabecera = null;
    let columnas = []; // { cabecera, muestras, pregunta, origen, rol, contestada }
    let meses = null; // null sin contestar · un número · SIN_REVISION
    let crearSitios = false; // la casilla de «Revisar»
    let deCuota = { ...SIN_CONTESTAR }; // lo contestado de las cuotas, para todo el archivo (SCRUM-2198ap)
    let listaDe = new Map(); // meses → la lista elegida, si hay varias de ese plazo (SCRUM-2198au)
    let previa = null; // lo que contestó `analizar` con estas columnas
    let comprobado = null; // y lo que se le mandó: es lo que se crea, aunque después se haya tocado un campo
    let final = guardado && guardado.paso === 4 ? guardado : null;
    let pedida = 0; // una respuesta que llega tarde no pinta
    let ocupado = false;

    // ── LOS PASOS ───────────────────────────────────────────────────────────────────────────────────────────────────────
    const PASOS = [TEXTOS.pasoArchivo, TEXTOS.pasoColumnas, TEXTOS.pasoRevisar, TEXTOS.pasoListo];
    const PINTAR = [null, pintarArchivo, pintarColumnas, pintarRevisar, pintarListo];

    function pintarCabeza() {
      cabeza.replaceChildren(boton('volver', createElement('button', 'btn btn-ghost traer-volver', rotuloDeVolver), salir));
      const titulo = createElement('h2', 'traer-titulo', TEXTOS.titulo);
      const tira = createElement('ol', 'traer-pasos');
      PASOS.forEach((nombre, i) => {
        const n = i + 1;
        const li = createElement('li', 'traer-paso' + (n === paso ? ' traer-paso--ahora' : n < paso ? ' traer-paso--hecho' : ''));
        // A un paso ya dado se vuelve pulsándolo; con todo creado, ya no hay vuelta.
        const dentro = n < paso && paso < 4 ? boton('paso-' + n, createElement('button', 'traer-paso__boton', ''), () => ir(n)) : createElement('span', 'traer-paso__boton');
        dentro.append(createElement('span', 'traer-paso__n', String(n)), createElement('span', 'traer-paso__nombre', nombre));
        if (n === paso) li.setAttribute('aria-current', 'step');
        li.appendChild(dentro);
        tira.appendChild(li);
      });
      cabeza.append(titulo, tira);
    }
    function pintar(n) {
      paso = n;
      pintarCabeza();
      zona.replaceChildren();
      zona.removeAttribute('aria-busy');
      PINTAR[n]();
      if (window.scrollTo) window.scrollTo(0, 0);
    }
    function ir(n) {
      pedida += 1;
      ocupado = false;
      apuntar(n === 4 ? { paso: 4, ...final } : { paso: n });
      pintar(n);
      enfocar(zona.querySelector('h3'));
    }
    /** «Atrás» y «adelante» del navegador. Dice que no si ese paso ya no se puede enseñar. */
    function irA(pedido) {
      const n = pedido === 3 && !previa ? 2 : pedido; // cambió una columna: hay que comprobarlo antes otra vez
      const sePuede = final ? n === 4 : n === 1 || (n < 4 && columnas.length > 0);
      if (sePuede) { pedida += 1; ocupado = false; pintar(n); enfocar(zona.querySelector('h3')); }
      return sePuede;
    }
    /** Mientras el servidor contesta: el botón lo dice y no se puede pulsar dos veces. */
    function esperar(b, texto) {
      const antes = b.textContent;
      ocupado = true;
      b.disabled = true;
      b.textContent = texto;
      zona.setAttribute('aria-busy', 'true');
      return () => { ocupado = false; b.disabled = false; b.textContent = antes; zona.removeAttribute('aria-busy'); };
    }
    /** Un solo aviso de error a la vez, delante de `antesDe`, y con el foco: puede estar lejos de lo que se pulsó. */
    function decirError(texto, antesDe) {
      quitarError();
      const p = aviso('error', texto);
      p.dataset.traer = 'error';
      antesDe.before(p);
      enfocar(p);
    }
    function quitarError() { const p = zona.querySelector('[data-traer="error"]'); if (p) p.remove(); }

    // ── 1 · EL ARCHIVO ──────────────────────────────────────────────────────────────────────────────────────────────────
    function pintarArchivo() {
      const caja = createElement('section', 'data-card traer-caja');
      caja.append(createElement('h3', 'traer-subtitulo', TEXTOS.elegir), createElement('p', 'traer-dice', TEXTOS.queSube));
      const soltar = createElement('div', 'traer-soltar');
      const entrada = document.createElement('input');
      entrada.type = 'file';
      entrada.accept = '.xlsx,.csv,.txt,.ods,.docx';
      entrada.hidden = true;
      const elegir = boton('elegir', createElement('button', 'btn btn-primary', TEXTOS.elegir), () => entrada.click());
      const linea = createElement('p', 'traer-soltar__linea');
      linea.append(elegir, createElement('span', 'traer-soltar__o', TEXTOS.arrastra));
      soltar.append(linea, createElement('p', 'traer-nota', TEXTOS.formatos), entrada);
      entrada.addEventListener('change', () => { if (entrada.files[0]) leer(entrada.files[0], elegir); entrada.value = ''; });
      soltar.addEventListener('dragover', (e) => { e.preventDefault(); soltar.classList.add('traer-soltar--encima'); });
      soltar.addEventListener('dragleave', () => soltar.classList.remove('traer-soltar--encima'));
      soltar.addEventListener('drop', (e) => {
        e.preventDefault();
        soltar.classList.remove('traer-soltar--encima');
        const f = e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) leer(f, elegir);
      });
      caja.appendChild(soltar);

      const falta = createElement('section', 'traer-falta');
      falta.appendChild(createElement('h3', 'traer-subtitulo', TEXTOS.hacenFalta));
      const lista = createElement('ul', 'traer-falta__lista');
      [TEXTOS.haceFaltaCliente, TEXTOS.haceFaltaFecha, TEXTOS.haceFaltaResto].forEach((t) => lista.appendChild(createElement('li', '', t)));
      const clientes = createElement('p', 'traer-clientes');
      clientes.append(createElement('span', '', TEXTOS.clientesPrimero),
        boton('clientes', createElement('button', 'traer-enlace', TEXTOS.traerClientes), (b) => abrirClientes(() => b.focus())));
      falta.append(lista, clientes);
      zona.append(caja, falta);
      pintarAnteriores();
    }

    /** Lo traído otros días, para poder deshacerlo. Si no hay nada no se enseña; si no se ha podido mirar, se dice. */
    function pintarAnteriores() {
      const hueco = createElement('div', '');
      zona.appendChild(hueco);
      pedirLotes().then((lotes) => {
        if (!hueco.isConnected || !lotes.length) return;
        const caja = createElement('section', 'data-card traer-caja');
        caja.dataset.traer = 'anteriores';
        const lista = createElement('ul', 'traer-anteriores');
        const fila = (l) => {
          const li = createElement('li', 'traer-anterior');
          const dice = createElement('div', 'traer-anterior__dice');
          const cuando = createElement('strong', '', diaYHora(l.createdAt));
          cuando.id = 'traer-lote-' + l.lote;
          const queda = createElement('span', '', l.cuotas && !l.instalaciones ? cuotas(l.cuotas) : poner(l.cuotas ? CUOTAS.loQueQueda : NUEVOS.loQueQueda, {
            cuotas: cuotas(l.cuotas || 0),
            instalaciones: cuantos(l.instalaciones, NUEVOS.unaInstalacion, NUEVOS.variasInstalaciones), detectores: detectores(l.detectores), revisiones: revisiones(l.planes),
          }));
          dice.append(cuando, queda);
          const que = createElement('div', 'traer-anterior__que');
          ponerDeshacer(que, l.lote, { deCual: cuando.id, alAcabar: () => queda.remove() }); // sus cifras ya no son ciertas
          li.append(dice, que);
          return li;
        };
        lista.append(...lotes.slice(0, ANTERIORES_A_LA_VISTA).map(fila));
        caja.append(createElement('h3', 'traer-subtitulo', TEXTOS.anteriores), lista);
        if (lotes.length > ANTERIORES_A_LA_VISTA) {
          const mas = boton('ver-mas', createElement('button', 'traer-enlace', TEXTOS.verMas), () => {
            const primera = lista.children.length;
            lista.append(...lotes.slice(primera).map(fila));
            mas.remove();
            enfocar(lista.children[primera]);
          });
          caja.appendChild(mas);
        }
        hueco.replaceWith(caja);
      }).catch((err) => {
        if (hueco.isConnected && !(err && err.handled)) hueco.replaceWith(createElement('p', 'traer-nota traer-falta', NUEVOS.errorAnteriores));
      });
    }

    function leer(archivo, b) {
      if (ocupado) return;
      quitarError();
      const soltar = esperar(b, TEXTOS.leyendo);
      const mio = ++pedida;
      const caja = zona.querySelector('.traer-soltar');
      const fallo = (err) => {
        if (mio !== pedida) return;
        soltar();
        if (!(err && err.handled)) decirError(fraseDelError(err, catalogo().textoError({}, null, false)), caja);
      };
      const lector = new FileReader();
      lector.onerror = () => fallo(null);
      lector.onload = () => {
        fichero = comun().base64DeBytes(new Uint8Array(lector.result));
        codificacion = null;
        crearSitios = false;
        columnas = []; // las del archivo anterior no valen para este, aunque este no se deje leer
        previa = null;
        proponer().then(() => { if (mio === pedida) ir(2); }).catch(fallo);
      };
      lector.readAsArrayBuffer(archivo);
    }
    const analizar = (cuerpo) => apiRequest('/admin/maintenance/import/analizar', {
      method: 'POST', body: JSON.stringify({ fichero, codificacion: codificacion || undefined, ...cuerpo }),
    });
    /** La primera lectura: qué columnas hay y qué cree el servidor que es cada una. */
    function proponer() {
      return analizar({}).then((r) => {
        codificacion = r.codificacion || codificacion;
        origen = r.origen;
        hoja = r.hoja;
        nFilas = r.filas.length;
        filaCabecera = r.mapeo.filaCabecera;
        meses = null;
        listaDe = new Map();
        deCuota = { ...SIN_CONTESTAR };
        previa = null;
        columnas = r.columnas.map((c) => ({ cabecera: c.cabecera, muestras: c.muestras, pregunta: PREGUNTAS[c.pregunta] ? c.pregunta : null, origen: c.origen, rol: c.rol, contestada: false }));
      });
    }

    // ── 2 · LAS COLUMNAS ────────────────────────────────────────────────────────────────────────────────────────────────
    const titulo = (c, i) => c.cabecera || poner(TEXTOS.columna, { letra: comun().letraColumna(i) });
    const conRol = (rol) => columnas.filter((c) => c.rol === rol);
    const faltaDecirCuanto = () => !conRol('periodicidad').length && Boolean(conRol('ultima').length || conRol('proxima').length);
    const mapeo = () => ({ filaCabecera, columnas: columnas.map((c) => c.rol) });
    const conImportes = () => columnas.filter((c) => DE_CUOTA.includes(c.rol) && c.muestras.length);
    /** Lo de las cuotas solo viaja si el archivo trae importes, y de lo que dice una columna no se manda respuesta. */
    const loDeLasCuotas = () => {
      if (!conImportes().length) return {};
      const { decimal, ...cuota } = deCuota;
      if (conRol('iva').length) cuota.iva = null;
      if (conRol('cada_factura').length) cuota.meses = null;
      return { cuota, ...(decimal && { decimal }) };
    };
    const cuerpoDelPlan = () => ({ mapeo: mapeo(), mesesSiNoDice: typeof meses === 'number' ? meses : null, ...loDeLasCuotas(),
      ...(listaDe.size > 0 && { listas: [...listaDe].map(([m, checklistId]) => ({ meses: m, checklistId })) }) });

    function pintarColumnas() {
      const h = createElement('h3', 'traer-subtitulo', TEXTOS.queEsCadaColumna);
      const caja = createElement('section', 'data-card traer-caja');
      if (comun().textoHoja(hoja)) { // ya viene escapado: el nombre de la hoja lo escribió quien hizo el archivo
        const p = createElement('p', 'traer-dice');
        p.innerHTML = comun().textoHoja(hoja);
        caja.appendChild(p);
      }
      caja.append(h, createElement('p', 'traer-dice', TEXTOS.revisaColumnas));

      const preguntas = createElement('div', 'traer-preguntas');
      const lista = createElement('ul', 'traer-columnas');
      const mandos = [];
      const repasar = () => { pintarPreguntas(); mandos.forEach((m) => m.repasar()); };
      const alCambiar = () => { previa = null; Object.assign(deCuota, { hasta: null, decimal: null }); quitarError(); repasar(); };

      columnas.forEach((c, i) => {
        const fila = createElement('li', 'traer-columna');
        const dice = createElement('div', 'traer-columna__dice');
        dice.append(createElement('span', 'traer-columna__letra', poner(TEXTOS.columna, { letra: comun().letraColumna(i) })),
          createElement('span', 'traer-columna__titulo', c.cabecera || TEXTOS.sinTitulo),
          createElement('span', 'traer-columna__muestras', c.muestras.length ? muestrasDe(c).slice(0, 3).join(' · ') : TEXTOS.columnaVacia));
        const mal = createElement('p', 'traer-mal');
        mal.id = `traer-mal-${i}`;
        const elegido = new Map([[c.rol, ROLES[c.rol]]]);
        const d = window.filtroDesplegable({
          clave: 'columna-' + i, rotulo: TEXTOS.queEs, unico: true, elegidos: elegido,
          alCambiar() { [c.rol] = elegido.keys(); c.contestada = true; alCambiar(); },
        });
        d.campo.setAttribute('aria-label', poner(TEXTOS.queEsDe, { titulo: titulo(c, i) }));
        d.ponerOpciones(Object.keys(ROLES).map((rol) => ({ valor: rol, nombre: ROLES[rol] })));
        const caja2 = createElement('div', 'traer-columna__que');
        caja2.append(d.nodo, mal);
        fila.append(dice, caja2);
        lista.appendChild(fila);
        mandos.push({
          d,
          repasar() {
            if (!elegido.has(c.rol)) { elegido.clear(); elegido.set(c.rol, ROLES[c.rol]); d.pintar(); }
            const doble = c.rol !== 'ignorar' && conRol(c.rol).length > 1;
            const suelta = c.rol === 'ignorar' && c.origen === 'ninguno' && !c.pregunta && !c.contestada && c.muestras.length > 0;
            mal.textContent = doble ? poner(TEXTOS.puestaDosVeces, { rol: ROLES[c.rol] }) : suelta ? TEXTOS.noReconocida : '';
            mal.classList.toggle('traer-mal--error', doble);
            fila.classList.toggle('traer-columna--fuera', c.rol === 'ignorar');
            if (doble) d.campo.setAttribute('aria-invalid', 'true'); else d.campo.removeAttribute('aria-invalid');
            if (mal.textContent) d.campo.setAttribute('aria-describedby', mal.id); else d.campo.removeAttribute('aria-describedby');
          },
        });
      });

      /** Los papeles que ya tiene OTRA columna no se ofrecen como respuesta: darían la misma cosa dos veces. */
      const respuestasDe = (c) => PREGUNTAS[c.pregunta].respuestas.filter(([rol]) => rol === 'ignorar' || !columnas.some((o) => o !== c && o.rol === rol));
      const huecos = new Map();
      function pintarPreguntas() {
        columnas.forEach((c, i) => {
          if (!c.pregunta) return;
          const respuestas = respuestasDe(c);
          const firma = respuestas.map(([rol]) => rol).join();
          let q = huecos.get(i);
          if (!q || q.firma !== firma) { // solo se rehace si cambian las respuestas: repintarla quitaría el foco
            const nueva = pregunta({
              texto: poner(TEXTOS[PREGUNTAS[c.pregunta].texto], { titulo: titulo(c, i) }),
              ayuda: c.muestras.length ? poner(TEXTOS.porEjemplo, { muestras: muestrasDe(c).slice(0, 3).join(' · ') }) : '',
              nombre: 'traer-p-' + i,
              respuestas,
              contestar(rol) { c.rol = rol; c.contestada = true; alCambiar(); },
            });
            if (q) q.nodo.replaceWith(nueva.nodo); else preguntas.appendChild(nueva.nodo);
            q = { ...nueva, firma };
            huecos.set(i, q);
          }
          q.pendiente = !c.contestada;
          q.marcar(c.contestada ? c.rol : null);
        });
        const toca = faltaDecirCuanto();
        if (toca && !huecos.has('meses')) {
          const q = createElement('div', 'traer-pregunta');
          const mal = createElement('p', 'traer-mal traer-mal--error');
          const d = selectorDeMeses(() => { quitarMal(); alCambiar(); });
          const quitarMal = () => { mal.textContent = ''; d.campo.removeAttribute('aria-invalid'); };
          q.append(createElement('p', 'traer-pregunta__texto', TEXTOS.cadaCuantoSeRevisan), createElement('p', 'traer-nota', TEXTOS.cadaCuantoAyuda), d.nodo, mal);
          preguntas.appendChild(q);
          huecos.set('meses', { nodo: q, quejarse() { mal.textContent = TEXTOS.faltaContestar; d.campo.setAttribute('aria-invalid', 'true'); d.campo.focus(); } });
        } else if (!toca && huecos.has('meses')) { huecos.get('meses').nodo.remove(); huecos.delete('meses'); }
        if (huecos.has('meses')) huecos.get('meses').pendiente = meses === null;
        pintarLasDeCuota();
        preguntas.hidden = huecos.size === 0;
      }

      /** Las de la cuota, solo si el archivo trae importes. Ninguna viene contestada: con una respuesta de más se facturaría mal. */
      function pintarLasDeCuota() {
        const hay = conImportes().length > 0;
        const radios = (cual, texto, ayuda, respuestas) => pregunta({ texto, ayuda, nombre: 'traer-cuota-' + cual, respuestas, contestar(v) { deCuota[cual] = v; alCambiar(); } });
        const ejemplo = conImportes().map((c) => muestrasDe(c)[0]).join(' · ');
        const todas = {
          conIva: [hay, () => radios('conIva', CUOTAS.llevanIva, poner(TEXTOS.porEjemplo, { muestras: ejemplo }), [[true, CUOTAS.conIva], [false, CUOTAS.sinIva]])],
          iva: [hay && !conRol('iva').length, () => radios('iva', CUOTAS.queIva, TEXTOS.cadaCuantoAyuda, window.tiposDeIva.TIPOS_ES.map((n) => [n / 100, poner(CUOTAS.iva, { iva: n })]))],
          meses: [hay && !conRol('cada_factura').length, () => {
            const q = createElement('div', 'traer-pregunta');
            const mal = createElement('p', 'traer-mal traer-mal--error');
            const elegido = new Map(deCuota.meses === null ? [] : [[String(deCuota.meses), cada(deCuota.meses)]]);
            const d = window.filtroDesplegable({ clave: 'cuota-meses', rotulo: TEXTOS.cadaCuanto, unico: true, elegidos: elegido, alCambiar() { deCuota.meses = Number([...elegido.keys()][0]); mal.textContent = ''; d.campo.removeAttribute('aria-invalid'); alCambiar(); } });
            d.ponerOpciones(MESES.map((v) => ({ valor: String(v), nombre: cada(v) })));
            q.append(createElement('p', 'traer-pregunta__texto', CUOTAS.cadaCuanto), createElement('p', 'traer-nota', CUOTAS.cadaCuantoAyuda), d.nodo, mal);
            return { nodo: q, marcar() {}, quejarse() { mal.textContent = TEXTOS.faltaContestar; d.campo.setAttribute('aria-invalid', 'true'); d.campo.focus(); } };
          }],
          cuando: [hay, () => radios('cuando', CUOTAS.cuando, '', CUANDO.map(([v, clave]) => [v, CUOTAS[clave]]))],
        };
        Object.entries(todas).forEach(([cual, [toca, hacer]]) => {
          const id = 'cuota-' + cual;
          if (toca && !huecos.has(id)) { const q = hacer(); huecos.set(id, q); preguntas.appendChild(q.nodo); }
          if (!toca && huecos.has(id)) { huecos.get(id).nodo.remove(); huecos.delete(id); }
          if (toca) { const q = huecos.get(id); q.pendiente = deCuota[cual] === null; q.marcar(deCuota[cual]); }
        });
        preguntas.hidden = huecos.size === 0;
      }

      const cual = new Map([[String(filaCabecera), nombreDeFila(filaCabecera)]]);
      const deTitulos = window.filtroDesplegable({
        clave: 'fila-de-titulos', rotulo: TEXTOS.filaDeTitulos, unico: true, elegidos: cual,
        alCambiar() {
          const [v] = cual.keys();
          filaCabecera = v === 'null' ? null : Number(v);
          previa = null;
          releer();
        },
      });
      const cuantasFilas = Array.from({ length: Math.min(nFilas, FILAS_CON_TITULOS) }, (_, i) => i + 1);
      if (filaCabecera > FILAS_CON_TITULOS) cuantasFilas.push(filaCabecera);
      deTitulos.ponerOpciones([null, ...cuantasFilas].map((n) => ({ valor: String(n), nombre: nombreDeFila(n) })));
      const extras = createElement('div', 'traer-extras');
      extras.appendChild(deTitulos.nodo);
      if (origen === 'csv') {
        // El mismo texto que en los otros dos importadores, ya firmado.
        extras.appendChild(boton('acentos', createElement('button', 'traer-enlace', '¿Se ven raros los acentos? Probar de otra forma'), (b) => {
          codificacion = codificacion === 'windows-1252' ? 'utf-8' : 'windows-1252';
          pedir(b, TEXTOS.leyendo, proponer, () => { pintar(2); enfocar(zona.querySelector('[data-traer="acentos"]')); });
        }));
      }

      const pie = createElement('div', 'traer-pie');
      const seguir = boton('seguir', createElement('button', 'btn btn-primary', TEXTOS.seguir), (b) => {
        if (ocupado) return;
        quitarError();
        const pendiente = [...huecos.values()].find((q) => q.pendiente);
        if (pendiente) { pendiente.quejarse(); return; }
        const doble = columnas.findIndex((c) => c.rol !== 'ignorar' && conRol(c.rol).length > 1);
        if (doble >= 0) { mandos[doble].d.campo.focus(); return; }
        if (!conRol('cliente').length && !conRol('nif').length) { decirError(TEXTOS.faltaCliente, pie); return; }
        pedir(b, TEXTOS.comprobando, comprobar, () => ir(3));
      });
      pie.append(boton('otro', createElement('button', 'btn btn-secondary', TEXTOS.otroArchivo), () => ir(1)), seguir);

      /** Con otra fila de títulos cambian los títulos y las muestras. Hace falta saber ya cuál es el cliente: sin él no contesta. */
      function releer() {
        if (!conRol('cliente').length && !conRol('nif').length) return;
        pedir(seguir, TEXTOS.comprobando, () => analizar(cuerpoDelPlan()).then((r) => {
          columnas.forEach((c, i) => { c.cabecera = r.columnas[i].cabecera; c.muestras = r.columnas[i].muestras; });
        }), () => { pintar(2); enfocar(zona.querySelector('[data-filtro="fila-de-titulos"]')); });
      }
      function pedir(b, texto, que, hecho) {
        const soltar = esperar(b, texto);
        const mio = ++pedida;
        que().then(() => { if (mio === pedida) { soltar(); hecho(); } }).catch((err) => {
          if (mio !== pedida) return;
          soltar();
          if (!(err && err.handled)) decirError(fraseDelError(err, TEXTOS.errorComprobar), pie);
        });
      }

      caja.append(preguntas, lista, extras, pie);
      zona.appendChild(caja);
      repasar(); // sin tirar lo comprobado: volver a mirar las columnas no las cambia
    }
    const nombreDeFila = (n) => (n === null ? TEXTOS.sinFilaDeTitulos : poner(TEXTOS.fila, { n }));

    /** Una pregunta con dos o tres respuestas a la vista: radios de verdad, en recuadros. */
    function pregunta({ texto, ayuda, nombre, respuestas, contestar }) {
      const campo = createElement('fieldset', 'traer-pregunta');
      campo.appendChild(createElement('legend', 'traer-pregunta__texto', texto));
      if (ayuda) campo.appendChild(createElement('p', 'traer-nota traer-nota--corta', ayuda));
      const fila = createElement('div', 'traer-respuestas');
      const mal = createElement('p', 'traer-mal traer-mal--error');
      mal.id = nombre + '-mal';
      const radios = respuestas.map(([valor, clave, literal]) => {
        const etiqueta = createElement('label', 'traer-respuesta');
        const radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = nombre;
        radio.value = String(valor);
        radio.addEventListener('change', () => { mal.textContent = ''; contestar(valor); });
        etiqueta.append(radio, createElement('span', '', literal || TEXTOS[clave] || clave)); // o la frase entera, si lleva algo dentro
        fila.appendChild(etiqueta);
        return radio;
      });
      campo.append(fila, mal);
      return {
        nodo: campo,
        marcar(valor) { radios.forEach((r) => { r.checked = r.value === String(valor); }); },
        quejarse() { mal.textContent = TEXTOS.faltaContestar; radios[0].setAttribute('aria-describedby', mal.id); radios[0].focus(); },
      };
    }
    /** Cada cuántos meses. Las dos primeras son las que tienen lista de serie. */
    function selectorDeMeses(alElegir) {
      const nombre = (v) => (v === SIN_REVISION ? TEXTOS.sinRevision : cada(v));
      const elegido = new Map(meses === null ? [] : [[String(meses), nombre(meses)]]);
      const d = window.filtroDesplegable({
        clave: 'meses', rotulo: TEXTOS.cadaCuanto, unico: true, elegidos: elegido,
        alCambiar() { const [v] = elegido.keys(); meses = v === SIN_REVISION ? v : Number(v); alElegir(); },
      });
      d.ponerOpciones([...MESES, SIN_REVISION].map((v) => ({ valor: String(v), nombre: nombre(v), detalle: v === 3 ? TEXTOS.trimestral : v === 12 ? TEXTOS.anual : '' })));
      return d;
    }

    // ── 3 · REVISAR ─────────────────────────────────────────────────────────────────────────────────────────────────────
    const comprobar = () => {
      const con = { cuerpo: { ...cuerpoDelPlan(), crearSitios }, meses };
      return analizar(con.cuerpo).then((r) => { previa = r; comprobado = con; });
    };

    function pintarRevisar() {
      const r = previa;
      const n = r.crear.instalaciones;
      const nCuotas = r.crear.cuotas || 0, enLasTuyas = r.crear.cuotasEnLasQueYaEstan || 0;
      const deLasCuotas = r.preguntasDeCuota;
      const sinContestar = Boolean(deLasCuotas && deLasCuotas.faltaContestar.length);
      const deLista = r.preguntasDeLista || [];
      const sinLista = deLista.some((p) => p.elegida === null);
      const resumen = createElement('section', 'data-card traer-caja traer-resumen');
      const dice = createElement('div', 'traer-resumen__dice');
      dice.appendChild(createElement('h3', 'traer-cuantas', n ? cuantos(n, TEXTOS.seCrearanUna, TEXTOS.seCrearanVarias) : nCuotas ? cuantos(nCuotas, CUOTAS.soloUna, CUOTAS.soloVarias) : sinContestar ? CUOTAS.antesContesta : TEXTOS.noSeCreaNinguna));
      if (n) {
        dice.append(createElement('p', 'traer-dice', poner(TEXTOS.conLoSuyo, { detectores: detectores(r.crear.detectores), revisiones: revisiones(r.crear.planes) })),
          ...lineaDeSitios(r.crear.sitios, SITIOS.seCreaUno, SITIOS.seCreanVarios),
          ...lineaDeSitios(nCuotas, CUOTAS.tambienUna, CUOTAS.tambienVarias));
        if (enLasTuyas) dice.appendChild(createElement('p', 'traer-dice', poner(CUOTAS.deLasTuyas, { n: miles(enLasTuyas) })));
      } else if (nCuotas) dice.appendChild(createElement('p', 'traer-dice', CUOTAS.enLasTuyas));
      if (n || nCuotas) dice.appendChild(createElement('p', 'traer-nota', (nCuotas ? CUOTAS.sinFactura + ' ' : '') + TEXTOS.sinAvisos));
      const pie = createElement('div', 'traer-pie');
      pie.appendChild(boton('columnas', createElement('button', 'btn btn-secondary', TEXTOS.cambiarColumnas), () => ir(2)));
      const faltanListas = r.faltanListas.length > 0;
      if (n || nCuotas) {
        const crear = boton('crear', createElement('button', 'btn btn-primary', n ? cuantos(n, TEXTOS.crearUna, TEXTOS.crearVarias) : cuantos(nCuotas, CUOTAS.ponerUna, CUOTAS.ponerVarias)), ejecutar);
        crear.disabled = faltanListas;
        if (sinContestar) crear.disabled = true; // el servidor tampoco lo haría
        if (sinLista) crear.disabled = true;
        if (faltanListas || sinContestar || sinLista) {
          const porque = createElement('p', 'traer-nota traer-porque', [sinContestar && CUOTAS.antesContesta, sinLista && CUAL_LISTA.antesElige, faltanListas && TEXTOS.antesLasListas].filter(Boolean).join(' '));
          porque.id = 'traer-porque';
          crear.setAttribute('aria-describedby', porque.id);
          dice.appendChild(porque);
        }
        pie.appendChild(crear);
      }
      resumen.append(dice, pie);
      zona.appendChild(resumen);
      if (deLasCuotas) zona.append(...preguntasDeLasCuotas(deLasCuotas));
      zona.append(...deLista.map(preguntaDeLista));
      if (faltanListas) zona.appendChild(bloqueDeListas(r.faltanListas));
      if (r.clientesNoEncontrados.length) zona.appendChild(bloqueDeClientes(r.clientesNoEncontrados));
      const deSitioNuevo = r.filas.filter((f) => f.estado === 'importar' && (f.crea.newSite || f.dudas.some((d) => d.motivo === 'sitio_no_encontrado'))).length;
      if (deSitioNuevo) zona.appendChild(bloqueDeSitios(deSitioNuevo));
      const sinDecir = r.filas.filter((f) => f.estado === 'importar' && f.dudas.some((d) => d.motivo === 'sin_periodicidad')).length;
      if (sinDecir && comprobado.meses === null) zona.appendChild(bloqueDePeriodicidad(sinDecir));
      zona.appendChild(listaDeFilas(r));
    }

    /** Vuelve a preguntar con lo que haya cambiado fuera (listas, clientes) o aquí (cada cuánto), y repinta este paso. */
    function otraVez(b, antes) {
      if (ocupado) return;
      quitarError();
      const mio = ++pedida;
      const soltar = esperar(b, TEXTOS.comprobando);
      const bloque = b.closest('section');
      Promise.resolve(antes ? antes() : null).then(() => {
        if (mio === pedida) return comprobar().then(() => { if (mio === pedida) { ocupado = false; pintar(3); enfocar(zona.querySelector('h3')); } });
        return null;
      }).catch((err) => {
        if (mio !== pedida) return;
        soltar();
        if (!(err && err.handled)) decirError(err && err.deListas ? TEXTOS.errorListas : fraseDelError(err, TEXTOS.errorComprobar), bloque.lastElementChild);
      });
    }

    function bloque(tituloDelBloque, ayuda) {
      const caja = createElement('section', 'data-card traer-caja traer-bloque');
      caja.append(createElement('h4', 'traer-bloque__titulo', tituloDelBloque), createElement('p', 'traer-dice', ayuda));
      return caja;
    }
    function bloqueDeListas(claves) {
      const nombres = { alarma_anual: TEXTOS.listaAnual, alarma_trimestral: TEXTOS.listaTrimestral };
      const listas = claves.map((c) => nombres[c] || c).reduce((a, b) => poner(TEXTOS.yLista, { a, b }));
      const caja = bloque(poner(claves.length === 1 ? TEXTOS.faltaUnaLista : TEXTOS.faltanListas, { listas }), TEXTOS.faltanListasAyuda);
      const pie = createElement('div', 'traer-bloque__pie');
      pie.appendChild(boton('listas', createElement('button', 'btn btn-secondary', TEXTOS.crearListas), (b) => otraVez(b, async () => {
        // De una en una. Hacer dos veces la misma no la repite: el servidor devuelve la que ya hay.
        try {
          for (const clave of claves) await apiRequest('/admin/maintenance/listas', { method: 'POST', body: JSON.stringify({ clave }) });
        } catch (err) { if (err) err.deListas = true; throw err; }
      })));
      caja.appendChild(pie);
      return caja;
    }
    function bloqueDeClientes(clientes) {
      const filas = clientes.reduce((t, c) => t + c.filas.length, 0);
      const caja = bloque(cuantos(clientes.length, TEXTOS.unClienteNoEsta, TEXTOS.variosClientesNoEstan), cuantos(filas, TEXTOS.unaFilaSinCliente, TEXTOS.variasFilasSinCliente));
      const lista = createElement('ul', 'traer-lista');
      const deCliente = (c) => {
        const li = createElement('li', '');
        const donde = c.filas.length > 4 ? poner(TEXTOS.yFilasMas, { filas: c.filas.slice(0, 3).join(', '), n: miles(c.filas.length - 3) }) : c.filas.join(', ');
        li.append(createElement('strong', '', c.cliente || c.nif), createElement('span', 'traer-lista__detalle',
          [c.cliente ? c.nif : '', c.filas.length === 1 ? poner(TEXTOS.enLaFila, { n: donde }) : poner(TEXTOS.enLasFilas, { filas: donde })].filter(Boolean).join(' · ')));
        return li;
      };
      const porFilas = clientes.slice().sort((a, b) => b.filas.length - a.filas.length); // los que más filas dejan fuera, primero
      lista.append(...porFilas.slice(0, CLIENTES_A_LA_VISTA).map(deCliente));
      caja.appendChild(lista);
      const pie = createElement('div', 'traer-bloque__pie');
      const comprobarOtra = boton('comprobar', createElement('button', 'btn btn-secondary', TEXTOS.comprobarOtraVez), (b) => otraVez(b));
      pie.append(boton('clientes', createElement('button', 'btn btn-secondary', TEXTOS.traerClientes),
        () => abrirClientes(() => { if (comprobarOtra.isConnected) otraVez(comprobarOtra); })), comprobarOtra);
      if (clientes.length > CLIENTES_A_LA_VISTA) {
        const todos = boton('todos', createElement('button', 'traer-enlace', poner(TEXTOS.verTodos, { n: miles(clientes.length) })), () => {
          const antes = lista.children.length;
          lista.append(...porFilas.slice(antes).map(deCliente));
          lista.classList.add('traer-lista--larga');
          lista.tabIndex = 0; // con el teclado, si no, no se puede bajar por ella
          todos.remove();
          lista.focus();
        });
        caja.appendChild(todos);
      }
      caja.appendChild(pie);
      return caja;
    }
    /** Las dos que solo se saben tras leer las filas, con un ejemplo de las suyas. Contestarla vuelve a comprobar: se crea lo que se ve. */
    function preguntasDeLasCuotas({ hasta, decimal }) {
      const bloques = [];
      const una = (cual, { filas }, texto, respuestas) => {
        const caja = createElement('section', 'data-card traer-caja traer-bloque');
        const antes = deCuota[cual];
        const ayuda = createElement('p', 'traer-nota traer-nota--corta', cuantos(filas, CUOTAS.unaFilaAsi, CUOTAS.variasFilasAsi));
        const q = pregunta({
          texto, ayuda: '', nombre: 'traer-cuota-' + cual, respuestas,
          contestar(v) {
            if (ocupado) { q.marcar(deCuota[cual]); return; }
            quitarError();
            deCuota[cual] = v;
            const soltar = esperar(ayuda, TEXTOS.comprobando);
            const mio = ++pedida;
            comprobar().then(() => {
              if (mio !== pedida) return;
              ocupado = false;
              pintar(3);
              const campos = [...zona.querySelectorAll('input')];
              enfocar(campos.find((c) => c.name === 'traer-cuota-' + cual && c.checked) || zona.querySelector('h3'));
            }).catch((err) => {
              deCuota[cual] = antes;
              if (mio !== pedida) return;
              soltar();
              q.marcar(antes);
              if (!(err && err.handled)) decirError(fraseDelError(err, TEXTOS.errorComprobar), q.nodo);
            });
          },
        });
        q.marcar(antes);
        caja.append(q.nodo, ayuda);
        bloques.push(caja);
      };
      if (decimal) {
        const { PREGUNTA, lecturasDe } = catalogo();
        const l = lecturasDe(decimal.ejemplo);
        if (l) una('decimal', decimal, PREGUNTA[l.signo === '.' ? 'punto' : 'coma'](l.valor), [[l.miles.decimal, PREGUNTA.miles(l.miles.texto)], [l.decimales.decimal, PREGUNTA.decimales(l.decimales.texto)]]);
      }
      if (hasta) una('hasta', hasta, poner(CUOTAS.queDiaEs, { fecha: enDia(hasta.ejemplo) }), [['cubierto', poner(CUOTAS.cubierto, { dia: enDia(alDiaSiguiente(hasta.ejemplo)) })], ['empieza', poner(CUOTAS.empieza, { dia: enDia(hasta.ejemplo) })]]);
      return bloques;
    }
    /** Con varias listas del mismo plazo no elige YaQu. Contestarla vuelve a comprobar; si no se puede, se queda como estaba. */
    function preguntaDeLista({ meses: m, filas, opciones, elegida }) {
      const caja = createElement('section', 'data-card traer-caja traer-bloque');
      const ayuda = createElement('p', 'traer-nota traer-nota--corta', cuantos(filas, CUAL_LISTA.unaFila, CUAL_LISTA.variasFilas));
      const nombre = 'traer-lista-' + m;
      const q = pregunta({
        texto: m === 1 ? CUAL_LISTA.cadaMes : poner(CUAL_LISTA.cadaMeses, { n: m }), ayuda: '', nombre,
        respuestas: opciones.map((o) => [o.id, '', o.name]),
        contestar(suya) {
          if (ocupado) { q.marcar(elegida); return; }
          quitarError();
          const antes = new Map(listaDe);
          listaDe.set(m, suya);
          const soltar = esperar(ayuda, TEXTOS.comprobando);
          const mio = ++pedida;
          comprobar().then(() => {
            if (mio !== pedida) return;
            ocupado = false;
            pintar(3);
            enfocar([...zona.querySelectorAll('input')].find((c) => c.name === nombre && c.checked) || zona.querySelector('h3'));
          }).catch((err) => {
            listaDe = antes;
            if (mio !== pedida) return;
            soltar();
            q.marcar(elegida);
            if (!(err && err.handled)) decirError(fraseDelError(err, TEXTOS.errorComprobar), q.nodo);
          });
        },
      });
      q.marcar(elegida);
      caja.append(q.nodo, ayuda);
      return caja;
    }
    /** Marcarla o desmarcarla vuelve a comprobar: se crea lo que se ve. Si no se ha podido, se queda como estaba. */
    function bloqueDeSitios(n) {
      const caja = bloque(cuantos(n, SITIOS.unaSinSitio, SITIOS.variasSinSitio), SITIOS.ayuda);
      const etiqueta = createElement('label', 'traer-respuesta');
      const casilla = document.createElement('input');
      casilla.type = 'checkbox';
      casilla.dataset.traer = 'crear-sitios';
      casilla.checked = crearSitios;
      const dice = createElement('span', '', SITIOS.casilla);
      casilla.addEventListener('change', () => {
        if (ocupado) { casilla.checked = crearSitios; return; }
        quitarError();
        const antes = crearSitios;
        crearSitios = casilla.checked;
        casilla.disabled = true;
        const soltar = esperar(dice, TEXTOS.comprobando);
        const mio = ++pedida;
        comprobar().then(() => {
          if (mio !== pedida) return;
          ocupado = false;
          pintar(3);
          enfocar(zona.querySelector('[data-traer="crear-sitios"]') || zona.querySelector('h3'));
        }).catch((err) => {
          crearSitios = antes;
          if (mio !== pedida) return;
          soltar();
          casilla.disabled = false;
          casilla.checked = antes;
          if (!(err && err.handled)) decirError(fraseDelError(err, TEXTOS.errorComprobar), pie);
        });
      });
      etiqueta.append(casilla, dice);
      const pie = createElement('div', 'traer-bloque__pie');
      pie.appendChild(etiqueta);
      caja.appendChild(pie);
      return caja;
    }
    function bloqueDePeriodicidad(n) {
      const caja = bloque(cuantos(n, TEXTOS.unaSinPeriodicidad, TEXTOS.variasSinPeriodicidad), TEXTOS.sinPeriodicidadAyuda);
      const pie = createElement('div', 'traer-bloque__pie traer-bloque__pie--campo');
      const d = selectorDeMeses(() => { quitarError(); aplicarMeses.disabled = false; });
      const aplicarMeses = boton('meses', createElement('button', 'btn btn-secondary', TEXTOS.comprobarOtraVez), (b) => otraVez(b));
      aplicarMeses.disabled = true;
      pie.append(d.nodo, aplicarMeses);
      caja.appendChild(pie);
      return caja;
    }

    // ── La lista fila a fila ────────────────────────────────────────────────────────────────────────────────────────────
    const montonDe = (f) => (f.estado === 'rechazada' ? 'no_entra' : f.estado === 'ignorada' ? 'se_salta' : f.dudas.some((d) => AVISOS[d.motivo]) ? 'aviso' : 'entra');

    function listaDeFilas(r) {
      const deQuien = new Map(); // las de un cliente que no se encuentra: de quién son solo se sabe por aquí
      r.clientesNoEncontrados.forEach((c) => c.filas.forEach((n) => deQuien.set(n, c.cliente || c.nif)));
      // La letra va siempre: dos columnas pueden llamarse igual. El título lo escribió la persona: es texto, nunca HTML.
      const enQueColumnas = (de) => (de.columnas || []).map((i) => {
        const c = r.columnas[i];
        return poner(TEXTOS.columna, { letra: comun().letraColumna(i) }) + (c && c.cabecera ? ' ' + poner(DONDE.titulo, { titulo: c.cabecera }) : '');
      });
      const filas = r.filas.filter((f) => f.motivo !== 'cabecera').map((f) => {
        const monton = montonDe(f);
        // Una fila que no entra dice por qué, y de sus dudas solo las que lo explican (el NIF que no vale).
        const dice = [...(f.motivo ? [{ clave: 'm-' + f.motivo, texto: motivoDe(f.motivo), columnas: enQueColumnas(f), fuerte: monton === 'no_entra' }] : []),
          ...f.dudas.filter((d) => AVISOS[d.motivo] || NOTAS[d.motivo]).map((d) => ({
            clave: 'd-' + d.motivo, texto: AVISOS[d.motivo] || NOTAS[d.motivo], valor: valorDe(d), columnas: enQueColumnas(d), fuerte: Boolean(AVISOS[d.motivo]) && monton === 'aviso',
          }))].filter((x, i, todos) => x.texto && todos.findIndex((y) => igualQue(y) === igualQue(x)) === i); // «12; 12» en los detectores es una sola cosa que decir
        const c = f.crea;
        const nuevo = c && c.newSite;
        if (nuevo) dice.push({ clave: 's-nuevo', texto: SITIOS.enLaFila, valor: [...new Set([nuevo.name, nuevo.address, nuevo.postalCode, nuevo.city])].filter(Boolean).join(', ') });
        const ya = f.estado === 'completar' ? f.instalacion : null; // ya estaba: solo se le pone la cuota
        if (ya) dice.push({ clave: 's-cuota', texto: CUOTAS.seCompleta });
        const no = f.leida || { nombre: '', cliente: deQuien.get(f.fila) || '' }; // las que no se crean, como las llama su archivo
        const quien = c ? c.name : ya ? ya.name : no.nombre || no.cliente;
        const donde = ya ? (ya.customerName !== ya.name ? ya.customerName : '') : c ? [c.customerName !== c.name && c.customerName, ((c.site || nuevo) && (c.site || nuevo).name) || c.location].filter(Boolean).join(' · ') : no.cliente !== quien ? no.cliente : '';
        return { f, monton, dice, quien, donde, busca: llano([f.fila, quien, donde, c && c.contractRef, c && c.externalRef].filter(Boolean).join(' ')) };
      }).sort((a, b) => MONTONES.indexOf(a.monton) - MONTONES.indexOf(b.monton) || a.f.fila - b.f.fila);

      const caja = createElement('section', 'data-card traer-filas');
      const cabecera = createElement('div', 'traer-filas__cabeza');
      cabecera.appendChild(createElement('h4', 'traer-subtitulo', TEXTOS.filas));
      const cifras = createElement('div', 'traer-cifras');
      let monton = null;
      let q = '';
      const quePasa = new Map();
      const escrito = { texto: '' };
      const TEXTO_DEL_MONTON = { no_entra: [TEXTOS.noEntraUna, TEXTOS.noEntran], aviso: [TEXTOS.conAvisoUna, TEXTOS.conAviso], se_salta: [TEXTOS.seSaltaUna, TEXTOS.seSaltan], entra: [TEXTOS.entraUna, TEXTOS.entran] };
      const botones = MONTONES.map((m) => {
        const n = filas.filter((x) => x.monton === m).length;
        const b = boton('monton-' + m, createElement('button', `traer-cifra traer-cifra--${m}`, cuantos(n, ...TEXTO_DEL_MONTON[m])), () => { monton = monton === m ? null : m; aplicar(); });
        b.disabled = n === 0;
        cifras.appendChild(b);
        return [m, b];
      });

      const barra = createElement('div', 'traer-filtros');
      const buscador = createElement('div', 'filtro filtro--buscar');
      const entrada = createElement('input', 'filtro__campo mant-buscar');
      entrada.type = 'search';
      entrada.id = 'traer-buscar';
      entrada.autocomplete = 'off';
      entrada.placeholder = TEXTOS.queBuscar;
      const rotulo = createElement('label', 'filtro__rotulo', TEXTOS.buscar);
      rotulo.htmlFor = entrada.id;
      buscador.append(rotulo, entrada);
      let espera = 0;
      entrada.addEventListener('input', () => { clearTimeout(espera); espera = setTimeout(() => { q = llano(entrada.value); aplicar(); }, 200); });
      const d = window.filtroDesplegable({ clave: 'que-pasa', rotulo: TEXTOS.quePasa, escrito, elegidos: quePasa, alCambiar: () => aplicar(), rotuloDeVer: () => '' });
      const quitar = boton('quitar', createElement('button', 'traer-enlace', TEXTOS.quitarFiltros), () => {
        clearTimeout(espera);
        monton = null;
        q = '';
        entrada.value = '';
        d.vaciar();
        aplicar();
        entrada.focus();
      });
      barra.append(buscador, d.nodo);
      cabecera.append(cifras, barra);

      const tabla = createElement('table', 'traer-tabla');
      const cabezaTabla = document.createElement('thead');
      const tr = document.createElement('tr');
      [['traer-th-fila', TEXTOS.colFila], ['', TEXTOS.colInstalacion], ['traer-th-crea', TEXTOS.colSeCrea], ['traer-th-mirar', TEXTOS.colMirar]].forEach(([clase, texto]) => {
        const th = createElement('th', clase, texto);
        th.scope = 'col';
        tr.appendChild(th);
      });
      cabezaTabla.appendChild(tr);
      const cuerpo = document.createElement('tbody');
      tabla.append(cabezaTabla, cuerpo);
      const pie = createElement('div', 'traer-filas__pie');
      const seVen = createElement('p', 'traer-nota traer-nota--corta');
      seVen.setAttribute('role', 'status');
      const mas = boton('ver-mas', createElement('button', 'btn btn-secondary', TEXTOS.verMas), () => {
        const primera = cuerpo.children.length;
        anadir();
        if (mas.hidden) enfocar(cuerpo.children[primera]);
      });
      pie.append(seVen, quitar, mas);

      let vistas = [];
      function anadir() {
        const desde = cuerpo.children.length;
        cuerpo.append(...vistas.slice(desde, desde + FILAS_POR_TANDA).map(filaPintada));
        const n = cuerpo.children.length;
        mas.hidden = n >= vistas.length;
        seVen.textContent = vistas.length ? poner(TEXTOS.seVen, { n: miles(n), total: miles(vistas.length) }) : TEXTOS.ningunaFila;
      }
      function aplicar() {
        const pasaTexto = (x) => !q || x.busca.includes(q);
        const buscado = llano(escrito.texto);
        const pasaQue = (x) => (quePasa.size ? x.dice.some((y) => quePasa.has(y.clave)) : !buscado || x.dice.some((y) => llano(y.texto).includes(buscado)));
        const pasaMonton = (x) => !monton || x.monton === monton;
        vistas = filas.filter((x) => pasaMonton(x) && pasaTexto(x) && pasaQue(x));
        botones.forEach(([m, b]) => b.setAttribute('aria-pressed', String(m === monton)));
        const opciones = new Map(); // con lo demás puesto, cuántas filas hay de cada
        filas.forEach((x) => { if (pasaMonton(x) && pasaTexto(x)) new Map(x.dice.map((y) => [y.clave, y.texto])).forEach((texto, clave) => { const o = opciones.get(clave) || { valor: clave, nombre: texto, n: 0 }; o.n += 1; opciones.set(clave, o); }); });
        d.ponerOpciones([...opciones.values()].sort((a, b) => b.n - a.n));
        quitar.hidden = !monton && !q && !quePasa.size && !buscado;
        tabla.hidden = !vistas.length;
        cuerpo.replaceChildren();
        anadir();
      }
      caja.append(cabecera, tabla, pie);
      aplicar();
      return caja;
    }
    /** Lo que ponía el archivo, o con qué se ha topado. Los meses y las fechas ya leídas, como se leen. */
    function valorDe(duda) {
      if (!duda.valor) return '';
      if (duda.motivo === 'cuota_no_cuadra') return enEuros(duda.valor);
      if (duda.motivo === 'sin_lista_de_esos_meses' || duda.motivo === 'cuota_de_otro_periodo') return cada(Number(duda.valor)).toLowerCase();
      return /^\d{4}-\d{2}-\d{2}$/.test(duda.valor) ? enDia(duda.valor) : duda.valor;
    }
    /** Dos avisos que se leerían igual. */
    const igualQue = (x) => JSON.stringify([x.texto, x.valor || '', x.columnas]);
    function filaPintada({ f, monton, dice, quien, donde }) {
      const tr = createElement('tr', 'traer-fila traer-fila--' + monton);
      tr.dataset.fila = String(f.fila);
      const celda = (clase, ...dentro) => { const td = createElement('td', clase); td.append(...dentro.filter(Boolean)); tr.appendChild(td); };
      celda('traer-td-fila', createElement('span', 'traer-solo-movil', TEXTOS.colFila + ' '), String(f.fila));
      celda('traer-td-quien', quien && createElement('span', 'traer-quien', quien), donde && createElement('span', 'traer-donde', donde));
      const c = f.crea || (f.cuota && { elements: [] });
      const deCobro = f.cuota ? [poner(CUOTAS.enLaFila, { total: enEuros(f.cuota.total), cada: cada(f.cuota.intervalMonths).toLowerCase() }), f.cuota.firstPeriodStart && poner(CUOTAS.desde, { fecha: enDia(f.cuota.firstPeriodStart) })] : [];
      if (c) {
        const lineas = [c.joinsRow && poner(TEXTOS.seSumaA, { n: c.joinsRow }), c.plan && poner(TEXTOS.revisionCada, { cada: cada(c.plan.intervalMonths), fecha: enDia(c.plan.nextDueOn) }),
          c.elements.length && detectores(c.elements.length), ...deCobro].filter(Boolean);
        celda('traer-td-crea', ...lineas.map((t) => createElement('span', 'traer-linea', t)));
      } else celda('traer-td-crea', createElement('span', 'traer-estado traer-estado--' + monton, monton === 'no_entra' ? TEXTOS.noEntra : TEXTOS.seSalta));
      celda('traer-td-mirar', ...dice.map((x) => {
        const p = createElement('span', 'traer-linea' + (x.fuerte ? ' traer-linea--' + monton : ''), x.texto + (x.valor ? ': ' : ''));
        if (x.valor) p.appendChild(createElement('span', 'traer-valor', x.valor));
        (x.columnas || []).forEach((t) => p.append(' ', createElement('span', 'traer-en-columna', t)));
        return p;
      }));
      return tr;
    }

    function ejecutar(b) {
      if (ocupado) return;
      quitarError();
      const mio = ++pedida;
      const soltar = esperar(b, previa.crear.instalaciones ? TEXTOS.creando : CUOTAS.poniendo);
      let antes = null; // los lotes que había; `null`, no se sabe
      let mandado = 0;
      pedirLotes().then((l) => { antes = l; }, () => {}).then(() => { mandado = Date.now(); return apiRequest('/admin/maintenance/import/ejecutar', {
        method: 'POST', body: JSON.stringify({ fichero, codificacion: codificacion || undefined, huella: previa.huella, ...comprobado.cuerpo }),
      }); }).then((r) => {
        final = { lote: r.lote, creado: r.creado, fuera: fueraDe(r.filas) };
        if (mio === pedida) ir(4);
      }).catch(async (err) => {
        if (mio !== pedida) return;
        const sinRespuesta = !(err && err.handled) && !(err && err.data && err.data.error && err.data.error !== 'internal_error') && !(err && err.status === 413);
        let creado = 'no-se-sabe';
        if (sinRespuesta) {
          b.textContent = NUEVOS.mirandoSiCreo;
          creado = await buscarLoMio(antes, mandado, () => mio === pedida);
          if (mio !== pedida) return;
        }
        soltar();
        if (err && err.handled) return;
        if (creado && creado.lote) {
          final = { lote: creado.lote, creado: { instalaciones: creado.instalaciones, detectores: creado.detectores, planes: creado.planes, sitios: previa.crear.sitios, cuotas: creado.cuotas }, fuera: fueraDe(previa.filas) };
          ir(4);
          return;
        }
        const pie = b.closest('.traer-pie');
        if (creado === null) { decirError(NUEVOS.noSeCreo, pie); return; }
        // Alguien ha quitado una lista entre medias: se vuelve a mirar y sale su aviso.
        if (err && err.data && ['faltan_listas', 'falta_contestar'].includes(err.data.error)) { otraVez(b); return; }
        decirError(fraseDelError(err, TEXTOS.noSabemosSiCreo), pie);
        if (sinRespuesta && !pie.querySelector('[data-traer="comprobar-tras-fallo"]')) {
          pie.insertBefore(boton('comprobar-tras-fallo', createElement('button', 'btn btn-secondary', TEXTOS.comprobarOtraVez), (x) => otraVez(x)), b);
        }
      });
    }

    function fueraDe(filas) {
      const fuera = {};
      filas.forEach((f) => { if (f.estado === 'rechazada') fuera[f.motivo] = (fuera[f.motivo] || 0) + 1; });
      return fuera;
    }
    /**
     * Se mandó crear y no llegó la respuesta. Devuelve el lote si es el nuestro, `null` si no se ha creado y 'no-se-sabe' si no
     * se puede afirmar. Otra persona puede estar importando a la vez: solo es nuestro uno que no estaba antes, con las mismas
     * cifras y las mismas instalaciones que se acaban de ver, y si es el único así.
     */
    async function buscarLoMio(antes, mandado, sigue) {
      if (!antes) return 'no-se-sabe';
      const estaban = new Set(antes.map((l) => l.lote));
      const desde = antes.reduce((max, l) => Math.max(max, Date.parse(l.createdAt)), 0); // la lista es corta: uno viejo puede asomar
      const nombres = previa.filas.filter((f) => f.instalacion || (f.crea && !f.crea.joinsRow)).map((f) => (f.instalacion || f.crea).name).sort().join('\n');
      const mirar = async () => {
        const nuevos = (await pedirLotes()).filter((l) => !estaban.has(l.lote) && Date.parse(l.createdAt) > desde);
        const mios = [];
        for (const l of nuevos.filter((x) => x.instalaciones === previa.crear.instalaciones && x.detectores === previa.crear.detectores && x.planes === previa.crear.planes && (x.cuotas || 0) === (previa.crear.cuotas || 0))) {
          const suya = await apiRequest(`/admin/maintenance/import/lote/${encodeURIComponent(l.lote)}/previa`);
          if ([...suya.seQuitan, ...suya.seQuedan, ...cuotasDeOtras(suya)].map((x) => x.name).sort().join('\n') === nombres) mios.push(l);
        }
        if (mios.length === 1) return mios[0];
        return nuevos.length ? 'no-se-sabe' : null;
      };
      for (;;) {
        const veredicto = await mirar().catch(() => 'no-se-sabe'); // sin conexión todavía: se vuelve a mirar
        if ((veredicto && veredicto.lote) || !sigue() || Date.now() - mandado > ESPERA_A_QUE_ACABE_MS) return veredicto;
        await new Promise((ok) => setTimeout(ok, CADA_CUANTO_SE_MIRA_MS));
      }
    }

    /** Las cuotas de un lote que van en instalaciones que no son suyas: ya estaban. */
    function cuotasDeOtras({ seQuitan, seQuedan, cuotas: suyas = { seQuitan: [], seQuedan: [] } }) {
      const delLote = new Set([...seQuitan, ...seQuedan].map((x) => x.id));
      return [...suyas.seQuitan, ...suyas.seQuedan].filter((c) => !delLote.has(c.id));
    }

    // ── 4 · LISTO, Y DESHACER ───────────────────────────────────────────────────────────────────────────────────────────
    function pintarListo() {
      const { lote, creado, fuera } = final;
      const n = creado.instalaciones;
      const caja = createElement('section', 'data-card traer-caja');
      caja.appendChild(createElement('h3', 'traer-cuantas', n ? cuantos(n, TEXTOS.creadaUna, TEXTOS.creadasVarias) : creado.cuotas ? cuantos(creado.cuotas, CUOTAS.puestaUna, CUOTAS.puestasVarias) : TEXTOS.creadaNinguna));
      if (n) caja.append(createElement('p', 'traer-dice', poner(TEXTOS.conLoSuyo, { detectores: detectores(creado.detectores), revisiones: revisiones(creado.planes) }) + (creado.planes ? ' ' + TEXTOS.yaSalen : '')), ...lineaDeSitios(creado.sitios, SITIOS.creadoUno, SITIOS.creadosVarios), ...lineaDeSitios(creado.cuotas, CUOTAS.puestaTambien, CUOTAS.puestasTambien));
      const motivos = Object.keys(fuera);
      if (motivos.length) {
        caja.appendChild(createElement('p', 'traer-pregunta__texto', cuantos(motivos.reduce((t, m) => t + fuera[m], 0), TEXTOS.unaFuera, TEXTOS.variasFuera)));
        const lista = createElement('ul', 'traer-lista');
        motivos.forEach((m) => lista.appendChild(createElement('li', '', `${motivoDe(m)}: ${miles(fuera[m])}`)));
        caja.appendChild(lista);
      }
      const pie = createElement('div', 'traer-pie');
      pie.append(boton('otra', createElement('button', 'btn btn-secondary', TEXTOS.traerOtro), () => { final = null; previa = null; columnas = []; ir(1); }),
        boton('ver', createElement('button', 'btn btn-primary', TEXTOS.verInstalaciones), salir));
      caja.appendChild(pie);
      zona.appendChild(caja);
      if (lote) zona.appendChild(bloqueDeDeshacer(lote));
    }

    function bloqueDeDeshacer(lote) {
      const caja = createElement('section', 'data-card traer-caja traer-bloque');
      caja.dataset.traer = 'bloque-deshacer';
      ponerDeshacer(caja, lote, { ayuda: TEXTOS.deshacerAyuda });
      return caja;
    }
    /** El botón, la previa y el quitar de un lote, dentro de `caja`. `deCual`: el id de lo que dice qué lote es. */
    function ponerDeshacer(caja, lote, { ayuda, deCual, alAcabar }) {
      function ofrecer(conFoco) {
        const b = boton('deshacer', createElement('button', 'btn btn-secondary', TEXTOS.deshacer), mirar);
        if (deCual) b.setAttribute('aria-describedby', deCual);
        const pie = createElement('div', 'traer-bloque__pie');
        pie.appendChild(b);
        caja.replaceChildren(...(ayuda ? [createElement('p', 'traer-dice', ayuda)] : []), pie);
        if (conFoco) b.focus();
        return pie;
      }
      const nadaQueda = (err) => err && err.status === 404;
      function acabar(...frases) {
        caja.replaceChildren(...frases);
        if (alAcabar) alAcabar();
        enfocar(caja.firstElementChild);
      }
      function mirar(b) {
        if (ocupado) return;
        quitarError();
        const soltar = esperar(b, TEXTOS.mirando);
        const mio = ++pedida;
        apiRequest(`/admin/maintenance/import/lote/${encodeURIComponent(lote)}/previa`).then((r) => { if (mio === pedida) { soltar(); preguntar(r); } }).catch((err) => {
          if (mio !== pedida) return;
          soltar();
          if (nadaQueda(err)) acabar(aviso('info', TEXTOS.yaNoHay));
          else if (!(err && err.handled)) decirError(fraseDelError(err, TEXTOS.errorPrevia), b.parentNode);
        });
      }
      const suma = (filas, k) => filas.reduce((t, x) => t + x[k], 0);
      function losQueSeQuedan(quedan, una = TEXTOS.seQuedaUna, varias = TEXTOS.seQuedanVarias) {
        if (!quedan.length) return [];
        const lista = createElement('ul', 'traer-lista' + (quedan.length > CLIENTES_A_LA_VISTA ? ' traer-lista--larga' : ''));
        if (quedan.length > CLIENTES_A_LA_VISTA) lista.tabIndex = 0;
        quedan.forEach((x) => {
          const li = createElement('li', '');
          li.append(createElement('strong', '', x.name), createElement('span', 'traer-lista__detalle', x.motivos.map((m) => SE_QUEDA[m]).filter(Boolean).join(', ')));
          lista.appendChild(li);
        });
        return [createElement('p', 'traer-pregunta__texto', cuantos(quedan.length, una, varias)), lista];
      }
      /** Las que no se quitan. Si la instalación es de este lote, su motivo ya sale con ella. */
      const cuotasQueSeQuedan = (r) => losQueSeQuedan(cuotasDeOtras(r).filter((c) => c.motivos), CUOTAS.seQuedaUna, CUOTAS.seQuedanVarias);
      function preguntar(r) {
        const { seQuitan, seQuedan, sitios } = r;
        const n = seQuitan.length;
        const nCuotas = r.cuotas ? r.cuotas.seQuitan.length : 0;
        const con = { n: miles(n), detectores: detectores(suma(seQuitan, 'detectores')), revisiones: revisiones(suma(seQuitan, 'planes')) };
        const dice = createElement('p', 'traer-bloque__titulo', n ? poner(n === 1 ? TEXTOS.seQuitaUna : TEXTOS.seQuitanVarias, con) : nCuotas ? cuantos(nCuotas, CUOTAS.seQuitaUna, CUOTAS.seQuitanVarias) : TEXTOS.nadaQueQuitar);
        const pie = createElement('div', 'traer-bloque__pie');
        pie.appendChild(boton('dejarlo', createElement('button', 'btn btn-secondary', TEXTOS.dejarlo), () => ofrecer(true)));
        if (n || nCuotas) pie.appendChild(boton('quitar-de-verdad', createElement('button', 'btn btn-danger', n ? cuantos(n, TEXTOS.quitarUna, TEXTOS.quitarVarias) : cuantos(nCuotas, CUOTAS.quitarUna, CUOTAS.quitarVarias)), quitar));
        caja.replaceChildren(dice, ...(n ? [...lineaDeSitios(sitios.length, SITIOS.seQuitaUno, SITIOS.seQuitanVarios), ...lineaDeSitios(nCuotas, CUOTAS.seQuitaTambien, CUOTAS.seQuitanTambien)] : []),
          ...(n || nCuotas ? [createElement('p', 'traer-dice', TEXTOS.noVuelve)] : []), ...cuotasQueSeQuedan(r), ...losQueSeQuedan(seQuedan), pie);
        enfocar(dice);
      }
      function quitar(b) {
        if (ocupado) return;
        const soltar = esperar(b, TEXTOS.quitando);
        const mio = ++pedida;
        apiRequest(`/admin/maintenance/import/lote/${encodeURIComponent(lote)}/deshacer`, { method: 'POST' }).then((r) => {
          if (mio !== pedida) return;
          soltar();
          const nCuotas = r.cuotas ? r.cuotas.seQuitan.length : 0;
          const soloCuotas = nCuotas > 0 && !r.seQuitan.length;
          acabar(aviso('success', soloCuotas ? cuantos(nCuotas, CUOTAS.quitadaUna, CUOTAS.quitadasVarias) : cuantos(r.seQuitan.length, TEXTOS.quitadaUna, TEXTOS.quitadasVarias)),
            ...lineaDeSitios(soloCuotas ? 0 : nCuotas, CUOTAS.quitadaTambien, CUOTAS.quitadasTambien), ...cuotasQueSeQuedan(r),
            ...lineaDeSitios(r.sitios.length, SITIOS.quitadoUno, SITIOS.quitadosVarios), ...losQueSeQuedan(r.seQuedan));
        }).catch((err) => {
          if (mio !== pedida) return;
          soltar();
          if (nadaQueda(err)) acabar(aviso('info', TEXTOS.yaNoHay));
          else if (!(err && err.handled)) decirError(fraseDelError(err, TEXTOS.noSabemosSiQuito), ofrecer(false));
        });
      }
      ofrecer(false);
    }

    return { nodo, irA, empezar() { pintar(final ? 4 : 1); enfocar(zona.querySelector('h3')); } };
  }

  // Para la prueba: los códigos que esta pantalla sabe decir, leídos de aquí.
  traerInstalaciones.textos = { TEXTOS, NUEVOS, SITIOS, CUOTAS, DONDE, ROLES, MOTIVOS, AVISOS, NOTAS, SE_QUEDA, motivoDe };
  window.traerInstalaciones = traerInstalaciones;
})();
