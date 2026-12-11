// src/core/cerebro/medidas.generado.ts — GENERADO por scripts/cerebro/medir-tarea.mjs (SCRUM-1950).
// 🔴 NO SE EDITA A MANO: cada medida va sellada (`selloDeMedida`) y el test de SCRUM-1950 la regenera
// desde su acta (docs/cerebro/medidas/). Una cifra tocada aquí rompe el sello y la tarea deja de servirse.
import type { MedidaDeBanco } from './cerebro';

export const MEDIDAS: Readonly<Record<string, MedidaDeBanco | undefined>> = {
  "importador.mapeo_columnas": {
    "tarea": "importador.mapeo_columnas",
    "version": "1",
    "huellaPrompt": "7865dc50c51ebe35ef3793a748a429ad2ab3ed790c30a239fd7d446024dfd0c9",
    "metrica": "puntos_aceptando_sugerencias",
    "fecha": "2026-12-11",
    "fuente": "SCRUM-1956 c.23379",
    "acierto": 0.8806818181818182,
    "aciertos": 155,
    "de": 176,
    "perdidasEnSilencio": 0,
    "conUnaEdicion": {
      "aciertos": 155,
      "de": 176
    },
    "nota": "H4 (H4a+H4b) tal cual, motor.ts real, primer intento, aceptando las sugerencias de la cinta de Qwen: 155/176 (antes 153). Re-sellado porque cambia el motor: la pista del modelo se tira si contradice una columna decidida por contenido (ignorar incluido), si pone un rol de texto sobre celdas que validan como telefono/correo/NIF/CP, si es ignorar sobre una cabecera reconocida o si reclama un campo que ya llena otra cabecera reconocida (SCRUM-1956g); en H4b deja de pisar el fijo de TELEFONO (75->77). No pasa el umbral: el modelo solo sugiere.",
    "resultados": {
      "fichero": "tests/fixtures/banco-ia-importador/cintas-qwen.json",
      "sha256": "13d968a0026644179b92a5c3270e633bc1e8db0a9fa88bc47346348713c79a8a",
      "modelo": "qwen2.5:7b-instruct"
    },
    "huellaBanco": "bf3f309b9eebb11687eeac4fe0a35406dbcdcb4c8f7faa9442cc5cc53b228f4f",
    "acta": "docs/cerebro/medidas/importador.mapeo_columnas.v1.json",
    "pruebaReal": {
      "fuente": "SCRUM-1879 c.23151",
      "aciertos": 0,
      "de": 192,
      "conUnaEdicion": 192
    },
    "sello": "bb4947aed7d5be7608873cd97ee8deefa6099c6e2fabfda4180e68b5f4811a83"
  }
};
