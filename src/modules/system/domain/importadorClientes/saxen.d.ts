// `saxen` no trae tipos. Solo lo que usa `odsYDocx.ts`.
declare module 'saxen' {
  export class Parser {
    on(evento: 'openTag', hacer: (nombre: string, atributos: () => Record<string, string | undefined>) => void): this;
    on(evento: 'closeTag', hacer: (nombre: string) => void): this;
    on(evento: 'text', hacer: (valor: string, decodificar: (s: string) => string) => void): this;
    /** Sin oyente de `error`, un XML roto LANZA. */
    parse(xml: string): void;
  }
}
