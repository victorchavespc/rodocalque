import type { Caso, TipoVeiculo, Veiculo, Vestigio } from './caso';
import { miolo } from '../formato';

type Genero = 'm' | 'f';

export const VEICULOS: Record<TipoVeiculo, { nome: string; genero: Genero }> = {
  motocicleta: { nome: 'motocicleta', genero: 'f' },
  automovel: { nome: 'automóvel', genero: 'm' },
  caminhonete: { nome: 'caminhonete', genero: 'f' },
  caminhao: { nome: 'caminhão', genero: 'm' },
  onibus: { nome: 'ônibus', genero: 'm' },
  bicicleta: { nome: 'bicicleta', genero: 'f' },
  outro: { nome: 'veículo', genero: 'm' },
};

export const nomeDoTipo = (v: Veiculo): string =>
  (v.tipo === 'outro' && miolo(v.tipoOutro).toLocaleLowerCase('pt-BR')) || VEICULOS[v.tipo].nome;

export const genero = (v: Veiculo): Genero => VEICULOS[v.tipo].genero;

/** "a motocicleta" ou, havendo mais de um veículo, "a motocicleta (V1)". */
export function referencia(caso: Caso, v: Veiculo, artigo: 'o' | 'do' | 'ao' = 'o'): string {
  const f = genero(v) === 'f';
  const art = { o: f ? 'a' : 'o', do: f ? 'da' : 'do', ao: f ? 'à' : 'ao' }[artigo];
  const sigla = caso.veiculos.length > 1 ? ` (${siglaVeiculo(caso, v)})` : '';
  return `${art} ${nomeDoTipo(v)}${sigla}`;
}

export const siglaVeiculo = (caso: Caso, v: Veiculo): string =>
  `V${caso.veiculos.findIndex((x) => x.id === v.id) + 1}`;

/** Valor de `veiculoId` quando o vestígio não pôde ser atribuído a nenhum dos veículos. */
export const SEM_ATRIBUICAO = 'nenhum';

export const veiculoDoVestigio = (caso: Caso, v: Vestigio): Veiculo | undefined =>
  caso.veiculos.find((x) => x.id === v.veiculoId);

export const NOME_VESTIGIO = {
  frenagem: 'Marca de frenagem',
  derrapagem: 'Marca de derrapagem em curva',
  arrastamento: 'Marca de arrastamento',
  queda: 'Saída de pista com queda em desnível',
  tacografo: 'Tacógrafo',
  outro: 'Outro vestígio',
} as const;
