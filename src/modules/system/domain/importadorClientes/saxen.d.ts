// `saxen` no trae tipos. Solo lo que usa `odsYDocx.ts`.
declare module 'saxen' {
  export class Parser {
    /** Los atributos llegan SIN decodificar (`P&amp;L`): para el texto de uno, `decodificar` (SCRUM-2099). */
    on(evento: 'openTag', hacer: (nombre: string, atributos: () => Record<string, string | undefined>, decodificar: (s: string) => string) => void): this;
    on(evento: 'closeTag', hacer: (nombre: string) => void): this;
    on(evento: 'text', hacer: (valor: string, decodificar: (s: string) => string) => void): this;
    /** Sin oyente de `error`, un XML roto LANZA. */
    parse(xml: string): void;
  }
}
