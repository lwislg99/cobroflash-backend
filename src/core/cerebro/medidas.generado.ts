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
    "fuente": "SCRUM-1956 c.23377",
    "acierto": 0.8693181818181818,
    "aciertos": 153,
    "de": 176,
    "perdidasEnSilencio": 0,
    "conUnaEdicion": {
      "aciertos": 155,
      "de": 176
    },
    "nota": "H4 (H4a+H4b) tal cual, motor.ts real, primer intento, aceptando las sugerencias de la cinta de Qwen: 153/176 (igual que el 10-dic). Re-sellado porque cambia el motor: una cabecera fuera del diccionario se decide por contenido si la mayoria de sus celdas valida y no compite por el campo; la direccion reconocida tambien reclama el CP (SCRUM-1956e); en H4 no mueve ninguna cifra. No pasa el umbral: el modelo solo sugiere.",
    "resultados": {
      "fichero": "tests/fixtures/banco-ia-importador/cintas-qwen.json",
      "sha256": "13d968a0026644179b92a5c3270e633bc1e8db0a9fa88bc47346348713c79a8a",
      "modelo": "qwen2.5:7b-instruct"
    },
    "huellaBanco": "e2d82c1104d4b48b24ee50adcdb562a764e6fb06260befb2d414f826c4ddb346",
    "acta": "docs/cerebro/medidas/importador.mapeo_columnas.v1.json",
    "pruebaReal": {
      "fuente": "SCRUM-1879 c.23151",
      "aciertos": 0,
      "de": 192,
      "conUnaEdicion": 192
    },
    "sello": "59f31f52e363814dc60ecc9e7f6c8a776afc3634868dd4bb1314e96be613c19e"
  }
};
