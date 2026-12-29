// public/dashboard/js/traerLista.js — SCRUM-2198ax · TRAER LA LISTA DE REVISIÓN DE LA EMPRESA
//
// Dos piezas de «Mantenimientos» → «Listas de revisión», que las llama `mantenimientosView.js`:
//  · `traerLista`: elegir un archivo o pegar el texto. Lo lee `POST /admin/maintenance/listas/leer`, que no guarda nada.
//  · `traerLista.repaso`: encima del editor de siempre, solo lo que hay que mirar y, plegado, lo que se ha apartado.
//
// Lo que trae el archivo es de fuera: se pinta siempre como texto (`createElement`, `textContent` y `value`).
(function () {
  'use strict';

  // Fichas: docs/microcopy/2026-12-29-SCRUM-2198-traer-tu-lista.md y, lo del PDF, 2026-12-29-SCRUM-2198-lista-en-pdf.md. «Elegir archivo», «o arrástralo hasta aquí», «Leyendo el archivo…» y
  // lo de que pesa demasiado son los de traer instalaciones; el nombre del bloque y el tope de puntos, los del editor.
  const TEXTOS = {
    titulo: 'Traer mi lista', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    ayuda: 'Elige el archivo o pega el texto. Antes de guardar verás qué hemos leído.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    formatos: 'PDF, Word (.docx), Excel (.xlsx), .ods o CSV.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25426)
    pega: 'O pega aquí el texto', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    pegaAyuda: 'Un punto en cada línea.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    leer: 'Leer el texto', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    leyendo: 'Leyendo…', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    sinTexto: 'Pega el texto de tu lista o elige un archivo.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    otraVez: 'Volver a intentarlo', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    repasa: 'Repasa tu lista', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    hemosLeido: 'Hemos leído {resumen}.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    ningunPunto: 'No hemos encontrado ningún punto. Mira lo que hemos apartado o escríbelos tú.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    hojaDelArchivo: 'Hoja del archivo', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    leerHoja: 'Leer esta hoja', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    seguroOtraHoja: '¿Leer otra hoja? Se pierde lo que has cambiado en esta.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    porArreglar: 'Arregla esto antes de guardar', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    porMirar: 'Mira si está bien', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    ver: 'Ver', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    verMas: 'Ver {n} más', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    sinNombre: 'Un bloque no tiene nombre', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    letrasDeMas: 'Tiene {hay} letras y caben {max}.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    sobraUno: 'Sobra 1 punto', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    sobranVarios: 'Sobran {n} puntos', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    apartado: 'Lo que hemos apartado', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    apartadoAyuda: 'No parecen puntos de revisión. Si alguno lo es, añádelo.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    anadir: 'Añadir', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    anadirComoPunto: 'Añadir como punto', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    anadido: 'Punto añadido a «{bloque}».', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    sinMarcas: 'Líneas a las que hemos quitado la viñeta, el número o las casillas: {n}.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
  };

  /** Lo que conviene mirar, por qué. Nada de esto impide guardar. Primero, lo que puede faltar. */
  const DUDAS = {
    pdf_incompleto: {
      titulo: 'El PDF parece incompleto', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25426)
      ayuda: 'Puede faltar el final de la lista. Compárala con tu PDF o vuelve a descargarlo.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25426)
    },
    paginas_sin_texto: {
      titulo: 'Páginas sin leer', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25426)
      ayuda: 'No hay texto en estas páginas: {texto}. Si son una foto o un escaneado, escribe tú sus puntos.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25426)
    },
    letras_sin_leer: {
      titulo: 'Líneas con letras sin leer', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25426)
      ayuda: 'Compáralas con tu PDF y escribe lo que falte.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25426)
    },
    dos_columnas: {
      titulo: 'Hoja con dos columnas', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25426)
      ayuda: 'Hemos puesto primero los puntos de la izquierda y luego los de la derecha.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25426)
    },
    bloque_dudoso: {
      titulo: 'Bloques que hay que comprobar', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25426)
      ayuda: 'No está claro qué puntos van en cada uno.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25426)
      cadaBloque: true,
    },
    dos_listas: {
      titulo: 'Dos listas juntas', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
      ayuda: 'Parecen dos listas, una al lado de la otra. Las hemos puesto seguidas.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    },
    columnas_sin_titulo: {
      titulo: 'Columnas sin título', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
      ayuda: 'Hemos cogido como puntos la columna con más texto. Las demás están en lo apartado.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    },
    titulo_sin_puntos: {
      titulo: 'Títulos sin puntos debajo', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
      ayuda: 'Los hemos dejado como puntos.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    },
    linea_juntada: {
      titulo: 'Líneas que hemos juntado', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
      ayuda: 'Parecían una sola frase cortada.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    },
    repetido: {
      titulo: 'Puntos repetidos', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
      ayuda: 'Los hemos dejado todos.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
      veces: 'Sale {n} veces.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    },
  };

  const APARTADO = {
    nombre_de_la_hoja: 'Nombre de la lista', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    datos_de_la_hoja: 'Datos de cada visita', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    otra_columna: 'Otras columnas', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    cabecera: 'Títulos de las columnas', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    encabezado_o_pie: 'Encabezado y pie de página', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    casillas: 'Casillas', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    texto_de_lado: 'Texto escrito de lado', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25426)
    nota_o_formulario: 'Notas y campos rellenados', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25426)
    sin_colocar: 'Líneas que no hemos sabido colocar', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25426)
  };

  /** Por qué no se ha podido leer, por el código del servidor. La foto va a cambiar. */
  const ERRORES = {
    pdf_no_se_lee: 'No hemos podido abrir este PDF. Ábrelo tú, copia el texto y pégalo aquí abajo.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25426)
    pdf_sin_texto: 'Este PDF es una foto o un escaneado, sin texto que podamos leer. Trae la lista en Word o Excel, o escríbela aquí abajo.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25426)
    pdf_demasiado_grande: 'Este PDF es demasiado grande. Ábrelo, copia solo la lista y pégala aquí abajo.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25426)
    demasiadas_paginas: 'El PDF tiene demasiadas páginas: caben {max}. Deja solo las de la lista y vuelve a elegirlo.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25426)
    lector_ocupado: 'Ahora mismo estamos leyendo otros PDF. Espera un momento y vuelve a intentarlo.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25426)
    lector_no_disponible: 'Ahora mismo no podemos leer PDF. Vuelve a intentarlo más tarde, o copia el texto y pégalo aquí abajo.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25426)
    foto_no_se_lee: 'Todavía no leemos fotos. Trae la lista en Word o Excel, o escríbela aquí abajo.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    word_antiguo: 'Es un Word antiguo (.doc). Ábrelo, guárdalo como .docx y vuelve a elegirlo.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    excel_antiguo: 'Es un Excel antiguo (.xls). Ábrelo, guárdalo como .xlsx y vuelve a elegirlo.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    archivo_con_contrasena: 'El archivo tiene contraseña. Quítasela y vuelve a elegirlo.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    formato_no_admitido: 'Este tipo de archivo no lo podemos leer. Tráelo en Word o Excel, o pega el texto aquí abajo.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    fichero_ilegible: 'No hemos podido abrir el archivo. Ábrelo tú, guárdalo otra vez y vuelve a elegirlo, o pega el texto aquí abajo.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    fichero_vacio: 'No hemos encontrado nada escrito.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    demasiado_texto: 'Es demasiado largo: caben {max} letras. Deja solo la lista y vuelve a probar.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    demasiadas_filas: 'Es demasiado largo: caben {max} líneas. Deja solo la lista y vuelve a probar.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    hoja_no_valida: 'No encontramos esa hoja. Elige otra.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    sin_conexion: 'No hay conexión. Lo que has puesto sigue aquí: vuelve a intentarlo cuando tengas señal.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
    otro: 'No hemos podido leerla. Lo que has puesto sigue aquí: vuelve a intentarlo.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25423)
  };

  const FILAS_A_LA_VISTA = 3; // de cada cosa; el resto, con «Ver {n} más»
  const PESO_MAX = 1536 * 1024 - 1024; // en base64 son los 2 MB que admite el servidor
  const comun = () => window.abrirImportadorVistaPrevia.comun;
  const deTraer = () => window.traerInstalaciones.textos.TEXTOS;
  const miles = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
  const enUnaLinea = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  /** Como compara el servidor los repetidos: sin tildes, sin mayúsculas y sin signos. */
  const igualado = (s) => enUnaLinea(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

  const conFrase = (err) => Boolean(err && err.data && Object.prototype.hasOwnProperty.call(ERRORES, err.data.error));
  /** Que el archivo no se pueda leer: repetirlo no lo arregla. Un 503 no es culpa suya: el lector está ocupado o no está. */
  const esDelArchivo = (err) => conFrase(err) && err.status !== 503;
  function fraseDelError(err, poner) {
    const codigo = err && err.data && err.data.error;
    if (err && err.status === 413) return deTraer().pesaDemasiado;
    if (!codigo) return err && err.sinRed ? ERRORES.sin_conexion : ERRORES.otro;
    const frase = conFrase(err) ? ERRORES[codigo] : ERRORES.otro;
    const { max } = err.data.details || {};
    return poner(frase, { max: max ? miles(max) : '' });
  }

  // ── TRAERLA ───────────────────────────────────────────────────────────────────────────────────────────────────────────
  /** `alLeer(leida)`: ya hay borrador. `cancelar()`: a las listas. Lo pegado y el archivo se quedan aquí hasta que se deje de usar. */
  function traerLista({ boton, enfocar, poner, cancelar, alLeer }) {
    const nodo = createElement('section', 'customers-card mant-bloque lista-editor lista-traer');
    const titulo = createElement('h2', 'mant-ficha-titulo', TEXTOS.titulo);
    const dentro = createElement('div', 'lista-traer__dentro');
    let fichero = null; // en base64, para poder repetirlo y para leer otra hoja
    let ocupado = false;

    const aviso = createElement('p', 'alert error');
    aviso.setAttribute('role', 'alert');
    aviso.dataset.mant = 'error-al-leer';
    aviso.hidden = true;
    const decir = (texto, detrasDe) => { aviso.textContent = texto; aviso.hidden = false; detrasDe.after(aviso); enfocar(aviso); };

    // El archivo
    const soltar = createElement('div', 'traer-soltar');
    const entrada = document.createElement('input');
    entrada.type = 'file';
    entrada.accept = '.pdf,.docx,.xlsx,.ods,.csv,.txt';
    entrada.hidden = true;
    const elegir = boton('elegir-lista', createElement('button', 'btn btn-secondary', deTraer().elegir), () => entrada.click());
    const linea = createElement('p', 'traer-soltar__linea');
    linea.append(elegir, createElement('span', 'traer-soltar__o', deTraer().arrastra));
    const elegido = createElement('div', 'lista-traer__elegido');
    elegido.hidden = true;
    const suNombre = createElement('strong', '');
    const repetir = boton('repetir-archivo', createElement('button', 'btn btn-secondary', TEXTOS.otraVez), (b) => leerElArchivo(b));
    elegido.append(suNombre, repetir);
    soltar.append(linea, createElement('p', 'traer-nota', TEXTOS.formatos), elegido, entrada);
    entrada.addEventListener('change', () => { if (entrada.files[0]) abrir(entrada.files[0]); entrada.value = ''; });
    soltar.addEventListener('dragover', (e) => { e.preventDefault(); soltar.classList.add('traer-soltar--encima'); });
    soltar.addEventListener('dragleave', () => soltar.classList.remove('traer-soltar--encima'));
    soltar.addEventListener('drop', (e) => {
      e.preventDefault();
      soltar.classList.remove('traer-soltar--encima');
      const f = e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) abrir(f);
    });

    // El texto
    const campo = createElement('div', 'field');
    const rotulo = createElement('label', '', TEXTOS.pega);
    const texto = document.createElement('textarea');
    Object.assign(texto, { id: 'mant-lista-pegada', name: 'lista-pegada', rows: 8 });
    rotulo.htmlFor = texto.id;
    const ayuda = createElement('p', 'mant-ayuda', TEXTOS.pegaAyuda);
    ayuda.id = texto.id + '-ayuda';
    texto.setAttribute('aria-describedby', ayuda.id);
    campo.append(rotulo, texto, ayuda);

    const leer = boton('leer-texto', createElement('button', 'btn btn-primary', TEXTOS.leer), (b) => {
      if (!texto.value.trim()) { decir(TEXTOS.sinTexto, campo); return; }
      pedir({ texto: texto.value }, b, campo).then((leida) => { if (leida) alLeer(leida); });
    });
    const pie = createElement('div', 'sitios-cliente__pie');
    pie.append(boton('cancelar', createElement('button', 'btn btn-secondary', window.equiposCliente.TEXTOS.cancelar), cancelar), leer);
    dentro.append(soltar, campo);
    nodo.append(titulo, createElement('p', 'mant-ayuda', TEXTOS.ayuda), dentro, pie);

    /** Manda a leer. Si no se puede, lo dice detrás de `sitio` y contesta `null`: nada de lo puesto se toca. */
    function pedir(cuerpo, b, sitio) {
      if (ocupado) return Promise.resolve(null);
      ocupado = true;
      aviso.hidden = true;
      const antes = b.textContent;
      b.textContent = TEXTOS.leyendo;
      dentro.setAttribute('aria-busy', 'true');
      const soltarla = () => { ocupado = false; b.textContent = antes; b.disabled = false; dentro.removeAttribute('aria-busy'); };
      b.disabled = true;
      return window.congelarMientrasGuarda(dentro, () => apiRequest('/admin/maintenance/listas/leer', { method: 'POST', body: JSON.stringify(cuerpo) })).then((leida) => {
        soltarla();
        return nodo.isConnected ? leida : null; // se ha ido mientras tanto: no se le abre nada encima
      }, (err) => {
        soltarla();
        repetir.hidden = esDelArchivo(err);
        if (nodo.isConnected && !(err && err.handled)) decir(fraseDelError(err, poner), sitio);
        return null;
      });
    }
    function abrir(archivo) {
      if (ocupado) return;
      aviso.hidden = true;
      if (archivo.size > PESO_MAX) {
        const codigo = /\.pdf$/i.test(archivo.name) || archivo.type === 'application/pdf' ? 'pdf_demasiado_grande' : /^image\//.test(archivo.type) ? 'foto_no_se_lee' : null;
        decir(codigo ? ERRORES[codigo] : deTraer().pesaDemasiado, soltar);
        return;
      }
      const lector = new FileReader();
      lector.onerror = () => decir(ERRORES.fichero_ilegible, soltar);
      lector.onload = () => {
        fichero = comun().base64DeBytes(new Uint8Array(lector.result));
        suNombre.textContent = archivo.name;
        elegido.hidden = true;
        leerElArchivo(elegir);
      };
      lector.readAsArrayBuffer(archivo);
    }
    function leerElArchivo(b) {
      const suyo = fichero;
      pedir({ fichero }, b, soltar).then((leida) => {
        elegido.hidden = Boolean(leida); // si no ha entrado, se queda a la vista para repetirlo
        if (leida) alLeer(leida, (hoja) => apiRequest('/admin/maintenance/listas/leer', { method: 'POST', body: JSON.stringify({ fichero: suyo, hoja }) }));
      });
    }
    return { nodo, empezar: () => enfocar(titulo) };
  }

  // ── REPASARLA ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  /** Los puntos del borrador como los quiere el editor. Uno sin bloque va sin nombre: se pedirá. */
  const items = (leida) => leida.bloques.flatMap((b) => b.puntos.map((p) => ({ id: p.id, seccion: b.nombre || '', texto: p.texto, ambito: p.ambito })));

  /**
   * Lo de encima del editor. `bloques`: el de `listaPorBloques`. `otraHoja(n)`: la promesa de leerla. `alLeer(leida)`: ya está leída.
   * `haCambiado()`: si se perdería algo al leer otra. `refrescar()` se llama con cada cambio: lo arreglado desaparece.
   */
  function repaso({ leida, bloques, boton, enfocar, poner, rotulos, haCambiado, otraHoja, alLeer }) {
    const nodo = createElement('div', 'lista-repaso');
    const puntos = leida.bloques.flatMap((b) => b.puntos);
    const apartado = leida.apartado.map((a) => ({ ...a }));
    const enteros = new Set(); // lo que se ha pedido ver entero

    const cuanto = createElement('p', 'lista-repaso__cuanto', puntos.length ? poner(TEXTOS.hemosLeido, { resumen: bloques.resumen() }) : TEXTOS.ningunPunto);
    const zonaDeDudas = createElement('div', 'lista-repaso__dudas');
    const zonaApartado = createElement('div', '');
    nodo.append(cuanto);
    if (otraHoja && leida.hoja && leida.hoja.total > 1) nodo.appendChild(elegirHoja());
    nodo.append(zonaDeDudas, zonaApartado);

    function elegirHoja() {
      const caja = createElement('div', 'lista-repaso__hoja');
      const campo = createElement('div', 'filtro cuota-campo');
      const cual = document.createElement('select');
      cual.id = 'mant-hoja';
      cual.name = 'hoja';
      cual.className = 'filtro__campo';
      leida.hoja.nombres.forEach((nombre, i) => { const o = document.createElement('option'); o.value = String(i + 1); o.textContent = nombre; cual.appendChild(o); });
      cual.value = String(leida.hoja.numero);
      const rotulo = createElement('label', 'filtro__rotulo', TEXTOS.hojaDelArchivo);
      rotulo.htmlFor = cual.id;
      campo.append(rotulo, cual);
      const mal = createElement('p', 'sitios-cliente__error');
      mal.setAttribute('role', 'alert');
      mal.hidden = true;
      const leer = boton('leer-hoja', createElement('button', 'btn btn-secondary', TEXTOS.leerHoja), () => {
        if (haCambiado() && !window.confirm(TEXTOS.seguroOtraHoja)) return;
        mal.hidden = true;
        leer.textContent = TEXTOS.leyendo;
        window.congelarMientrasGuarda(caja, () => otraHoja(Number(cual.value))).then((otra) => { if (nodo.isConnected) alLeer(otra); }, (err) => {
          leer.textContent = TEXTOS.leerHoja;
          if (err && err.handled) return;
          mal.textContent = fraseDelError(err, poner);
          mal.hidden = false;
          enfocar(mal);
        });
      });
      leer.disabled = true; // es la que se está viendo
      cual.addEventListener('change', () => { leer.disabled = cual.value === String(leida.hoja.numero); });
      caja.append(campo, leer, mal);
      return caja;
    }

    // ── Qué queda por mirar ─────────────────────────────────────────────────────────────────────────────────────────────
    /**
     * A qué puntos lleva una duda: los de sus líneas y, si dice un texto, los que lo dicen. Si habla de un título (dos listas juntas, una
     * línea juntada que ha quedado de nombre de bloque), al primero de ese bloque. `dice`: lo que se enseña. Si el texto no aparece tal cual,
     * valen sus líneas. Vacío: no hay a dónde ir, y se dice igual.
     */
    const deLaDuda = leida.dudas.map((d) => {
      const suyas = (x) => x.lineas.some((n) => d.lineas.includes(n));
      const loDice = (s) => d.texto === undefined || igualado(d.texto) === igualado(s);
      const enPuntos = (vale) => puntos.filter((p) => suyas(p) && vale(p.texto)).map((p) => ({ p, dice: p.texto }));
      const enBloques = (vale) => leida.bloques.filter((b) => b.puntos.length && b.nombre && suyas(b) && vale(b.nombre)).map((b) => ({ p: b.puntos[0], dice: b.nombre, bloque: b.nombre }));
      const { cadaBloque } = DUDAS[d.motivo] || {};
      const suyos = cadaBloque ? [] : enPuntos(loDice);
      return [suyos, enBloques(loDice), enPuntos(() => true), enBloques(() => true)].find((x) => x.length) || [];
    });
    /** Una fila por cosa, solo si sigue así: `{ motivo, texto, dice, ir }`. */
    function pendientes() {
      const { NOMBRE_MAX, TEXTO_MAX, PUNTOS_MAX } = window.listaPorBloques.TOPES;
      const arreglar = [];
      const mirar = [];
      const sobran = bloques.cuantos() - PUNTOS_MAX;
      if (sobran > 0) arreglar.push({ texto: sobran === 1 ? TEXTOS.sobraUno : poner(TEXTOS.sobranVarios, { n: sobran }), dice: rotulos.demasiadosPuntos, ir: () => bloques.irAlUltimo() });
      bloques.porArreglar().forEach((x) => {
        const max = x.que === 'nombre' ? NOMBRE_MAX : TEXTO_MAX;
        arreglar.push(x.hay ? { texto: x.texto, dice: poner(TEXTOS.letrasDeMas, { hay: x.hay, max }), ir: x.ir } : { texto: TEXTOS.sinNombre, dice: '', ir: x.ir });
      });
      leida.dudas.forEach((d, i) => {
        if (!Object.prototype.hasOwnProperty.call(DUDAS, d.motivo)) return;
        // Lo que no lleva a ningún punto no se arregla escribiendo: se queda a la vista.
        if (!deLaDuda[i].length) { mirar.push({ motivo: d.motivo, texto: d.texto || '', dice: '', ir: null }); return; }
        // Si el punto ya no está, o ya dice otra cosa, está mirado. Y un bloque, si ha cambiado de nombre o su punto está en otro.
        const quedan = deLaDuda[i].filter(({ p, bloque }) => { const t = bloques.texto(p.id); if (bloque && bloques.bloqueDe(p.id) !== enUnaLinea(bloque)) return false; return t !== null && igualado(t) === igualado(p.texto); });
        if (!quedan.length || (d.motivo === 'repetido' && quedan.length < 2)) return;
        const { veces, cadaBloque } = DUDAS[d.motivo];
        if (cadaBloque) { mirar.push(...quedan.map(({ p, dice }) => ({ motivo: d.motivo, texto: dice, dice: '', ir: () => bloques.irAPunto(p.id) }))); return; }
        mirar.push({ motivo: d.motivo, texto: quedan[0].dice, dice: veces ? poner(veces, { n: quedan.length }) : '', ir: () => bloques.irAPunto(quedan.at(veces ? -1 : 0).p.id) });
      });
      return { arreglar, mirar };
    }

    function fila({ texto, dice }, accion, rotuloDeAccion, dicho, alPulsar) {
      const li = createElement('li', 'lista-repaso__fila');
      const que = createElement('div', 'lista-repaso__que');
      que.appendChild(createElement('span', 'lista-repaso__texto', enUnaLinea(texto)));
      if (dice) que.appendChild(createElement('span', 'lista-repaso__dice', dice));
      if (!alPulsar) { li.appendChild(que); return li; }
      const b = boton(accion, createElement('button', 'btn btn-secondary', rotuloDeAccion), alPulsar);
      b.setAttribute('aria-label', `${dicho}: ${enUnaLinea(texto)}`);
      li.append(que, b);
      return li;
    }
    /** Las primeras, y un botón para ver las demás. */
    function filas(clave, todas, hacer) {
      const lista = createElement('ul', 'lista-repaso__filas');
      const cuantas = enteros.has(clave) ? todas.length : FILAS_A_LA_VISTA;
      lista.append(...todas.slice(0, cuantas).map(hacer));
      if (todas.length > cuantas) {
        const li = createElement('li', 'lista-repaso__mas');
        li.appendChild(boton('ver-mas-dudas', createElement('button', 'traer-enlace', poner(TEXTOS.verMas, { n: todas.length - cuantas })), () => {
          enteros.add(clave);
          lista.append(...todas.slice(cuantas).map(hacer));
          li.remove();
          enfocar(lista.children[cuantas].querySelector('button'));
        }));
        lista.appendChild(li);
      }
      return lista;
    }
    const abiertos = new Set();
    /** Un apartado que se abre, con cuántas cosas lleva. */
    function plegado(clave, titulo, n, dentro) {
      const d = createElement('details', 'lista-repaso__plegado');
      d.dataset.repaso = clave;
      d.open = abiertos.has(clave);
      const s = createElement('summary', 'lista-bloque__cabeza');
      s.append(createElement('span', 'lista-bloque__nombre', titulo), createElement('span', 'lista-bloque__cuantos', String(n)));
      d.addEventListener('toggle', () => { if (d.open) abiertos.add(clave); else abiertos.delete(clave); });
      d.append(s, dentro);
      return d;
    }
    const verla = (f) => fila(f, 'ver-duda', TEXTOS.ver, TEXTOS.ver, f.ir);

    let ultimo = null; // escribiendo un punto no se rehace nada si no ha cambiado lo que queda
    function refrescar() {
      const { arreglar, mirar } = pendientes();
      const ahora = JSON.stringify([arreglar, mirar]);
      if (ahora === ultimo) return;
      ultimo = ahora;
      zonaDeDudas.replaceChildren();
      if (arreglar.length) {
        const caja = createElement('section', 'lista-repaso__arreglar');
        caja.append(createElement('h3', 'lista-repaso__titulo', TEXTOS.porArreglar), filas('arreglar', arreglar, verla));
        zonaDeDudas.appendChild(caja);
      }
      if (mirar.length) {
        zonaDeDudas.appendChild(createElement('h3', 'lista-repaso__titulo', TEXTOS.porMirar));
        Object.keys(DUDAS).forEach((motivo) => {
          const todas = mirar.filter((f) => f.motivo === motivo);
          if (!todas.length) return;
          const conFila = todas.filter((f) => f.ir || f.texto); // la que no dice nada ni lleva a ningún sitio solo cuenta si está sola
          const suyas = conFila.length ? conFila : todas;
          const { titulo, ayuda } = DUDAS[motivo];
          if (suyas.every((f) => !f.ir)) { // del archivo entero: sin nada que abrir ni a dónde ir, a la vista
            const nota = createElement('section', 'lista-repaso__nota');
            nota.dataset.repaso = motivo;
            nota.append(createElement('h4', 'lista-repaso__motivo', titulo), createElement('p', 'mant-ayuda', poner(ayuda, { texto: suyas[0].texto })));
            if (suyas[0].texto && !ayuda.includes('{texto}')) nota.appendChild(filas(motivo, suyas, verla));
            zonaDeDudas.appendChild(nota);
            return;
          }
          const dentro = createElement('div', 'lista-repaso__dentro');
          dentro.append(createElement('p', 'mant-ayuda', ayuda), filas(motivo, suyas, verla));
          zonaDeDudas.appendChild(plegado(motivo, titulo, suyas.length, dentro));
        });
      }
    }

    // ── Lo apartado ─────────────────────────────────────────────────────────────────────────────────────────────────────
    const sinSignos = (s) => enUnaLinea(s).replace(/ ?:$/, '');
    const conMarcasQuitadas = [...puntos.map((p) => [p.original, p.texto]), ...leida.bloques.map((b) => [b.original, b.nombre])]
      .filter(([original, queda]) => original !== undefined && sinSignos(original) !== sinSignos(queda)).length;

    /** Vuelve como punto detrás del que tenía encima en su papel. */
    function volverAPonerlo(a) {
      const encima = puntos.filter((p) => a.lineas.length && p.lineas[0] <= a.lineas[0] && bloques.texto(p.id) !== null).at(-1);
      const bloque = bloques.meter(enUnaLinea(a.texto), encima && encima.id);
      if (bloque === null) return; // no caben más: ya se ha dicho
      apartado.splice(apartado.indexOf(a), 1);
      window.showToast(poner(TEXTOS.anadido, { bloque }));
      pintarApartado();
      enfocar(zonaApartado.querySelector('summary') || cuanto);
    }
    function pintarApartado() {
      zonaApartado.replaceChildren();
      const marcas = conMarcasQuitadas ? [createElement('p', 'mant-ayuda', poner(TEXTOS.sinMarcas, { n: conMarcasQuitadas }))] : [];
      if (!apartado.length) { zonaApartado.append(...marcas); return; }
      const dentro = createElement('div', 'lista-repaso__dentro');
      dentro.appendChild(createElement('p', 'mant-ayuda', TEXTOS.apartadoAyuda));
      const motivos = [...new Set([...Object.keys(APARTADO), ...apartado.map((a) => a.motivo)])];
      motivos.forEach((motivo) => {
        const suyas = apartado.filter((a) => a.motivo === motivo);
        if (!suyas.length) return;
        if (APARTADO[motivo]) dentro.appendChild(createElement('h4', 'lista-repaso__motivo', APARTADO[motivo]));
        dentro.appendChild(filas('apartado-' + motivo, suyas, (a) => fila(a, 'volver-a-ponerlo', TEXTOS.anadir, TEXTOS.anadirComoPunto, () => volverAPonerlo(a))));
      });
      dentro.append(...marcas);
      zonaApartado.appendChild(plegado('apartado', TEXTOS.apartado, apartado.length, dentro));
    }
    if (!puntos.length) abiertos.add('apartado');
    pintarApartado();
    refrescar();
    return { nodo, refrescar };
  }

  traerLista.repaso = repaso;
  traerLista.items = items;
  traerLista.textos = { TEXTOS, DUDAS, APARTADO, ERRORES };
  window.traerLista = traerLista;
})();
