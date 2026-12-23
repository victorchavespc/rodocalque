/** Acidente fictício que mostra os cálculos encadeados. Os valores não vêm de caso nem de tabela. */
import { novoAcidente, novoCalculo, type Acidente, type Campos, type Tipo } from './acidente';

const FONTE = 'valor inventado para o exemplo';

export function acidenteDeExemplo(): Acidente {
  const criar = (tipo: Tipo, quem: string, campos: Campos, trechos?: Campos[]) => {
    const c = novoCalculo(tipo, quem);
    return { ...c, campos: { ...c.campos, ...campos }, ...(trechos && { trechos }) };
  };
  const mu = (mu_min: string, mu_max: string) => ({ mu_min, mu_max, mu_fonte: FONTE });

  const moto = criar('trechos', 'Motocicleta', { fim: 'parou' }, [
    { movimento: 'Tombado, arrastando', superficie: 'asfalto seco', distancia: '14', distancia_m: '0,1', ...mu('0,40', '0,55') },
  ]);
  const carro = criar('trechos', 'Automóvel', { fim: 'parou' }, [
    { movimento: 'Frenagem', superficie: 'asfalto seco', distancia: '9', distancia_m: '0,1', ...mu('0,65', '0,75') },
  ]);
  const colisao = criar('colisao', 'Automóvel', {
    quem2: 'Motocicleta', massa1: '1150', massa1_m: '50', massa2: '210', massa2_m: '20',
    entrada2: '90', saida1: '12', saida2: '25', apos1_de: `${carro.id}:v`, apos2_de: `${moto.id}:v`,
  });
  const evitar = criar('evitar', 'Automóvel', {
    v_de: `${colisao.id}:v1`, modo: 'medida', distancia: '30', distancia_m: '2', reacao_min: '1,0', reacao_max: '1,5', ...mu('0,65', '0,75'),
  });
  return { ...novoAcidente([moto, carro, colisao, evitar]), titulo: 'Exemplo (dados fictícios)', limite: '40' };
}
