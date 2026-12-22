/** Checklist: o que falta, separado entre o que só se obtém no local e o que fica para o gabinete. */

import { lerNumero } from '../formato';
import type { Ajustes, Caso, Vestigio } from './caso';
import { compararComLimite, estimar, estimativasDoLaudo, exigeFonte } from './estimativas';
import { NOME_VESTIGIO, siglaVeiculo, nomeDoTipo } from './nomes';

export type Secao =
  | 'exame' | 'isolamento' | 'local' | 'vestigios' | 'veiculos' | 'vitimas' | 'fotos'
  | 'velocidade' | 'redacao' | 'ajustes';

export interface Pendencia {
  fase: 'campo' | 'gabinete';
  secao: Secao;
  texto: string;
  /** Item da lista (vestígio, veículo ou vítima) a que se refere. */
  itemId?: string;
  /** Incoerência entre dados já preenchidos, e não dado ausente. */
  alerta?: boolean;
}

export function rotuloVestigio(c: Caso, v: Vestigio): string {
  const iguais = c.vestigios.filter((x) => x.tipo === v.tipo);
  return NOME_VESTIGIO[v.tipo] + (iguais.length > 1 ? ` ${iguais.indexOf(v) + 1}` : '');
}

export function pendencias(c: Caso, a: Ajustes): Pendencia[] {
  const r: Pendencia[] = [];
  const falta = (cond: boolean, fase: Pendencia['fase'], secao: Secao, texto: string, itemId?: string) => {
    if (cond) r.push({ fase, secao, texto, ...(itemId ? { itemId } : {}) });
  };
  const alerta = (cond: boolean, fase: Pendencia['fase'], secao: Secao, texto: string, itemId?: string) => {
    if (cond) r.push({ fase, secao, texto, alerta: true, ...(itemId ? { itemId } : {}) });
  };
  const vazio = (t: string) => !t.trim();
  const invalido = (t: string) => Number.isNaN(lerNumero(t) ?? 0);
  const { local: l, isolamento: i, exame: e } = c;

  falta(vazio(e.data), 'campo', 'exame', 'Data do exame');
  falta(vazio(e.hora), 'campo', 'exame', 'Hora do exame');
  falta(!e.vitimaFatal, 'campo', 'exame', 'Se houve vítima fatal');

  falta(!i.isolado, 'campo', 'isolamento', 'Se o local estava isolado');
  falta(!i.preservado, 'campo', 'isolamento', 'Se o local estava preservado');
  falta(!i.autoridade, 'campo', 'isolamento', 'Se a autoridade policial estava presente');
  falta(vazio(i.guarnicao), 'campo', 'isolamento', 'Guarnição no local');

  falta(!l.tipoVia, 'campo', 'local', 'Tipo de via');
  falta(vazio(l.coordenadas), 'campo', 'local', 'Coordenadas');
  falta(!l.pavimento, 'campo', 'local', 'Pavimento');
  falta(vazio(l.largura), 'campo', 'local', 'Largura da pista');
  falta(!l.acostamento, 'campo', 'local', 'Acostamento');
  falta(!l.tracado, 'campo', 'local', 'Traçado: reta ou curva');
  falta(!l.perfil, 'campo', 'local', 'Perfil: plano, aclive ou declive');
  falta(!l.superficie, 'campo', 'local', 'Superfície: seca, úmida ou molhada');
  falta(!l.conservacao, 'campo', 'local', 'Estado de conservação (quesito 4)');
  falta(!l.sinalHorizontal, 'campo', 'local', 'Sinalização horizontal (quesito 6)');
  falta(!l.sinalVertical, 'campo', 'local', 'Sinalização vertical (quesito 6)');
  falta(l.sinalHorizontal === 'sim' && vazio(l.sinalHorizontalQual), 'campo', 'local', 'Qual a sinalização horizontal');
  falta(l.sinalVertical === 'sim' && vazio(l.sinalVerticalQual), 'campo', 'local', 'Qual a sinalização vertical');
  falta(!l.iluminacao, 'campo', 'local', 'Iluminação pública (quesito 5)');
  falta(!l.periodo, 'campo', 'local', 'Exame de dia ou à noite');
  alerta(invalido(l.largura), 'campo', 'local', 'Largura da pista: use só o número');
  alerta(invalido(l.limite), 'campo', 'local', 'Velocidade regulamentada: use só o número');
  falta(!vazio(l.limite) && vazio(l.limiteBase), 'campo', 'local', 'De onde vem a velocidade regulamentada (placa, norma)');
  const h = Number(e.hora.slice(0, 2));
  if (e.hora && l.periodo)
    alerta(
      (l.periodo === 'noite' && h >= 7 && h < 17) || (l.periodo === 'dia' && (h >= 19 || h < 5)),
      'campo', 'local', `Exame às ${e.hora.replace(':', 'h')}, mas o período marcado é ${l.periodo === 'dia' ? 'dia' : 'noite'}`,
    );

  const faltamMarcas = (['frenagem', 'derrapagem', 'arrastamento'] as const).some(
    (t) => !c.vestigios.some((v) => v.tipo === t),
  );
  falta(faltamMarcas && !c.buscaMarcas, 'campo', 'vestigios', 'Resultado da busca por marcas na pista (quesito 7)');
  falta(c.buscaMarcas === 'prejudicada' && vazio(c.buscaMotivo), 'campo', 'vestigios', 'Por que a busca por marcas ficou prejudicada');
  for (const v of c.vestigios) {
    const nome = rotuloVestigio(c, v);
    if (v.tipo === 'outro') falta(vazio(v.descricao), 'campo', 'vestigios', `${nome}: descrição`, v.id);
    const est = estimar(c, v);
    if (est.estado === 'incompleta')
      for (const f of est.faltas)
        falta(true, f.fase, f.fase === 'campo' ? 'vestigios' : 'velocidade', `${nome}: ${f.texto}`, v.id);
    if (est.estado === 'invalida') alerta(true, 'gabinete', 'velocidade', `${nome}: ${est.erro}`, v.id);
    falta(
      est.estado === 'calculada' && exigeFonte(v) && vazio(v.atritoFonte),
      'gabinete', 'velocidade', `${nome}: fonte do coeficiente de atrito. Sem ela, o cálculo não entra no laudo`, v.id,
    );
  }

  falta(!c.veiculos.length, 'campo', 'veiculos', 'Veículos envolvidos');
  for (const v of c.veiculos) {
    const nome = c.veiculos.length > 1 ? `${siglaVeiculo(c, v)} (${nomeDoTipo(v)})` : nomeDoTipo(v).replace(/^./, (x) => x.toUpperCase());
    falta(!v.noLocal, 'campo', 'veiculos', `${nome}: se estava no local`, v.id);
    falta(vazio(v.placa) && !v.semPlaca, 'campo', 'veiculos', `${nome}: placa`, v.id);
    if (v.noLocal !== 'sim') continue;
    falta(vazio(v.repouso), 'campo', 'veiculos', `${nome}: posição de repouso`, v.id);
    falta(vazio(v.avarias), 'campo', 'veiculos', `${nome}: avarias`, v.id);
  }

  falta(e.vitimaFatal === 'sim' && !c.vitimas.length, 'campo', 'vitimas', 'Dados da vítima');
  c.vitimas.forEach((v, k) => {
    const nome = c.vitimas.length > 1 ? `Vítima ${k + 1}` : 'Vítima';
    falta(!v.noLocal, 'campo', 'vitimas', `${nome}: se estava no local`, v.id);
    falta(!v.condicao, 'campo', 'vitimas', `${nome}: condutor, passageiro ou pedestre`, v.id);
    falta(
      (v.condicao === 'condutor' || v.condicao === 'passageiro') && c.veiculos.length > 1 && !v.veiculoId,
      'campo', 'vitimas', `${nome}: em qual veículo estava`, v.id,
    );
    if (v.noLocal === 'sim') {
      falta(vazio(v.posicao), 'campo', 'vitimas', `${nome}: posição do corpo`, v.id);
      falta(vazio(v.distanciaBorda), 'campo', 'vitimas', `${nome}: distância do corpo à borda da pista`, v.id);
      falta(vazio(v.vestes), 'campo', 'vitimas', `${nome}: vestes`, v.id);
      falta(vazio(v.lesoes), 'campo', 'vitimas', `${nome}: lesões visíveis`, v.id);
    }
    alerta(invalido(v.distanciaBorda), 'campo', 'vitimas', `${nome}: na distância, use só o número`, v.id);
    falta(vazio(v.nome), 'gabinete', 'vitimas', `${nome}: nome`, v.id);
    falta(!v.sexo, 'gabinete', 'vitimas', `${nome}: sexo, para a concordância do texto`, v.id);
    falta(vazio(v.identificacao), 'gabinete', 'vitimas', `${nome}: como foi identificada`, v.id);
    falta(e.vitimaFatal === 'sim' && vazio(v.necropsia), 'gabinete', 'vitimas', `${nome}: número do laudo de necrópsia`, v.id);
  });

  falta(!c.fotos.length, 'gabinete', 'fotos', 'Legendas das fotografias');
  falta(c.fotos.some((f) => vazio(f.legenda)), 'gabinete', 'fotos', 'Há fotografia sem legenda');

  falta(vazio(c.natureza), 'gabinete', 'redacao', 'Natureza do acidente (quesito 2)');
  falta(vazio(c.historico), 'gabinete', 'redacao', 'Relato histórico da requisição');
  falta(vazio(c.discussao), 'gabinete', 'redacao', 'Discussão');
  falta(vazio(c.conclusao), 'gabinete', 'redacao', 'Conclusão');
  falta(
    !c.causa.tipo || (c.causa.tipo === 'fatores' && !c.causa.fatores.length) || (c.causa.tipo === 'outra' && vazio(c.causa.texto)),
    'gabinete', 'redacao', 'Causa (quesito 8)',
  );
  if (c.causa.tipo === 'fatores') {
    const tem = (t: string) => c.causa.fatores.some((f) => f.includes(t));
    alerta(tem('ausência de sinalização') && (l.sinalHorizontal === 'sim' || l.sinalVertical === 'sim'), 'gabinete', 'redacao', 'O quesito 8 cita ausência de sinalização, mas o tópico 4.2 registra sinalização');
    alerta(tem('ausência de iluminação') && l.iluminacao === 'sim', 'gabinete', 'redacao', 'O quesito 8 cita ausência de iluminação, mas o tópico 4.2 registra iluminação pública');
    alerta(tem('traçado em curva') && l.tracado === 'retilineo', 'gabinete', 'redacao', 'O quesito 8 cita curva, mas o tópico 4.2 registra trecho retilíneo');
  }
  for (const texto of afirmacoesSemBase(c)) alerta(true, 'gabinete', 'redacao', texto);
  const folhas = lerNumero(c.folhas);
  falta(!(folhas && Number.isInteger(folhas) && folhas > 0 && folhas < 200), 'gabinete', 'redacao', 'Número de folhas, depois de montar o laudo');
  falta(vazio(c.dataLaudo), 'gabinete', 'redacao', 'Data do laudo');
  alerta(!!c.dataLaudo && !!e.data && c.dataLaudo < e.data, 'gabinete', 'redacao', 'A data do laudo é anterior à do exame');
  falta(vazio(a.nome) || vazio(a.cadastro) || vazio(a.cidade), 'gabinete', 'ajustes', 'Nome, cadastro e cidade para o fecho');
  return r;
}

const VELOCIDADE_ALTA =
  /(alta|elevada|excessiva|incompatível|excesso de|grande)\s+velocidade|velocidade\s+(muito\s+)?(alta|elevada|excessiva|incompatível|acima|superior)/i;

/** Confere o que o Perito escreveu sobre velocidade com o que os cálculos do caso sustentam. */
function afirmacoesSemBase(c: Caso): string[] {
  const estimativas = estimativasDoLaudo(c).map((e) => e.estimativa);
  const limite = lerNumero(c.local.limite);
  const citaveis = new Set(estimativas.flatMap((e) => [e.kmh.min, e.kmh.max]));
  if (limite) citaveis.add(limite);
  const acima =
    !!limite &&
    estimativas.some((e) => compararComLimite(e.kmh, e.estado === 'calculada' && e.minima, limite) === 'acima');
  const textos: [string, string][] = [
    ['A discussão', c.discussao],
    ['A conclusão', c.conclusao],
    ['O quesito 8', c.causa.tipo === 'outra' ? c.causa.texto : ''],
    ...Object.entries(c.quesitos).map(([n, t]): [string, string] => [`O quesito ${n}`, t]),
  ];
  return textos.flatMap(([onde, t]) => {
    const r: string[] = [];
    if (!acima && VELOCIDADE_ALTA.test(t))
      r.push(`${onde} fala em velocidade elevada, mas nenhum cálculo do caso sustenta isso`);
    for (const [, n] of t.matchAll(/(\d+(?:,\d+)?)\s*km\/h/gi))
      if (!citaveis.has(lerNumero(n!)!)) r.push(`${onde} cita ${n} km/h, valor que não consta dos cálculos`);
    return [...new Set(r)];
  });
}
