// SCRUM-1956n (S1) · LOS TÍTULOS DE COLUMNA DEL IMPORTADOR EN OTRAS LENGUAS: la lista, antes que el motor.
//
// Decisión: SCRUM-1656 c.23441 (orquestador por delegación del fundador, 11-dic-2026 ~16:45Z): SÍ se amplía el
// diccionario EXACTO con títulos en otras lenguas, con tres condiciones. La primera es la de este fichero: la lista
// se escribe ANTES, desde el vocabulario general de cada lengua para los campos del importador, y entra en un commit
// que no toca el motor. Por qué (literal de la decisión): «los clientes reales en España usan títulos en las lenguas
// cooficiales y en inglés».
//
// FUENTE: el vocabulario común de cada lengua para los campos de una ficha de cliente (nombre, apellidos, teléfono,
// correo, contacto, NIF, dirección, código postal, ciudad, provincia, notas), escrito el 11-dic-2026 por S1 de su
// conocimiento general de cada lengua, sin red. Dónde se comprueba cada palabra: catalán, el Diccionari de la llengua
// catalana (IEC) y el Termcat; euskera, el Hiztegi Batua de Euskaltzaindia y el diccionario Elhuyar; gallego, el
// Dicionario da Real Academia Galega; portugués, el Dicionário Priberam; inglés, el uso común de los formularios.
// LO QUE NO ES FUENTE: el examen ciego H6 (ni su carpeta ni sus fallos se han abierto) y el laboratorio de 1956m
// (`docs/master/evidencias/SCRUM-1956/lab-h6-formas.mjs`, que imita la forma de H6): ninguno de los dos se ha
// leído para escribir esto. Las cuatro palabras que ponían como ejemplo el registro de 1956m y la pregunta al
// orquestador («nome», «izena», «first name», «cognoms») son la palabra básica de su lengua y están aquí por eso.
//
// Qué NO está, y por qué:
// - Lo que se escribe igual que en castellano (provincia, notas, NIF, código postal, contacto, comentarios…): ya
//   está en el diccionario de `motor.ts` y repetirlo no cambia nada.
// - Lo que en España significa otra cosa (una forma ambigua no entra):
//   · «estado» (pt, Brasil: la provincia): en castellano es el estado de un cliente o de un registro;
//   · «distrito» (pt, Portugal: la provincia): en castellano es un barrio de una ciudad;
//   · «state», «county», «region» (en): «state» también es «estado», y ni «county» ni «region» son la provincia;
//   · «company», «company name», «organization» (en): en una agenda es la empresa del contacto, no su nombre, y
//     competiría con «first name»;
//   · «NAN» (eu, el DNI): «NaN» es la celda vacía de muchas exportaciones, y una fila de datos con dos «NaN» se
//     tomaría por la fila de títulos;
//   · «sobrenome» (pt, Brasil: el apellido): en gallego es el alcume, el apodo;
//   · «cell» (en) sola: en una hoja de cálculo es la celda («cell phone» sí entra);
//   · «direcció» (ca): en catalán es la dirección de una empresa, no las señas (las señas son «adreça»).
// - Riesgo declarado que SÍ entra: «apelido(s)» es el apellido en gallego y en portugués de Portugal, pero en
//   Brasil es el apodo. Entra por el gallego (lengua cooficial); si un fichero brasileño lo usa para apodos, la
//   persona lo cambia en la vista previa, como cualquier columna.
// - Las cabeceras propias de un programa concreto (las de exportar contactos de un servicio de correo, con prefijos
//   como «Home …» o «… 1 - Value»): no son vocabulario general de la lengua, son el formato de un producto.
//
// Esta lista es VOCABULARIO, no reglas. Qué hace el motor con ella (formas que ya son de otro campo, o que el motor
// ya adivina como abreviatura) se decide y se declara en el motor, no aquí.

type CampoImportador =
  'nombre' | 'apellidos' | 'telefono' | 'correo' | 'contacto' | 'nif' | 'direccion' | 'cp' | 'ciudad' | 'provincia' | 'notas';

/** Lengua → campo → títulos de columna, escritos como se escriben en esa lengua (el motor los normaliza). */
export const CABECERAS_EN_OTROS_IDIOMAS: Readonly<Record<'ca' | 'eu' | 'gl' | 'pt' | 'en', Readonly<Partial<Record<CampoImportador, readonly string[]>>>>> = {
  // Catalán.
  ca: {
    nombre: ['nom', 'nom complet', 'nom i cognoms', 'raó social', 'client'],
    apellidos: ['cognoms', 'cognom'],
    telefono: ['telèfon', 'mòbil', 'telèfon mòbil'],
    correo: ['correu', 'correu electrònic', 'adreça electrònica'],
    contacto: ['contacte', 'dades de contacte'],
    direccion: ['adreça', 'carrer', 'domicili'],
    cp: ['codi postal'],
    ciudad: ['ciutat', 'localitat', 'població', 'municipi'],
    notas: ['observacions', 'comentaris'],
  },
  // Euskera.
  eu: {
    nombre: ['izena', 'izen-abizenak', 'izen osoa', 'bezeroa'],
    apellidos: ['abizenak', 'abizena'],
    telefono: ['telefonoa', 'mugikorra', 'telefono mugikorra', 'telefono zenbakia'],
    correo: ['posta elektronikoa', 'helbide elektronikoa', 'emaila'],
    contacto: ['kontaktua', 'harremanetarako datuak'],
    nif: ['IFZ'],
    direccion: ['helbidea', 'kalea'],
    cp: ['posta kodea'],
    ciudad: ['herria', 'hiria', 'udalerria'],
    provincia: ['probintzia'],
    notas: ['oharrak', 'oharra', 'iruzkinak'],
  },
  // Gallego.
  gl: {
    nombre: ['nome', 'nome completo', 'nome e apelidos'],
    apellidos: ['apelidos', 'apelido'],
    telefono: ['móbil', 'teléfono móbil'],
    correo: ['enderezo electrónico'],
    direccion: ['enderezo', 'rúa'],
    ciudad: ['cidade', 'localidade', 'poboación', 'concello'],
    notas: ['observacións'],
  },
  // Portugués.
  pt: {
    nombre: ['nome', 'nome completo', 'primeiro nome', 'razão social'],
    apellidos: ['apelidos', 'apelido', 'último nome'],
    telefono: ['telefone', 'telemóvel', 'número de telefone'],
    correo: ['correio', 'correio eletrónico', 'correio electrónico'],
    contacto: ['contato'],
    nif: ['contribuinte', 'número de contribuinte', 'NIPC'],
    direccion: ['endereço', 'morada', 'rua'],
    ciudad: ['cidade', 'localidade', 'concelho'],
    notas: ['observações'],
  },
  // Inglés.
  en: {
    nombre: ['first name', 'given name', 'full name', 'customer', 'client', 'customer name', 'client name', 'contact name'],
    apellidos: ['family name'],
    telefono: ['telephone', 'telephone number', 'phone number', 'mobile phone', 'mobile number', 'cell phone'],
    correo: ['email address', 'e-mail address'],
    nif: ['VAT number', 'VAT ID', 'tax number'],
    direccion: ['street', 'street address', 'address line 1', 'address 1'],
    cp: ['zip code', 'postcode', 'post code'],
    ciudad: ['town'],
    notas: ['comments', 'remarks'],
  },
};
