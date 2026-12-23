import { describe, expect, it } from 'vitest';
import { emKmhInteiros } from '../fisica/fisica';
import { lerAcidente, novoAcidente, novoCalculo, type Campos, type Tipo } from './acidente';
import { avaliar, compararComLimite, origensPossiveis, type Avaliacao } from './avaliar';
import { acidenteDeExemplo } from './exemplo';
import { memorial, memorialEmHtml, memorialEmTexto } from './memorial';

const mu = { mu_min: '0,70', mu_max: '0,80', mu_fonte: 'Fonte de Exemplo, p. 1' };
const calc = (tipo: Tipo, campos: Campos, trechos: Campos[] = []) => ({ ...novoCalculo(tipo, 'V1'), campos, trechos });
const sozinho = (c: ReturnType<typeof calc>, limite = '') => avaliar({ ...novoAcidente([c]), limite }, c);
const certo = (a: Avaliacao) => {
  if (a.estado !== 'ok') throw new Error(JSON.stringify(a));
  return a;
};
const km = (a: Avaliacao, k = 0) => emKmhInteiros(certo(a).saidas[k]!.v);

describe('leitura dos campos', () => {
  it('cálculo novo de cada tipo pede dados, sem quebrar', () => {
    for (const t of ['trechos', 'curva', 'salto', 'projecao', 'colisao', 'video', 'pista', 'evitar'] as const) {
      const c = novoCalculo(t);
      const a = avaliar(novoAcidente([c]), c);
      expect(a.estado).toBe('falta');
      if (a.estado === 'falta') expect(a.faltas.length).toBeGreaterThan(0);
    }
  });
  it('frenagem com margem e parada no fim da marca', () => {
    const a = sozinho(calc('trechos', { fim: 'parou' }, [{ distancia: '8', distancia_m: '0,1', ...mu }]));
    expect(km(a)).toEqual({ min: 37, max: 41 });
    expect(certo(a).memorial.dados).toContain('atrito: 0,7 a 0,8, conforme Fonte de Exemplo, p. 1');
  });
  it('sem velocidade final conhecida, só o mínimo vale', () => {
    const a = certo(sozinho(calc('trechos', { fim: 'desconhecida' }, [{ distancia: '8', ...mu }])));
    expect(a.saidas[0]!.minima).toBe(true);
    expect(a.memorial.resultado[0]).toBe('no mínimo 37 km/h no início da marca');
    expect(compararComLimite(a.saidas[0]!, 60)).toBe('indefinida');
    expect(compararComLimite(a.saidas[0]!, 30)).toBe('acima');
  });
  it('número inválido e mínimo maior que o máximo são erro; falta de fonte é aviso', () => {
    expect(sozinho(calc('trechos', { fim: 'parou' }, [{ distancia: '8 m', ...mu }])).estado).toBe('erro');
    expect(sozinho(calc('trechos', { fim: 'parou' }, [{ distancia: '8', ...mu, mu_min: '0,9' }])).estado).toBe('erro');
    const a = certo(sozinho(calc('trechos', { fim: 'parou' }, [{ distancia: '8', ...mu, mu_fonte: '' }])));
    expect(a.semFonte).toBe(true);
    expect(a.memorial.dados.join()).toContain('fonte não informada');
  });
  it('atrito medido no local dispensa fonte: prova e tração', () => {
    // va = vp·√(da/dp) = 40·√(22/9) = 62,5
    const prova = certo(sozinho(calc('trechos', { fim: 'parou' }, [{ distancia: '22', mu_modo: 'prova', prova_v: '40', prova_d: '9', inclinacao: '5' }])));
    expect(emKmhInteiros(prova.saidas[0]!.v)).toEqual({ min: 62, max: 63 });
    expect(prova.semFonte).toBe(false);
    const forca = certo(sozinho(calc('trechos', { fim: 'parou' }, [{ distancia: '10', mu_modo: 'forca', forca: '60', forca_m: '5', peso: '130' }])));
    expect(forca.memorial.dados.join('; ')).toContain('medido no local (μ = força/peso)');
  });
});

describe('cuidados de interpretação', () => {
  it('velocidade abaixo do limite vale só para aquele momento', () => {
    const c = calc('trechos', { fim: 'parou' }, [{ distancia: '8', ...mu }]);
    const t = memorialEmTexto(memorial({ ...novoAcidente([c]), limite: '60' }));
    expect(t).toContain('No momento indicado, não superior à velocidade regulamentada (60 km/h), o que não exclui velocidade maior antes dele.');
  });
  it('frenagem de prova não serve para veículo tombado', () => {
    const t = { distancia: '14', mu_modo: 'prova', prova_v: '40', prova_d: '9' };
    expect(sozinho(calc('trechos', { fim: 'parou' }, [{ ...t, movimento: 'Tombado, arrastando' }])).estado).toBe('erro');
    expect(sozinho(calc('trechos', { fim: 'parou' }, [{ ...t, movimento: 'Fora da pista' }])).estado).toBe('ok');
  });
});

describe('métodos', () => {
  it('derrapagem: corda 20, flecha 0,50, μ 0,60 a 0,80, 3%', () => {
    const c = { corda: '20', corda_m: '0,05', flecha: '0,50', flecha_m: '0,02', superelevacao: '3', ...mu, mu_min: '0,60', estrias: 'sim' };
    expect(km(sozinho(calc('curva', c)))).toEqual({ min: 88, max: 107 });
    expect(sozinho(calc('curva', { ...c, estrias: 'nao' })).estado).toBe('erro');
  });
  it('vídeo por quadros e por tempo dão o mesmo', () => {
    expect(km(sozinho(calc('video', { distancia: '10', quadros: '15', fps: '30' })))).toEqual({ min: 72, max: 72 });
    expect(km(sozinho(calc('video', { distancia: '10', modo: 'tempo', tempo: '0,5' })))).toEqual({ min: 72, max: 72 });
  });
  it('curva da pista: veículo alto tomba antes de escorregar', () => {
    const base = { modo: 'raio', raio: '60', ...mu };
    const so = km(sozinho(calc('pista', base)));
    const a = certo(sozinho(calc('pista', { ...base, bitola: '2,0', altura: '2,0' })));
    expect(emKmhInteiros(a.saidas[0]!.v).max).toBeLessThan(so.min);
    expect(a.detalhes.join()).toContain('tomba a partir de');
    expect(a.saidas[0]!.permitida).toBe(true);
  });
  it('evitar: sem velocidade estimada, ainda responde pela regulamentada', () => {
    const c = calc('evitar', { distancia: '60', reacao_min: '1', reacao_max: '1,5', ...mu });
    expect(certo(sozinho(c, '60')).evitar!.conclusao).toBe('A 60 km/h, o veículo pararia antes do ponto de impacto.');
    expect(certo(sozinho(c, '110')).evitar!.conclusao).toBe('Nem a 110 km/h daria para parar antes do ponto de impacto.');
    expect(sozinho(c).estado).toBe('falta');
  });
  it('evitar por travessia: DR = v·t', () => {
    const c = calc('evitar', { modo: 'travessia', v_min: '72', caminhada: '3', passo_min: '1,5', reacao_min: '1', ...mu });
    const a = certo(sozinho(c, '40'));
    expect(a.evitar!.distancia.min).toBeCloseTo(40, 9);
    expect(a.evitar!.conclusao).toBe('A 40 km/h, o veículo pararia antes do ponto de impacto. Na velocidade estimada, não.');
  });
  it('diz qual medida mais alarga a faixa', () => {
    const c = { corda: '10', corda_m: '0,01', flecha: '0,20', flecha_m: '0,05', mu_min: '0,70', mu_max: '0,72', mu_fonte: 'x', estrias: 'sim' };
    expect(certo(sozinho(calc('curva', c))).maisPesa).toBe('flecha');
  });
});

describe('cálculos encadeados', () => {
  it('o exemplo fecha do repouso até a evitabilidade', () => {
    const ac = acidenteDeExemplo();
    const r = ac.calculos.map((c) => certo(avaliar(ac, c)));
    expect(r[2]!.saidas.map((s) => s.quem)).toEqual(['Automóvel', 'Motocicleta']);
    expect(r[2]!.alertas).toEqual([]);
    expect(r[3]!.memorial.dados.join()).toContain('do cálculo "Automóvel, colisão entre dois veículos"');
  });
  it('a velocidade de um cálculo entra como final da marca anterior', () => {
    const queda = calc('trechos', { fim: 'parou' }, [{ distancia: '10', ...mu }]);
    const antes = calc('trechos', { fim: 'conhecida', final_de: `${queda.id}:v` }, [{ distancia: '5', ...mu }]);
    const ac = novoAcidente([queda, antes]);
    const direto = sozinho(calc('trechos', { fim: 'parou' }, [{ distancia: '15', ...mu }]));
    expect(certo(avaliar(ac, antes)).saidas[0]!.v.min).toBeCloseTo(certo(direto).saidas[0]!.v.min, 9);
  });
  it('não oferece origem que feche um círculo, e um círculo gravado não trava', () => {
    const a = calc('trechos', { fim: 'conhecida' }, [{ distancia: '10', ...mu }]);
    const b = calc('trechos', { fim: 'conhecida', final_de: `${a.id}:v` }, [{ distancia: '10', ...mu }]);
    a.campos.final_min = '10';
    const ac = novoAcidente([a, b]);
    expect(origensPossiveis(ac, a)).toEqual([]);
    expect(origensPossiveis(ac, b)).toHaveLength(1);
    a.campos.final_de = `${b.id}:v`;
    expect(avaliar(ac, a).estado).toBe('falta');
  });
  it('colisão recusa velocidade de saída que só tem mínimo', () => {
    const m = calc('trechos', { fim: 'desconhecida' }, [{ distancia: '10', ...mu }]);
    const c = calc('colisao', {
      massa1: '1000', massa2: '200', entrada2: '90', saida1: '10', saida2: '30', apos1_min: '30', apos2_de: `${m.id}:v`,
    });
    const a = avaliar(novoAcidente([m, c]), c);
    expect(a.estado === 'erro' && a.erros[0]).toContain('só tem mínimo');
  });
});

describe('memorial e arquivo', () => {
  it('traz expressão, dados, resultado, comparação e versão; escapa HTML', () => {
    const ac = acidenteDeExemplo();
    ac.calculos[0]!.quem = 'Moto <V2>';
    const t = memorialEmTexto(memorial(ac));
    expect(t).toMatch(/^Moto <V2>: Frenagem ou arrastamento\nExpressão: v = √\[vf² \+ 2·g·μ·d\]\./);
    expect(t).toContain('à velocidade regulamentada (40 km/h)');
    expect(t).toMatch(/RodoCalque, versão \d+\.\d+\.\d+\.$/);
    expect(t).not.toMatch(/undefined|NaN|Infinity/);
    expect(memorialEmHtml(memorial(ac))).toContain('Moto &lt;V2&gt;');
  });
  it('o acidente sobrevive à gravação, e arquivo estranho é recusado', () => {
    const ac = acidenteDeExemplo();
    expect(lerAcidente(JSON.parse(JSON.stringify(ac)))).toEqual(ac);
    for (const x of [null, 3, [], {}, { versao: 1, id: 'a', calculos: [] }, { versao: 2, id: 'a' }]) expect(lerAcidente(x)).toBeNull();
    expect(lerAcidente({ versao: 2, id: 'a', calculos: [{ id: 'b', tipo: 'outro' }] })!.calculos).toEqual([]);
  });
});
