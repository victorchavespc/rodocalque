import { describe, expect, it } from 'vitest';
import { AJUSTES, casoComMarcas, casoSemMarcas, frenagem } from '../laudo/exemplos';
import { lerCaso, novoCaso, novoVestigio } from './caso';
import { compararComLimite, estimar } from './estimativas';
import { SEM_ATRIBUICAO } from './nomes';
import { pendencias } from './pendencias';

describe('estimativas', () => {
  const c = casoComMarcas();
  const id = c.veiculos[1]!.id;
  const com = (v: ReturnType<typeof frenagem>) => estimar({ ...c, vestigios: [v] }, v);

  it('calcula com a margem de medição incluída', () => {
    const e = com(frenagem(id));
    expect(e).toMatchObject({ estado: 'calculada', minima: false, kmh: { min: 37, max: 41 } });
  });
  it('lista o que falta, separando campo de gabinete', () => {
    const e = com(frenagem(id, { comprimento: '', atritoMin: '', atritoMax: '' }));
    if (e.estado !== 'incompleta') throw new Error(e.estado);
    expect(e.faltas.map((f) => [f.campo, f.fase])).toEqual([['comprimento', 'campo'], ['atritoMin', 'gabinete']]);
  });
  it('número mal digitado conta como falta, nunca como zero', () => {
    const e = com(frenagem(id, { inclinacao: 'plano' }));
    expect(e).toMatchObject({ estado: 'incompleta', faltas: [{ campo: 'inclinacao' }] });
  });
  it('marca sem veículo determinado não gera velocidade', () => {
    expect(com(frenagem(SEM_ATRIBUICAO)).estado).toBe('impossivel');
    expect(com(frenagem('')).estado).toBe('incompleta');
  });
  it('recusa sequência circular ou com outro veículo', () => {
    const a = frenagem(id, { fim: 'vestigio' });
    const b = frenagem(id, { fim: 'vestigio', finalVestigioId: a.id });
    a.finalVestigioId = b.id;
    expect(estimar({ ...c, vestigios: [a, b] }, a).estado).toBe('invalida');
    const d = frenagem(c.veiculos[0]!.id);
    const f = frenagem(id, { fim: 'vestigio', finalVestigioId: d.id });
    expect(estimar({ ...c, vestigios: [d, f] }, f)).toMatchObject({ estado: 'invalida' });
  });
  it('sequência soma as energias: 8 m + 8 m equivalem a 16 m', () => {
    const b = frenagem(id, { margemComprimento: '0' });
    const a = frenagem(id, { margemComprimento: '0', fim: 'vestigio', finalVestigioId: b.id });
    const junto = estimar({ ...c, vestigios: [a, b] }, a);
    const direto = com(frenagem(id, { comprimento: '16', margemComprimento: '0' }));
    if (junto.estado !== 'calculada' || direto.estado !== 'calculada') throw new Error();
    expect(junto.velocidade.min).toBeCloseTo(direto.velocidade.min, 9);
    expect(junto.velocidade.max).toBeCloseTo(direto.velocidade.max, 9);
  });
  it('compara com o limite só até onde a faixa permite', () => {
    expect(compararComLimite({ min: 81, max: 95 }, false, 80)).toBe('acima');
    expect(compararComLimite({ min: 80, max: 95 }, false, 80)).toBe('indefinida');
    expect(compararComLimite({ min: 60, max: 80 }, false, 80)).toBe('dentro');
    expect(compararComLimite({ min: 26, max: 32 }, true, 80)).toBe('indefinida');
    expect(compararComLimite({ min: 85, max: 99 }, true, 80)).toBe('acima');
  });
});

describe('checklist', () => {
  it('caso completo não tem pendência', () => {
    expect(pendencias(casoSemMarcas(), AJUSTES)).toEqual([]);
  });
  it('caso vazio aponta itens de campo e de gabinete', () => {
    const p = pendencias(novoCaso(), AJUSTES);
    expect(p.filter((x) => x.fase === 'campo').length).toBeGreaterThan(15);
    expect(p.some((x) => x.texto.includes('Discussão'))).toBe(true);
  });
  it('marca de curva pede corda, flecha e superelevação ainda no local', () => {
    const c = casoSemMarcas();
    const v = { ...novoVestigio('derrapagem'), veiculoId: c.veiculos[0]!.id };
    const campo = pendencias({ ...c, vestigios: [v] }, AJUSTES).filter((x) => x.fase === 'campo').map((x) => x.texto).join('|');
    expect(campo).toMatch(/corda/);
    expect(campo).toMatch(/flecha/);
    expect(campo).toMatch(/superelevação/);
  });
  it('aponta horário incompatível com o período e data do laudo anterior ao exame', () => {
    const c = casoSemMarcas();
    const p = pendencias({ ...c, exame: { ...c.exame, hora: '11:30' }, dataLaudo: '2026-05-13' }, AJUSTES);
    expect(p.filter((x) => x.alerta)).toHaveLength(2);
  });
});

describe('afirmações sobre velocidade', () => {
  const alertas = (x: Partial<ReturnType<typeof casoComMarcas>>) =>
    pendencias({ ...casoComMarcas(), ...x }, AJUSTES).filter((p) => p.alerta).map((p) => p.texto);

  it('acusa velocidade elevada sem cálculo que sustente', () => {
    expect(alertas({ conclusao: 'Decorreu da elevada velocidade empregada pelos condutores.' })).toEqual([
      'A conclusão fala em velocidade elevada, mas nenhum cálculo do caso sustenta isso',
    ]);
  });
  it('aceita quando o cálculo fica acima do limite', () => {
    const c = casoComMarcas();
    expect(alertas({ local: { ...c.local, limite: '20' }, conclusao: 'Em velocidade superior à regulamentada.' })).toEqual([]);
  });
  it('acusa número que mudou nos cálculos depois de escrito o texto', () => {
    expect(alertas({ discussao: 'Foi estimada em no mínimo 26 km/h.' })).toEqual([]);
    expect(alertas({ discussao: 'Foi estimada em no mínimo 31 km/h.' })).toEqual([
      'A discussão cita 31 km/h, valor que não consta dos cálculos',
    ]);
  });
});

describe('leitura de caso salvo', () => {
  it('ida e volta preserva tudo', () => {
    const c = casoComMarcas();
    expect(lerCaso(JSON.parse(JSON.stringify(c)))).toEqual(c);
  });
  it('completa campos ausentes e descarta tipos errados', () => {
    const lido = lerCaso({ versao: 1, id: 'x', local: { largura: 7 }, vestigios: [{ id: 'v', tipo: 'inexistente' }, 3], quesitos: null });
    expect(lido).not.toBeNull();
    expect(lido!.local.largura).toBe('');
    expect(lido!.vestigios[0]!.tipo).toBe('outro');
    expect(lido!.vestigios).toHaveLength(2);
    expect(lido!.quesitos['1']).toBe('');
  });
  it('recusa o que não é caso', () => {
    for (const x of [null, 3, 'a', [], {}, { versao: 2, id: 'x', local: {} }]) expect(lerCaso(x)).toBeNull();
  });
});
