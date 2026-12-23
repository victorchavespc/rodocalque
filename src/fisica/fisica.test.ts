import { describe, expect, it } from 'vitest';
import {
  G, atritoPorForca, atritoPorProva, comMargem, desaceleracao, distanciaDeParada, emKmhInteiros, evitabilidade, faixa,
  kmh, ms, raioDoArco, raioPorCorda, velocidadeLimiteEmCurva, velocidadeMedia, velocidadeNoImpacto, velocidadeParaParar,
  velocidadePorProjecao, velocidadePorSalto, velocidadePorTrechos, velocidadesAntesDaColisao,
  type EntradaColisao, type Faixa, type Resultado,
} from './fisica';

function ok<T>(r: Resultado<T>): T {
  if (!r.ok) throw new Error(r.erro);
  return r;
}
const v = (r: Resultado<{ velocidade: Faixa }>) => ok(r).velocidade;
const rad = (g: number) => (g * Math.PI) / 180;
const trecho = (d: number, mu: number, i = 0) => ({ distancia: faixa(d), atrito: faixa(mu), inclinacao: faixa(i) });
const grade = (f: Faixa, n = 5) => Array.from({ length: n }, (_, k) => f.min + ((f.max - f.min) * k) / (n - 1));
const contem = (f: Faixa, x: number) => {
  expect(x).toBeGreaterThanOrEqual(f.min - 1e-6);
  expect(x).toBeLessThanOrEqual(f.max + 1e-6);
};

describe('expressões da apostila do CFP (página 49)', () => {
  it('frenagem no plano: 15,9·√(μ·d)', () => {
    expect(kmh(v(velocidadePorTrechos([trecho(25, 0.8)], faixa(0))).min) / (15.9 * Math.sqrt(0.8 * 25))).toBeCloseTo(1, 2);
  });
  it('frenagem em rampa: 15,9·√(d·(μ ± G))', () => {
    for (const i of [-0.06, 0.06])
      expect(kmh(v(velocidadePorTrechos([trecho(25, 0.7, i)], faixa(0))).min) / (15.9 * Math.sqrt(25 * (0.7 + i)))).toBeCloseTo(1, 2);
  });
  it('raio: C²/(8M) + M/2, igual ao da geometria do círculo', () => {
    expect(raioDoArco(20, 0.5)).toBeCloseTo(100.25, 9);
    const R = 120;
    expect(raioDoArco(20, R - Math.sqrt(R * R - 100))).toBeCloseTo(R, 9);
  });
  it('salto: A·√[g/(2·(A·G − h))], com h negativo para baixo', () => {
    expect(v(velocidadePorSalto(faixa(12), faixa(3), 0.05)).min / (12 * Math.sqrt(G / (2 * (12 * 0.05 + 3))))).toBeCloseTo(1, 2);
  });
  it('velocidade de prova: va = vp·√(da/dp)', () => {
    const mu = atritoPorProva(faixa(ms(40)), faixa(9));
    const va = v(velocidadePorTrechos([{ distancia: faixa(22), atrito: mu, inclinacao: faixa(0) }], faixa(0)));
    expect(kmh(va.min)).toBeCloseTo(40 * Math.sqrt(22 / 9), 9);
  });
});

describe('frenagem e arrastamento', () => {
  it('soma trechos: confere com a simulação passo a passo', () => {
    const v0 = v(velocidadePorTrechos([trecho(15, 0.7, 0.02), trecho(10, 0.35, -0.2)], faixa(ms(20)))).min;
    const dt = 1e-5;
    let x = 0;
    let u = v0;
    while (x < 25) {
      const a = x < 15 ? desaceleracao(0.7, 0.02) : desaceleracao(0.35, -0.2);
      x += u * dt - 0.5 * a * dt * dt;
      u -= a * dt;
    }
    expect(kmh(u)).toBeCloseTo(20, 2);
  });
  it('numa rampa, a desaceleração é a das forças: μ·g·cos θ + g·sen θ', () => {
    const t = Math.atan(0.3);
    expect(desaceleracao(0.5, 0.3)).toBeCloseTo(0.5 * G * Math.cos(t) + G * Math.sin(t), 12);
  });
  it('a faixa contém todas as combinações', () => {
    const t = { distancia: comMargem(12, 0.5), atrito: faixa(0.35, 0.55), inclinacao: faixa(-0.03, 0.01) };
    const r = v(velocidadePorTrechos([t], faixa(2, 5)));
    for (const d of grade(t.distancia)) for (const m of grade(t.atrito)) for (const i of grade(t.inclinacao)) for (const f of grade(faixa(2, 5)))
      contem(r, v(velocidadePorTrechos([trecho(d, m, i)], faixa(f))).min);
  });
  it('recusa o que não faz sentido físico', () => {
    expect(velocidadePorTrechos([{ ...trecho(1, 0.5), distancia: comMargem(0.1, 0.1) }], faixa(0)).ok).toBe(false);
    expect(velocidadePorTrechos([trecho(10, 0)], faixa(0)).ok).toBe(false);
    expect(velocidadePorTrechos([trecho(10, 0.4, -0.5)], faixa(0)).ok).toBe(false);
  });
  it('tração: 60 kgf para arrastar 130 kgf dá μ 0,46', () => {
    expect(atritoPorForca(faixa(60), faixa(130)).min).toBeCloseTo(0.4615, 4);
    const f = atritoPorForca(comMargem(60, 5), comMargem(130, 5));
    expect(f.min).toBeCloseTo(55 / 135, 9);
    expect(f.max).toBeCloseTo(65 / 125, 9);
  });
});

describe('curva', () => {
  it('na velocidade crítica, a força lateral exigida é igual ao atrito disponível', () => {
    const s = 0.04;
    const u = v(velocidadeLimiteEmCurva(faixa(100), faixa(0.7), faixa(s))).min;
    const t = Math.atan(s);
    const ac = u ** 2 / 100;
    expect((ac * Math.cos(t) - G * Math.sin(t)) / (G * Math.cos(t) + ac * Math.sin(t))).toBeCloseTo(0.7, 9);
  });
  it('na velocidade de tombamento, os momentos em torno da roda externa se anulam', () => {
    const [B, h, s, R] = [2.0, 1.8, 0.03, 60];
    const u = v(velocidadeLimiteEmCurva(faixa(R), faixa(B / (2 * h)), faixa(s))).min;
    const t = Math.atan(s);
    const ac = u ** 2 / R;
    const lateral = ac * Math.cos(t) - G * Math.sin(t);
    const normal = G * Math.cos(t) + ac * Math.sin(t);
    expect(lateral * h - (normal * B) / 2).toBeCloseTo(0, 9);
  });
  it('a faixa contém todas as combinações e recusa medidas trocadas', () => {
    const [c, f, m, s] = [comMargem(15, 0.05), comMargem(0.4, 0.02), faixa(0.6, 0.8), faixa(-0.02, 0.03)];
    const r = v(velocidadeLimiteEmCurva(ok(raioPorCorda(c, f)).raio, m, s));
    for (const a of grade(c)) for (const b of grade(f)) for (const x of grade(m)) for (const y of grade(s))
      contem(r, v(velocidadeLimiteEmCurva(faixa(raioDoArco(a, b)), faixa(x), faixa(y))).min);
    expect(raioPorCorda(faixa(0.5), faixa(20)).ok).toBe(false);
    expect(raioPorCorda(faixa(10), comMargem(0.02, 0.02)).ok).toBe(false);
  });
});

describe('salto', () => {
  it('a trajetória com a velocidade calculada passa pelo ponto de contato', () => {
    for (const tan of [-0.05, 0, 0.1]) {
      const u = v(velocidadePorSalto(faixa(10), faixa(3), tan)).min;
      const t = Math.atan(tan);
      const tempo = 10 / (u * Math.cos(t));
      expect(u * Math.sin(t) * tempo - (G * tempo ** 2) / 2).toBeCloseTo(-3, 9);
    }
  });
});

describe('pessoa projetada (Searle)', () => {
  /** Voo a partir da altura H, perda no pouso pelo atrito e deslizamento até parar. */
  const alcance = (u: number, angulo: number, mu: number, H: number) => {
    const vx = u * Math.cos(angulo);
    const vy = u * Math.sin(angulo);
    const queda = Math.sqrt(vy ** 2 + 2 * G * H);
    const voo = vx * ((vy + queda) / G);
    const depois = Math.max(0, vx - mu * queda);
    return voo + depois ** 2 / (2 * mu * G);
  };
  it.each([[0.5, 0], [0.7, 0], [0.6, 1]])('μ %d e altura %d: o mínimo e o máximo saem da simulação', (mu, H) => {
    const s = 20;
    const r = v(velocidadePorProjecao(faixa(s), faixa(mu), faixa(H)));
    expect(alcance(r.max, 0, mu, H)).toBeCloseTo(s, 6);
    expect(alcance(r.min, Math.atan(mu), mu, H)).toBeCloseTo(s, 6);
    // Com a velocidade mínima, nenhum outro ângulo leva mais longe.
    for (const a of grade(faixa(0, rad(80)), 81)) expect(alcance(r.min, a, mu, H)).toBeLessThanOrEqual(s + 1e-6);
  });
  it('recusa distância curta demais para a altura', () => {
    expect(velocidadePorProjecao(faixa(0.5), faixa(0.7), faixa(1)).ok).toBe(false);
  });
});

describe('vídeo', () => {
  it('10 m em 15 quadros a 30 quadros/s são 72 km/h; a margem de 1 quadro alarga a faixa', () => {
    expect(kmh(v(velocidadeMedia(faixa(10), faixa(15 / 30))).min)).toBeCloseTo(72, 9);
    const f = v(velocidadeMedia(faixa(10), faixa(14 / 30, 16 / 30)));
    expect(kmh(f.min)).toBeCloseTo(67.5, 9);
    expect(kmh(f.max)).toBeCloseTo(77.142857, 5);
  });
});

describe('colisão', () => {
  /** Choque de dois corpos com restituição e atrito no plano de contato: parte do antes e dá o depois. */
  const choque = (m1: number, m2: number, v1: number, v2: number, entrada2: number, normal: number, e: number, mu: number) => {
    const a = [v1, 0];
    const b = [v2 * Math.cos(entrada2), v2 * Math.sin(entrada2)];
    const n = [Math.cos(normal), Math.sin(normal)];
    const t = [-n[1]!, n[0]!];
    const rel = [a[0]! - b[0]!, a[1]! - b[1]!];
    const vn = rel[0]! * n[0]! + rel[1]! * n[1]!;
    const vt = rel[0]! * t[0]! + rel[1]! * t[1]!;
    const m = (m1 * m2) / (m1 + m2);
    const jn = m * (1 + e) * vn;
    const jt = Math.sign(vt) * Math.min(mu * Math.abs(jn), m * Math.abs(vt));
    const j = [jn * n[0]! + jt * t[0]!, jn * n[1]! + jt * t[1]!];
    const a2 = [a[0]! - j[0]! / m1, a[1]! - j[1]! / m1];
    const b2 = [b[0]! + j[0]! / m2, b[1]! + j[1]! / m2];
    const polar = (p: number[]) => [Math.hypot(p[0]!, p[1]!), Math.atan2(p[1]!, p[0]!)] as const;
    return { um: polar(a2), dois: polar(b2) };
  };
  const casos: [number, number, number, number, number, number][] = [
    [1100, 1400, 60, 45, 90, 20], [1500, 180, 70, 50, -90, -10], [1200, 1000, 80, 65, 150, 15], [160, 9000, 90, 40, 60, 5],
  ];
  it.each(casos)('m %d × %d kg: recupera %d e %d km/h (entrada a %d°)', (m1, m2, k1, k2, ang, normal) => {
    const d = choque(m1, m2, ms(k1), ms(k2), rad(ang), rad(normal), 0.1, 0.5);
    const base: EntradaColisao = {
      massa1: faixa(m1), massa2: faixa(m2), entrada2: faixa(rad(ang)), saida1: faixa(d.um[1]), saida2: faixa(d.dois[1]),
      apos1: faixa(d.um[0]), apos2: faixa(d.dois[0]),
    };
    const r = ok(velocidadesAntesDaColisao(base));
    expect(kmh(r.v1.min)).toBeCloseTo(k1, 6);
    expect(kmh(r.v2.min)).toBeCloseTo(k2, 6);
    expect(r.alertas).toEqual([]);
    const c = ok(velocidadesAntesDaColisao({ ...base, antes2: faixa(ms(k2)) }));
    expect(kmh(c.v1.min)).toBeCloseTo(k1, 6);
    expect(c.alertas).toEqual([]);
  });
  it('a faixa contém combinações sorteadas das entradas', () => {
    const e: EntradaColisao = {
      massa1: comMargem(1100, 50), massa2: comMargem(1400, 80), entrada2: comMargem(rad(90), rad(5)),
      saida1: comMargem(rad(40), rad(8)), saida2: comMargem(rad(55), rad(8)), apos1: faixa(7, 9), apos2: faixa(8, 11),
    };
    const r = ok(velocidadesAntesDaColisao(e));
    let semente = 7;
    const sorteio = (f: Faixa) => {
      semente = (semente * 16807) % 2147483647;
      return faixa(f.min + ((f.max - f.min) * semente) / 2147483647);
    };
    for (let k = 0; k < 3000; k++) {
      const x = ok(velocidadesAntesDaColisao(Object.fromEntries(Object.entries(e).map(([n, f]) => [n, sorteio(f as Faixa)])) as unknown as EntradaColisao));
      contem(r.v1, x.v1.min);
      contem(r.v2, x.v2.min);
    }
  });
  it('frontal: exige a velocidade de um dos dois; batida em veículo parado funciona', () => {
    const e: EntradaColisao = {
      massa1: faixa(1000), massa2: faixa(1500), entrada2: faixa(Math.PI), saida1: faixa(0), saida2: faixa(0), apos1: faixa(4), apos2: faixa(4),
    };
    expect(velocidadesAntesDaColisao(e).ok).toBe(false);
    expect(ok(velocidadesAntesDaColisao({ ...e, antes2: faixa(0) })).v1.min).toBeCloseTo(10, 9);
  });
  it('avisa quando os dados criariam energia ou não fecham na lateral', () => {
    const e: EntradaColisao = {
      massa1: faixa(1000), massa2: faixa(1000), entrada2: faixa(Math.PI / 2), saida1: faixa(rad(-80)), saida2: faixa(rad(80)),
      apos1: faixa(20), apos2: faixa(21),
    };
    expect(ok(velocidadesAntesDaColisao(e)).alertas.join()).toContain('mais energia');
    expect(ok(velocidadesAntesDaColisao({ ...e, saida1: faixa(rad(80)), antes2: faixa(1) })).alertas.join()).toContain('lateral');
  });
});

describe('dava para evitar?', () => {
  it('parada total confere com a conta à mão: 72 km/h, 1 s, a = 5 m/s² → 20 + 40 m', () => {
    expect(distanciaDeParada(20, 1, 5)).toBeCloseTo(60, 9);
    expect(velocidadeParaParar(60, 1, 5)).toBeCloseTo(20, 9);
    expect(velocidadeNoImpacto(20, 1, 5, 60)).toBeCloseTo(0, 6);
    // Faltando 24 m de frenagem: v² = 400 − 2·5·16 = 240.
    expect(velocidadeNoImpacto(20, 1, 5, 36)).toBeCloseTo(Math.sqrt(240), 9);
    expect(velocidadeNoImpacto(20, 1, 5, 15)).toBe(20);
  });
  const base = { reacao: faixa(1, 1.5), atrito: faixa(0.7, 0.8), inclinacao: faixa(0) };
  it('distância medida: no limite parava, na velocidade estimada não', () => {
    const r = ok(evitabilidade({ ...base, velocidade: faixa(ms(95), ms(105)), referencia: ms(60), distancia: faixa(50) }));
    expect(r.referencia!.para).toBe('sim');
    expect(r.real!.para).toBe('nao');
    expect(r.real!.impacto.min).toBeGreaterThan(0);
    expect(kmh(r.maxima.min)).toBeGreaterThan(60);
  });
  it('tempo de travessia: parar depende só de t, não de v ser a mínima ou a máxima em separado', () => {
    // DR = v·t e PNE = v·tr + v²/(2a): para se t ≥ tr + v/(2a).
    const v0 = 20;
    const a = desaceleracao(0.75, 0);
    const limiar = 1.2 + v0 / (2 * a);
    const com = (t: number) =>
      ok(evitabilidade({ reacao: faixa(1.2), atrito: faixa(0.75), inclinacao: faixa(0), velocidade: faixa(v0), tempo: faixa(t) })).real!.para;
    expect(com(limiar + 0.01)).toBe('sim');
    expect(com(limiar - 0.01)).toBe('nao');
  });
  it('resultado que muda dentro das faixas é "depende"', () => {
    const d = distanciaDeParada(ms(60), 1.25, desaceleracao(0.75, 0));
    expect(ok(evitabilidade({ ...base, referencia: ms(60), distancia: faixa(d) })).referencia!.para).toBe('depende');
  });
  it('só com velocidade mínima, nunca afirma que parava', () => {
    expect(ok(evitabilidade({ ...base, velocidade: faixa(ms(30), ms(35)), minima: true, distancia: faixa(80) })).real!.para).toBe('depende');
  });
});

it('arredonda para fora, sem estreitar a faixa', () => {
  expect(emKmhInteiros({ min: ms(37.9), max: ms(40.1) })).toEqual({ min: 37, max: 41 });
  expect(emKmhInteiros(faixa(ms(60)))).toEqual({ min: 60, max: 60 });
});
