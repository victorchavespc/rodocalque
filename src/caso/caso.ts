/** Modelo de dados do caso. Campos numéricos ficam como texto digitado e são lidos só no uso. */

export type SimNao = '' | 'sim' | 'nao';

export type TipoVeiculo =
  | 'motocicleta' | 'automovel' | 'caminhonete' | 'caminhao' | 'onibus' | 'bicicleta' | 'outro';

export interface Veiculo {
  id: string;
  tipo: TipoVeiculo;
  /** Nome do tipo quando "outro" (ex.: trator). */
  tipoOutro: string;
  marcaModelo: string;
  cor: string;
  placa: string;
  semPlaca: boolean;
  noLocal: SimNao;
  /** Complemento de "já havia sido removido", quando não estava no local. */
  motivoAusencia: string;
  repouso: string;
  avarias: string;
  sistemas: string;
}

export interface Vitima {
  id: string;
  nome: string;
  sexo: '' | 'M' | 'F';
  idade: string;
  condicao: '' | 'condutor' | 'passageiro' | 'pedestre';
  veiculoId: string;
  identificacao: string;
  noLocal: SimNao;
  motivoAusencia: string;
  posicao: string;
  distanciaBorda: string;
  vestes: string;
  lesoes: string;
  necropsia: string;
}

export type TipoVestigio =
  | 'frenagem' | 'derrapagem' | 'arrastamento' | 'queda' | 'tacografo' | 'outro';

/** O que aconteceu ao final da marca, para definir a velocidade residual. */
export type FimDaMarca = '' | 'repouso' | 'desconhecida' | 'conhecida' | 'vestigio';

export interface Vestigio {
  id: string;
  tipo: TipoVestigio;
  veiculoId: string;
  descricao: string;
  /** Preenchido quando a medida não pôde ser feita. */
  naoMedido: string;
  // Frenagem e arrastamento
  comprimento: string;
  margemComprimento: string;
  superficie: string;
  inclinacao: string;
  // Derrapagem em curva
  estriasObliquas: SimNao;
  corda: string;
  margemCorda: string;
  flecha: string;
  margemFlecha: string;
  superelevacao: string;
  bitola: string;
  // Queda em desnível
  distancia: string;
  margemDistancia: string;
  desnivel: string;
  margemDesnivel: string;
  inclinacaoSaida: string;
  // Tacógrafo
  tacografo: '' | 'legivel' | 'sem_disco' | 'ilegivel' | 'ausente';
  tacografoMin: string;
  tacografoMax: string;
  // Dados do cálculo
  atritoMin: string;
  atritoMax: string;
  atritoFonte: string;
  fim: FimDaMarca;
  finalMin: string;
  finalMax: string;
  finalOrigem: string;
  finalVestigioId: string;
}

export type LugarFoto =
  | 'historico' | 'isolamento' | 'local' | 'vestigios' | 'veiculos' | 'vitimas' | 'discussao';

export interface Foto {
  id: string;
  lugar: LugarFoto;
  legenda: string;
  /** Duas fotos lado a lado com uma legenda só. */
  dupla: boolean;
}

export const NUMEROS_QUESITOS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;
export type NumeroQuesito = (typeof NUMEROS_QUESITOS)[number];

export interface Caso {
  versao: 1;
  id: string;
  alteradoEm: number;
  numero: string;
  natureza: string;
  exame: { data: string; hora: string; vitimaFatal: SimNao };
  historico: string;
  isolamento: {
    isolado: SimNao;
    preservado: SimNao;
    guarnicao: string;
    autoridade: SimNao;
    alteracoes: string;
    idoneidade: '' | 'idoneo' | 'inidoneo';
  };
  local: {
    tipoVia: '' | 'rodovia' | 'estrada' | 'urbana';
    denominacao: string;
    situacao: string;
    municipio: string;
    coordenadas: string;
    pavimento: '' | 'asfalto' | 'terra' | 'paralelepipedo' | 'cascalho' | 'concreto';
    pista: '' | 'simples' | 'dupla';
    mao: '' | 'dupla' | 'unica';
    largura: string;
    acostamento: '' | 'nao' | 'pavimentado' | 'terra';
    tracado: '' | 'retilineo' | 'curva';
    perfil: '' | 'plano' | 'aclive' | 'declive';
    sentidoPerfil: string;
    superficie: '' | 'seca' | 'molhada' | 'umida';
    conservacao: '' | 'bom' | 'regular' | 'ruim';
    margens: string;
    sinalHorizontal: SimNao;
    sinalHorizontalQual: string;
    sinalVertical: SimNao;
    sinalVerticalQual: string;
    iluminacao: SimNao;
    periodo: '' | 'dia' | 'noite';
    tempo: string;
    limite: string;
    limiteBase: string;
    observacoes: string;
  };
  /** Resultado da busca por marcas dos tipos que não foram lançados como vestígio. */
  buscaMarcas: '' | 'feita' | 'prejudicada';
  buscaMotivo: string;
  ressalvaCirculacao: boolean;
  vestigios: Vestigio[];
  veiculos: Veiculo[];
  vitimas: Vitima[];
  fotos: Foto[];
  justificarVelocidade: boolean;
  discussao: string;
  conclusao: string;
  causa: { tipo: '' | 'indeterminada' | 'fatores' | 'outra'; fatores: string[]; texto: string };
  /** Respostas reescritas pelo Perito; vazio usa a resposta automática. */
  quesitos: Record<NumeroQuesito, string>;
  folhas: string;
  dataLaudo: string;
}

export interface Ajustes {
  nome: string;
  cadastro: string;
  cidade: string;
}

/** Coeficiente de atrito cadastrado pelo Perito, com a fonte. */
export interface Coeficiente {
  id: string;
  descricao: string;
  min: string;
  max: string;
  fonte: string;
}

export const novoId = (): string =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const novoVeiculo = (tipo: TipoVeiculo = 'motocicleta'): Veiculo => ({
  id: novoId(), tipo, tipoOutro: '', marcaModelo: '', cor: '', placa: '', semPlaca: false,
  noLocal: '', motivoAusencia: '', repouso: '', avarias: '', sistemas: '',
});

export const novaVitima = (): Vitima => ({
  id: novoId(), nome: '', sexo: '', idade: '', condicao: '', veiculoId: '', identificacao: '',
  noLocal: '', motivoAusencia: '', posicao: '', distanciaBorda: '', vestes: '', lesoes: '',
  necropsia: '',
});

export const novoVestigio = (tipo: TipoVestigio = 'outro'): Vestigio => ({
  id: novoId(), tipo, veiculoId: '', descricao: '', naoMedido: '',
  comprimento: '', margemComprimento: '0,1', superficie: '', inclinacao: '',
  estriasObliquas: '', corda: '', margemCorda: '0,05', flecha: '', margemFlecha: '0,02',
  superelevacao: '', bitola: '',
  distancia: '', margemDistancia: '0,1', desnivel: '', margemDesnivel: '0,1', inclinacaoSaida: '',
  tacografo: '', tacografoMin: '', tacografoMax: '',
  atritoMin: '', atritoMax: '', atritoFonte: '',
  fim: '', finalMin: '', finalMax: '', finalOrigem: '', finalVestigioId: '',
});

export const novaFoto = (lugar: LugarFoto = 'local'): Foto => ({
  id: novoId(), lugar, legenda: '', dupla: false,
});

export const novoCaso = (): Caso => ({
  versao: 1,
  id: novoId(),
  alteradoEm: Date.now(),
  numero: '',
  natureza: '',
  exame: { data: '', hora: '', vitimaFatal: '' },
  historico: '',
  isolamento: {
    isolado: '', preservado: '', guarnicao: '', autoridade: '', alteracoes: '', idoneidade: '',
  },
  local: {
    tipoVia: '', denominacao: '', situacao: '', municipio: '', coordenadas: '', pavimento: '',
    pista: '', mao: '', largura: '', acostamento: '', tracado: '', perfil: '', sentidoPerfil: '',
    superficie: '', conservacao: '', margens: '', sinalHorizontal: '', sinalHorizontalQual: '',
    sinalVertical: '', sinalVerticalQual: '', iluminacao: '', periodo: '', tempo: '', limite: '',
    limiteBase: '', observacoes: '',
  },
  buscaMarcas: '',
  buscaMotivo: '',
  ressalvaCirculacao: false,
  vestigios: [],
  veiculos: [],
  vitimas: [],
  fotos: [],
  justificarVelocidade: true,
  discussao: '',
  conclusao: '',
  causa: { tipo: '', fatores: [], texto: '' },
  quesitos: { '1': '', '2': '', '3': '', '4': '', '5': '', '6': '', '7': '', '8': '', '9': '' },
  folhas: '',
  dataLaudo: '',
});

/** Copia de `origem` só o que existe em `modelo` e tem o mesmo tipo. */
function encaixar<T>(modelo: T, origem: unknown): T {
  if (modelo && typeof modelo === 'object' && !Array.isArray(modelo)) {
    const o = (origem && typeof origem === 'object' ? origem : {}) as Record<string, unknown>;
    return Object.fromEntries(
      Object.entries(modelo).map(([k, v]) => [k, encaixar(v, o[k])]),
    ) as T;
  }
  if (Array.isArray(modelo)) return (Array.isArray(origem) ? origem : modelo) as T;
  return (typeof origem === typeof modelo ? origem : modelo) as T;
}

const OPCOES: Record<string, readonly string[]> = {
  veiculo: ['motocicleta', 'automovel', 'caminhonete', 'caminhao', 'onibus', 'bicicleta', 'outro'],
  vestigio: ['frenagem', 'derrapagem', 'arrastamento', 'queda', 'tacografo', 'outro'],
  foto: ['historico', 'isolamento', 'local', 'vestigios', 'veiculos', 'vitimas', 'discussao'],
};

const itens = <T extends { id: string }>(
  v: unknown,
  modelo: () => T,
  campo: string,
  opcoes?: readonly string[],
): T[] =>
  (Array.isArray(v) ? v : []).map((x) => {
    const item = encaixar(modelo(), x) as T & Record<string, unknown>;
    if (opcoes && !opcoes.includes(item[campo] as string))
      return { ...item, [campo]: (modelo() as Record<string, unknown>)[campo] };
    return item;
  });

/** Lê um caso salvo ou importado, completando campos ausentes. Devolve null se não for um caso. */
export function lerCaso(bruto: unknown): Caso | null {
  if (!bruto || typeof bruto !== 'object') return null;
  const o = bruto as Record<string, unknown>;
  if (o.versao !== 1 || typeof o.id !== 'string' || !o.id || !o.local) return null;
  const caso = encaixar(novoCaso(), o);
  return {
    ...caso,
    veiculos: itens(o.veiculos, novoVeiculo, 'tipo', OPCOES.veiculo),
    vitimas: itens(o.vitimas, novaVitima, 'id'),
    vestigios: itens(o.vestigios, novoVestigio, 'tipo', OPCOES.vestigio),
    fotos: itens(o.fotos, novaFoto, 'lugar', OPCOES.foto),
    causa: { ...caso.causa, fatores: caso.causa.fatores.filter((f) => typeof f === 'string') },
  };
}
