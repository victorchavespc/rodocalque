/** Casos fictícios, usados só nos testes. */
import { novaFoto, novaVitima, novoCaso, novoVeiculo, novoVestigio, type Caso, type Vestigio } from '../caso/caso';

export const AJUSTES = { nome: 'Fulano de Tal', cadastro: '00.000000-0', cidade: 'Itaberaba' };

/** Motocicleta sozinha, estrada de terra, à noite, sem marcas. */
export function casoSemMarcas(): Caso {
  const c = novoCaso();
  const moto = {
    ...novoVeiculo('motocicleta'), marcaModelo: 'MARCA', cor: 'Prata', placa: 'aaa0a00',
    noLocal: 'sim' as const, repouso: 'tombada sobre o lado direito',
    avarias: 'observaram-se marcas de atrito na lateral direita',
  };
  return {
    ...c,
    numero: '2026 12 PC 000000-01',
    natureza: 'Queda do condutor ao solo e tombamento da motocicleta',
    exame: { data: '2026-05-14', hora: '01:40', vitimaFatal: 'sim' },
    historico: 'O Centro Integrado de Comunicações informou a ocorrência de acidente de trânsito',
    isolamento: {
      isolado: 'nao', preservado: 'nao', autoridade: 'nao', idoneidade: 'inidoneo',
      guarnicao: 'A guarnição da Polícia Militar acompanhou a equipe pericial durante os exames',
      alteracoes: 'o corpo da vítima encontrava-se recoberto por manta',
    },
    local: {
      ...c.local, tipoVia: 'estrada', situacao: 'na localidade de Modelo, zona rural', municipio: 'Exemplo/BA',
      coordenadas: '12.00000000S / 40.00000000W', pavimento: 'terra', pista: 'simples', mao: 'dupla',
      largura: '5,2', acostamento: 'nao', tracado: 'retilineo', perfil: 'plano', superficie: 'seca',
      conservacao: 'regular', margens: 'vegetação rasteira', sinalHorizontal: 'nao', sinalVertical: 'nao',
      iluminacao: 'nao', periodo: 'noite', tempo: 'tempo bom',
    },
    buscaMarcas: 'feita',
    ressalvaCirculacao: true,
    veiculos: [moto],
    vitimas: [{
      ...novaVitima(), nome: 'Sicrano de Tal', sexo: 'M', idade: '45', condicao: 'condutor', veiculoId: moto.id,
      identificacao: 'por documento de identidade', noLocal: 'sim', posicao: 'Em decúbito dorsal, fora da pista',
      distanciaBorda: '1,2', vestes: 'Calça jeans', lesoes: 'Escoriações nos braços', necropsia: '2026 12 PM 000000-01',
    }],
    fotos: [
      { ...novaFoto('veiculos'), legenda: 'Placa e carenagem', dupla: true },
      { ...novaFoto('historico'), legenda: 'Local, no momento de chegada da equipe pericial' },
      { ...novaFoto('vitimas'), legenda: 'Posição do corpo' },
    ],
    discussao: 'Não foi possível determinar o sentido de tráfego.',
    conclusao: 'Diante do exposto, o Perito conclui pela natureza indeterminada.',
    causa: { tipo: 'indeterminada', fatores: [], texto: '' },
    folhas: '5',
    dataLaudo: '2026-05-14',
  };
}

export const frenagem = (veiculoId: string, x: Partial<Vestigio> = {}): Vestigio => ({
  ...novoVestigio('frenagem'), veiculoId, comprimento: '8', margemComprimento: '0,1', superficie: 'asfalto seco',
  inclinacao: '0', fim: 'repouso', atritoMin: '0,70', atritoMax: '0,80', atritoFonte: 'Fonte de Exemplo (2024, p. 1)', ...x,
});

/** Caminhão com tacógrafo e motocicleta com arrasto, em rodovia. */
export function casoComMarcas(): Caso {
  const c = casoSemMarcas();
  const moto = c.veiculos[0]!;
  const caminhao = { ...novoVeiculo('caminhao'), marcaModelo: 'MODELO', cor: 'branca', placa: 'BBB0B00', noLocal: 'sim' as const, repouso: 'Sobre a pista', avarias: 'Farol direito fraturado' };
  return {
    ...c,
    natureza: 'Colisão transversal',
    local: { ...c.local, tipoVia: 'rodovia', denominacao: 'BR-000', pavimento: 'asfalto', limite: '80', limiteBase: 'placa R-19 existente no trecho' },
    veiculos: [caminhao, moto],
    vestigios: [
      { ...novoVestigio('tacografo'), veiculoId: caminhao.id, tacografo: 'legivel', tacografoMin: '60', tacografoMax: '80' },
      { ...frenagem(moto.id), tipo: 'arrastamento', comprimento: '7,9', fim: 'desconhecida', atritoMin: '0,35', atritoMax: '0,5' },
    ],
  };
}
