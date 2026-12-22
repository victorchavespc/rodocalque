import { describe, expect, it } from 'vitest';
import {
  G,
  comMargem,
  emKmhInteiros,
  faixa,
  kmh,
  ms,
  raioDoArco,
  velocidadeEmCurva,
  velocidadePorDesaceleracao,
  velocidadePorQueda,
  type Faixa,
} from './velocidade';

const valor = <T extends { velocidade: Faixa }>(r: ({ ok: true } & T) | { ok: false; erro: string }) => {
  if (!r.ok) throw new Error(r.erro);
  return r.velocidade;
};

/** Combinações numa grade da faixa, para conferir o envelope por força bruta. */
const grade = (f: Faixa, n = 5) =>
  Array.from({ length: n }, (_, k) => f.min + ((f.max - f.min) * k) / (n - 1));

describe('desaceleração por atrito (frenagem e arrastamento)', () => {
  it('confere com a conta feita à mão: 8 m, μ 0,70 a 0,80, pista plana', () => {
    const v = valor(
      velocidadePorDesaceleracao({
        distancia: faixa(8),
        atrito: faixa(0.7, 0.8),
        inclinacao: faixa(0),
        velocidadeFinal: faixa(0),
      }),
    );
    // 2 · 9,81 · 0,70 · 8 = 109,872 → √ = 10,482 m/s = 37,7 km/h
    expect(kmh(v.min)).toBeCloseTo(37.735, 2);
    expect(kmh(v.max)).toBeCloseTo(40.341, 2);
  });

  it('confere com a simulação passo a passo do movimento, em aclive e com velocidade residual', () => {
    const v0 = valor(
      velocidadePorDesaceleracao({
        distancia: faixa(20),
        atrito: faixa(0.6),
        inclinacao: faixa(0.05),
        velocidadeFinal: faixa(6),
      }),
    ).min;
    const a = G * 0.65;
    const dt = 1e-5;
    let x = 0;
    let v = v0;
    while (x < 20) {
      x += v * dt - 0.5 * a * dt * dt;
      v -= a * dt;
    }
    expect(v).toBeCloseTo(6, 3);
  });

  it('declive reduz e aclive aumenta a velocidade calculada para a mesma marca', () => {
    const com = (i: number) =>
      valor(
        velocidadePorDesaceleracao({
          distancia: faixa(10),
          atrito: faixa(0.5),
          inclinacao: faixa(i),
          velocidadeFinal: faixa(0),
        }),
      ).min;
    expect(com(-0.05)).toBeLessThan(com(0));
    expect(com(0.05)).toBeGreaterThan(com(0));
  });

  it('a faixa contém todas as combinações das entradas', () => {
    const e = {
      distancia: comMargem(12, 0.5),
      atrito: faixa(0.35, 0.55),
      inclinacao: faixa(-0.03, 0.01),
      velocidadeFinal: faixa(2, 5),
    };
    const env = valor(velocidadePorDesaceleracao(e));
    for (const d of grade(e.distancia))
      for (const mu of grade(e.atrito))
        for (const i of grade(e.inclinacao))
          for (const vf of grade(e.velocidadeFinal)) {
            const v = Math.sqrt(vf ** 2 + 2 * G * (mu + i) * d);
            expect(v).toBeGreaterThanOrEqual(env.min - 1e-9);
            expect(v).toBeLessThanOrEqual(env.max + 1e-9);
          }
  });

  it('recusa entradas sem sentido físico', () => {
    const base = {
      distancia: faixa(10),
      atrito: faixa(0.5),
      inclinacao: faixa(0),
      velocidadeFinal: faixa(0),
    };
    expect(velocidadePorDesaceleracao({ ...base, distancia: comMargem(0.1, 0.1) }).ok).toBe(false);
    expect(velocidadePorDesaceleracao({ ...base, atrito: faixa(0) }).ok).toBe(false);
    expect(velocidadePorDesaceleracao({ ...base, atrito: faixa(0.8, 0.6) }).ok).toBe(false);
    expect(velocidadePorDesaceleracao({ ...base, inclinacao: faixa(-0.6) }).ok).toBe(false);
    expect(velocidadePorDesaceleracao({ ...base, distancia: faixa(NaN) }).ok).toBe(false);
  });
});

describe('derrapagem em curva', () => {
  it('recupera o raio de um arco conhecido', () => {
    const R = 120;
    const corda = 20;
    const flecha = R - Math.sqrt(R * R - (corda / 2) ** 2);
    expect(raioDoArco(corda, flecha)).toBeCloseTo(R, 9);
  });

  it('na velocidade crítica, a força lateral exigida é igual ao atrito disponível', () => {
    const mu = 0.7;
    const e = 0.04;
    const r = velocidadeEmCurva({
      corda: faixa(20),
      flecha: faixa(0.5),
      atrito: faixa(mu),
      superelevacao: faixa(e),
      bitola: 1.5,
    });
    if (!r.ok) throw new Error(r.erro);
    const theta = Math.atan(e);
    const ac = r.velocidade.min ** 2 / r.raio.min;
    // Equilíbrio nos eixos da pista inclinada.
    const lateral = ac * Math.cos(theta) - G * Math.sin(theta);
    const normal = G * Math.cos(theta) + ac * Math.sin(theta);
    expect(lateral / normal).toBeCloseTo(mu, 9);
    expect(r.raio.min).toBeCloseTo(raioDoArco(20, 0.5) - 0.75, 9);
  });

  it('a faixa contém todas as combinações das entradas', () => {
    const e = {
      corda: comMargem(15, 0.05),
      flecha: comMargem(0.4, 0.02),
      atrito: faixa(0.6, 0.8),
      superelevacao: faixa(-0.02, 0.03),
      bitola: 0,
    };
    const env = valor(velocidadeEmCurva(e));
    for (const c of grade(e.corda))
      for (const f of grade(e.flecha))
        for (const mu of grade(e.atrito))
          for (const s of grade(e.superelevacao)) {
            const v = Math.sqrt((G * raioDoArco(c, f) * (mu + s)) / (1 - mu * s));
            expect(v).toBeGreaterThanOrEqual(env.min - 1e-9);
            expect(v).toBeLessThanOrEqual(env.max + 1e-9);
          }
  });

  it('recusa flecha menor que a margem e valores trocados', () => {
    const base = { corda: faixa(20), atrito: faixa(0.7), superelevacao: faixa(0), bitola: 0 };
    expect(velocidadeEmCurva({ ...base, flecha: comMargem(0.02, 0.02) }).ok).toBe(false);
    expect(velocidadeEmCurva({ ...base, corda: faixa(0.5), flecha: faixa(20) }).ok).toBe(false);
  });
});

describe('queda em desnível', () => {
  it('confere com a conta feita à mão: 10 m de distância, 3 m de desnível', () => {
    const v = valor(
      velocidadePorQueda({ distancia: faixa(10), desnivel: faixa(3), inclinacaoSaida: 0 }),
    );
    // t = √(2·3/9,81) = 0,7821 s; v = 10/0,7821 = 12,787 m/s = 46,0 km/h
    expect(kmh(v.min)).toBeCloseTo(46.03, 1);
  });

  it.each([0.1, -0.1])('a trajetória passa pelo ponto de contato com saída inclinada (%f)', (tan) => {
    const v = valor(
      velocidadePorQueda({ distancia: faixa(8), desnivel: faixa(2.5), inclinacaoSaida: tan }),
    ).min;
    const theta = Math.atan(tan);
    const t = 8 / (v * Math.cos(theta));
    expect(v * Math.sin(theta) * t - 0.5 * G * t * t).toBeCloseTo(-2.5, 9);
  });

  it.each([0, 0.15, -0.1])('a faixa contém todas as combinações (saída %f)', (tan) => {
    const e = { distancia: comMargem(9, 0.5), desnivel: comMargem(2.5, 0.3), inclinacaoSaida: tan };
    const env = valor(velocidadePorQueda(e));
    const cos = Math.cos(Math.atan(tan));
    for (const d of grade(e.distancia))
      for (const h of grade(e.desnivel)) {
        const v = (d / cos) * Math.sqrt(G / (2 * (h + d * tan)));
        expect(v).toBeGreaterThanOrEqual(env.min - 1e-9);
        expect(v).toBeLessThanOrEqual(env.max + 1e-9);
      }
  });
});

describe('arredondamento', () => {
  it('nunca estreita a faixa e preserva inteiros exatos', () => {
    expect(emKmhInteiros({ min: ms(37.7), max: ms(40.3) })).toEqual({ min: 37, max: 41 });
    expect(emKmhInteiros({ min: ms(60), max: ms(80) })).toEqual({ min: 60, max: 80 });
  });
});
