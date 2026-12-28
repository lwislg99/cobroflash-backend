// tests/_reserva-de-envio.mjs — SCRUM-2202
//
// La tabla `whatsapp_messages` EN MEMORIA, con estado, para lo que reserva un envío antes de mandarlo
// (`unEnvioCadaVez.ts`). `_envio-doblado.mjs` no tiene estado: dos peticiones a la vez no se ven.
//
// El cerrojo se modela como lo que es: sólo hace cola quien lo PIDE, y se suelta al acabar la
// transacción. Si el código deja de pedirlo, aquí se cruzan. Cada consulta cede el turno, como la de verdad.
const ceder = () => new Promise((r) => setImmediate(r));

export function casa(fila, where) {
  return Object.entries(where).every(([k, v]) => {
    if (k === 'OR') return v.some((w) => casa(fila, w));
    if (k === 'AND') return v.every((w) => casa(fila, w));
    if (v instanceof Date) return +fila[k] === +v;
    if (v === null || typeof v !== 'object') return (fila[k] ?? null) === v;
    return Object.entries(v).every(([op, x]) => {
      // Como en SQL: con NULL ninguna comparación es verdad.
      if (op === 'not') return x === null ? fila[k] != null : fila[k] != null && fila[k] !== x;
      if (fila[k] == null) return false;
      if (op === 'in') return x.includes(fila[k]);
      if (op === 'notIn') return !x.includes(fila[k]);
      if (op === 'gt') return fila[k] > x;
      if (op === 'gte') return fila[k] >= x;
      if (op === 'lte') return fila[k] <= x;
      if (op === 'lt') return fila[k] < x;
      throw new Error(`CIEGO: el doble no sabe leer ${k}.${op}`);
    });
  });
}

/** Se mete en la base doblada de quien la necesite. `ademas`: otros modelos que lea la transacción. */
export function tablaDeReservas(ademas = {}) {
  const filas = [];
  let siguiente = 1;
  const colas = new Map();
  const leer = ({ where = {}, orderBy, take }) => {
    const r = filas.filter((f) => casa(f, where)).map((f) => ({ ...f }));
    if (orderBy) r.reverse();
    return take ? r.slice(0, take) : r;
  };
  const whatsAppMessage = {
    findMany: async (a) => { await ceder(); return leer(a); },
    findFirst: async (a) => { await ceder(); return leer({ ...a, take: 1 })[0] ?? null; },
    count: async (a) => { await ceder(); return leer(a).length; },
    create: async ({ data }) => {
      await ceder();
      const f = { id: siguiente++, createdAt: new Date(), ...data };
      filas.push(f);
      return { ...f };
    },
    update: async ({ where, data }) => { await ceder(); return Object.assign(filas.find((f) => f.id === where.id), data); },
    updateMany: async ({ where, data }) => {
      await ceder();
      const suyas = filas.filter((f) => casa(f, where));
      suyas.forEach((f) => Object.assign(f, data));
      return { count: suyas.length };
    },
    deleteMany: async ({ where }) => {
      await ceder();
      const suyas = filas.filter((f) => casa(f, where));
      suyas.forEach((f) => filas.splice(filas.indexOf(f), 1));
      return { count: suyas.length };
    },
  };
  const $transaction = async (cb) => {
    let soltar = () => {};
    const tx = {
      ...ademas,
      whatsAppMessage,
      $executeRaw: async (trozos, ...valores) => {
        if (!/^SELECT pg_advisory_xact_lock\(/.test(trozos.join('?'))) throw new Error('CIEGO: el doble sólo sabe tomar el cerrojo');
        const k = valores.join(':');
        const delante = colas.get(k);
        colas.set(k, new Promise((r) => { soltar = r; }));
        await delante;
        return 0;
      },
    };
    try { return await cb(tx); } finally { soltar(); }
  };
  return { filas, whatsAppMessage, $transaction };
}
