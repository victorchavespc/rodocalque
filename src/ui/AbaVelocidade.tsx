import { novoId, type Caso, type Coeficiente, type Vestigio } from '../caso/caso';
import { compararComLimite, estimar, exigeFonte, type Estimativa } from '../caso/estimativas';
import { SEM_ATRIBUICAO, veiculoDoVestigio, referencia } from '../caso/nomes';
import { rotuloVestigio } from '../caso/pendencias';
import { lerNumero, numero } from '../formato';
import { entre, metros } from '../laudo/texto';
import type { Mudar } from './App';
import { Marcar, Numero, Selecao, Texto } from './campos';

interface Props {
  caso: Caso;
  mudar: Mudar;
  coeficientes: Coeficiente[];
  mudarCoeficientes: (c: Coeficiente[]) => void;
}

export function AbaVelocidade({ caso, mudar, coeficientes, mudarCoeficientes }: Props) {
  const uteis = caso.vestigios.map((v, k) => [v, k] as const).filter(([v]) => v.tipo !== 'outro');
  return (
    <div className="estreito" id="secao-velocidade">
      {uteis.length === 0 && (
        <p className="vazio">
          Nenhum vestígio que permita estimar velocidade. Lance na aba Campo marcas de frenagem, derrapagem ou
          arrastamento, queda em desnível ou tacógrafo.
        </p>
      )}
      {uteis.map(([v, k]) => (
        <Calculo key={v.id} {...{ caso, v, k, mudar, coeficientes, mudarCoeficientes }} />
      ))}
      <Marcar
        rotulo="Explicar no laudo por que a velocidade de um veículo não pôde ser estimada"
        valor={caso.justificarVelocidade} mudar={(x) => mudar((c) => { c.justificarVelocidade = x; })}
      />
    </div>
  );
}

function Calculo({ caso, v, k, mudar, coeficientes, mudarCoeficientes }: Props & { v: Vestigio; k: number }) {
  const set = <K extends keyof Vestigio>(campo: K) => (x: Vestigio[K]) => mudar((c) => { c.vestigios[k]![campo] = x; });
  const e = estimar(caso, v);
  const veic = veiculoDoVestigio(caso, v);
  const comAtrito = exigeFonte(v) && e.estado !== 'impossivel';
  const salvo = coeficientes.some((c) => c.min === v.atritoMin && c.max === v.atritoMax && c.fonte === v.atritoFonte);
  const medidas = [
    veic ? referencia(caso, veic, 'do') : v.veiculoId === SEM_ATRIBUICAO ? 'sem veículo determinado' : '',
    (v.tipo === 'frenagem' || v.tipo === 'arrastamento') && metros(v.comprimento),
    v.tipo === 'derrapagem' && metros(v.corda) && `corda ${metros(v.corda)}`,
    v.tipo === 'derrapagem' && metros(v.flecha) && `flecha ${metros(v.flecha)}`,
    v.tipo === 'queda' && metros(v.distancia) && `distância ${metros(v.distancia)}`,
    v.tipo === 'queda' && metros(v.desnivel) && `desnível ${metros(v.desnivel)}`,
    v.superficie,
  ].filter(Boolean);
  return (
    <article className="cartao" id={`velocidade-${v.id}`}>
      <h2>{rotuloVestigio(caso, v)}</h2>
      {medidas.length > 0 && <p className="dica">{medidas.join(' · ')}</p>}
      <Resultado caso={caso} v={v} e={e} />

      {comAtrito && (
        <fieldset>
          <legend>Coeficiente de atrito (μ)</legend>
          {coeficientes.length > 0 && (
            <Selecao
              rotulo="Usar um dos meus" valor="" vazio="Escolha"
              opcoes={coeficientes.map((c) => [c.id, `${c.descricao}: ${c.min}${c.max ? ` a ${c.max}` : ''}`] as [string, string])}
              mudar={(id) => {
                const c = coeficientes.find((x) => x.id === id);
                if (c) mudar((d) => Object.assign(d.vestigios[k]!, { atritoMin: c.min, atritoMax: c.max, atritoFonte: c.fonte }));
              }}
            />
          )}
          <div className="par">
            <Numero rotulo="Mínimo" unidade="μ" valor={v.atritoMin} mudar={set('atritoMin')} />
            <Numero rotulo="Máximo" unidade="μ" valor={v.atritoMax} mudar={set('atritoMax')} />
          </div>
          <Texto
            rotulo="Fonte" linhas={2} valor={v.atritoFonte} mudar={set('atritoFonte')} exemplo="Autor, título, edição, ano, página ou tabela"
            dica={
              v.tipo === 'arrastamento'
                ? 'Use valor de veículo tombado arrastando na superfície, não o de pneu.'
                : 'Escolha pela superfície e pelo veículo. Se só parte das rodas travou, como é comum em motocicleta, o atrito efetivo é menor.'
            }
          />
          {v.atritoMin && v.atritoFonte.trim() && !salvo && (
            <button
              type="button"
              onClick={() => {
                const descricao = prompt('Nome para este coeficiente:', [v.superficie, v.tipo].filter(Boolean).join(', '));
                if (descricao?.trim())
                  mudarCoeficientes([...coeficientes, { id: novoId(), descricao: descricao.trim(), min: v.atritoMin, max: v.atritoMax, fonte: v.atritoFonte.trim() }]);
              }}
            >
              Salvar em meus coeficientes
            </button>
          )}
        </fieldset>
      )}

      {comAtrito && v.fim === 'conhecida' && v.tipo !== 'derrapagem' && (
        <fieldset>
          <legend>Velocidade ao final da marca</legend>
          <div className="par">
            <Numero rotulo="De" unidade="km/h" valor={v.finalMin} mudar={set('finalMin')} />
            <Numero rotulo="Até" unidade="km/h" valor={v.finalMax} mudar={set('finalMax')} />
          </div>
          <Texto rotulo="De onde vem" valor={v.finalOrigem} mudar={set('finalOrigem')} />
        </fieldset>
      )}
      {comAtrito && v.fim === 'vestigio' && v.tipo !== 'derrapagem' && (
        <Selecao
          rotulo="Vestígio seguinte do mesmo veículo" valor={v.finalVestigioId} vazio="Escolha" mudar={set('finalVestigioId')}
          opcoes={caso.vestigios
            .filter((x) => x.id !== v.id && x.veiculoId === v.veiculoId && x.tipo !== 'outro' && x.tipo !== 'tacografo')
            .map((x) => [x.id, rotuloVestigio(caso, x)] as [string, string])}
          dica="A velocidade no início dele vira a velocidade final desta marca."
        />
      )}
      {comAtrito && v.tipo === 'derrapagem' && (
        <Numero rotulo="Bitola do veículo" unidade="m" valor={v.bitola} mudar={set('bitola')} dica="Opcional. Corrige o raio da marca do pneu externo para o centro do veículo." />
      )}
    </article>
  );
}

function Resultado({ caso, v, e }: { caso: Caso; v: Vestigio; e: Estimativa }) {
  switch (e.estado) {
    case 'calculada':
    case 'tacografo': {
      const minima = e.estado === 'calculada' && e.minima;
      const limite = lerNumero(caso.local.limite);
      const comp = limite ? compararComLimite(e.kmh, minima, limite) : null;
      const semFonte = e.estado === 'calculada' && exigeFonte(v) && !v.atritoFonte.trim();
      return (
        <div className="resultado" role="status">
          <p className="valor">
            {minima ? <>no mínimo <b>{numero(e.kmh.min)}</b></> : e.kmh.min === e.kmh.max ? <b>{numero(e.kmh.min)}</b> : <><b>{numero(e.kmh.min)}</b> a <b>{numero(e.kmh.max)}</b></>} km/h
          </p>
          {minima && <p>Com esses dados, o mínimo fica {entre(e.kmh)}. O laudo usa o menor valor.</p>}
          {e.estado === 'calculada' && e.raio && <p>Raio da trajetória entre {numero(e.raio.min, 1, 1)} m e {numero(e.raio.max, 1, 1)} m.</p>}
          {comp && (
            <p>
              {comp === 'acima' ? `Acima do limite de ${numero(limite!)} km/h em toda a faixa.`
                : comp === 'dentro' ? `Não ultrapassa o limite de ${numero(limite!)} km/h.`
                  : `Não permite afirmar se passou do limite de ${numero(limite!)} km/h.`}
            </p>
          )}
          {semFonte && <p className="erro">Sem a fonte do atrito, este cálculo não entra no laudo.</p>}
          {e.estado === 'calculada' && e.alertas.map((a) => <p key={a} className="erro">{a}</p>)}
        </div>
      );
    }
    case 'incompleta':
      return <p className="resultado falta">Falta: {e.faltas.map((f) => f.texto).join('; ')}.</p>;
    case 'invalida':
      return <p className="resultado erro">{e.erro}</p>;
    case 'impossivel':
      return <p className="resultado">Sem cálculo: {e.motivo}.</p>;
    case 'nao_se_aplica':
      return null;
  }
}
