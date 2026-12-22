import { describe, expect, it } from 'vitest';
import { novoCaso, novoVeiculo, novoVestigio, type Caso } from '../caso/caso';
import { contarLacunas, paraHtml, textoPuro, type Topico } from './blocos';
import { AJUSTES, casoComMarcas, casoSemMarcas, frenagem } from './exemplos';
import { calculosSemFonte, montarLaudo, numerarFotos, rascunhoConclusao, rascunhoDiscussao } from './texto';

const topico = (c: Caso, t: Topico) =>
  montarLaudo(c, AJUSTES).filter((b) => b.topico === t).map((b) => textoPuro(b.texto)).filter(Boolean).join('\n');

describe('laudo sem marcas', () => {
  const c = casoSemMarcas();
  it('sai completo, sem lacunas nem defeitos de junção', () => {
    const blocos = montarLaudo(c, AJUSTES);
    expect(contarLacunas(blocos)).toBe(0);
    for (const b of blocos) {
      const t = textoPuro(b.texto);
      expect(t).not.toMatch(/undefined|null|NaN|\[|\]/);
      expect(t).not.toMatch(/\s[,.;]|,,|\.\.|,\.| {2}/);
    }
  });
  it('histórico', () => {
    expect(topico(c, 'historico')).toContain(
      '3. HISTÓRICO: Refere-se este trabalho aos exames realizados à 01h40min do dia 14/05/2026, em local de acidente de trânsito com vítima fatal, conforme requisição da autoridade requisitante. Consta do relato histórico da requisição que o Centro Integrado de Comunicações informou a ocorrência de acidente de trânsito.',
    );
  });
  it('isolamento registra a ausência da autoridade com os artigos certos', () => {
    const t = topico(c, 'isolamento');
    expect(t).toContain('À chegada do Perito, o local não se encontrava isolado nem preservado.');
    expect(t).toContain('arts. 6º, I, e 169 do Código de Processo Penal, que a autoridade policial não se encontrava no local');
  });
  it('local', () => {
    expect(topico(c, 'local')).toBe(
      '4.2 DO LOCAL: Estrada vicinal de leito natural, situada na localidade de Modelo, zona rural, no município de Exemplo/BA, nas coordenadas geográficas 12.00000000S / 40.00000000W, de pista simples e mão dupla, com largura aproximada de 5,2 metros, sem acostamento. No trecho examinado, a via era retilínea e plana, com superfície seca, em regular estado de conservação, margeada por vegetação rasteira. Não havia sinalização horizontal ou vertical nem iluminação pública. O exame foi realizado à noite, sob tempo bom.',
    );
  });
  it('vestígios, veículo e vítima', () => {
    expect(topico(c, 'vestigios')).toBe(
      '4.3 DOS VESTÍGIOS: Não foram constatadas, na pista e em suas margens, marcas de frenagem, de derrapagem ou de arrastamento, ressalvando-se que a circulação de pessoas e de veículos antes da chegada da equipe pericial pode ter suprimido vestígios dessa natureza.',
    );
    expect(topico(c, 'veiculos')).toContain(
      '4.4 DA MOTOCICLETA: No momento da perícia, a motocicleta marca MARCA, cor prata, apresentava placa de identificação veicular ostentando os caracteres alfanuméricos AAA0A00. Encontrava-se tombada sobre o lado direito. Observaram-se marcas de atrito',
    );
    expect(topico(c, 'vitimas')).toContain(
      '4.5 DA VÍTIMA: SICRANO DE TAL, 45 anos de idade, condutor da motocicleta, identificado por documento de identidade. O corpo foi encontrado em decúbito dorsal, fora da pista, a aproximadamente 1,2 metro da borda da pista. Trajava calça jeans. Ao exame perinecroscópico, constataram-se escoriações nos braços.',
    );
  });
  it('justifica a falta de estimativa de velocidade', () => {
    expect(topico(c, 'velocidade')).toBe(
      '4.6 DA VELOCIDADE: Não foi possível estimar a velocidade da motocicleta, uma vez que não foram constatadas marcas de frenagem, de derrapagem ou de arrastamento que servissem de base ao cálculo.',
    );
    expect(topico({ ...c, justificarVelocidade: false }, 'velocidade')).toBe('');
  });
  it('responde os nove quesitos', () => {
    const q = topico(c, 'quesitos').split('\n');
    expect(q).toHaveLength(10);
    expect(q[7]).toMatch(/pneus\? Não foram constatados\.$/);
    expect(q[8]).toBe('8º) Quem deu causa ao acidente e por quê? Prejudicado, conforme o tópico 5 deste laudo.');
    expect(q[9]).toBe('9º) Outros quesitos necessários: Nada a acrescentar.');
  });
  it('a resposta reescrita pelo Perito prevalece', () => {
    expect(topico({ ...c, quesitos: { ...c.quesitos, '4': 'bom' } }, 'quesitos')).toContain('evento? Bom.');
  });
  it('numera as fotografias na ordem em que saem no laudo', () => {
    const { rotulos, total } = numerarFotos(c);
    expect(total).toBe(4);
    expect(c.fotos.map((f) => rotulos.get(f.id))).toEqual(['Fotografias 02 e 03', 'Fotografia 01', 'Fotografia 04']);
  });
  it('fecho com folhas por extenso', () => {
    expect(topico(c, 'fecho')).toContain('composto por 05 (cinco) folhas');
    expect(topico(c, 'fecho')).toContain('Itaberaba, 14 de maio de 2026.');
  });
});

describe('laudo com vestígios de velocidade', () => {
  const c = casoComMarcas();
  it('memorial traz expressão, valores, fonte, resultado e comparação prudente', () => {
    const t = topico(c, 'velocidade');
    expect(t).toContain('v = √[vf² + 2·g·μ·d]');
    expect(t).toContain('Adotaram-se d = 7,9 m, com margem de medição de ± 0,1 m; μ de 0,35 a 0,50, conforme Fonte de Exemplo (2024, p. 1); e vf = 0, por não ter sido possível determinar a velocidade ao final da marca.');
    expect(t).toContain('Obteve-se velocidade mínima de 26 km/h, podendo a velocidade real ter sido superior. O resultado não permite afirmar se a velocidade era superior ou inferior à velocidade regulamentada para o trecho (80 km/h).');
    expect(t).toContain('indicava velocidade entre 60 km/h e 80 km/h nos momentos anteriores ao evento (tópico 4.3). Mesmo no limite superior, o valor não ultrapassa a velocidade regulamentada');
    expect(t).toMatch(/RodoCalque, versão \d+\.\d+\.\d+/);
    expect(t).not.toContain('Não foi possível estimar');
  });
  it('sem fonte do atrito, o cálculo fica fora do laudo', () => {
    const semFonte = { ...c, vestigios: c.vestigios.map((v) => ({ ...v, atritoFonte: '' })) };
    expect(topico(semFonte, 'velocidade')).not.toContain('Adotaram-se');
    expect(calculosSemFonte(semFonte)).toHaveLength(1);
  });
  it('quesitos 7 e 9 acompanham os vestígios', () => {
    const q = topico(c, 'quesitos');
    expect(q).toContain('Sim, de arrastamento, conforme o tópico 4.3 deste laudo.');
    expect(q).toContain('9º) Outros quesitos necessários: Quanto à velocidade, vide o tópico 4.6 deste laudo.');
  });
  it('mais de um veículo recebe sigla e parágrafo próprio', () => {
    const t = topico(c, 'veiculos');
    expect(t).toContain('4.4 DOS VEÍCULOS:\nVeículo 1 (V1): No momento da perícia, o caminhão marca MODELO');
  });
  it('sequência de marcas leva a velocidade de uma para a outra', () => {
    const arrasto = c.vestigios[1]!;
    const t = topico(
      { ...c, vestigios: [frenagem(arrasto.veiculoId, { fim: 'vestigio', finalVestigioId: arrasto.id }), { ...arrasto, fim: 'repouso' }] },
      'velocidade',
    );
    expect(t.indexOf('marca de arrastamento foi estimada')).toBeLessThan(t.indexOf('marca de frenagem foi estimada'));
    expect(t).toContain('vf igual à velocidade estimada a partir da marca de arrastamento subsequente');
  });
  it('rascunho não repete o veículo que a natureza já nomeia', () => {
    const so = casoSemMarcas();
    expect(rascunhoConclusao(so)).toContain('houve queda do condutor ao solo e tombamento da motocicleta, evento do qual');
    expect(rascunhoConclusao(c)).toContain('houve colisão transversal, envolvendo o caminhão (V1) e a motocicleta (V2)');
  });
  it('origem do limite entra em minúscula, mas sigla fica intacta', () => {
    const com = (limiteBase: string) => topico({ ...c, local: { ...c.local, limiteBase } }, 'local');
    expect(com('Placa R-19 no trecho')).toContain('80 km/h, conforme placa R-19 no trecho.');
    expect(com('CTB, art. 61')).toContain('80 km/h, conforme CTB, art. 61.');
  });
  it('curva e queda saem com a expressão usada', () => {
    const id = c.veiculos[0]!.id;
    const base = { veiculoId: id, atritoMin: '0,6', atritoMax: '0,8', atritoFonte: 'Fonte' };
    const curva = { ...novoVestigio('derrapagem'), ...base, estriasObliquas: 'sim' as const, corda: '20', flecha: '0,50', superelevacao: '3' };
    const queda = { ...novoVestigio('queda'), veiculoId: id, distancia: '10', desnivel: '3' };
    const t = topico({ ...c, vestigios: [curva, queda] }, 'velocidade');
    expect(t).toContain('v = √[g·R·(μ + s)/(1 − μ·s)], com o raio obtido da corda e da flecha por R = C²/(8·f) + f/2');
    expect(t).toContain('s = 3%; e μ de 0,60 a 0,80, conforme Fonte.');
    expect(t).toContain('v = d·√[g/(2·h)]');
    expect(t).toContain('Adotaram-se d = 10 m, com margem de medição de ± 0,1 m; e h = 3 m, com margem de medição de ± 0,1 m.');
  });
  it('marca de curva sem estriações vira justificativa, não cálculo', () => {
    const v = { ...novoVestigio('derrapagem'), veiculoId: c.veiculos[0]!.id, estriasObliquas: 'nao' as const };
    expect(topico({ ...c, vestigios: [v] }, 'velocidade')).toContain('a marca na curva não apresentava estriações oblíquas');
  });
  it('os rascunhos não deixam lacunas e citam os resultados', () => {
    expect(rascunhoDiscussao(c)).toContain('da motocicleta (V2) foi estimada, a partir da marca de arrastamento, em no mínimo 26 km/h (tópico 4.6)');
    expect(rascunhoConclusao(c)).toContain('o Perito conclui que houve colisão transversal, envolvendo o caminhão (V1) e a motocicleta (V2), evento do qual resultou a morte de Sicrano de Tal,');
  });
});

describe('caso vazio e texto hostil', () => {
  it('caso vazio gera lacunas marcadas, sem quebrar', () => {
    const blocos = montarLaudo(novoCaso(), { nome: '', cadastro: '', cidade: '' });
    expect(contarLacunas(blocos)).toBeGreaterThan(10);
    expect(paraHtml(blocos)).toContain('background:#ff0');
  });
  it('o texto digitado não vira HTML', () => {
    const c = casoSemMarcas();
    const html = paraHtml(montarLaudo({ ...c, discussao: '<img src=x onerror=alert(1)> & "teste"' }, AJUSTES));
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img');
  });
  it('veículo ausente do local', () => {
    const c = casoSemMarcas();
    const auto = { ...novoVeiculo('automovel'), noLocal: 'nao' as const, motivoAusencia: 'tendo sido removido antes da chegada da equipe' };
    expect(topico({ ...c, veiculos: [auto] }, 'veiculos')).toContain(
      '4.4 DO AUTOMÓVEL: O automóvel não se encontrava no local por ocasião dos exames, tendo sido removido antes da chegada da equipe, ficando prejudicado o seu exame.',
    );
  });
});
