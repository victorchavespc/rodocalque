/** O que se guarda de um acidente: uma lista de cálculos, com os valores como foram digitados. */

export type Tipo = 'trechos' | 'curva' | 'salto' | 'projecao' | 'colisao' | 'video' | 'pista' | 'evitar';
export const TIPOS: readonly Tipo[] = ['trechos', 'curva', 'salto', 'projecao', 'colisao', 'video', 'pista', 'evitar'];

export type Campos = Record<string, string>;

export interface Calculo {
  id: string;
  tipo: Tipo;
  /** Veículo ou pessoa a que o cálculo se refere. */
  quem: string;
  campos: Campos;
  /** Só no tipo "trechos": na ordem em que foram percorridos. */
  trechos: Campos[];
}

export interface Acidente {
  versao: 2;
  id: string;
  alteradoEm: number;
  titulo: string;
  /** Velocidade regulamentada (km/h). */
  limite: string;
  calculos: Calculo[];
}

export interface Coeficiente {
  id: string;
  descricao: string;
  min: string;
  max: string;
  fonte: string;
}

export const novoId = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');

export const novoTrecho = (): Campos => ({ movimento: 'Frenagem', distancia_m: '0,1' });

/** Margens de medição sugeridas, para trena; a pessoa ajusta. */
const INICIAIS: Record<Tipo, Campos> = {
  trechos: {},
  curva: { corda_m: '0,05', flecha_m: '0,02' },
  salto: { distancia_m: '0,1', desnivel_m: '0,1' },
  projecao: { distancia_m: '0,2' },
  colisao: { massa1_m: '50', massa2_m: '50', entrada2_m: '5', saida1_m: '5', saida2_m: '5' },
  video: { distancia_m: '0,2', quadros_m: '1' },
  pista: { corda_m: '0,05', flecha_m: '0,02' },
  evitar: { distancia_m: '1', caminhada_m: '0,2' },
};

export const novoCalculo = (tipo: Tipo, quem = ''): Calculo => ({
  id: novoId(),
  tipo,
  quem,
  campos: { ...INICIAIS[tipo] },
  trechos: tipo === 'trechos' ? [novoTrecho()] : [],
});

export const novoAcidente = (calculos: Calculo[] = []): Acidente => ({
  versao: 2,
  id: novoId(),
  alteradoEm: Date.now(),
  titulo: '',
  limite: '',
  calculos,
});

const texto = (v: unknown): string => (typeof v === 'string' ? v : '');
const objeto = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
const campos = (v: unknown): Campos =>
  Object.fromEntries(Object.entries(objeto(v) ?? {}).filter((e): e is [string, string] => typeof e[1] === 'string'));

/** Valida o que veio do armazenamento ou de um arquivo. */
export function lerAcidente(v: unknown): Acidente | null {
  const o = objeto(v);
  if (!o || o.versao !== 2 || !texto(o.id) || !Array.isArray(o.calculos)) return null;
  return {
    versao: 2,
    id: texto(o.id),
    alteradoEm: typeof o.alteradoEm === 'number' ? o.alteradoEm : 0,
    titulo: texto(o.titulo),
    limite: texto(o.limite),
    calculos: o.calculos.flatMap((x): Calculo[] => {
      const c = objeto(x);
      const tipo = TIPOS.find((t) => t === c?.tipo);
      if (!c || !tipo || !texto(c.id)) return [];
      return [{
        id: texto(c.id), tipo, quem: texto(c.quem), campos: campos(c.campos),
        trechos: Array.isArray(c.trechos) ? c.trechos.map(campos) : [],
      }];
    }),
  };
}
