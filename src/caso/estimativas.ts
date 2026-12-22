/** Liga os vestígios do caso às fórmulas e diz, para cada um, o resultado ou por que não há. */

import {
  comMargem, emKmhInteiros, faixa, ms, velocidadeEmCurva, velocidadePorDesaceleracao,
  velocidadePorQueda, type Faixa,
} from '../calculo/velocidade';
import { lerNumero, miolo } from '../formato';
import type { Caso, Veiculo, Vestigio } from './caso';
import { NOME_VESTIGIO, SEM_ATRIBUICAO, veiculoDoVestigio } from './nomes';

export interface Falta {
  /** Nome do campo em Vestigio. */
  campo: keyof Vestigio;
  texto: string;
  /** Só dá para obter no local, ou pode ser resolvido no gabinete. */
  fase: 'campo' | 'gabinete';
}

export type Estimativa =
  | {
      estado: 'calculada';
      velocidade: Faixa;
      /** Faixa em km/h inteiros, arredondada para fora. */
      kmh: Faixa;
      /** A velocidade residual é desconhecida: só o limite inferior tem significado. */
      minima: boolean;
      raio?: Faixa;
      alertas: string[];
    }
  | { estado: 'tacografo'; kmh: Faixa }
  | { estado: 'incompleta'; faltas: Falta[] }
  | { estado: 'invalida'; erro: string }
  | { estado: 'impossivel'; motivo: string }
  | { estado: 'nao_se_aplica' };

const NOME_NA_FRASE = {
  frenagem: 'a marca de frenagem',
  derrapagem: 'a marca de derrapagem',
  arrastamento: 'a marca de arrastamento',
  queda: 'a queda em desnível',
  tacografo: 'o registro do cronotacógrafo',
  outro: '',
} as const;

/** Lê campo obrigatório; registra a falta e devolve NaN se estiver vazio ou inválido. */
function leitor(v: Vestigio, faltas: Falta[]) {
  return (campo: keyof Vestigio, texto: string, fase: Falta['fase'], padrao?: number): number => {
    const n = lerNumero(String(v[campo]));
    if (n === null && padrao !== undefined) return padrao;
    if (n === null || Number.isNaN(n)) {
      faltas.push({ campo, texto: n === null ? texto : `${texto} (valor inválido)`, fase });
      return NaN;
    }
    return n;
  };
}

function alertasDeAtrito(mu: Faixa): string[] {
  const a: string[] = [];
  if (mu.max > 1) a.push('Coeficiente de atrito acima de 1,00: confira o valor na fonte.');
  if (mu.min < 0.1) a.push('Coeficiente de atrito abaixo de 0,10: confira o valor na fonte.');
  if (mu.min === mu.max) a.push('O atrito está sem faixa. Um valor único esconde a incerteza do cálculo.');
  return a;
}

export function estimar(caso: Caso, v: Vestigio, percurso: string[] = []): Estimativa {
  if (v.tipo === 'outro') return { estado: 'nao_se_aplica' };

  if (v.naoMedido.trim())
    return {
      estado: 'impossivel',
      motivo: `${NOME_NA_FRASE[v.tipo]} não pôde ser aproveitad${v.tipo === 'tacografo' ? 'o' : 'a'} para o cálculo: ${miolo(v.naoMedido)}`,
    };
  if (v.veiculoId === SEM_ATRIBUICAO)
    return {
      estado: 'impossivel',
      motivo: `${NOME_NA_FRASE[v.tipo]} não pôde ser atribuíd${v.tipo === 'tacografo' ? 'o' : 'a'} a veículo determinado`,
    };

  const faltas: Falta[] = [];
  const ler = leitor(v, faltas);
  if (!veiculoDoVestigio(caso, v))
    faltas.push({ campo: 'veiculoId', texto: 'a qual veículo pertence', fase: 'campo' });

  if (v.tipo === 'tacografo') {
    if (v.tacografo === 'sem_disco')
      return { estado: 'impossivel', motivo: 'o cronotacógrafo não continha disco-diagrama' };
    if (v.tacografo === 'ilegivel')
      return { estado: 'impossivel', motivo: 'o registro do cronotacógrafo não era legível' };
    if (v.tacografo === 'ausente')
      return { estado: 'impossivel', motivo: 'o veículo não dispunha de cronotacógrafo instalado' };
    if (!v.tacografo) faltas.push({ campo: 'tacografo', texto: 'situação do tacógrafo', fase: 'campo' });
    const min = ler('tacografoMin', 'velocidade registrada no tacógrafo', 'campo');
    const max = ler('tacografoMax', 'limite superior do tacógrafo', 'campo', min);
    if (faltas.length) return { estado: 'incompleta', faltas };
    if (max < min || min < 0) return { estado: 'invalida', erro: 'A faixa do tacógrafo está invertida.' };
    return { estado: 'tacografo', kmh: faixa(min, max) };
  }

  if (v.tipo === 'queda') {
    const d = ler('distancia', 'distância horizontal da borda ao primeiro contato com o solo', 'campo');
    const md = ler('margemDistancia', 'margem da distância', 'gabinete');
    const h = ler('desnivel', 'desnível entre a borda e o ponto do primeiro contato', 'campo');
    const mh = ler('margemDesnivel', 'margem do desnível', 'gabinete');
    const i = ler('inclinacaoSaida', 'inclinação da saída', 'campo', 0);
    if (faltas.length) return { estado: 'incompleta', faltas };
    const r = velocidadePorQueda({
      distancia: comMargem(d, md), desnivel: comMargem(h, mh), inclinacaoSaida: i / 100,
    });
    if (!r.ok) return { estado: 'invalida', erro: r.erro };
    return {
      estado: 'calculada', velocidade: r.velocidade, kmh: emKmhInteiros(r.velocidade), minima: false,
      alertas: [],
    };
  }

  const alertas: string[] = [];

  if (v.tipo === 'derrapagem') {
    if (v.estriasObliquas === 'nao')
      return {
        estado: 'impossivel',
        motivo:
          'a marca na curva não apresentava estriações oblíquas, próprias da derrapagem lateral, condição para o cálculo pela velocidade crítica',
      };
    if (!v.estriasObliquas)
      faltas.push({ campo: 'estriasObliquas', texto: 'se a marca tem estriações oblíquas', fase: 'campo' });
    const c = ler('corda', 'corda da marca na curva', 'campo');
    const mc = ler('margemCorda', 'margem da corda', 'gabinete');
    const f = ler('flecha', 'flecha no meio da corda', 'campo');
    const mf = ler('margemFlecha', 'margem da flecha', 'gabinete');
    const e = ler('superelevacao', 'superelevação da pista na curva', 'campo');
    const bitola = ler('bitola', 'bitola', 'gabinete', 0);
    const muMin = ler('atritoMin', 'coeficiente de atrito', 'gabinete');
    const muMax = ler('atritoMax', 'limite superior do atrito', 'gabinete', muMin);
    if (faltas.length) return { estado: 'incompleta', faltas };
    const r = velocidadeEmCurva({
      corda: comMargem(c, mc), flecha: comMargem(f, mf), atrito: faixa(muMin, muMax),
      superelevacao: faixa(e / 100), bitola,
    });
    if (!r.ok) return { estado: 'invalida', erro: r.erro };
    if (mf / f > 0.1)
      alertas.push('A margem da flecha passa de 10% do valor medido. Uma corda maior reduz a incerteza.');
    return {
      estado: 'calculada', velocidade: r.velocidade, kmh: emKmhInteiros(r.velocidade), minima: false,
      raio: r.raio, alertas: [...alertas, ...alertasDeAtrito(faixa(muMin, muMax))],
    };
  }

  // Frenagem e arrastamento
  const d = ler('comprimento', `comprimento da ${NOME_VESTIGIO[v.tipo].toLowerCase()}`, 'campo');
  const md = ler('margemComprimento', 'margem do comprimento', 'gabinete');
  const i = ler('inclinacao', 'inclinação da pista no trecho da marca', 'campo');
  if (!v.fim) faltas.push({ campo: 'fim', texto: 'o que aconteceu ao final da marca', fase: 'campo' });
  const muMin = ler('atritoMin', 'coeficiente de atrito', 'gabinete');
  const muMax = ler('atritoMax', 'limite superior do atrito', 'gabinete', muMin);
  let final = faixa(0);
  let minima = false;
  if (v.fim === 'desconhecida') minima = true;
  if (v.fim === 'conhecida') {
    const min = ler('finalMin', 'velocidade ao final da marca', 'gabinete');
    const max = ler('finalMax', 'limite superior da velocidade final', 'gabinete', min);
    if (!v.finalOrigem.trim())
      faltas.push({ campo: 'finalOrigem', texto: 'de onde vem a velocidade ao final da marca', fase: 'gabinete' });
    final = faixa(ms(min), ms(max));
  }
  if (v.fim === 'vestigio') {
    const seguinte = caso.vestigios.find((x) => x.id === v.finalVestigioId);
    if (!seguinte)
      faltas.push({ campo: 'finalVestigioId', texto: 'qual vestígio vem em seguida', fase: 'gabinete' });
    else if (seguinte.id === v.id || percurso.includes(seguinte.id))
      return { estado: 'invalida', erro: 'Os vestígios estão ligados em círculo. Reveja a sequência.' };
    else if (seguinte.veiculoId !== v.veiculoId)
      return { estado: 'invalida', erro: 'O vestígio seguinte pertence a outro veículo.' };
    else {
      const e = estimar(caso, seguinte, [...percurso, v.id]);
      if (e.estado !== 'calculada')
        return {
          estado: 'invalida',
          erro: `Complete antes o cálculo do vestígio seguinte (${NOME_VESTIGIO[seguinte.tipo].toLowerCase()}).`,
        };
      final = e.velocidade;
      minima = e.minima;
    }
  }
  if (faltas.length) return { estado: 'incompleta', faltas };
  const r = velocidadePorDesaceleracao({
    distancia: comMargem(d, md), atrito: faixa(muMin, muMax), inclinacao: faixa(i / 100),
    velocidadeFinal: final,
  });
  if (!r.ok) return { estado: 'invalida', erro: r.erro };
  if (Math.abs(i) > 15)
    alertas.push('Inclinação acima de 15%: a fórmula usa aproximação válida para rampas suaves.');
  return {
    estado: 'calculada', velocidade: r.velocidade, kmh: emKmhInteiros(r.velocidade), minima,
    alertas: [...alertas, ...alertasDeAtrito(faixa(muMin, muMax))],
  };
}

/** O cálculo usa atrito e, por isso, precisa de fonte para entrar no laudo. */
export const exigeFonte = (v: Vestigio): boolean =>
  v.tipo === 'frenagem' || v.tipo === 'arrastamento' || v.tipo === 'derrapagem';

/** Cadeia de vestígios usada no cálculo, do primeiro ao último. */
export function cadeia(caso: Caso, v: Vestigio): Vestigio[] {
  const r = [v];
  let atual: Vestigio | undefined = v;
  while (atual?.fim === 'vestigio') {
    const seguinte: Vestigio | undefined = caso.vestigios.find((x) => x.id === atual!.finalVestigioId);
    if (!seguinte || r.includes(seguinte)) break;
    r.push(seguinte);
    atual = seguinte;
  }
  return r;
}

export interface EstimativaDoLaudo {
  vestigio: Vestigio;
  veiculo: Veiculo;
  estimativa: Extract<Estimativa, { estado: 'calculada' | 'tacografo' }>;
}

/** Estimativas prontas para o laudo: completas e com fonte do atrito em toda a cadeia. */
export function estimativasDoLaudo(caso: Caso): EstimativaDoLaudo[] {
  return caso.vestigios.flatMap((vestigio) => {
    const estimativa = estimar(caso, vestigio);
    const veiculo = veiculoDoVestigio(caso, vestigio);
    if (!veiculo || (estimativa.estado !== 'calculada' && estimativa.estado !== 'tacografo')) return [];
    if (cadeia(caso, vestigio).some((x) => exigeFonte(x) && !x.atritoFonte.trim())) return [];
    return [{ vestigio, veiculo, estimativa }];
  });
}

export type Comparacao = 'acima' | 'dentro' | 'indefinida';

/** Compara com o limite sem ir além do que a faixa permite. */
export function compararComLimite(kmh: Faixa, minima: boolean, limite: number): Comparacao {
  if (kmh.min > limite) return 'acima';
  if (!minima && kmh.max <= limite) return 'dentro';
  return 'indefinida';
}
