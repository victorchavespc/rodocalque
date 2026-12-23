/** Lê os campos de um cálculo, chama a física e descreve o resultado para a tela e para o memorial. */

import {
  atritoPorForca, atritoPorProva, emKmhInteiros, evitabilidade, faixa, meio, ms, raioPorCorda,
  velocidadeLimiteEmCurva, velocidadeMedia, velocidadePorProjecao, velocidadePorSalto, velocidadePorTrechos,
  velocidadesAntesDaColisao, type Cenario, type EntradaColisao, type Faixa, type Resultado,
} from '../fisica/fisica';
import { lerNumero, maiuscula, numero } from '../formato';
import type { Acidente, Calculo, Campos, Tipo } from './acidente';

export const NOME: Record<Tipo, string> = {
  trechos: 'Frenagem ou arrastamento',
  curva: 'Derrapagem em curva',
  salto: 'Salto ou queda em ribanceira',
  projecao: 'Pessoa projetada',
  colisao: 'Colisão entre dois veículos',
  video: 'Vídeo de câmera',
  pista: 'O que a curva suportava',
  evitar: 'Dava para evitar?',
};

export type IdSaida = 'v' | 'v1' | 'v2';

export interface Saida {
  id: IdSaida;
  quem: string;
  /** A que momento a velocidade se refere: "no início da marca". */
  instante: string;
  v: Faixa;
  /** Só o limite inferior tem significado. */
  minima: boolean;
  /** Velocidade que o local permitia, não a que o veículo desenvolvia. */
  permitida?: boolean;
}

export interface Memorial {
  expressao: string;
  dados: string[];
  resultado: string[];
}

export type Avaliacao =
  | { estado: 'falta'; faltas: string[] }
  | { estado: 'erro'; erros: string[] }
  | {
      estado: 'ok';
      saidas: Saida[];
      detalhes: string[];
      alertas: string[];
      semFonte: boolean;
      /** Medida cuja incerteza mais alarga o resultado. */
      maisPesa?: string;
      memorial: Memorial;
      evitar?: { distancia: Faixa; maxima: Faixa; real?: Cenario; referencia?: Cenario; limite?: number; conclusao: string };
    };

/* ---------- Escrita ---------- */

const mesma = (a: string, b: string) => (a === b ? a : `${a} a ${b}`);
/** Arredonda para fora, para o texto nunca mostrar faixa mais estreita que a calculada. */
const fora = (f: Faixa, casas: number): string => {
  const p = 10 ** casas;
  const e = 1e-9;
  return mesma(numero(Math.floor(f.min * p + e) / p, casas, casas), numero(Math.ceil(f.max * p - e) / p, casas, casas));
};
export const metros = (f: Faixa): string => `${fora(f, 1)} m`;

/** Como o veículo chega ao ponto de impacto num cenário de frenagem. */
export const chegada = (x: Cenario, minima = false): string =>
  x.para === 'sim'
    ? 'para antes do impacto'
    : x.para === 'nao'
      ? `não para antes do impacto e chega a ele a ${velocidadeEmTexto(x.impacto, minima)}`
      : minima
        ? 'pode não parar antes do impacto'
        : `pode não parar antes do impacto e chegar a ele a até ${emKmhInteiros(x.impacto).max} km/h`;

export function velocidadeEmTexto(v: Faixa, minima = false): string {
  const k = emKmhInteiros(v);
  return minima ? `no mínimo ${k.min} km/h` : `${mesma(String(k.min), String(k.max))} km/h`;
}

/* ---------- Leitura ---------- */

interface Entrada {
  nome: string;
  f: Faixa;
}

class Leitor {
  faltas: string[] = [];
  erros: string[] = [];
  dados: string[] = [];
  entradas: Entrada[] = [];
  semFonte = false;

  constructor(
    private ac: Acidente,
    private pilha: string[],
  ) {}

  private num(texto: string | undefined, nome: string): number | null {
    const n = lerNumero(texto ?? '');
    if (n !== null && Number.isNaN(n)) {
      this.erros.push(`${maiuscula(nome)}: use só número, com vírgula.`);
      return null;
    }
    return n;
  }

  private registrar(nome: string, f: Faixa, dado: string): Faixa {
    this.entradas.push({ nome, f });
    if (dado) this.dados.push(dado);
    return f;
  }

  /** Valor com margem: chave e chave_m. */
  medida(c: Campos, k: string, nome: string, unidade: string, o: { padrao?: number; escala?: number } = {}): Faixa {
    const v = this.num(c[k], nome);
    const m = Math.abs(this.num(c[`${k}_m`], `margem de ${nome}`) ?? 0);
    const e = o.escala ?? 1;
    if (v === null) {
      if (o.padrao !== undefined) return this.registrar(nome, faixa(o.padrao * e), '');
      if (!(c[k] ?? '').trim()) this.faltas.push(nome);
      return faixa(1);
    }
    const u = unidade === '%' || unidade === '°' ? unidade : ` ${unidade}`;
    return this.registrar(
      nome,
      { min: (v - m) * e, max: (v + m) * e },
      `${nome}: ${numero(v)}${u}${m ? ` (± ${numero(m)}${u})` : ''}`,
    );
  }

  /** Intervalo: chave_min e chave_max; só o mínimo vale como valor único. */
  intervalo(c: Campos, k: string, nome: string, unidade: string, escala = 1): Faixa {
    const min = this.num(c[`${k}_min`], nome);
    const max = this.num(c[`${k}_max`], nome) ?? min;
    if (min === null || max === null) {
      if (!(c[`${k}_min`] ?? '').trim()) this.faltas.push(nome);
      return faixa(1);
    }
    if (min > max) this.erros.push(`${maiuscula(nome)}: o mínimo está maior que o máximo.`);
    return this.registrar(nome, { min: min * escala, max: max * escala }, `${nome}: ${mesma(numero(min), numero(max))}${unidade && ` ${unidade}`}`);
  }

  /** Atrito de uma fonte, de frenagem de prova ou de tração medida no local. */
  atrito(c: Campos, sufixo = ''): Faixa {
    const nome = `atrito${sufixo}`;
    const n = this.entradas.length;
    if (c.mu_modo === 'prova') {
      const v = this.medida(c, 'prova_v', `velocidade da frenagem de prova${sufixo}`, 'km/h', { escala: 1 / 3.6 });
      const d = this.medida(c, 'prova_d', `marca da frenagem de prova${sufixo}`, 'm');
      if (this.completo && (v.min <= 0 || d.min <= 0)) this.erros.push('Frenagem de prova: os valores devem ser maiores que as margens.');
      return this.derivado(n, nome, atritoPorProva(v, d), 'μ = vp²/(2·g·dp)');
    }
    if (c.mu_modo === 'forca') {
      const f = this.medida(c, 'forca', `força para arrastar${sufixo}`, 'kgf');
      const p = this.medida(c, 'peso', `peso arrastado${sufixo}`, 'kgf');
      if (this.completo && (f.min <= 0 || p.min <= 0)) this.erros.push('Tração: os valores devem ser maiores que as margens.');
      return this.derivado(n, nome, atritoPorForca(f, p), 'μ = força/peso');
    }
    const f = this.intervalo(c, 'mu', nome, '');
    const fonte = (c.mu_fonte ?? '').trim();
    if (!fonte) this.semFonte = true;
    if ((c.mu_min ?? '').trim()) this.dados[this.dados.length - 1] += fonte ? `, conforme ${fonte.replace(/\.$/, '')}` : ' (fonte não informada)';
    return f;
  }

  /** Troca as medidas da prova pelo atrito que elas dão, para a análise de peso. */
  private derivado(n: number, nome: string, f: Faixa, conta: string): Faixa {
    this.entradas.splice(n);
    return this.registrar(nome, f, this.completo ? `${nome}: ${fora(f, 2)}, medido no local (${conta})` : '');
  }

  /** Velocidade digitada (chave_min, chave_max, em km/h) ou trazida de outro cálculo (chave_de). */
  velocidade(c: Campos, k: string, nome: string): { v: Faixa; minima: boolean } {
    const [idCalculo, idSaida] = (c[`${k}_de`] ?? '').split(':');
    if (!idCalculo) return { v: this.intervalo(c, k, nome, 'km/h', 1 / 3.6), minima: false };
    const origem = this.ac.calculos.find((x) => x.id === idCalculo);
    const r = origem && !this.pilha.includes(origem.id) ? avaliar(this.ac, origem, this.pilha) : null;
    const s = r?.estado === 'ok' ? r.saidas.find((x) => x.id === idSaida) : undefined;
    if (!origem || !s) {
      this.faltas.push(`${nome} (o cálculo de origem está incompleto)`);
      return { v: faixa(1), minima: false };
    }
    this.registrar(nome, s.v, `${nome}: ${velocidadeEmTexto(s.v, s.minima)}, do cálculo "${rotulo(origem)}"`);
    return { v: s.v, minima: s.minima };
  }

  get completo(): boolean {
    return !this.faltas.length && !this.erros.length;
  }
}

export const rotulo = (c: Calculo): string => [c.quem.trim(), NOME[c.tipo].toLocaleLowerCase('pt-BR')].filter(Boolean).join(', ');

/* ---------- O que mais pesa ---------- */

/** Refaz a conta fixando uma entrada de cada vez no valor central e vê qual mais estreita a faixa. */
function maisPesa(entradas: Entrada[], larguraCom: (fs: Faixa[]) => number | null): string | undefined {
  const fs = entradas.map((e) => e.f);
  const total = larguraCom(fs);
  if (total === null || total < 5 / 3.6) return undefined;
  let melhor = { ganho: total * 0.25, nome: '' };
  entradas.forEach((e, k) => {
    if (e.f.min === e.f.max) return;
    const l = larguraCom(fs.map((f, j) => (j === k ? meio(f) : f)));
    if (l !== null && total - l > melhor.ganho) melhor = { ganho: total - l, nome: e.nome };
  });
  return melhor.nome || undefined;
}

const largura = (r: Resultado<{ velocidade: Faixa }>): number | null => (r.ok ? r.velocidade.max - r.velocidade.min : null);

/* ---------- Avaliação ---------- */

/** A frenagem de prova só vale para veículo sobre os pneus. */
export const provaServe = (movimento: string): boolean => !/^(tombado|capotando)/i.test(movimento);

export function avaliar(ac: Acidente, calc: Calculo, pilha: string[] = []): Avaliacao {
  const l = new Leitor(ac, [...pilha, calc.id]);
  const c = calc.campos;
  const parar = (): Avaliacao => (l.erros.length ? { estado: 'erro', erros: l.erros } : { estado: 'falta', faltas: l.faltas });
  const erro = (e: string): Avaliacao => ({ estado: 'erro', erros: [e] });
  const g = 'g: 9,81 m/s²';

  /** Caso comum: uma velocidade estimada a partir de uma lista de entradas. */
  const simples = (o: {
    conta: (fs: Faixa[]) => Resultado<{ velocidade: Faixa }>;
    expressao: string;
    instante: string;
    minima?: boolean;
    detalhes?: string[];
    alertas?: string[];
    permitida?: boolean;
    semG?: boolean;
  }): Avaliacao => {
    const r = o.conta(l.entradas.map((e) => e.f));
    if (!r.ok) return erro(r.erro);
    const minima = !!o.minima;
    return {
      estado: 'ok',
      saidas: [{ id: 'v', quem: calc.quem, instante: o.instante, v: r.velocidade, minima, ...(o.permitida && { permitida: true }) }],
      detalhes: o.detalhes ?? [],
      alertas: o.alertas ?? [],
      semFonte: l.semFonte,
      ...(!minima && { maisPesa: maisPesa(l.entradas, (fs) => largura(o.conta(fs))) }),
      memorial: {
        expressao: o.expressao,
        dados: o.semG ? l.dados : [...l.dados, g],
        resultado: [`${velocidadeEmTexto(r.velocidade, minima)} ${o.instante}`],
      },
    };
  };

  switch (calc.tipo) {
    case 'trechos': {
      const varios = calc.trechos.length > 1;
      let comRampa = false;
      calc.trechos.forEach((t, k) => {
        const s = varios ? ` (trecho ${k + 1})` : '';
        const mov = (t.movimento ?? '').trim();
        const sup = (t.superficie ?? '').trim();
        if (t.mu_modo === 'prova' && !provaServe(mov))
          l.erros.push(`Atrito${s}: a frenagem de prova mede pneu no piso, e o veículo ia ${mov.toLocaleLowerCase('pt-BR')}. Use outra opção.`);
        if (mov || sup) l.dados.push(`${varios ? `trecho ${k + 1}` : 'marca'}: ${[mov.toLocaleLowerCase('pt-BR'), sup].filter(Boolean).join(', ')}`);
        l.medida(t, 'distancia', `comprimento${s}`, 'm');
        l.atrito(t, s);
        // A frenagem de prova feita no mesmo trecho e sentido já inclui a rampa.
        const i = l.medida(t.mu_modo === 'prova' ? {} : t, 'inclinacao', `inclinação${s}`, '%', { padrao: 0, escala: 0.01 });
        comRampa ||= i.min !== 0 || i.max !== 0;
      });
      const fim = c.fim ?? '';
      let minima = false;
      if (fim === 'conhecida') minima = l.velocidade(c, 'final', 'velocidade ao final').minima;
      else {
        if (!fim) l.faltas.push('o que houve ao final da marca');
        l.entradas.push({ nome: 'velocidade ao final', f: faixa(0) });
        if (fim === 'parou') l.dados.push('velocidade ao final: zero, o veículo parou');
        if (fim === 'desconhecida') {
          l.dados.push('velocidade ao final: desconhecida, tomada como zero');
          minima = true;
        }
      }
      if (!l.completo) return parar();
      const n = calc.trechos.length;
      return simples({
        conta: (fs) =>
          velocidadePorTrechos(
            Array.from({ length: n }, (_, k) => ({ distancia: fs[3 * k]!, atrito: fs[3 * k + 1]!, inclinacao: fs[3 * k + 2]! })),
            fs[3 * n]!,
          ),
        expressao: `v = √[vf² + ${varios ? 'Σ ' : ''}2·g·${comRampa ? '(μ + i)·d/√(1 + i²)' : 'μ·d'}]`,
        instante: varios ? 'no início do primeiro trecho' : 'no início da marca',
        minima,
        detalhes: minima ? ['A velocidade ao final não é conhecida: a real pode ter sido maior.'] : [],
      });
    }

    case 'curva': {
      l.medida(c, 'corda', 'corda', 'm');
      l.medida(c, 'flecha', 'flecha', 'm');
      l.atrito(c);
      l.medida(c, 'superelevacao', 'superelevação', '%', { padrao: 0, escala: 0.01 });
      l.medida(c, 'bitola', 'bitola', 'm', { padrao: 0 });
      if (!c.estrias) l.faltas.push('se a marca tem estrias oblíquas');
      if (!l.completo) return parar();
      if (c.estrias === 'nao')
        return erro('Sem estrias oblíquas, a marca pode não ser de derrapagem lateral, e esta conta não vale.');
      const raio = (fs: Faixa[]): Resultado<{ raio: Faixa }> => {
        const r = raioPorCorda(fs[0]!, fs[1]!);
        // A marca é do pneu externo; metade da bitola leva o raio ao centro do veículo.
        return r.ok ? { ok: true, raio: { min: r.raio.min - fs[4]!.max / 2, max: r.raio.max - fs[4]!.min / 2 } } : r;
      };
      const r0 = raio(l.entradas.map((e) => e.f));
      return simples({
        conta: (fs) => {
          const r = raio(fs);
          return r.ok ? velocidadeLimiteEmCurva(r.raio, fs[2]!, fs[3]!) : r;
        },
        expressao: `v = √[g·R·(μ + s)/(1 − μ·s)], com R = C²/(8·f) + f/2${lerNumero(c.bitola ?? '') ? ' − B/2' : ''}`,
        instante: 'no início da marca',
        detalhes: r0.ok ? [`Raio da trajetória: ${metros(r0.raio)}.`] : [],
      });
    }

    case 'salto': {
      l.medida(c, 'distancia', 'distância horizontal até o primeiro contato', 'm');
      l.medida(c, 'desnivel', 'desnível', 'm');
      l.medida(c, 'inclinacao', 'inclinação na saída', '%', { padrao: 0, escala: 0.01 });
      if (!l.completo) return parar();
      const plana = !lerNumero(c.inclinacao ?? '');
      return simples({
        conta: (fs) => velocidadePorSalto(fs[0]!, fs[1]!, fs[2]!.min),
        expressao: plana ? 'v = d·√[g/(2·h)]' : 'v = (d/cos θ)·√[g/(2·(h + d·tan θ))]',
        instante: 'ao deixar a borda',
      });
    }

    case 'projecao': {
      l.medida(c, 'distancia', 'distância do impacto ao repouso', 'm');
      l.atrito(c);
      l.medida(c, 'altura', 'altura de lançamento', 'm', { padrao: 0 });
      if (!l.completo) return parar();
      return simples({
        conta: (fs) => velocidadePorProjecao(fs[0]!, fs[1]!, fs[2]!),
        expressao: '√[2·μ·g·(s − μ·H)/(1 + μ²)] ≤ v ≤ √[2·μ·g·(s − μ·H)] (Searle)',
        instante: 'no lançamento',
        detalhes: ['É a velocidade com que a pessoa foi lançada. A do veículo era igual ou maior.'],
      });
    }

    case 'video': {
      l.medida(c, 'distancia', 'distância entre os dois pontos', 'm');
      if (c.modo === 'tempo') l.medida(c, 'tempo', 'tempo entre os dois pontos', 's');
      else {
        l.medida(c, 'quadros', 'quadros entre os dois pontos', 'quadros');
        l.medida(c, 'fps', 'taxa do vídeo', 'quadros/s');
      }
      if (!l.completo) return parar();
      if (l.entradas.at(-1)!.f.min <= 0) return erro('O tempo e a taxa de quadros devem ser maiores que a margem.');
      return simples({
        conta: (fs) =>
          velocidadeMedia(fs[0]!, fs.length === 2 ? fs[1]! : { min: fs[1]!.min / fs[2]!.max, max: fs[1]!.max / fs[2]!.min }),
        expressao: c.modo === 'tempo' ? 'v = d/t' : 'v = d·f/n (n quadros à taxa f)',
        instante: 'em média, entre os dois pontos',
        semG: true,
      });
    }

    case 'pista': {
      const porRaio = c.modo === 'raio';
      if (porRaio) l.medida(c, 'raio', 'raio da curva', 'm');
      else {
        l.medida(c, 'corda', 'corda', 'm');
        l.medida(c, 'flecha', 'flecha', 'm');
      }
      l.atrito(c);
      l.medida(c, 'superelevacao', 'superelevação', '%', { padrao: 0, escala: 0.01 });
      const comAltura = !!((c.bitola ?? '').trim() || (c.altura ?? '').trim());
      const B = comAltura ? l.medida(c, 'bitola', 'bitola', 'm') : null;
      const h = comAltura ? l.medida(c, 'altura', 'altura do centro de massa', 'm') : null;
      if (!l.completo) return parar();
      if (h && B && (h.min <= 0 || B.min <= 0)) return erro('Bitola e altura do centro de massa devem ser maiores que a margem.');
      const raio = (fs: Faixa[]) => (porRaio ? { ok: true as const, raio: fs[0]! } : raioPorCorda(fs[0]!, fs[1]!));
      const n = porRaio ? 1 : 2;
      const escorrega = (fs: Faixa[]) => {
        const r = raio(fs);
        return r.ok ? velocidadeLimiteEmCurva(r.raio, fs[n]!, fs[n + 1]!) : r;
      };
      const tomba = (fs: Faixa[]) => {
        const r = raio(fs);
        const b = fs[n + 2]!;
        const a = fs[n + 3]!;
        return r.ok ? velocidadeLimiteEmCurva(r.raio, { min: b.min / (2 * a.max), max: b.max / (2 * a.min) }, fs[n + 1]!) : r;
      };
      const fs = l.entradas.map((e) => e.f);
      const r = raio(fs);
      const e = escorrega(fs);
      const t = comAltura ? tomba(fs) : null;
      return simples({
        conta: (x) => {
          const a = escorrega(x);
          const b = comAltura ? tomba(x) : null;
          if (!a.ok || !b) return a;
          if (!b.ok) return b;
          return {
            ok: true,
            velocidade: { min: Math.min(a.velocidade.min, b.velocidade.min), max: Math.min(a.velocidade.max, b.velocidade.max) },
          };
        },
        expressao: `v = √[g·R·(μ + s)/(1 − μ·s)]${porRaio ? '' : ', com R = C²/(8·f) + f/2'}${comAltura ? '; para tombamento, B/(2·h) no lugar de μ' : ''}`,
        instante: 'é o máximo que a curva suportava',
        permitida: true,
        detalhes: [
          ...(r.ok && !porRaio ? [`Raio da curva: ${metros(r.raio)}.`] : []),
          ...(e.ok && t?.ok
            ? [`Escorrega para fora a partir de ${velocidadeEmTexto(e.velocidade)}; tomba a partir de ${velocidadeEmTexto(t.velocidade)}.`]
            : []),
        ],
      });
    }

    case 'colisao': {
      const v2 = (c.quem2 ?? '').trim() || 'V2';
      const v1 = calc.quem.trim() || 'V1';
      const rad = { escala: Math.PI / 180 };
      const conhecida = c.v2_modo === 'conhecida';
      l.medida(c, 'massa1', `massa de ${v1}`, 'kg');
      l.medida(c, 'massa2', `massa de ${v2}`, 'kg');
      l.medida(c, 'entrada2', `direção de ${v2} antes, em relação a ${v1}`, '°', rad);
      l.medida(c, 'saida1', `direção de saída de ${v1}`, '°', rad);
      l.medida(c, 'saida2', `direção de saída de ${v2}`, '°', rad);
      const minimas = [
        l.velocidade(c, 'apos1', `velocidade de ${v1} logo após`).minima,
        l.velocidade(c, 'apos2', `velocidade de ${v2} logo após`).minima,
        conhecida && l.velocidade(c, 'antes2', `velocidade de ${v2} antes`).minima,
      ];
      if (!l.completo) return parar();
      if (minimas.some(Boolean))
        return erro('Uma das velocidades trazidas só tem mínimo. A colisão precisa de faixa completa nas velocidades de saída.');
      const conta = (fs: Faixa[]) => {
        const e: EntradaColisao = {
          massa1: fs[0]!, massa2: fs[1]!, entrada2: fs[2]!, saida1: fs[3]!, saida2: fs[4]!, apos1: fs[5]!, apos2: fs[6]!,
          ...(conhecida && { antes2: fs[7]! }),
        };
        return velocidadesAntesDaColisao(e);
      };
      const r = conta(l.entradas.map((e) => e.f));
      if (!r.ok) return erro(r.erro);
      const instante = 'no momento da batida';
      const saidas: Saida[] = [{ id: 'v1', quem: v1, instante, v: r.v1, minima: false }];
      if (!conhecida) saidas.push({ id: 'v2', quem: v2, instante, v: r.v2, minima: false });
      return {
        estado: 'ok',
        saidas,
        detalhes: [],
        alertas: r.alertas,
        semFonte: false,
        maisPesa: maisPesa(l.entradas, (fs) => {
          const x = conta(fs);
          return x.ok ? x.v1.max - x.v1.min + (conhecida ? 0 : x.v2.max - x.v2.min) : null;
        }),
        memorial: {
          expressao: 'm1·v1 + m2·v2 = m1·v1\' + m2·v2\' (conservação da quantidade de movimento, nas duas direções do plano)',
          dados: l.dados,
          resultado: saidas.map((s) => `${s.quem}: ${velocidadeEmTexto(s.v)} ${instante}`),
        },
      };
    }

    case 'evitar': {
      const travessia = c.modo === 'travessia';
      const temV = !!(c.v_de || (c.v_min ?? '').trim() || travessia);
      const v = temV ? l.velocidade(c, 'v', 'velocidade do veículo') : null;
      const reacao = l.intervalo(c, 'reacao', 'tempo de reação', 's');
      const atrito = l.atrito(c);
      const inclinacao = l.medida(c.mu_modo === 'prova' ? {} : c, 'inclinacao', 'inclinação', '%', { padrao: 0, escala: 0.01 });
      let distancia: Faixa | undefined;
      let tempo: Faixa | undefined;
      if (travessia) {
        const d = l.medida(c, 'caminhada', 'distância percorrida pela pessoa', 'm');
        const p = l.intervalo(c, 'passo', 'velocidade da pessoa', 'm/s');
        if (l.completo && (d.min <= 0 || p.min <= 0)) return erro('A distância e a velocidade da pessoa devem ser maiores que zero.');
        tempo = { min: d.min / p.max, max: d.max / p.min };
      } else distancia = l.medida(c, 'distancia', 'distância até o impacto quando o perigo ficou visível', 'm');
      const limite = lerNumero(ac.limite);
      if (limite !== null && !(limite > 0)) l.erros.push('Velocidade regulamentada: número inválido.');
      if (!l.completo) return parar();
      if (limite === null && !v) return { estado: 'falta', faltas: ['velocidade do veículo ou velocidade regulamentada'] };
      const r = evitabilidade({
        reacao, atrito, inclinacao,
        ...(v && { velocidade: v.v, minima: v.minima }),
        ...(limite !== null && { referencia: ms(limite) }),
        ...(distancia && { distancia }),
        ...(tempo && { tempo }),
      });
      if (!r.ok) return erro(r.erro);
      const conclusao = concluir(r.real, r.referencia, limite);
      const cen = (nome: string, x: Cenario, minima = false) =>
        `${nome}: parada total em ${minima ? `no mínimo ${metros(faixa(x.parada.min))}` : metros(x.parada)}; ${chegada(x, minima)}`;
      return {
        estado: 'ok',
        saidas: [{ id: 'v', quem: calc.quem, instante: 'é o máximo para conseguir parar a tempo', v: r.maxima, minima: false, permitida: true }],
        detalhes: [],
        alertas: [],
        semFonte: l.semFonte,
        evitar: { distancia: r.distancia, maxima: r.maxima, ...(r.real && { real: r.real }), ...(r.referencia && { referencia: r.referencia }), ...(limite !== null && { limite }), conclusao },
        memorial: {
          expressao: `PNE = v·tr + v²/(2·a), com a = g·${inclinacao.min || inclinacao.max ? '(μ + i)/√(1 + i²)' : 'μ'}${travessia ? '; DR = v·t' : ''}`,
          dados: [...l.dados, ...(limite !== null ? [`velocidade regulamentada: ${numero(limite)} km/h`] : []), g],
          resultado: [
            `distância retroagida (DR): ${metros(r.distancia)}`,
            ...(r.real ? [cen('na velocidade estimada', r.real, !!v?.minima)] : []),
            ...(r.referencia ? [cen('na velocidade regulamentada', r.referencia)] : []),
            `velocidade máxima para parar a tempo: ${velocidadeEmTexto(r.maxima)}`,
            conclusao,
          ],
        },
      };
    }
  }
}

function concluir(real: Cenario | undefined, ref: Cenario | undefined, limite: number | null): string {
  const lim = limite === null ? '' : `${numero(limite)} km/h`;
  if (real?.para === 'sim') return 'Na velocidade estimada, dava para parar antes do ponto de impacto.';
  if (ref?.para === 'sim')
    return real?.para === 'nao'
      ? `A ${lim}, o veículo pararia antes do ponto de impacto. Na velocidade estimada, não.`
      : `A ${lim}, o veículo pararia antes do ponto de impacto.${real ? ' Na velocidade estimada, os dados não permitem afirmar.' : ''}`;
  if (ref?.para === 'nao') return `Nem a ${lim} daria para parar antes do ponto de impacto.`;
  if (!ref && real?.para === 'nao') return 'Na velocidade estimada, não dava para parar antes do ponto de impacto.';
  return 'Os dados não permitem afirmar: o resultado muda dentro das faixas informadas.';
}

/* ---------- Acidente inteiro ---------- */

/** Cálculos cuja velocidade pode alimentar `calc` sem criar círculo. */
export function origensPossiveis(ac: Acidente, calc: Calculo): { valor: string; nome: string }[] {
  const dependeDe = (x: Calculo, alvo: string, vistos: Set<string> = new Set()): boolean => {
    if (x.id === alvo) return true;
    if (vistos.has(x.id)) return false;
    vistos.add(x.id);
    return Object.entries(x.campos).some(([k, v]) => {
      const o = k.endsWith('_de') && ac.calculos.find((y) => y.id === v.split(':')[0]);
      return !!o && dependeDe(o, alvo, vistos);
    });
  };
  return ac.calculos
    .filter((x) => x.tipo !== 'pista' && x.tipo !== 'evitar' && !dependeDe(x, calc.id))
    .flatMap((x) => {
      const r = avaliar(ac, x);
      return r.estado === 'ok'
        ? r.saidas.map((s) => ({
            valor: `${x.id}:${s.id}`,
            nome: `${s.quem || NOME[x.tipo]}: ${velocidadeEmTexto(s.v, s.minima)} ${s.instante}`,
          }))
        : [];
    });
}

export type Comparacao = 'acima' | 'dentro' | 'indefinida';
export function compararComLimite(s: Saida, limite: number): Comparacao {
  const k = emKmhInteiros(s.v);
  if (k.min > limite) return 'acima';
  return !s.minima && k.max <= limite ? 'dentro' : 'indefinida';
}
