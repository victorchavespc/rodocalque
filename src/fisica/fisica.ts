/**
 * Física da reconstrução de acidentes.
 *
 * Toda grandeza entra como faixa [min, max] e o resultado é o envelope das combinações extremas.
 * Unidades: metro, segundo, quilograma, radiano e fração (não %).
 */

export const G = 9.81;

export interface Faixa {
  min: number;
  max: number;
}

export type Resultado<T> = ({ ok: true } & T) | { ok: false; erro: string };

export const faixa = (min: number, max: number = min): Faixa => ({ min, max });
export const comMargem = (valor: number, margem: number): Faixa => ({ min: valor - margem, max: valor + margem });
export const meio = (f: Faixa): Faixa => faixa((f.min + f.max) / 2);
export const kmh = (ms: number): number => ms * 3.6;
export const ms = (v: number): number => v / 3.6;

/** Arredonda para km/h inteiros sem estreitar a faixa: limite inferior para baixo, superior para cima. */
export function emKmhInteiros(v: Faixa): Faixa {
  const folga = 1e-9;
  return { min: Math.floor(kmh(v.min) + folga), max: Math.ceil(kmh(v.max) - folga) };
}

const falha = (erro: string) => ({ ok: false as const, erro });
const pontas = (f: Faixa): number[] => (f.min === f.max ? [f.min] : [f.min, f.max]);
const envelope = (vs: number[]): Faixa => ({ min: Math.min(...vs), max: Math.max(...vs) });
/** Pontos igualmente espaçados, com as pontas incluídas. */
const grade = (f: Faixa, n: number): number[] =>
  f.min === f.max ? [f.min] : Array.from({ length: n }, (_, k) => f.min + ((f.max - f.min) * k) / (n - 1));

/* ---------- Atrito medido no local ---------- */

/** Frenagem de prova: μ = vp²/(2·g·dp). */
export const atritoPorProva = (velocidade: Faixa, distancia: Faixa): Faixa => ({
  min: velocidade.min ** 2 / (2 * G * distancia.max),
  max: velocidade.max ** 2 / (2 * G * distancia.min),
});

/** Tração em piso plano: μ = força para manter arrastando ÷ peso (na mesma unidade). */
export const atritoPorForca = (forca: Faixa, peso: Faixa): Faixa => ({
  min: forca.min / peso.max,
  max: forca.max / peso.min,
});

/** Desaceleração por atrito numa rampa i (positiva em aclive): g·(μ + i)/√(1 + i²). */
export const desaceleracao = (mu: number, i: number): number => (G * (mu + i)) / Math.sqrt(1 + i * i);

/* ---------- Frenagem, arrastamento e percurso fora da pista ---------- */

export interface Trecho {
  distancia: Faixa;
  atrito: Faixa;
  /** Fração: positiva em aclive no sentido do movimento. */
  inclinacao: Faixa;
}

/** v = √[vf² + Σ 2·a·d], do último trecho para o primeiro. */
export function velocidadePorTrechos(trechos: Trecho[], final: Faixa): Resultado<{ velocidade: Faixa }> {
  let min = final.min ** 2;
  let max = final.max ** 2;
  for (const t of trechos) {
    if (t.distancia.min <= 0) return falha('O comprimento deve ser maior que a margem de medição.');
    if (t.atrito.min <= 0) return falha('O atrito deve ser maior que zero.');
    const aMin = desaceleracao(t.atrito.min, t.inclinacao.min);
    const aMax = desaceleracao(t.atrito.max, t.inclinacao.max);
    if (aMin <= 0) return falha('Com esse declive, o atrito informado não desacelera o veículo. Confira os valores.');
    min += 2 * aMin * t.distancia.min;
    max += 2 * aMax * t.distancia.max;
  }
  return { ok: true, velocidade: { min: Math.sqrt(min), max: Math.sqrt(max) } };
}

/* ---------- Curva ---------- */

/** R = C²/(8·f) + f/2. */
export const raioDoArco = (corda: number, flecha: number): number => (corda * corda) / (8 * flecha) + flecha / 2;

export function raioPorCorda(corda: Faixa, flecha: Faixa): Resultado<{ raio: Faixa }> {
  if (corda.min <= 0) return falha('A corda deve ser maior que a margem de medição.');
  if (flecha.min <= 0) return falha('A flecha é menor que a margem de medição: use uma corda maior.');
  if (flecha.max >= corda.min / 2)
    return falha('A flecha não pode chegar à metade da corda. Confira se os valores não estão trocados.');
  return { ok: true, raio: { min: raioDoArco(corda.min, flecha.max), max: raioDoArco(corda.max, flecha.min) } };
}

/** v = √[g·R·(k + s)/(1 − k·s)], em que k é o atrito ou, para tombamento, B/(2·h). */
export function velocidadeLimiteEmCurva(raio: Faixa, k: Faixa, superelevacao: Faixa): Resultado<{ velocidade: Faixa }> {
  if (raio.min <= 0) return falha('O raio resultante não é positivo. Confira as medidas.');
  if (k.min <= 0) return falha('O atrito deve ser maior que zero.');
  if (k.min + superelevacao.min <= 0 || 1 - k.max * superelevacao.max <= 0)
    return falha('A superelevação informada é incompatível com o atrito. Confira os valores.');
  const v = (r: number, m: number, s: number) => Math.sqrt((G * r * (m + s)) / (1 - m * s));
  return {
    ok: true,
    velocidade: {
      min: v(raio.min, k.min, superelevacao.min),
      max: v(raio.max, k.max, superelevacao.max),
    },
  };
}

/* ---------- Salto (queda em desnível) ---------- */

/** v = (d/cos θ)·√[g/(2·(h + d·tan θ))]; saída plana: v = d·√[g/(2·h)]. */
export function velocidadePorSalto(
  distancia: Faixa,
  desnivel: Faixa,
  inclinacaoSaida: number,
): Resultado<{ velocidade: Faixa }> {
  if (distancia.min <= 0) return falha('A distância deve ser maior que a margem de medição.');
  if (desnivel.min <= 0) return falha('O desnível deve ser maior que a margem de medição.');
  const tan = inclinacaoSaida;
  const cos = 1 / Math.sqrt(1 + tan * tan);
  if (desnivel.min + distancia.max * tan <= 0)
    return falha('Com essa inclinação de saída não haveria queda livre até o ponto de contato.');
  const v = (d: number, h: number) => (d / cos) * Math.sqrt(G / (2 * (h + d * tan)));
  return { ok: true, velocidade: { min: v(distancia.min, desnivel.max), max: v(distancia.max, desnivel.min) } };
}

/* ---------- Pessoa projetada ---------- */

/**
 * Searle: √[2·μ·g·(s − μ·H)/(1 + μ²)] ≤ v ≤ √[2·μ·g·(s − μ·H)].
 * O mínimo vale para qualquer ângulo de lançamento; o máximo, para lançamento horizontal.
 */
export function velocidadePorProjecao(
  distancia: Faixa,
  atrito: Faixa,
  altura: Faixa,
): Resultado<{ velocidade: Faixa }> {
  if (distancia.min <= 0) return falha('A distância deve ser maior que a margem de medição.');
  if (atrito.min <= 0) return falha('O atrito deve ser maior que zero.');
  if (altura.min < 0) return falha('A altura não pode ser negativa.');
  if (distancia.min - atrito.max * altura.max <= 0)
    return falha('A distância é curta demais para essa altura de lançamento.');
  const mus = grade(atrito, 41);
  const base = (m: number, s: number, h: number) => 2 * m * G * (s - m * h);
  return {
    ok: true,
    velocidade: {
      min: Math.sqrt(Math.min(...mus.map((m) => base(m, distancia.min, altura.max) / (1 + m * m)))),
      max: Math.sqrt(Math.max(...mus.map((m) => base(m, distancia.max, altura.min)))),
    },
  };
}

/* ---------- Vídeo ---------- */

/** Velocidade média entre dois pontos: v = d/t. */
export function velocidadeMedia(distancia: Faixa, tempo: Faixa): Resultado<{ velocidade: Faixa }> {
  if (distancia.min <= 0) return falha('A distância deve ser maior que a margem de medição.');
  if (tempo.min <= 0) return falha('O intervalo é curto demais para a margem informada. Use pontos mais afastados.');
  return { ok: true, velocidade: { min: distancia.min / tempo.max, max: distancia.max / tempo.min } };
}

/* ---------- Colisão ---------- */

export interface EntradaColisao {
  massa1: Faixa;
  massa2: Faixa;
  /** Direção em que V2 ia antes da batida, medida a partir da direção de V1 (rad). */
  entrada2: Faixa;
  /** Direções logo após a batida, na mesma referência (rad). */
  saida1: Faixa;
  saida2: Faixa;
  /** Velocidades logo após a batida (m/s). */
  apos1: Faixa;
  apos2: Faixa;
  /** Velocidade de V2 antes da batida, se conhecida por outro meio. */
  antes2?: Faixa;
}

/** Abaixo disso as trajetórias são quase paralelas e as duas incógnitas não se separam. */
const SENO_MINIMO = Math.sin((15 * Math.PI) / 180);

/** Conservação da quantidade de movimento no plano. */
export function velocidadesAntesDaColisao(
  e: EntradaColisao,
): Resultado<{ v1: Faixa; v2: Faixa; alertas: string[] }> {
  if (e.massa1.min <= 0 || e.massa2.min <= 0) return falha('As massas devem ser maiores que a margem.');
  const razoes = pontas({ min: e.massa2.min / e.massa1.max, max: e.massa2.max / e.massa1.min });
  const us1 = pontas(e.apos1);
  const us2 = pontas(e.apos2);
  const N = 61;
  const s1 = grade(e.saida1, N);
  const s2 = grade(e.saida2, N);
  const t2 = grade(e.entrada2, N);
  const alertas: string[] = [];
  const v1: number[] = [];
  const v2: number[] = [];

  // Para cada r e θ, as parcelas de V1 e de V2 são independentes: basta somar os extremos de cada uma.
  const extremos = (us: number[], angulos: number[], f: (a: number) => number) =>
    envelope(us.flatMap((u) => angulos.map((a) => u * f(a))));

  if (e.antes2) {
    for (const r of razoes) {
      const a = extremos(us1, s1, Math.cos);
      const b = extremos(us2, s2, (x) => r * Math.cos(x));
      const c = extremos(pontas(e.antes2), t2, (x) => -r * Math.cos(x));
      v1.push(a.min + b.min + c.min, a.max + b.max + c.max);
      const la = extremos(us1, s1, Math.sin);
      const lb = extremos(us2, s2, (x) => r * Math.sin(x));
      const lc = extremos(pontas(e.antes2), t2, (x) => -r * Math.sin(x));
      if (la.min + lb.min + lc.min > 0.5 || la.max + lb.max + lc.max < -0.5)
        alertas.push('As velocidades não fecham na direção lateral: confira as direções e as velocidades de saída.');
    }
    v2.push(e.antes2.min, e.antes2.max);
  } else {
    if (t2.some((x) => Math.abs(Math.sin(x)) < SENO_MINIMO))
      return falha(
        'Os veículos vinham quase na mesma linha. Nesse caso só dá para achar a velocidade de um deles conhecendo a do outro.',
      );
    for (const r of razoes)
      for (const x of t2) {
        const sen = Math.sin(x);
        const a = extremos(us1, s1, (p) => Math.sin(x - p) / sen);
        const b = extremos(us2, s2, (p) => (r * Math.sin(x - p)) / sen);
        v1.push(a.min + b.min, a.max + b.max);
        const c = extremos(us1, s1, (p) => Math.sin(p) / (r * sen));
        const d = extremos(us2, s2, (p) => Math.sin(p) / sen);
        v2.push(c.min + d.min, c.max + d.max);
      }
  }
  const r1 = envelope(v1);
  const r2 = envelope(v2);
  if (r1.max <= 0 || r2.max < 0)
    return falha('Com esses dados, um dos veículos viria no sentido oposto ao informado. Confira as direções.');
  if (r1.min < 0 || r2.min < 0) alertas.push('Parte das combinações dá velocidade negativa e foi descartada.');
  const corta = (f: Faixa) => ({ min: Math.max(0, f.min), max: f.max });
  const v = { v1: corta(r1), v2: corta(r2) };

  const c = (f: Faixa) => meio(f).min;
  const depois = c(e.massa1) * c(e.apos1) ** 2 + c(e.massa2) * c(e.apos2) ** 2;
  if (depois > c(e.massa1) * v.v1.max ** 2 + c(e.massa2) * v.v2.max ** 2)
    alertas.push('Haveria mais energia depois da batida do que antes: algum dado está errado.');
  return { ok: true, ...v, alertas: [...new Set(alertas)] };
}

/* ---------- Dava para evitar? ---------- */

export type Resposta = 'sim' | 'nao' | 'depende';

export interface Cenario {
  /** Distância total de parada: reação + frenagem (PNE). */
  parada: Faixa;
  /** Velocidade ao chegar ao ponto de impacto, freando desde a reação. */
  impacto: Faixa;
  para: Resposta;
}

export interface EntradaEvitar {
  /** Velocidade do veículo; pode faltar quando a distância foi medida. */
  velocidade?: Faixa;
  /** Só o limite inferior da velocidade é conhecido. */
  minima?: boolean;
  /** Velocidade de comparação, em geral a regulamentada. */
  referencia?: number;
  reacao: Faixa;
  atrito: Faixa;
  inclinacao: Faixa;
  /** Distância entre o veículo e o ponto de impacto quando o perigo ficou perceptível (DR)... */
  distancia?: Faixa;
  /** ...ou o tempo decorrido até o impacto, que dá DR = v·t. */
  tempo?: Faixa;
}

export const distanciaDeParada = (v: number, tr: number, a: number): number => v * tr + (v * v) / (2 * a);

export const velocidadeNoImpacto = (v: number, tr: number, a: number, d: number): number =>
  Math.sqrt(Math.max(0, v * v - 2 * a * Math.max(0, d - v * tr)));

/** Maior velocidade que ainda permite parar em d. */
export const velocidadeParaParar = (d: number, tr: number, a: number): number =>
  -a * tr + Math.sqrt((a * tr) ** 2 + 2 * a * d);

export function evitabilidade(
  e: EntradaEvitar,
): Resultado<{ distancia: Faixa; maxima: Faixa; real?: Cenario; referencia?: Cenario }> {
  const a = {
    min: desaceleracao(e.atrito.min, e.inclinacao.min),
    max: desaceleracao(e.atrito.max, e.inclinacao.max),
  };
  if (e.atrito.min <= 0) return falha('O atrito deve ser maior que zero.');
  if (a.min <= 0) return falha('Com esse declive, o atrito informado não desacelera o veículo.');
  if (e.reacao.min < 0) return falha('O tempo de reação não pode ser negativo.');
  if (e.tempo && !e.velocidade) return falha('Para usar o tempo de travessia, informe a velocidade do veículo.');
  if (e.tempo && e.minima)
    return falha('A velocidade informada só tem mínimo. Para usar o tempo de travessia, ela precisa de faixa completa.');

  const vs = e.velocidade ? pontas(e.velocidade) : [];
  const distancias = e.distancia ? pontas(e.distancia) : vs.flatMap((v) => pontas(e.tempo!).map((t) => v * t));
  if (distancias.some((d) => d <= 0)) return falha('A distância até o impacto deve ser maior que a margem.');
  const distancia = envelope(distancias);

  /** `distanciaDe` amarra a distância à própria velocidade quando ela vem do tempo. */
  const cenario = (velocidades: number[], distanciaDe: (v: number) => number[]): Cenario => {
    const casos = velocidades.flatMap((v) =>
      pontas(e.reacao).flatMap((tr) =>
        pontas(a).flatMap((ac) =>
          distanciaDe(v).map((d) => ({ parada: distanciaDeParada(v, tr, ac), impacto: velocidadeNoImpacto(v, tr, ac, d), d })),
        ),
      ),
    );
    const param = casos.filter((c) => c.parada <= c.d).length;
    return {
      parada: envelope(casos.map((c) => c.parada)),
      impacto: envelope(casos.map((c) => c.impacto)),
      para: param === casos.length ? 'sim' : param === 0 ? 'nao' : 'depende',
    };
  };

  const real = vs.length ? cenario(vs, (v) => (e.tempo ? pontas(e.tempo).map((t) => v * t) : distancias)) : undefined;
  if (real && e.minima && real.para === 'sim') real.para = 'depende';
  return {
    ok: true,
    distancia,
    maxima: {
      min: velocidadeParaParar(distancia.min, e.reacao.max, a.min),
      max: velocidadeParaParar(distancia.max, e.reacao.min, a.max),
    },
    ...(real && { real }),
    ...(e.referencia !== undefined && { referencia: cenario([e.referencia], () => distancias) }),
  };
}
