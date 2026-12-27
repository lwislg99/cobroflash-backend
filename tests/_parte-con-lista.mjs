// tests/_parte-con-lista.mjs — SCRUM-2198k · un parte con su lista, en los parámetros de `generatePartePdf`.
import { firmaDePrueba, png } from './_imagenes-de-prueba.mjs';
import { PLANTILLAS_DE_ALARMA, itemsDeFabrica, sinContestar } from '../dist/modules/jobs/domain/listasDeAlarmas.js';

const firma = (nombre, calidad) => ({ trazo: firmaDePrueba(nombre), nombre, calidad, fecha: '14 de enero de 2027', hora: '12:40', at: '2027-01-14T11:40:00.000Z' });

/** El parte de siempre, SIN lista. Nombres y datos inventados. */
export const parteBase = (extra = {}) => ({
  numero: 'PT-2027-0042', fecha: new Date('2027-01-14T08:00:00.000Z'), zona: 'Europe/Madrid',
  emisor: { nombre: 'Alarmas de Prueba', nif: 'B00000000', direccion: 'C/ Mayor 1, Madrid', telefono: '600000000', logoUrl: null },
  cliente: { nombre: 'Tienda de Prueba', nif: null },
  obra: 'C/ Obra 7, Madrid', referencia: null, tipo: 'mantenimiento', tecnicos: ['Técnico Uno'],
  entrada: '09:00', salida: '12:30', desplazamientos: 1, kilometros: 12.5,
  lineas: [{ bloque: 'mano_obra', unds: 3.5, descripcion: 'Revisión de la alarma' }],
  notas: null, tiempo: null, fotos: [],
  firmas: { cliente: firma('Clienta Dos', 'El propio cliente'), tecnico: firma('Técnico Uno', null) },
  contenidoHash: 'c'.repeat(64), ...extra,
});

export const foto = (id, texto = null, data = png()) => ({ id, data, mime: 'image/png', texto, createdAt: new Date('2027-01-14T09:10:00.000Z') });

const SITIOS = ['Entrada', 'Pasillo', 'Almacén', 'Despacho', 'Trastienda', 'Escaparate'];
/** Una lista de fábrica con `n` detectores. `contestar(casilla, i)` da `{ resultado, nota, fotos }`, o `null` si se deja. */
export function listaDe(clave, n, contestar, extra = {}) {
  const plantilla = PLANTILLAS_DE_ALARMA.find((p) => p.clave === clave);
  const items = itemsDeFabrica(plantilla);
  const elementos = Array.from({ length: n }, (_, i) => ({ id: 101 + i, nombre: `Detector ${i + 1}`, ubicacion: SITIOS[i % SITIOS.length] }));
  const casillas = extra.casillas ?? sinContestar(items, elementos.map((e) => e.id), []);
  return {
    lista: { id: 3, nombre: plantilla.nombre, version: 4, norma: plantilla.norma, fechaNorma: plantilla.fechaDelTexto, items },
    instalacion: { id: 100, nombre: 'Alarma de la tienda', ubicacion: 'Cuadro de la trastienda' },
    elementos, casillas,
    respuestas: casillas.flatMap((c, i) => {
      const r = contestar(c, i);
      return r ? [{ ...c, resultado: null, nota: null, fotos: [], ...r }] : [];
    }),
    piezas: extra.piezas ?? [],
  };
}
export const bien = () => ({ resultado: 'bien' });
