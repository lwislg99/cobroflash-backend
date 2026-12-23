// SCRUM-1987 (S5) · Los casos del examen de `gasto.leer_ticket`: tickets de gasto españoles INVENTADOS.
//
// ⛔ Ni un ticket real ni un dato de cliente: todo sale de aquí, de listas escritas a mano y de un generador con
// semilla fija. Los NIF se CALCULAN (letra/dígito de control correctos) a partir de números inventados; no se han
// buscado en ningún registro, y que alguno coincida con una empresa de verdad sería casualidad.
//
// Cada caso lleva sus líneas (lo que se pinta) y su respuesta correcta (lo que el lector debe devolver), y las dos
// salen de las MISMAS líneas: el ticket pintado no puede decir una cosa y la respuesta otra.
//
// Precios como en la calle: cada línea va CON IVA (PVP). Por tipo: base = total del tipo / (1 + tipo), redondeada al
// céntimo, y cuota = total del tipo − base. El desglose que imprime el ticket es exactamente ése.

export const LETRAS_DNI = 'TRWAGMYFPDXBNJZSQVHLCKE';

/** NIF de persona física: 8 cifras + letra de control. */
export function nifPersona(n) {
  return String(n).padStart(8, '0') + LETRAS_DNI[n % 23];
}

/** Dígito de control de un CIF (sociedad) sobre sus 7 cifras. */
function controlCif(siete) {
  const d = String(siete).padStart(7, '0').split('').map(Number);
  let par = 0;
  let impar = 0;
  d.forEach((x, i) => {
    if (i % 2 === 1) par += x;
    else { const y = 2 * x; impar += Math.floor(y / 10) + (y % 10); }
  });
  return (10 - ((par + impar) % 10)) % 10;
}

/** NIF de sociedad: letra de forma jurídica + 7 cifras + dígito (B = SL, A = SA, F = cooperativa). */
export function nifSociedad(letra, siete) {
  return letra + String(siete).padStart(7, '0') + controlCif(siete);
}

/** ¿Es un NIF bien formado y con su control correcto? (persona física o sociedad A/B/F). */
export function nifValido(nif) {
  const s = String(nif || '').toUpperCase();
  if (/^\d{8}[A-Z]$/.test(s)) return LETRAS_DNI[Number(s.slice(0, 8)) % 23] === s[8];
  if (/^[ABF]\d{8}$/.test(s)) return controlCif(Number(s.slice(1, 8))) === Number(s[8]);
  return false;
}

const r2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;

/** Importe de una línea, con IVA, al céntimo. */
export const importeDe = (l) => r2(l.cant * l.pu);

/** La respuesta correcta de un caso, calculada SOLO de sus líneas y su cabecera. */
export function respuestaDe(caso) {
  const porTipo = new Map();
  for (const l of caso.lineas) porTipo.set(l.tipo, r2((porTipo.get(l.tipo) || 0) + importeDe(l)));
  const iva = [...porTipo.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([tipo, tot]) => {
      const base = r2(tot / (1 + tipo / 100));
      return { tipo, base, cuota: r2(tot - base) };
    });
  const base = r2(iva.reduce((s, x) => s + x.base, 0));
  const total = r2(iva.reduce((s, x) => s + x.base + x.cuota, 0));
  return { proveedor: caso.proveedor.nombre, nif: caso.proveedor.nif, fecha: caso.fecha, base, iva, total };
}

// ── generador con semilla (mulberry32): el mismo banco en cualquier máquina ──────────────────────────────────
function azar(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── las ocho clases de compra; cada una, en tres estados: limpio, con trampa, degradado ─────────────────────────
// Los nombres son inventados. Calles y pueblos, también.
const CLASES = [
  {
    clase: 'gasolinera',
    tiendas: [
      ['Estación de Servicio Cerro Blanco SL', 'Ctra. N-320 km 14, Valdepinos (Guadalajara)'],
      ['Carburantes Ribera Seca SL', 'Av. del Molinar 3, Fuentehonda (Toledo)'],
      ['Gasóleos Hermanos Lanza SL', 'Polígono La Vaguada, nave 2, Torrequemada (Ávila)'],
    ],
    tipo: 21,
  },
  {
    clase: 'ferreteria',
    tiendas: [
      ['Ferretería La Bisagra Torcida SL', 'C/ Herreros 18, Villanueva del Arcón (Cuenca)'],
      ['Suministros Tuerca y Clavo SL', 'C/ Mayor 41, Robledillo de la Sierra (Madrid)'],
      ['Ferretería Rosca Fina SL', 'Pza. de la Fragua 2, Castrillo del Pinar (Segovia)'],
    ],
    catalogo: [
      ['TORNILLO ROSCA MADERA 4X40 (100U)', 6.95],
      ['TACO NYLON 8MM (50U)', 3.4],
      ['SILICONA NEUTRA BLANCA', 5.25],
      ['CINTA AMERICANA 50M', 7.9],
      ['BROCA HSS 6MM', 2.85],
      ['GUANTE NITRILO T9', 3.15],
      ['LLAVE AJUSTABLE 8"', 12.5],
      ['TEFLON 12MM', 0.95],
      ['MANGUITO LATON 1/2', 4.6],
    ],
    tipo: 21,
  },
  {
    clase: 'almacen_material',
    tiendas: [
      ['Materiales de Construcción Peñarroya SL', 'Pol. Ind. El Cascajal, parcela 7, Olmedilla de Tajo (Toledo)'],
      ['Almacenes Rivas del Yeso SL', 'Ctra. de la Estación s/n, Valdecerros (Zaragoza)'],
      ['Saneamientos Cuesta Ancha SA', 'Av. de la Cerámica 22, Puebla del Ladrillo (Valencia)'],
    ],
    catalogo: [
      ['CEMENTO CEM II 25KG', 6.2],
      ['ARENA LAVADA SACO 25KG', 2.35],
      ['LADRILLO HUECO DOBLE (PALE 360)', 118.8],
      ['PLADUR 13MM 2,5X1,2', 9.75],
      ['PERFIL MONTANTE 48MM 3M', 3.9],
      ['TUBO PVC 110 3M', 14.6],
      ['COLA PEGAMENTO AZULEJO 25KG', 11.45],
      ['MALLAZO 15X15 6MM', 24.9],
      ['YESO MUERTO 20KG', 5.6],
    ],
    tipo: 21,
  },
  {
    clase: 'restaurante',
    tiendas: [
      ['Mesón El Cordero Despistado SL', 'C/ Real 9, Navalcarbón (Segovia)'],
      ['Casa Paca la de la Ermita SL', 'Camino de la Ermita 1, Santa Olalla del Monte (Cáceres)'],
      ['Restaurante Los Tres Pucheros SL', 'Av. de Castilla 55, Mirabueno (Soria)'],
    ],
    catalogo: [
      ['MENU DEL DIA', 13.5],
      ['CAÑA', 2.2],
      ['AGUA 1/2', 1.8],
      ['CAFE SOLO', 1.4],
      ['CORTADO', 1.5],
      ['BOCADILLO LOMO', 5.5],
      ['RACION CALAMARES', 11.0],
      ['REFRESCO', 2.6],
      ['POSTRE CASERO', 4.5],
    ],
    tipo: 10,
  },
  {
    clase: 'supermercado',
    tiendas: [
      ['Supermercados Despensa Norte SL', 'C/ San Roque 4, Lagunilla de Duero (Valladolid)'],
      ['Autoservicio La Cesta Llena SL', 'Pza. del Mercado 7, Fresneda Baja (León)'],
      ['Comestibles Hermanas Prieto SL', 'C/ Nueva 30, Arroyal del Campo (Burgos)'],
    ],
    catalogo: [
      ['PAN BARRA', 0.95, 4],
      ['LECHE ENTERA 1L', 1.05, 4],
      ['HUEVOS L DOCENA', 2.85, 4],
      ['ACEITE OLIVA 1L', 8.9, 4],
      ['AGUA MINERAL 6X1,5L', 2.4, 10],
      ['CAFE MOLIDO 250G', 3.6, 10],
      ['YOGUR NATURAL 4U', 1.45, 10],
      ['LEJIA 2L', 1.3, 21],
      ['BOLSA BASURA 30U', 1.95, 21],
      ['PILAS AA 4U', 4.5, 21],
    ],
  },
  {
    clase: 'bar_autonomo',
    // Persona física: el ticket lleva el nombre comercial ARRIBA y el titular con su NIF abajo.
    tiendas: [
      ['Bar El Rincón de Tino', 'C/ Iglesia 3, Collado del Río (Teruel)', 'Faustino Gil Arenas'],
      ['Cafetería La Parada', 'Av. Constitución 12, Villar de Olmos (Albacete)', 'Remedios Carrasco Vela'],
      ['Bar Los Arcos', 'Pza. Mayor 1, Torrecilla del Valle (La Rioja)', 'Anselmo Pardo Lucena'],
    ],
    catalogo: [
      ['CAFE CON LECHE', 1.6],
      ['TOSTADA TOMATE', 2.3],
      ['ZUMO NARANJA', 2.9],
      ['CAÑA', 2.0],
      ['PINCHO TORTILLA', 2.8],
      ['BOCADILLO JAMON', 4.9],
      ['AGUA', 1.5],
    ],
    tipo: 10,
  },
  {
    clase: 'parking',
    tiendas: [
      ['Aparcamientos Plaza Vieja SL', 'Pza. Vieja s/n, Albarracín de Abajo (Huesca)'],
      ['Parking Estación Central SL', 'C/ Ferroviarios 2, Medina del Prado (Salamanca)'],
      ['Garajes Torre Alta SL', 'C/ Torre Alta 15, Monteagudo de Lima (Murcia)'],
    ],
    tipo: 21,
  },
  {
    clase: 'papeleria',
    // Mezcla 21 % (material) y 4 % (libro).
    tiendas: [
      ['Papelería y Copistería El Tintero SL', 'C/ Imprenta 6, Castellar del Llano (Jaén)'],
      ['Librería Papelería Folio Verde SL', 'Av. de los Maestros 19, Puertollano Viejo (Ciudad Real)'],
      ['Copias Rápidas Lápiz Azul SL', 'C/ Escuelas 8, Benarroyo (Málaga)'],
    ],
    catalogo: [
      ['FOTOCOPIA A4 B/N', 0.06, 21],
      ['FOTOCOPIA A3 COLOR', 0.9, 21],
      ['PAQUETE FOLIOS 500H', 5.9, 21],
      ['CARPETA ANILLAS', 3.75, 21],
      ['BOLIGRAFO AZUL (10U)', 4.2, 21],
      ['TALONARIO ALBARANES', 6.5, 21],
      ['LIBRO "OFICIO DE FONTANERO"', 24.0, 4],
      ['MANUAL PRL CONSTRUCCION', 18.5, 4],
    ],
  },
];

// Las tres variantes. `trampa` mete en el ticket algo que un lector apresurado confunde con un dato; `degradado`
// lo pinta como llega en una foto real: torcido, arrugado y con la tinta térmica gastada (sigue siendo legible
// para una persona: el examen mide al lector, no la suerte).
export const ESTADOS = ['limpio', 'trampa', 'degradado'];

// Meses de enero a noviembre de 2026 (diciembre no: el examen no debe tener fechas futuras).

function elegirLineas(def, rnd) {
  if (def.clase === 'gasolinera') {
    const litros = r2(25 + rnd() * 40);
    const pu = Math.round((1.389 + rnd() * 0.2) * 1000) / 1000;
    return [{ txt: rnd() < 0.5 ? 'GASOLEO A' : 'SIN PLOMO 95', cant: litros, pu, tipo: 21, unidad: 'L' }];
  }
  if (def.clase === 'parking') {
    const minutos = 30 + Math.floor(rnd() * 300);
    const pu = 0.042;
    return [{ txt: `ESTANCIA ${Math.floor(minutos / 60)}H ${String(minutos % 60).padStart(2, '0')}MIN`, cant: minutos, pu, tipo: 21, unidad: 'min' }];
  }
  const cat = def.catalogo.slice();
  const n = 2 + Math.floor(rnd() * 4);
  const out = [];
  for (let i = 0; i < n && cat.length; i++) {
    const [txt, pu, tipo] = cat.splice(Math.floor(rnd() * cat.length), 1)[0];
    const maxU = pu < 1 ? 120 : pu > 50 ? 2 : 4;
    const cant = 1 + Math.floor(rnd() * maxU);
    out.push({ txt, cant, pu, tipo: tipo ?? def.tipo });
  }
  // supermercado y papelería: que el caso mezcle tipos de verdad
  if (def.clase === 'supermercado' || def.clase === 'papeleria') {
    const tipos = new Set(out.map((l) => l.tipo));
    for (const l of def.catalogo) {
      if (!tipos.has(l[2]) && !out.some((o) => o.txt === l[0])) { out.push({ txt: l[0], cant: 1, pu: l[1], tipo: l[2] }); tipos.add(l[2]); }
    }
  }
  return out;
}

/** La semilla del banco de siempre. Con ella, `construir()` da exactamente docs/cerebro/examenes/gasto.leer_ticket/. */
export const SEMILLA_BANCO = 1987;

// SCRUM-1987d · Para un banco NUEVO no basta otra semilla: las tiendas de arriba son fijas, y el campo que más falla es
// el proveedor. Con otra semilla los nombres se COMPONEN de estas piezas; ninguno es el de una tienda de arriba.
const PIEZAS = {
  gasolinera: ['Estación de Servicio', 'Carburantes', 'Gasóleos', 'Área de Servicio'],
  ferreteria: ['Ferretería', 'Suministros Industriales', 'Ferretería y Menaje', 'Tornillería'],
  almacen_material: ['Materiales de Construcción', 'Almacenes', 'Saneamientos', 'Azulejos y Pavimentos'],
  restaurante: ['Mesón', 'Restaurante', 'Asador', 'Casa de Comidas'],
  supermercado: ['Supermercados', 'Autoservicio', 'Alimentación', 'Comestibles'],
  bar_autonomo: ['Bar', 'Cafetería', 'Cervecería', 'Taberna'],
  parking: ['Aparcamientos', 'Parking', 'Garajes', 'Estacionamientos'],
  papeleria: ['Papelería', 'Librería Papelería', 'Copistería', 'Papelería Técnica'],
};
const APELLIDOS = [
  'Quintanar', 'Belmonte', 'Orihuela', 'Zamorano', 'Ibáñez', 'Peñalver', 'Cárdenas', 'Villaseñor',
  'Montesinos', 'Arganda', 'Núñez', 'Larrea', 'Sotomayor', 'Echevarría', 'Buitrago', 'Alcañiz',
];
const REMATES = ['del Norte', 'de la Vega', 'e Hijos', 'Hermanos', 'del Puente', 'y Asociados', 'de Levante', 'del Camino'];
const PILA = ['Genoveva', 'Baldomero', 'Rosalía', 'Evaristo', 'Milagros', 'Leandro', 'Encarnación', 'Nicanor'];
const CALLES = ['C/ Olivo', 'C/ Alfareros', 'Av. de la Estación', 'Pza. del Pozo', 'C/ Molino', 'Ctra. de Burgos', 'C/ Cañada Real', 'Pol. Ind. Las Eras, nave'];
const PUEBLOS = ['Valdehornos (Toledo)', 'Peñaflor del Monte (Huelva)', 'Aldeanueva Seca (Zamora)', 'Riofrío del Llano (Ávila)', 'Montealbo (Cuenca)', 'Fuentelaencina (Soria)'];

/** Tres tiendas distintas para una clase, en la misma forma que las de CLASES: [nombre, dirección, titular?]. */
function tiendasInventadas(def, rnd) {
  const saca = (lista) => lista.splice(Math.floor(rnd() * lista.length), 1)[0];
  const [piezas, apellidos, remates, pila, calles, pueblos] = [PIEZAS[def.clase], APELLIDOS, REMATES, PILA, CALLES, PUEBLOS].map((l) => l.slice());
  return ESTADOS.map(() => {
    const nombre = `${saca(piezas)} ${saca(apellidos)} ${saca(remates)}`;
    const direccion = `${saca(calles)} ${1 + Math.floor(rnd() * 80)}, ${saca(pueblos)}`;
    if (def.tiendas[0][2]) return [nombre, direccion, `${saca(pila)} ${saca(apellidos)} ${saca(apellidos)}`];
    return [`${nombre} ${rnd() < 0.2 ? 'SA' : 'SL'}`, direccion];
  });
}

export function construir(semilla = SEMILLA_BANCO) {
  const casos = [];
  let k = 0;
  CLASES.forEach((def, ci) => {
    const tiendas = semilla === SEMILLA_BANCO ? def.tiendas : tiendasInventadas(def, azar(semilla * 1000 + ci));
    ESTADOS.forEach((estado, ei) => {
      k++;
      const rnd = azar(semilla * 100 + k);
      const [nombre, direccion, titular] = tiendas[ei];
      const numero = 1000000 + Math.floor(rnd() * 8999999);
      const proveedor = titular
        ? { nombre: titular, comercial: nombre, nif: nifPersona(numero % 100000000), direccion }
        : { nombre, nif: nifSociedad(/ SA$/.test(nombre) ? 'A' : 'B', numero % 10000000), direccion };
      const mes = 1 + Math.floor(rnd() * 11);
      const dia = 1 + Math.floor(rnd() * 28);
      const fecha = `2026-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
      const hora = `${String(7 + Math.floor(rnd() * 13)).padStart(2, '0')}:${String(Math.floor(rnd() * 60)).padStart(2, '0')}`;
      let lineas = elegirLineas(def, rnd);
      // Trampa de la ferretería: un descuento en negativo (la base NO es la suma de los artículos).
      if (estado === 'trampa' && def.clase === 'ferreteria') {
        const bruto = lineas.reduce((s, l) => s + importeDe(l), 0);
        lineas = [...lineas, { txt: 'DTO. CLIENTE PROFESIONAL 10%', cant: 1, pu: -r2(bruto * 0.1), tipo: 21 }];
      }
      // Trampa del almacén: que el total pase de mil, para que el separador de miles cuente.
      if (estado === 'trampa' && def.clase === 'almacen_material') {
        lineas = [...lineas.filter((l) => !/PALE/.test(l.txt)), { txt: 'LADRILLO HUECO DOBLE (PALE 360)', cant: 8, pu: 118.8, tipo: 21 }];
      }
      const caso = {
        id: `caso-${String(k).padStart(2, '0')}`,
        clase: def.clase,
        estado,
        proveedor,
        fecha,
        hora,
        numero: `${String.fromCharCode(65 + ci)}${ei + 1}-${String(numero).slice(-6)}`,
        lineas,
        trampa: estado === 'trampa' ? TRAMPAS[def.clase] : null,
        // Cómo se pinta (pintar.mjs lo lee; no cambia la respuesta).
        aspecto: estado === 'degradado'
          ? { rotar: r2((rnd() < 0.5 ? -1 : 1) * (2.5 + rnd() * 4.5)), arrugas: true, gastado: true, foto: true }
          : estado === 'trampa'
            ? { rotar: r2((rnd() - 0.5) * 2), arrugas: false, gastado: false, foto: true }
            : { rotar: 0, arrugas: false, gastado: false, foto: false },
      };
      // Formato de fecha en el papel: limpio dd/mm/aaaa; trampa y degradado dd-mm-aa (año de dos cifras).
      caso.fechaImpresa = estado === 'limpio'
        ? `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}/${fecha.slice(0, 4)}`
        : `${fecha.slice(8, 10)}-${fecha.slice(5, 7)}-${fecha.slice(2, 4)}`;
      caso.respuesta = respuestaDe(caso);
      casos.push(caso);
    });
  });
  return casos;
}

/** Qué hay de engañoso en el ticket «con trampa» de cada clase (pintar.mjs lo pinta). */
export const TRAMPAS = {
  gasolinera: 'entregado y cambio mayores que el total, y puntos de fidelidad con importe',
  ferreteria: 'descuento en negativo: la base no es la suma de los artículos; NIF impreso con prefijo ES-',
  almacen_material: 'importe con separador de miles (1.234,56), «suma artículos» y nº de albarán con aspecto de importe',
  restaurante: 'propina sugerida DESPUÉS del total (no forma parte del gasto) y nº de comensales',
  supermercado: 'tres tipos de IVA y un «ahorro en esta compra» con importe',
  bar_autonomo: 'el nombre grande es el comercial; el proveedor es el titular que va abajo con su NIF',
  parking: 'tarifa por minuto y «importe máximo diario» con aspecto de total',
  papeleria: 'dos tipos de IVA (21 y 4) y la línea «entregado a cuenta»',
};

export const CASOS = construir();
