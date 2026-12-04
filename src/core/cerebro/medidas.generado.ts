// src/core/cerebro/medidas.generado.ts — GENERADO por scripts/cerebro/medir-tarea.mjs (SCRUM-1950).
// 🔴 NO SE EDITA A MANO: cada medida va sellada (`selloDeMedida`) y el test de SCRUM-1950 la regenera
// desde su acta (docs/cerebro/medidas/). Una cifra tocada aquí rompe el sello y la tarea deja de servirse.
import type { MedidaDeBanco } from './cerebro';

export const MEDIDAS: Readonly<Record<string, MedidaDeBanco | undefined>> = {
  "importador.mapeo_columnas": {
    "tarea": "importador.mapeo_columnas",
    "version": "1",
    "huellaPrompt": "7865dc50c51ebe35ef3793a748a429ad2ab3ed790c30a239fd7d446024dfd0c9",
    "metrica": "puntos_0_ediciones",
    "fecha": "2026-12-03",
    "fuente": "SCRUM-1879 c.23167",
    "acierto": 0.5,
    "aciertos": 88,
    "de": 176,
    "perdidasEnSilencio": 0,
    "conUnaEdicion": {
      "aciertos": 171,
      "de": 176
    },
    "nota": "H4 ciego, combinada v4 congelada, primer intento: Qwen 50 % = Llama = solo código. Con UNA edición en la vista previa, 97,2 % y ningún cliente perdido. No pasa el umbral: el modelo solo sugiere.",
    "resultados": {
      "fichero": "h4-ciego-qwen2.5_7b-instruct.json",
      "sha256": "e722cc540bc821ac46c137a6a183a6c3fa8036dfc9a51ebd896eba210b244b8b",
      "modelo": "qwen2.5:7b-instruct"
    },
    "huellaBanco": "7b25e0051d95da04520743c7bf2cccbd6a03d72c4e27ec24ca8981c388436f95",
    "acta": "docs/cerebro/medidas/importador.mapeo_columnas.v1.json",
    "pruebaReal": {
      "fuente": "SCRUM-1879 c.23151",
      "aciertos": 0,
      "de": 192,
      "conUnaEdicion": 192
    },
    "sello": "bb45d944ca417b7542af5dfe5f8ecf4b40accf003568ea6c01a8e9e1c7cd7662"
  }
};
