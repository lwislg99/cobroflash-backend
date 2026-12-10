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
    "fecha": "2026-12-10",
    "fuente": "SCRUM-1956 c.23372",
    "acierto": 0.8693181818181818,
    "aciertos": 153,
    "de": 176,
    "perdidasEnSilencio": 0,
    "conUnaEdicion": {
      "aciertos": 155,
      "de": 176
    },
    "nota": "H4 (H4a+H4b) tal cual, motor.ts real, primer intento, aceptando las sugerencias de la cinta de Qwen: 153/176. Sin modelo (0 ediciones) el motor da 155/176. Sube desde 16/176 porque un NIF que no vale ya invalida el campo y no la fila, y «NOMBRE PARTICULAR» entra al diccionario (SCRUM-1956). No pasa el umbral: el modelo solo sugiere.",
    "resultados": {
      "fichero": "tests/fixtures/banco-ia-importador/cintas-qwen.json",
      "sha256": "13d968a0026644179b92a5c3270e633bc1e8db0a9fa88bc47346348713c79a8a",
      "modelo": "qwen2.5:7b-instruct"
    },
    "huellaBanco": "3ccafba5edb96210227bde91c8a9eff9ee8219339d66972fb4306682d763db20",
    "acta": "docs/cerebro/medidas/importador.mapeo_columnas.v1.json",
    "pruebaReal": {
      "fuente": "SCRUM-1879 c.23151",
      "aciertos": 0,
      "de": 192,
      "conUnaEdicion": 192
    },
    "sello": "abf5e49036f061d443edb995b7e8e2f8e41a0373fb73ea7a5a0831d711f11721"
  }
};
