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
    "fecha": "2026-12-04",
    "fuente": "SCRUM-1950 c.23205",
    "acierto": 0.09090909090909091,
    "aciertos": 16,
    "de": 176,
    "perdidasEnSilencio": 0,
    "conUnaEdicion": {
      "aciertos": 86,
      "de": 176
    },
    "nota": "H4 (H4a+H4b) tal cual, motor.ts real, primer intento, aceptando las sugerencias de la cinta de Qwen: 16/176. Sin modelo (0 ediciones) el motor da 8/176 y el modelo no lo puede mover. Con los NIF de relleno corregidos, la cinta da 173/176. No pasa el umbral: el modelo solo sugiere.",
    "resultados": {
      "fichero": "tests/fixtures/banco-ia-importador/cintas-qwen.json",
      "sha256": "13d968a0026644179b92a5c3270e633bc1e8db0a9fa88bc47346348713c79a8a",
      "modelo": "qwen2.5:7b-instruct"
    },
    "huellaBanco": "91607930ae5eeb2880c95c34c91442021e4e33a626c657761f18e41b11a6d121",
    "acta": "docs/cerebro/medidas/importador.mapeo_columnas.v1.json",
    "pruebaReal": {
      "fuente": "SCRUM-1879 c.23151",
      "aciertos": 0,
      "de": 192,
      "conUnaEdicion": 192
    },
    "sello": "eb24a2be3de1d0f83370f34483d0f41a72ae740ae2815d189105c1ee4d5c031c"
  }
};
