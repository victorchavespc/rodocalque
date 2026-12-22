/**
 * Cálculo de velocidade a partir de vestígios.
 *
 * Todas as grandezas entram como faixa [min, max] e o resultado também é uma faixa: o envelope
 * das combinações extremas das entradas. Unidades internas: metro, segundo, fração (não %).
 */

export const G = 9.81;

export interface Faixa {
  min: number;
  max: number;
}

export type Resultado<T> = ({ ok: true } & T) | { ok: false; erro: string };

export const faixa = (min: number, max: number = min): Faixa => ({ min, max });
export const comMargem = (valor: number, margem: number): Faixa => ({
  min: valor - margem,
  max: valor + margem,
});
export const kmh = (ms: number): number => ms * 3.6;
export const ms = (v: number): number => v / 3.6;

const falha = (erro: string) => ({ ok: false as const, erro });

function invalida(...fs: Faixa[]): boolean {
  return fs.some((f) => !Number.isFinite(f.min) || !Number.isFinite(f.max) || f.min > f.max);
}

export interface EntradaDesaceleracao {
  /** Comprimento da marca (m). */
  distancia: Faixa;
  /** Coeficiente de atrito. */
  atrito: Faixa;
  /** Inclinação no sentido do movimento, em fração: positiva em aclive, negativa em declive. */
  inclinacao: Faixa;
  /** Velocidade ao final da marca (m/s). Zero se o veículo parou ali. */
  velocidadeFinal: Faixa;
}

/** Frenagem ou arrastamento: v = √[vf² + 2·g·(μ + i)·d]. */
export function velocidadePorDesaceleracao(
  e: EntradaDesaceleracao,
): Resultado<{ velocidade: Faixa }> {
  if (invalida(e.distancia, e.atrito, e.inclinacao, e.velocidadeFinal))
    return falha('Há valor ausente ou inválido.');
  if (e.distancia.min <= 0) return falha('O comprimento da marca deve ser maior que a margem de medição.');
  if (e.atrito.min <= 0) return falha('O coeficiente de atrito deve ser maior que zero.');
  if (e.velocidadeFinal.min < 0) return falha('A velocidade final não pode ser negativa.');
  const fMin = e.atrito.min + e.inclinacao.min;
  const fMax = e.atrito.max + e.inclinacao.max;
  if (fMin <= 0)
    return falha('Com esse declive, o atrito informado não chega a desacelerar o veículo. Confira os valores.');
  const v = (vf: number, f: number, d: number) => Math.sqrt(vf * vf + 2 * G * f * d);
  return {
    ok: true,
    velocidade: {
      min: v(e.velocidadeFinal.min, fMin, e.distancia.min),
      max: v(e.velocidadeFinal.max, fMax, e.distancia.max),
    },
  };
}

/** Raio do arco a partir da corda e da flecha: R = C²/(8·f) + f/2. */
export const raioDoArco = (corda: number, flecha: number): number =>
  (corda * corda) / (8 * flecha) + flecha / 2;

export interface EntradaCurva {
  /** Corda medida sobre a marca (m). */
  corda: Faixa;
  /** Flecha no meio da corda (m). */
  flecha: Faixa;
  atrito: Faixa;
  /** Superelevação em fração: positiva quando a pista inclina para dentro da curva. */
  superelevacao: Faixa;
  /** Bitola (m), para levar o raio da marca do pneu externo ao centro de massa. Zero: não corrige. */
  bitola: number;
}

/** Derrapagem em curva: v = √[g·R·(μ + e)/(1 − μ·e)]. */
export function velocidadeEmCurva(
  e: EntradaCurva,
): Resultado<{ velocidade: Faixa; raio: Faixa }> {
  if (invalida(e.corda, e.flecha, e.atrito, e.superelevacao) || !Number.isFinite(e.bitola))
    return falha('Há valor ausente ou inválido.');
  if (e.corda.min <= 0) return falha('A corda deve ser maior que a margem de medição.');
  if (e.flecha.min <= 0)
    return falha('A flecha é menor que a margem de medição: não dá para definir o raio com essa corda.');
  if (e.flecha.max >= e.corda.min / 2)
    return falha('A flecha não pode chegar à metade da corda. Confira se os valores não estão trocados.');
  if (e.atrito.min <= 0) return falha('O coeficiente de atrito deve ser maior que zero.');
  if (e.bitola < 0) return falha('A bitola não pode ser negativa.');
  if (e.atrito.min + e.superelevacao.min <= 0 || 1 - e.atrito.max * e.superelevacao.max <= 0)
    return falha('A superelevação informada é incompatível com o atrito. Confira os valores.');
  const raio = {
    min: raioDoArco(e.corda.min, e.flecha.max) - e.bitola / 2,
    max: raioDoArco(e.corda.max, e.flecha.min) - e.bitola / 2,
  };
  if (raio.min <= 0) return falha('O raio resultante não é positivo. Confira corda, flecha e bitola.');
  const v = (r: number, mu: number, s: number) => Math.sqrt((G * r * (mu + s)) / (1 - mu * s));
  return {
    ok: true,
    raio,
    velocidade: {
      min: v(raio.min, e.atrito.min, e.superelevacao.min),
      max: v(raio.max, e.atrito.max, e.superelevacao.max),
    },
  };
}

export interface EntradaQueda {
  /** Distância horizontal da borda ao primeiro contato com o solo (m). */
  distancia: Faixa;
  /** Desnível entre a borda e o ponto do primeiro contato (m). */
  desnivel: Faixa;
  /** Inclinação da superfície de saída, em fração: positiva se sobe em direção à borda. */
  inclinacaoSaida: number;
}

/** Queda em desnível: v = (d/cos θ)·√[g/(2·(h + d·tan θ))]. Em saída plana, v = d·√[g/(2·h)]. */
export function velocidadePorQueda(e: EntradaQueda): Resultado<{ velocidade: Faixa }> {
  if (invalida(e.distancia, e.desnivel) || !Number.isFinite(e.inclinacaoSaida))
    return falha('Há valor ausente ou inválido.');
  if (e.distancia.min <= 0) return falha('A distância deve ser maior que a margem de medição.');
  if (e.desnivel.min <= 0) return falha('O desnível deve ser maior que a margem de medição.');
  const tan = e.inclinacaoSaida;
  const cos = 1 / Math.sqrt(1 + tan * tan);
  // Em saída descendente, a reta da pista prolongada tem de passar acima do ponto de contato.
  if (e.desnivel.min + e.distancia.max * tan <= 0)
    return falha('Com essa inclinação de saída não haveria queda livre até o ponto de contato.');
  const v = (d: number, h: number) => (d / cos) * Math.sqrt(G / (2 * (h + d * tan)));
  return {
    ok: true,
    velocidade: { min: v(e.distancia.min, e.desnivel.max), max: v(e.distancia.max, e.desnivel.min) },
  };
}

/** Arredonda para km/h inteiros sem estreitar a faixa: limite inferior para baixo, superior para cima. */
export function emKmhInteiros(v: Faixa): Faixa {
  const folga = 1e-9;
  return { min: Math.floor(kmh(v.min) + folga), max: Math.ceil(kmh(v.max) - folga) };
}
