import type { Tipo } from '../analise/acidente';

/** Quando cada cálculo serve. */
export const QUANDO: Record<Tipo, string> = {
  trechos: 'Marca de pneu, veículo tombado que arrastou ou percurso fora da pista',
  curva: 'Marca curva com estrias oblíquas',
  salto: 'O veículo saiu da borda e voou até o primeiro contato com o solo',
  projecao: 'Pedestre, motociclista ou ocupante lançado até o ponto de repouso',
  colisao: 'Para onde cada um foi depois da batida, para achar a velocidade de antes',
  video: 'O veículo passa por dois pontos que dá para medir no local',
  evitar: 'Compara a distância que havia com a necessária para parar',
  pista: 'Saída de pista em curva, mesmo sem marca nenhuma',
};

/** Condições sem as quais a conta não representa o fato. */
export const SO_VALE_SE: Record<Tipo, string[]> = {
  trechos: ['As rodas estavam travadas, ou o veículo arrastava, ao longo de toda a marca.', 'O atrito é o daquela superfície e daquele movimento.'],
  curva: ['O pneu girava e escorregava de lado, sem frenagem forte.', 'Corda e flecha foram medidas no início da marca.'],
  salto: ['O veículo saiu voando, em vez de descer rolando pela encosta.', 'A distância é até o primeiro contato, não até o repouso.'],
  projecao: ['A pessoa não ficou presa ao veículo nem bateu em obstáculo no caminho.', 'O terreno é quase plano.'],
  colisao: ['Direções e velocidades são as do instante logo após a batida.', 'Nenhum dos dois bateu em outra coisa nesse instante.'],
  video: ['A distância foi medida na linha por onde o veículo passou.', 'O resultado é a média entre os pontos, não a velocidade no impacto.'],
  evitar: ['A velocidade usada é a de antes de frear, constante até o condutor reagir. A do momento da batida só serve se não houve frenagem antes.', 'A conta diz se havia distância para parar. Não diz se o condutor viu, nem aponta culpa.'],
  pista: ['É o que a curva suportava, não a velocidade do veículo.', 'Raio, atrito e superelevação são os do ponto em que o veículo saiu.'],
};
