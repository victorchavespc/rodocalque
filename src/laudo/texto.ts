/** Monta os tópicos 3 a 7 e o fecho a partir dos dados do caso. */

import {
  cadeia, compararComLimite, estimar, estimativasDoLaudo, exigeFonte, type EstimativaDoLaudo,
} from '../caso/estimativas';
import type { Ajustes, Caso, LugarFoto, NumeroQuesito, Veiculo, Vestigio, Vitima } from '../caso/caso';
import { NUMEROS_QUESITOS } from '../caso/caso';
import { SEM_ATRIBUICAO, referencia, siglaVeiculo, veiculoDoVestigio, nomeDoTipo, genero } from '../caso/nomes';
import type { Faixa } from '../calculo/velocidade';
import {
  comExtenso, comPonto, dataCurta, dataLonga, doisDigitos, frase, horaComCrase, juntar, lerNumero, lista,
  miolo, numero,
} from '../formato';
import { VERSAO } from '../versao';
import { lacuna, negrito, type Bloco, type Topico } from './blocos';

export const QUESITOS: Record<NumeroQuesito, string> = {
  '1': 'Houve acidente?',
  '2': 'Qual a sua natureza?',
  '3': 'Como ocorreu ou parece ter ocorrido?',
  '4': 'Em que estado de conservação encontrava-se o local do evento?',
  '5': 'O local era provido de iluminação pública?',
  '6': 'No local havia sinalização? Em caso afirmativo, qual?',
  '7': 'Existem vestígios de frenagem, de derrapagem, de arrastamento ou de atiramento de pneus?',
  '8': 'Quem deu causa ao acidente e por quê?',
  '9': 'Outros quesitos necessários:',
};

/** Fatores da via e do ambiente oferecidos para o quesito 8. */
export const FATORES = [
  'a ausência de sinalização',
  'a ausência de iluminação pública',
  'a largura reduzida da via',
  'a superfície solta ou escorregadia',
  'o estado de conservação do pavimento',
  'a falta de intervisibilidade entre os condutores',
  'o traçado em curva',
  'a presença de animal na via',
  'a presença de obstáculo na via',
] as const;

/** Baixa a inicial, exceto em siglas e códigos ("CTB", "BR-242"). */
const minuscula = (t: string): string =>
  /^\p{Lu}[\p{Lu}\d-]/u.test(t) ? t : t.charAt(0).toLocaleLowerCase('pt-BR') + t.slice(1);
const maiuscula = (t: string): string => t.charAt(0).toLocaleUpperCase('pt-BR') + t.slice(1);
const semInicio = (t: string, re: RegExp): string => miolo(t).replace(re, '').trim();

/** Medida como foi digitada, com vírgula, e a unidade por extenso: "0,5 metro", "8 metros". */
export function metros(texto: string): string {
  const n = lerNumero(texto);
  if (n === null || Number.isNaN(n)) return '';
  return `${texto.trim().replace('.', ',')} ${Math.abs(n) < 2 ? 'metro' : 'metros'}`;
}

/* ---------- 3 e 4.1 ---------- */

function historico(c: Caso): string {
  const hora = horaComCrase(c.exame.hora) || lacuna('hora do exame');
  const data = dataCurta(c.exame.data) || lacuna('data do exame');
  const fatal = c.exame.vitimaFatal === 'sim' ? ' com vítima fatal' : '';
  const relato = semInicio(c.historico, /^consta do relato histórico da requisição que\s+/i);
  return juntar(
    `Refere-se este trabalho aos exames realizados ${hora} do dia ${data}, em local de acidente de trânsito${fatal}, conforme requisição da autoridade requisitante.`,
    relato && `Consta do relato histórico da requisição que ${comPonto(minusculaSeArtigo(relato))}`,
  );
}

/** Baixa a inicial só de palavras comuns, para não estragar nome próprio ou sigla. */
function minusculaSeArtigo(t: string): string {
  return /^(O|A|Os|As|Um|Uma|No|Na|Em|Por|Houve|Às|À|Foi|Ocorreu|Segundo|Conforme)\s/.test(t) ? minuscula(t) : t;
}

function isolamento(c: Caso): string {
  const i = c.isolamento;
  let estado = '';
  if (i.isolado && i.preservado) {
    const a = i.isolado === 'sim';
    const b = i.preservado === 'sim';
    if (a && b) estado = 'encontrava-se isolado e preservado';
    else if (!a && !b) estado = negrito('não se encontrava isolado nem preservado');
    else if (a) estado = 'encontrava-se isolado, porém não preservado';
    else estado = 'não se encontrava isolado, porém apresentava-se aparentemente preservado';
  } else estado = lacuna('situação do isolamento e da preservação');
  const autoridade =
    i.autoridade === 'nao'
      ? 'Registra-se, com fulcro nos arts. 6º, I, e 169 do Código de Processo Penal, que a autoridade policial não se encontrava no local durante a realização dos exames.'
      : i.autoridade === 'sim'
        ? 'A autoridade policial encontrava-se no local durante a realização dos exames.'
        : '';
  const idoneidade =
    i.idoneidade === 'inidoneo'
      ? 'Diante dessas circunstâncias, o local foi considerado inidôneo sob o aspecto técnico-pericial.'
      : i.idoneidade === 'idoneo'
        ? 'O local foi considerado idôneo sob o aspecto técnico-pericial.'
        : '';
  return juntar(
    `À chegada do Perito, o local ${estado}.`,
    frase(i.guarnicao),
    frase(i.alteracoes),
    autoridade,
    idoneidade,
  );
}

/* ---------- 4.2 ---------- */

const VIA = { rodovia: 'Rodovia', estrada: 'Estrada vicinal', urbana: 'Via urbana' } as const;
const PAVIMENTO = {
  asfalto: 'pavimentada em asfalto',
  terra: 'de leito natural',
  paralelepipedo: 'pavimentada em paralelepípedos',
  cascalho: 'com revestimento em cascalho',
  concreto: 'pavimentada em concreto',
} as const;

function local(c: Caso): string {
  const l = c.local;
  const partes: string[] = [];
  let via = l.tipoVia ? VIA[l.tipoVia] : lacuna('tipo de via');
  if (miolo(l.denominacao)) via += ` ${semInicio(l.denominacao, /^(rodovia|estrada vicinal|via urbana)\s+/i)}`;
  if (l.pavimento) via += l.pavimento === 'terra' ? ' de leito natural' : `, ${PAVIMENTO[l.pavimento]}`;
  partes.push(via);
  const situacao = [
    miolo(l.situacao) && minusculaSeArtigo(semInicio(l.situacao, /^situada\s+/i)),
    miolo(l.municipio) && `no município de ${miolo(l.municipio)}`,
  ].filter(Boolean);
  if (situacao.length) partes.push(`situada ${situacao.join(', ')}`);
  if (miolo(l.coordenadas)) partes.push(`nas coordenadas geográficas ${miolo(l.coordenadas)}`);
  const pista = [
    l.pista && `de pista ${l.pista}`,
    l.mao && (l.mao === 'dupla' ? 'mão dupla' : 'mão única'),
  ].filter(Boolean) as string[];
  if (pista.length) partes.push(l.pista ? lista(pista) : `de ${pista[0]}`);
  const largura = metros(l.largura);
  if (largura) partes.push(`com largura aproximada de ${largura}`);
  const acostamento = {
    '': '', nao: 'sem acostamento', pavimentado: 'com acostamento pavimentado',
    terra: 'com acostamento não pavimentado',
  }[l.acostamento];
  if (acostamento) partes.push(acostamento);

  const geometria = [
    l.tracado && (l.tracado === 'retilineo' ? 'retilínea' : 'em curva'),
    l.perfil &&
      (l.perfil === 'plano'
        ? 'plana'
        : `em ${l.perfil}${miolo(l.sentidoPerfil) ? ` no sentido ${semInicio(l.sentidoPerfil, /^(no )?sentido\s+/i)}` : ''}`),
  ].filter(Boolean) as string[];
  const superficie = [
    l.superficie && `com superfície ${l.superficie === 'umida' ? 'úmida' : l.superficie}`,
    l.conservacao && `em ${{ bom: 'bom', regular: 'regular', ruim: 'mau' }[l.conservacao]} estado de conservação`,
    miolo(l.margens) && `margeada por ${semInicio(minuscula(l.margens), /^margeada por\s+/i)}`,
  ].filter(Boolean) as string[];
  let trecho = '';
  if (geometria.length || superficie.length)
    trecho = `No trecho examinado, a via ${geometria.length ? `era ${lista(geometria)}` : 'encontrava-se'}${
      superficie.length ? `${geometria.length ? ', ' : ' '}${superficie.join(', ')}` : ''
    }.`;

  const ambiente = [
    c.local.periodo && (l.periodo === 'dia' ? 'durante o dia' : 'à noite'),
    miolo(l.tempo) && `sob ${semInicio(minuscula(l.tempo), /^(sob|com)\s+/i)}`,
  ].filter(Boolean);
  const limite = lerNumero(l.limite);
  return juntar(
    `${partes.join(', ')}.`,
    trecho,
    sinalizacaoEIluminacao(c),
    limite
      ? `A velocidade regulamentada para o trecho era de ${numero(limite)} km/h${miolo(l.limiteBase) ? `, conforme ${minuscula(miolo(l.limiteBase))}` : ''}.`
      : '',
    frase(l.observacoes),
    ambiente.length ? `O exame foi realizado ${ambiente.join(', ')}.` : '',
  );
}

function sinalizacaoEIluminacao(c: Caso): string {
  const l = c.local;
  const frases: string[] = [];
  const semIluminacao = l.iluminacao === 'nao';
  if (l.sinalHorizontal === 'nao' && l.sinalVertical === 'nao')
    return `Não havia sinalização horizontal ou vertical${semIluminacao ? ' nem iluminação pública' : ''}.${l.iluminacao === 'sim' ? ' O local era provido de iluminação pública.' : ''}`;
  const um = (tipo: string, tem: string, qual: string) => {
    if (tem === 'sim') frases.push(`Havia sinalização ${tipo}${miolo(qual) ? `, composta por ${minuscula(miolo(qual))}` : ''}.`);
    if (tem === 'nao') frases.push(`Não havia sinalização ${tipo}.`);
  };
  um('horizontal', l.sinalHorizontal, l.sinalHorizontalQual);
  um('vertical', l.sinalVertical, l.sinalVerticalQual);
  if (l.iluminacao)
    frases.push(`O local ${semIluminacao ? 'não era' : 'era'} provido de iluminação pública.`);
  return frases.join(' ');
}

/* ---------- 4.3 ---------- */

const MARCAS = ['frenagem', 'derrapagem', 'arrastamento'] as const;

export const marcasAusentes = (c: Caso): string[] =>
  MARCAS.filter((m) => !c.vestigios.some((v) => v.tipo === m)).map((m) => `de ${m}`);

const inclinacao = (texto: string): string => {
  const n = lerNumero(texto);
  if (n === null || Number.isNaN(n)) return '';
  if (n === 0) return 'em trecho plano';
  return `em ${n > 0 ? 'aclive' : 'declive'} de ${numero(Math.abs(n))}%`;
};

export const entre = (f: Faixa): string =>
  f.min === f.max ? `de ${numero(f.min)} km/h` : `entre ${numero(f.min)} km/h e ${numero(f.max)} km/h`;

function vestigio(c: Caso, v: Vestigio): string {
  const veic = veiculoDoVestigio(c, v);
  const atribuicao = veic
    ? `, atribuída ${referencia(c, veic, 'ao')}`
    : v.veiculoId === SEM_ATRIBUICAO
      ? ', não atribuível a veículo determinado'
      : '';
  const prejudicada = (tem: boolean) =>
    v.naoMedido.trim() && !tem ? `A medição ficou prejudicada: ${comPonto(minusculaSeArtigo(v.naoMedido))}` : '';
  const sobre = miolo(v.superficie) ? `, sobre ${minuscula(miolo(v.superficie))}` : '';
  switch (v.tipo) {
    case 'frenagem':
    case 'arrastamento': {
      const comp = metros(v.comprimento);
      const inc = inclinacao(v.inclinacao);
      return juntar(
        `Constatou-se marca de ${v.tipo}${atribuicao}${comp ? `, com comprimento de ${comp}` : ''}${sobre}${inc ? `, ${inc}` : ''}.`,
        frase(v.descricao),
        prejudicada(!!comp),
      );
    }
    case 'derrapagem': {
      const corda = metros(v.corda);
      const flecha = metros(v.flecha);
      const s = lerNumero(v.superelevacao);
      const estrias =
        v.estriasObliquas === 'sim' ? ', com estriações oblíquas'
          : v.estriasObliquas === 'nao' ? ', sem estriações oblíquas' : '';
      return juntar(
        `Constatou-se marca de derrapagem em curva${atribuicao}${sobre}${estrias}.`,
        corda && flecha
          ? `Sobre ela foram medidas corda de ${corda} e flecha de ${flecha}${s !== null && !Number.isNaN(s) ? `, sendo a superelevação da pista de ${numero(s)}% no trecho` : ''}.`
          : '',
        frase(v.descricao),
        prejudicada(!!(corda && flecha)),
      );
    }
    case 'queda': {
      const h = metros(v.desnivel);
      const d = metros(v.distancia);
      return juntar(
        `Constatou-se saída de pista${veic ? ` ${referencia(c, veic, 'do')}` : ''} com queda em desnível${h ? ` de ${h}` : ''}${
          d ? `, situando-se o primeiro contato com o solo a ${d} da borda, em projeção horizontal` : ''
        }.`,
        frase(v.descricao),
        prejudicada(!!(h && d)),
      );
    }
    case 'tacografo': {
      const de = veic ? ` ${referencia(c, veic, 'do')}` : '';
      const e = estimar(c, { ...v, naoMedido: '' });
      const texto =
        e.estado === 'tacografo'
          ? `Examinado o cronotacógrafo${de}, constatou-se registro de velocidade ${entre(e.kmh)} nos momentos anteriores ao evento.`
          : v.tacografo === 'sem_disco'
            ? `O cronotacógrafo${de} não continha disco-diagrama por ocasião dos exames.`
            : v.tacografo === 'ilegivel'
              ? `O registro do cronotacógrafo${de} não era legível.`
              : v.tacografo === 'ausente'
                ? `${veic ? maiuscula(referencia(c, veic)) : 'O veículo'} não dispunha de cronotacógrafo instalado.`
                : '';
      return juntar(texto, frase(v.descricao), prejudicada(e.estado === 'tacografo'));
    }
    case 'outro':
      return frase(v.descricao);
  }
}

function vestigios(c: Caso): string[] {
  const p = c.vestigios.map((v) => vestigio(c, v)).filter(Boolean);
  const ausentes = marcasAusentes(c);
  if (ausentes.length && c.buscaMarcas === 'feita')
    p.push(
      `Não foram constatadas, na pista e em suas margens, marcas ${lista(ausentes, 'ou')}${
        c.ressalvaCirculacao
          ? ', ressalvando-se que a circulação de pessoas e de veículos antes da chegada da equipe pericial pode ter suprimido vestígios dessa natureza'
          : ''
      }.`,
    );
  if (ausentes.length && c.buscaMarcas === 'prejudicada')
    p.push(
      `A busca por marcas ${lista(ausentes, 'ou')} ficou prejudicada${miolo(c.buscaMotivo) ? `: ${minusculaSeArtigo(miolo(c.buscaMotivo))}` : ''}.`,
    );
  return p.length ? p : [lacuna('vestígios ou resultado da busca por marcas')];
}

/* ---------- 4.4 e 4.5 ---------- */

function veiculo(v: Veiculo): string {
  const placa = v.semPlaca ? '' : miolo(v.placa).toUpperCase();
  const quem = (...extras: string[]) => {
    const x = extras.filter(Boolean);
    const marca = miolo(v.marcaModelo) ? ` marca ${miolo(v.marcaModelo)}` : '';
    return `${genero(v) === 'f' ? 'a' : 'o'} ${nomeDoTipo(v)}${marca}${x.length ? `, ${x.join(', ')},` : ''}`;
  };
  const cor = miolo(v.cor) && `cor ${minuscula(miolo(v.cor))}`;
  if (v.noLocal === 'nao')
    return `${maiuscula(quem(cor, placa && `placa ${negrito(placa)}`))} não se encontrava no local por ocasião dos exames${
      miolo(v.motivoAusencia) ? `, ${minuscula(miolo(v.motivoAusencia))}` : ''
    }, ficando prejudicado o seu exame.`;
  const repouso = semInicio(v.repouso, /^(encontrava-se|estava)\s+/i);
  return juntar(
    placa || v.semPlaca
      ? `No momento da perícia, ${quem(cor)} ${
          placa
            ? `apresentava placa de identificação veicular ostentando os caracteres alfanuméricos ${negrito(placa)}`
            : 'não apresentava placa de identificação veicular'
        }.`
      : `Foi examinad${genero(v) === 'f' ? 'a' : 'o'} ${quem(cor).replace(/,$/, '')}.`,
    repouso && `Encontrava-se ${comPonto(minuscula(repouso))}`,
    frase(v.avarias),
    frase(v.sistemas),
  );
}

function vitima(c: Caso, v: Vitima): string {
  const g = <T,>(m: T, f: T, x: T): T => (v.sexo === 'M' ? m : v.sexo === 'F' ? f : x);
  const veic = c.veiculos.find((x) => x.id === v.veiculoId);
  const papel =
    v.condicao === 'pedestre'
      ? 'pedestre'
      : v.condicao
        ? `${v.condicao === 'condutor' ? g('condutor', 'condutora', lacuna('condutor ou condutora')) : g('passageiro', 'passageira', lacuna('passageiro ou passageira'))}${veic ? ` ${referencia(c, veic, 'do')}` : ''}`
        : '';
  const idade = lerNumero(v.idade);
  const quem = [
    miolo(v.nome) ? negrito(miolo(v.nome).toLocaleUpperCase('pt-BR')) : 'Vítima não identificada',
    idade ? `${numero(idade)} ${idade === 1 ? 'ano' : 'anos'} de idade` : '',
    papel,
    miolo(v.identificacao) &&
      `${g('identificado', 'identificada', 'vítima identificada')} ${semInicio(minuscula(v.identificacao), /^identificad[oa]\s+/i)}`,
  ].filter(Boolean);
  if (v.noLocal === 'nao')
    return juntar(
      `${quem.join(', ')}.`,
      `A vítima não se encontrava no local por ocasião dos exames${miolo(v.motivoAusencia) ? `, ${minuscula(miolo(v.motivoAusencia))}` : ''}.`,
      necropsia(v),
    );
  const posicao = semInicio(v.posicao, /^(encontrad[oa]|o corpo foi encontrado)\s+/i);
  const borda = metros(v.distanciaBorda);
  return juntar(
    `${quem.join(', ')}.`,
    posicao || borda
      ? `O corpo foi encontrado${posicao ? ` ${minuscula(posicao)}` : ''}${borda ? `${posicao ? ',' : ''} a aproximadamente ${borda} da borda da pista` : ''}.`
      : '',
    miolo(v.vestes) && `Trajava ${comPonto(minuscula(semInicio(v.vestes, /^trajava\s+/i)))}`,
    miolo(v.lesoes) &&
      `Ao exame perinecroscópico, constataram-se ${comPonto(minuscula(semInicio(v.lesoes, /^constatara?m?-se\s+/i)))}`,
    necropsia(v),
  );
}

const necropsia = (v: Vitima): string =>
  miolo(v.necropsia)
    ? `Para a descrição pormenorizada das lesões e a causa da morte, consultar o Laudo de Exame de Necrópsia nº ${miolo(v.necropsia)}.`
    : '';

/* ---------- 4.6 ---------- */

function comparacao(c: Caso, kmh: Faixa, minima: boolean): string {
  const limite = lerNumero(c.local.limite);
  if (!limite) return '';
  const l = `à velocidade regulamentada para o trecho (${numero(limite)} km/h)`;
  switch (compararComLimite(kmh, minima, limite)) {
    case 'acima':
      return `Mesmo no limite inferior, o valor é superior ${l}.`;
    case 'dentro':
      return `Mesmo no limite superior, o valor não ultrapassa a velocidade regulamentada para o trecho (${numero(limite)} km/h).`;
    case 'indefinida':
      return `O resultado não permite afirmar se a velocidade era superior ou inferior ${l}.`;
  }
}

const margem = (texto: string): string => {
  const n = lerNumero(texto);
  return n ? `, com margem de medição de ± ${numero(n)} m` : '';
};
const atrito = (v: Vestigio): string => {
  const min = lerNumero(v.atritoMin)!;
  const max = lerNumero(v.atritoMax) ?? min;
  const f = (n: number) => numero(n, 2);
  return `μ ${min === max ? `= ${f(min)}` : `de ${f(min)} a ${f(max)}`}, conforme ${miolo(v.atritoFonte)}`;
};
const medida = (t: string): string => t.trim().replace('.', ',');

function memorial(c: Caso, e: EstimativaDoLaudo): string {
  const v = e.vestigio;
  const veic = referencia(c, e.veiculo, 'do');
  if (e.estimativa.estado === 'tacografo')
    return juntar(
      `O registro do cronotacógrafo ${veic} indicava velocidade ${entre(e.estimativa.kmh)} nos momentos anteriores ao evento (tópico 4.3).`,
      comparacao(c, e.estimativa.kmh, false),
    );
  const { kmh, minima } = e.estimativa;
  const comp = comparacao(c, kmh, minima);

  if (v.tipo === 'queda') {
    const i = lerNumero(v.inclinacaoSaida) || 0;
    return juntar(
      `A velocidade ${veic} ao deixar a pista foi estimada pela trajetória de queda livre, segundo a expressão ${
        i ? 'v = (d/cos θ)·√[g/(2·(h + d·tg θ))]' : 'v = d·√[g/(2·h)]'
      }, em que d é a distância horizontal da borda ao primeiro contato com o solo, h o desnível${i ? ', θ o ângulo de saída' : ''} e g a aceleração da gravidade (9,81 m/s²).`,
      `Adotaram-se d = ${medida(v.distancia)} m${margem(v.margemDistancia)}; ${i ? '' : 'e '}h = ${medida(v.desnivel)} m${margem(v.margemDesnivel)}${i ? `; e tg θ = ${numero(i / 100, 2)}` : ''}.`,
      `Obteve-se velocidade ${entre(kmh)}.`,
      comp,
    );
  }

  if (v.tipo === 'derrapagem') {
    const s = lerNumero(v.superelevacao) || 0;
    const bitola = lerNumero(v.bitola) || 0;
    const raio = e.estimativa.raio!;
    return juntar(
      `A velocidade ${veic} no início da marca de derrapagem foi estimada pela velocidade crítica em curva, segundo a expressão ${
        s ? 'v = √[g·R·(μ + s)/(1 − μ·s)]' : 'v = √(g·R·μ)'
      }, com o raio obtido da corda e da flecha por R = C²/(8·f) + f/2${bitola ? ', descontada a metade da bitola' : ''}, em que C é a corda, f a flecha, μ o coeficiente de atrito${s ? ', s a superelevação da pista' : ''} e g a aceleração da gravidade (9,81 m/s²).`,
      `Adotaram-se C = ${medida(v.corda)} m${margem(v.margemCorda)}; f = ${medida(v.flecha)} m${margem(v.margemFlecha)}; ${bitola ? `bitola de ${medida(v.bitola)} m; ` : ''}${s ? `s = ${numero(s)}%; ` : ''}e ${atrito(v)}.`,
      `O raio da trajetória resultou entre ${numero(raio.min, 1, 1)} m e ${numero(raio.max, 1, 1)} m, e a velocidade, ${entre(kmh)}.`,
      comp,
    );
  }

  const i = lerNumero(v.inclinacao) || 0;
  const [, seguinte] = cadeia(c, v);
  const finalMin = lerNumero(v.finalMin);
  const vf =
    v.fim === 'repouso'
      ? 'vf = 0, por ter o veículo parado ao final da marca'
      : v.fim === 'desconhecida'
        ? 'vf = 0, por não ter sido possível determinar a velocidade ao final da marca'
        : v.fim === 'conhecida'
          ? `vf ${entre({ min: finalMin!, max: lerNumero(v.finalMax) ?? finalMin! })}, conforme ${miolo(v.finalOrigem)}`
          : `vf igual à velocidade estimada a partir ${seguinte!.tipo === 'queda' ? 'da queda em desnível' : `da marca de ${seguinte!.tipo}`} subsequente`;
  return juntar(
    `A velocidade ${veic} no início da marca de ${v.tipo} foi estimada pela energia dissipada por atrito, segundo a expressão v = √[vf² + 2·g·${i ? '(μ + i)' : 'μ'}·d], em que d é o comprimento da marca, μ o coeficiente de atrito, ${i ? 'i a inclinação da pista, ' : ''}vf a velocidade ao final da marca e g a aceleração da gravidade (9,81 m/s²).`,
    `Adotaram-se d = ${medida(v.comprimento)} m${margem(v.margemComprimento)}; ${atrito(v)}; ${i ? `i = ${numero(i)}%; ` : ''}e ${vf}.`,
    minima
      ? `Obteve-se velocidade mínima de ${numero(kmh.min)} km/h, podendo a velocidade real ter sido superior.`
      : `Obteve-se velocidade ${entre(kmh)}.`,
    comp,
  );
}

/** Razões pelas quais não há estimativa para o veículo; vazio se ainda há dado a completar. */
export function razoesSemEstimativa(c: Caso, v: Veiculo): string[] {
  const razoes: string[] = [];
  for (const x of c.vestigios) {
    if (x.veiculoId !== v.id && x.veiculoId !== SEM_ATRIBUICAO) continue;
    const e = estimar(c, x);
    if (e.estado === 'nao_se_aplica') continue;
    if (e.estado !== 'impossivel') return [];
    razoes.push(e.motivo);
  }
  const ausentes = marcasAusentes(c);
  if (ausentes.length) {
    if (!c.buscaMarcas) return [];
    if (c.buscaMarcas === 'prejudicada')
      razoes.push(`a busca por marcas no local ficou prejudicada${miolo(c.buscaMotivo) ? ` (${minusculaSeArtigo(miolo(c.buscaMotivo))})` : ''}`);
    else razoes.push(`não foram constatadas marcas ${lista(ausentes, 'ou')} que servissem de base ao cálculo`);
  }
  return [...new Set(razoes)];
}

function velocidade(c: Caso): string[] {
  const estimativas = estimativasDoLaudo(c).sort(
    (a, b) => cadeia(c, a.vestigio).length - cadeia(c, b.vestigio).length,
  );
  const p = estimativas.map((e) => memorial(c, e));
  if (estimativas.some((e) => e.estimativa.estado === 'calculada'))
    p.push(
      `Os resultados, obtidos em m/s e convertidos para km/h, correspondem às combinações extremas dos valores adotados, com o limite inferior arredondado para baixo e o superior para cima. Os cálculos foram realizados com o programa RodoCalque, versão ${VERSAO}.`,
    );
  if (c.justificarVelocidade) {
    const grupos = new Map<string, Veiculo[]>();
    for (const v of c.veiculos) {
      if (v.tipo === 'bicicleta' || estimativas.some((e) => e.veiculo.id === v.id)) continue;
      const r = razoesSemEstimativa(c, v);
      if (r.length) grupos.set(r.join('; '), [...(grupos.get(r.join('; ')) ?? []), v]);
    }
    for (const [razao, veics] of grupos)
      p.push(
        `Não foi possível estimar a velocidade ${lista(veics.map((v) => referencia(c, v, 'do')))}, uma vez que ${razao}.`,
      );
  }
  return p;
}

/* ---------- 7 ---------- */

const topicoVelocidade = (c: Caso): string => `4.${c.vitimas.length ? 6 : 5}`;

export function respostaAutomatica(c: Caso, n: NumeroQuesito): string {
  const l = c.local;
  switch (n) {
    case '1':
      return 'Sim.';
    case '2':
      return frase(c.natureza) || lacuna('natureza do acidente');
    case '3':
      return 'Conforme descrito no tópico 5 deste laudo.';
    case '4':
      return l.conservacao ? { bom: 'Bom.', regular: 'Regular.', ruim: 'Ruim.' }[l.conservacao] : lacuna('estado de conservação');
    case '5':
      return l.iluminacao ? (l.iluminacao === 'sim' ? 'Sim.' : 'Não.') : lacuna('iluminação pública');
    case '6': {
      if (!l.sinalHorizontal || !l.sinalVertical) return lacuna('sinalização');
      if (l.sinalHorizontal === 'nao' && l.sinalVertical === 'nao') return 'Não.';
      const tem = [
        l.sinalHorizontal === 'sim' && `horizontal${miolo(l.sinalHorizontalQual) ? ` (${minuscula(miolo(l.sinalHorizontalQual))})` : ''}`,
        l.sinalVertical === 'sim' && `vertical${miolo(l.sinalVerticalQual) ? ` (${minuscula(miolo(l.sinalVerticalQual))})` : ''}`,
      ].filter(Boolean) as string[];
      return `Sim. Sinalização ${lista(tem)}.`;
    }
    case '7': {
      const tem = MARCAS.filter((m) => c.vestigios.some((v) => v.tipo === m)).map((m) => `de ${m}`);
      if (tem.length) return `Sim, ${lista(tem)}, conforme o tópico 4.3 deste laudo.`;
      if (c.buscaMarcas === 'feita') return 'Não foram constatados.';
      if (c.buscaMarcas === 'prejudicada')
        return `Prejudicado, conforme o tópico 4.3 deste laudo.`;
      return lacuna('resultado da busca por marcas');
    }
    case '8': {
      if (c.causa.tipo === 'indeterminada') return 'Prejudicado, conforme o tópico 5 deste laudo.';
      if (c.causa.tipo === 'fatores' && c.causa.fatores.length)
        return `Os vestígios indicam a concorrência de fatores relativos à via e ao ambiente: ${lista(c.causa.fatores)}. Os vestígios materiais examinados não permitem atribuir a causa determinante do evento à conduta de condutor específico.`;
      if (c.causa.tipo === 'outra' && c.causa.texto.trim()) return frase(c.causa.texto);
      return lacuna('causa');
    }
    case '9':
      return estimativasDoLaudo(c).length
        ? `Quanto à velocidade, vide o tópico ${topicoVelocidade(c)} deste laudo.`
        : 'Nada a acrescentar.';
  }
}

/* ---------- Rascunhos ---------- */

/** ", envolvendo ...", omitido quando a natureza já nomeia o único veículo. */
function envolvendo(c: Caso): string {
  const [unico, outro] = c.veiculos;
  if (!unico || (!outro && c.natureza.toLocaleLowerCase('pt-BR').includes(nomeDoTipo(unico)))) return '';
  return `, envolvendo ${lista(c.veiculos.map((v) => referencia(c, v)))}`;
}

export function rascunhoDiscussao(c: Caso): string {
  const estimativas = estimativasDoLaudo(c);
  const p = [
    miolo(c.natureza) &&
      `Os vestígios descritos no tópico 4 são compatíveis com ${minuscula(miolo(c.natureza))}${envolvendo(c)}.`,
    ...estimativas.map((e) =>
      e.estimativa.estado === 'tacografo'
        ? `O registro do cronotacógrafo ${referencia(c, e.veiculo, 'do')} indicava velocidade ${entre(e.estimativa.kmh)} (tópico 4.3).`
        : `A velocidade ${referencia(c, e.veiculo, 'do')} foi estimada, a partir ${e.vestigio.tipo === 'queda' ? 'da queda em desnível' : `da marca de ${e.vestigio.tipo}`}, em ${
            e.estimativa.minima ? `no mínimo ${numero(e.estimativa.kmh.min)} km/h` : `valor ${entre(e.estimativa.kmh)}`
          } (tópico ${topicoVelocidade(c)}).`,
    ),
    marcasAusentes(c).length === 3 && c.buscaMarcas === 'feita'
      ? 'Não foram constatadas marcas de frenagem, de derrapagem ou de arrastamento (tópico 4.3).'
      : '',
    c.causa.tipo === 'indeterminada'
      ? 'Os vestígios materiais examinados não permitem estabelecer a causa determinante do evento.'
      : c.causa.tipo === 'fatores' && c.causa.fatores.length
        ? `Os vestígios indicam a concorrência de fatores relativos à via e ao ambiente: ${lista(c.causa.fatores)}.`
        : '',
  ];
  return juntar(...p.map((x) => x || ''));
}

export function rascunhoConclusao(c: Caso): string {
  if (!miolo(c.natureza)) return '';
  const nomes = c.vitimas.map((v) => miolo(v.nome)).filter(Boolean);
  const morte = c.exame.vitimaFatal === 'sim' && nomes.length === 1 ? `, evento do qual resultou a morte de ${nomes[0]}` : '';
  return juntar(
    `Diante do exposto, com base nos exames realizados e nos vestígios materiais observados no local, o Perito conclui que houve ${minuscula(miolo(c.natureza))}${envolvendo(c)}${morte}, nas circunstâncias analisadas e descritas no corpo deste laudo pericial.`,
    c.causa.tipo === 'indeterminada'
      ? 'Os vestígios disponíveis não permitiram estabelecer a causa determinante do evento.'
      : '',
  );
}

/* ---------- Fotografias ---------- */

const ORDEM_FOTOS: LugarFoto[] = [
  'historico', 'isolamento', 'local', 'vestigios', 'veiculos', 'vitimas', 'discussao',
];

/** Rótulo de cada foto ("Fotografia 01", "Fotografias 02 e 03"), na ordem em que saem no laudo. */
export function numerarFotos(c: Caso): { rotulos: Map<string, string>; total: number } {
  const rotulos = new Map<string, string>();
  let n = 0;
  for (const lugar of ORDEM_FOTOS)
    for (const f of c.fotos.filter((x) => x.lugar === lugar)) {
      n += 1;
      if (f.dupla) {
        rotulos.set(f.id, `Fotografias ${doisDigitos(n)} e ${doisDigitos(n + 1)}`);
        n += 1;
      } else rotulos.set(f.id, `Fotografia ${doisDigitos(n)}`);
    }
  return { rotulos, total: n };
}

/* ---------- Laudo ---------- */

export function montarLaudo(c: Caso, a: Ajustes): Bloco[] {
  const blocos: Bloco[] = [];
  const { rotulos } = numerarFotos(c);
  const por = (topico: Topico, tipo: Bloco['tipo'], texto: string) => blocos.push({ topico, tipo, texto });
  const secao = (topico: Topico, titulo: string, paragrafos: string[]) => {
    const [primeiro = '', ...resto] = paragrafos;
    por(topico, 'paragrafo', `${negrito(`${titulo}:`)} ${primeiro}`.trim());
    resto.forEach((t) => por(topico, 'paragrafo', t));
  };
  const fotos = (topico: Topico, lugar: LugarFoto) =>
    c.fotos
      .filter((f) => f.lugar === lugar)
      .forEach((f) => {
        por(topico, 'vazio', '');
        por(topico, 'legenda', `${negrito(`${rotulos.get(f.id)}:`)} ${frase(f.legenda) || lacuna('legenda')}`);
      });

  secao('historico', '3. HISTÓRICO', [historico(c)]);
  fotos('historico', 'historico');

  por('isolamento', 'titulo', negrito('4. EXAMES:'));
  secao('isolamento', '4.1 DO ISOLAMENTO E PRESERVAÇÃO DO LOCAL', [isolamento(c)]);
  fotos('isolamento', 'isolamento');
  secao('local', '4.2 DO LOCAL', [local(c)]);
  fotos('local', 'local');
  secao('vestigios', '4.3 DOS VESTÍGIOS', vestigios(c));
  fotos('vestigios', 'vestigios');

  const [unico] = c.veiculos;
  const tituloVeiculos =
    c.veiculos.length === 1 ? `D${genero(unico!) === 'f' ? 'A' : 'O'} ${nomeDoTipo(unico!).toLocaleUpperCase('pt-BR')}` : 'DOS VEÍCULOS';
  secao(
    'veiculos',
    `4.4 ${tituloVeiculos}`,
    c.veiculos.length === 0
      ? [lacuna('veículos envolvidos')]
      : c.veiculos.length === 1
        ? [veiculo(unico!)]
        : ['', ...c.veiculos.map((v) => `${negrito(`Veículo ${siglaVeiculo(c, v).slice(1)} (${siglaVeiculo(c, v)}):`)} ${veiculo(v)}`)],
  );
  fotos('veiculos', 'veiculos');

  if (c.vitimas.length)
    secao(
      'vitimas',
      c.vitimas.length === 1 ? '4.5 DA VÍTIMA' : '4.5 DAS VÍTIMAS',
      c.vitimas.map((v) => vitima(c, v)),
    );
  fotos('vitimas', 'vitimas');

  const vel = velocidade(c);
  if (vel.length) secao('velocidade', `${topicoVelocidade(c)} DA VELOCIDADE`, vel);

  const paragrafos = (t: string) => t.split(/\n+/).map(frase).filter(Boolean);
  const disc = paragrafos(c.discussao);
  secao('discussao', '5. DISCUSSÃO', disc.length ? disc : [lacuna('discussão')]);
  fotos('discussao', 'discussao');
  const conc = paragrafos(c.conclusao);
  secao('conclusao', '6. CONCLUSÃO', conc.length ? conc : [lacuna('conclusão')]);

  por('quesitos', 'titulo', negrito('7. RESPOSTAS AOS QUESITOS:'));
  for (const n of NUMEROS_QUESITOS)
    por('quesitos', 'quesito', `${negrito(`${n}º) ${QUESITOS[n]}`)} ${frase(c.quesitos[n]) || respostaAutomatica(c, n)}`);

  const folhas = lerNumero(c.folhas);
  const nFolhas =
    folhas && Number.isInteger(folhas) && folhas > 0 && folhas < 200 ? comExtenso(folhas, true) : lacuna('número de folhas');
  por(
    'fecho',
    'paragrafo',
    `Nada mais a acrescentar, lavrou-se o presente Laudo que vai assinado e rubricado pelo Perito abaixo mencionado, composto por ${nFolhas} folhas impressas apenas em seu anverso.`,
  );
  por('fecho', 'data', `${miolo(a.cidade) || lacuna('cidade')}, ${dataLonga(c.dataLaudo) || lacuna('data do laudo')}.`);
  por('fecho', 'vazio', '');
  por('fecho', 'linha', '_______________________________________');
  por('fecho', 'nome', miolo(a.nome) || lacuna('nome do Perito'));
  por('fecho', 'cadastro', `${negrito('Perito Criminal -')} Cadastro: ${miolo(a.cadastro) || lacuna('cadastro')}`);
  por('fecho', 'vazio', ''); // no fim do arquivo, o Word pode engolir a última linha
  return blocos;
}

/** Vestígios cujo cálculo está pronto, mas fica fora do laudo por falta de fonte do atrito. */
export const calculosSemFonte = (c: Caso): Vestigio[] =>
  c.vestigios.filter(
    (v) => estimar(c, v).estado === 'calculada' && cadeia(c, v).some((x) => exigeFonte(x) && !x.atritoFonte.trim()),
  );
