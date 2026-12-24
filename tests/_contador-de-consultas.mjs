// tests/_contador-de-consultas.mjs — SCRUM-1611d
// Cuenta las consultas que hace UNA petición, oyendo `$on('query')` del cliente de Prisma.
//
// El evento de una consulta puede llegar DESPUÉS de que su `await` haya terminado (CI de la PR #3939, 24-dic-2026: el
// INSERT de la preparación de scrum58 entró en la cuenta de la petición siguiente). Por eso no basta con encender el
// oyente justo antes de pedir. Los eventos salen en el orden en que se ejecutaron: se lanza una consulta MARCADA y se
// espera a VER su evento, y así todo lo anterior ya ha salido. Una marca al abrir y otra al cerrar, para que tampoco se
// pierda la última consulta de la petición. No hay espera fija (A10) y no se filtra nada por su texto: un INSERT que haga
// la petición cuenta igual que un SELECT.
//
// No es `*.test.mjs` → `node --test` no lo ejecuta. Lo prueba `scrum1611d-contador-de-consultas.test.mjs`, sin base.

export function contadorDeConsultas(cliente, { limiteMs = 10_000 } = {}) {
  let midiendo = null;
  let esperada = null;
  let n = 0;
  // Prisma no deja quitar un oyente: uno solo, con interruptor.
  cliente.$on('query', (e) => {
    const texto = String(e.query);
    if (esperada && texto.includes(esperada.marca)) { esperada.vista(); return; }
    if (midiendo) midiendo.push(texto);
  });

  const esperarAQueSalgaTodo = async () => {
    const marca = `yaqu_marca_${++n}_fin`;
    let reloj;
    const vista = new Promise((ok, mal) => {
      esperada = { marca, vista: ok };
      reloj = setTimeout(() => mal(new Error(`🔴 el evento de la consulta marcada no ha llegado en ${limiteMs} ms: el contador no oye al cliente y no se concluye nada`)), limiteMs);
    });
    try {
      await Promise.all([vista, cliente.$queryRawUnsafe(`SELECT 1 AS ${marca}`)]);
    } finally {
      clearTimeout(reloj);
      esperada = null;
    }
  };

  /** Hace la petición y devuelve su respuesta con las consultas que ha lanzado, por su texto. */
  return async function contar(peticion) {
    await esperarAQueSalgaTodo();
    midiendo = [];
    try {
      const respuesta = await peticion();
      await esperarAQueSalgaTodo();
      return { respuesta, vistas: midiendo };
    } finally {
      midiendo = null;
    }
  };
}
