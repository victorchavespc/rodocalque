import type { ReactNode } from 'react';
import { novoTrecho, type Acidente, type Calculo, type Campos, type Coeficiente, type Tipo } from '../analise/acidente';
import { origensPossiveis, provaServe } from '../analise/avaliar';
import { Escolha, Numero, SIM_NAO, Selecao, Texto } from './campos';
import { DiagramaColisao, DiagramaCurva, DiagramaMarca, DiagramaProjecao, DiagramaSalto, DiagramaVideo } from './diagramas';

/** Campos de um cálculo (ou de um trecho) e como alterá-los. */
interface Alvo {
  c: Campos;
  por: (novos: Campos) => void;
}

function Medida({ a, k, rotulo, unidade, dica, semMargem }: { a: Alvo; k: string; rotulo: string; unidade: string; dica?: string; semMargem?: boolean }) {
  return (
    <Numero
      rotulo={rotulo} unidade={unidade} dica={dica} valor={a.c[k] ?? ''} mudar={(v) => a.por({ [k]: v })}
      margem={semMargem ? undefined : { valor: a.c[`${k}_m`] ?? '', mudar: (v) => a.por({ [`${k}_m`]: v }) }}
    />
  );
}

function Intervalo({ a, k, rotulo, unidade, dica }: { a: Alvo; k: string; rotulo: string; unidade: string; dica?: string }) {
  return (
    <div className="campo">
      <div className="par">
        <Numero rotulo={`${rotulo}, de`} unidade={unidade} valor={a.c[`${k}_min`] ?? ''} mudar={(v) => a.por({ [`${k}_min`]: v })} />
        <Numero rotulo="até" unidade={unidade} valor={a.c[`${k}_max`] ?? ''} mudar={(v) => a.por({ [`${k}_max`]: v })} />
      </div>
      {dica && <p className="dica">{dica}</p>}
    </div>
  );
}

const Grupo = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <fieldset>
    <legend>{titulo}</legend>
    {children}
  </fieldset>
);

export interface Coeficientes {
  lista: Coeficiente[];
  guardar: (c: Omit<Coeficiente, 'id'>) => void;
}

function Atrito({ a, coef, deQue, sugestao, semProva }: { a: Alvo; coef: Coeficientes; deQue: string; sugestao: string; semProva?: boolean }) {
  const { c, por } = a;
  const modo = c.mu_modo || 'valor';
  const salvo = coef.lista.some((x) => x.min === c.mu_min && x.max === (c.mu_max ?? '') && x.fonte === c.mu_fonte);
  return (
    <Grupo titulo="Atrito (μ)">
      <div className="opcoes">
        {([['valor', 'De livro ou tabela'], ['prova', 'Frenagem de prova'], ['forca', 'Puxar com balança']] as const).filter(([v]) => v !== 'prova' || !semProva || modo === v).map(([v, nome]) => (
          <button key={v} type="button" aria-pressed={modo === v} onClick={() => por({ mu_modo: v })}>{nome}</button>
        ))}
      </div>
      {modo === 'valor' && (
        <>
          {coef.lista.length > 0 && (
            <Selecao
              rotulo="Usar um dos meus" valor="" vazio="Escolha"
              opcoes={coef.lista.map((x) => [x.id, `${x.descricao}: ${x.min}${x.max ? ` a ${x.max}` : ''}`] as [string, string])}
              mudar={(id) => {
                const x = coef.lista.find((y) => y.id === id);
                if (x) por({ mu_min: x.min, mu_max: x.max, mu_fonte: x.fonte });
              }}
            />
          )}
          <Intervalo a={a} k="mu" rotulo="μ" unidade="" dica={deQue} />
          <Texto
            rotulo="Fonte" linhas={2} valor={c.mu_fonte ?? ''} mudar={(v) => por({ mu_fonte: v })} exemplo="Autor, título, edição, ano, página ou tabela"
            dica="O programa não sugere valores. Sem fonte à mão, meça no local."
          />
          {c.mu_min && (c.mu_fonte ?? '').trim() && !salvo && (
            <button
              type="button"
              onClick={() => {
                const descricao = prompt('Nome para este coeficiente:', sugestao);
                if (descricao?.trim()) coef.guardar({ descricao: descricao.trim(), min: c.mu_min!, max: c.mu_max ?? '', fonte: c.mu_fonte! });
              }}
            >
              Guardar para usar de novo
            </button>
          )}
        </>
      )}
      {modo === 'prova' && (
        <>
          <p className="dica">
            Com a pista isolada, um veículo semelhante freia travando as rodas no mesmo trecho e no mesmo sentido. A marca dá o
            atrito real daquele local, já com a rampa.
          </p>
          <Medida a={a} k="prova_v" rotulo="Velocidade no início da prova" unidade="km/h" />
          <Medida a={a} k="prova_d" rotulo="Marca deixada na prova" unidade="m" />
        </>
      )}
      {modo === 'forca' && (
        <>
          <p className="dica">
            Em piso plano, puxe na horizontal com uma balança de gancho, devagar e sem parar: a própria moto tombada, ou um pneu
            com peso em cima. Anote a leitura durante o movimento, não o pico da partida.
          </p>
          <Medida a={a} k="forca" rotulo="Força durante o arrasto" unidade="kgf" />
          <Medida a={a} k="peso" rotulo="Peso do que foi arrastado" unidade="kgf" />
        </>
      )}
    </Grupo>
  );
}

/** Velocidade digitada ou trazida de outro cálculo do mesmo acidente. */
function Velocidade({ a, k, rotulo, origens, dica }: { a: Alvo; k: string; rotulo: string; origens: { valor: string; nome: string }[]; dica?: string }) {
  const de = a.c[`${k}_de`] ?? '';
  return (
    <>
      {(origens.length > 0 || de) && (
        <Selecao
          rotulo={rotulo} valor={origens.some((o) => o.valor === de) ? de : ''} vazio="Digitar" mudar={(v) => a.por({ [`${k}_de`]: v })}
          opcoes={origens.map((o) => [o.valor, o.nome] as [string, string])}
        />
      )}
      {!de && <Intervalo a={a} k={k} rotulo={origens.length ? 'Valor' : rotulo} unidade="km/h" dica={dica} />}
    </>
  );
}

/* ---------- Um formulário por método ---------- */

const MOVIMENTOS = ['Frenagem', 'Tombado, arrastando', 'Fora da pista', 'Capotando'].map((x) => [x, x] as const);
const SUPERFICIES = ['asfalto seco', 'asfalto molhado', 'terra compactada seca', 'terra solta', 'cascalho', 'vegetação rasteira'];

export function Formulario({ ac, calc, mudar, coef }: { ac: Acidente; calc: Calculo; mudar: (f: (c: Calculo) => void) => void; coef: Coeficientes }) {
  const a: Alvo = { c: calc.campos, por: (n) => mudar((c) => { Object.assign(c.campos, n); }) };
  const c = calc.campos;
  const origens = origensPossiveis(ac, calc);
  const PNEU = 'De pneu na superfície do local. Se só parte das rodas travou, o atrito efetivo é menor.';

  const forms: Record<Tipo, () => ReactNode> = {
    trechos: () => (
      <>
        <DiagramaMarca />
        {calc.trechos.map((t, k) => {
          const at: Alvo = { c: t, por: (n) => mudar((x) => { Object.assign(x.trechos[k]!, n); }) };
          const varios = calc.trechos.length > 1;
          return (
            <section key={k} className={varios ? 'trecho' : 'trecho unico'}>
              {varios && (
                <div className="cartao-topo">
                  <h3>Trecho {k + 1}</h3>
                  <button type="button" onClick={() => mudar((x) => { x.trechos.splice(k, 1); })}>Remover</button>
                </div>
              )}
              <Selecao rotulo="O veículo ia" valor={t.movimento ?? ''} opcoes={MOVIMENTOS} mudar={(v) => at.por({ movimento: v })} />
              <Medida a={at} k="distancia" rotulo="Comprimento" unidade="m" />
              <Texto rotulo="Superfície" valor={t.superficie ?? ''} sugestoes={SUPERFICIES} mudar={(v) => at.por({ superficie: v })} />
              {t.mu_modo !== 'prova' && (
                <Medida a={at} k="inclinacao" rotulo="Inclinação" unidade="%" semMargem dica="Vazio se plana. Subida é positiva; descida, negativa: -4." />
              )}
              <Atrito
                a={at} coef={coef} semProva={!provaServe(t.movimento ?? '')} sugestao={[t.superficie, t.movimento?.toLocaleLowerCase('pt-BR')].filter(Boolean).join(', ')}
                deQue={t.movimento === 'Frenagem' ? PNEU : 'De veículo naquele movimento e superfície, não o de pneu freando.'}
              />
            </section>
          );
        })}
        <button type="button" onClick={() => mudar((x) => { x.trechos.push(novoTrecho()); })}>Adicionar trecho seguinte</button>
        <p className="dica">Use trechos quando a superfície ou o movimento muda: 12 m freando no asfalto e depois 8 m na terra.</p>
        <Grupo titulo="No fim">
          <Escolha
            rotulo="O veículo" valor={(c.fim ?? '') as 'parou' | 'desconhecida' | 'conhecida' | ''} mudar={(v) => a.por({ fim: v })}
            opcoes={[['parou', 'Parou ali'], ['desconhecida', 'Seguiu ou bateu'], ['conhecida', 'Tinha velocidade conhecida']]}
            dica={c.fim === 'desconhecida' ? 'O resultado será só a velocidade mínima.' : ''}
          />
          {c.fim === 'conhecida' && <Velocidade a={a} k="final" rotulo="Velocidade no fim" origens={origens} />}
        </Grupo>
      </>
    ),
    curva: () => (
      <>
        <DiagramaCurva />
        <Escolha
          rotulo="A marca tem estrias oblíquas?" valor={(c.estrias ?? '') as 'sim' | 'nao' | ''} opcoes={SIM_NAO} mudar={(v) => a.por({ estrias: v })}
          dica="São riscos inclinados dentro da marca, sinal de pneu girando e escorregando de lado."
        />
        <Medida a={a} k="corda" rotulo="Corda" unidade="m" dica="No início da marca, sobre a do pneu externo." />
        <Medida a={a} k="flecha" rotulo="Flecha no meio da corda" unidade="m" dica="Meça mais de uma vez: costuma ser a medida que mais pesa." />
        <Medida a={a} k="superelevacao" rotulo="Superelevação" unidade="%" semMargem dica="Vazio se plana. Positiva se a pista inclina para dentro da curva." />
        <Medida a={a} k="bitola" rotulo="Bitola do veículo" unidade="m" semMargem dica="Opcional. Leva o raio da marca ao centro do veículo." />
        <Atrito a={a} coef={coef} deQue={PNEU} sugestao="derrapagem em curva" />
      </>
    ),
    salto: () => (
      <>
        <DiagramaSalto />
        <Medida a={a} k="distancia" rotulo="Distância horizontal até o primeiro contato" unidade="m" dica="O primeiro sulco ou impacto no terreno, não onde o veículo parou." />
        <Medida a={a} k="desnivel" rotulo="Desnível até esse ponto" unidade="m" />
        <Medida a={a} k="inclinacao" rotulo="Inclinação na saída" unidade="%" semMargem dica="Vazio se plana. Positiva se sobe em direção à borda." />
      </>
    ),
    projecao: () => (
      <>
        <DiagramaProjecao />
        <Medida a={a} k="distancia" rotulo="Do ponto de impacto ao repouso" unidade="m" dica="Distância total: voo mais arrasto." />
        <Medida a={a} k="altura" rotulo="Altura de lançamento" unidade="m" dica="Opcional. Altura do centro do corpo no impacto. Vazio conta como zero, o que dá velocidade um pouco maior." />
        <Atrito a={a} coef={coef} semProva deQue="De corpo ou roupa arrastando na superfície, não o de pneu." sugestao="corpo arrastando" />
      </>
    ),
    colisao: () => (
      <>
        <Texto rotulo="Outro veículo (V2)" valor={c.quem2 ?? ''} mudar={(v) => a.por({ quem2: v })} exemplo="Motocicleta" />
        <DiagramaColisao c={c} v1={calc.quem || 'primeiro veículo'} v2={c.quem2 || 'segundo veículo'} />
        <p className="dica">V1 vai sempre para cima no desenho. Os ângulos são contados da direção de V1: para a direita, positivos; para a esquerda, negativos.</p>
        <Grupo titulo="Antes da batida">
          <div className="opcoes">
            <span className="rotulo">V2 vinha</span>
            {([['-90', 'Da direita'], ['90', 'Da esquerda'], ['180', 'De frente'], ['0', 'No mesmo sentido']] as const).map(([v, nome]) => (
              <button key={v} type="button" aria-pressed={c.entrada2 === v} onClick={() => a.por({ entrada2: v })}>{nome}</button>
            ))}
          </div>
          <Medida a={a} k="entrada2" rotulo="Direção em que V2 ia" unidade="°" />
          <Escolha
            rotulo="Velocidade de V2 antes" valor={(c.v2_modo || 'calcular') as 'calcular' | 'conhecida'} mudar={(v) => a.por({ v2_modo: v })}
            opcoes={[['calcular', 'Calcular'], ['conhecida', 'Já conheço']]}
            dica="Em batida de frente ou no mesmo sentido, é preciso conhecer uma das duas: tacógrafo, vídeo ou zero se estava parado."
          />
          {c.v2_modo === 'conhecida' && <Velocidade a={a} k="antes2" rotulo="Velocidade de V2 antes" origens={origens} />}
        </Grupo>
        <Grupo titulo="Logo depois da batida">
          <Medida a={a} k="saida1" rotulo="Direção em que V1 saiu" unidade="°" />
          <Velocidade a={a} k="apos1" rotulo="Velocidade de V1 ao sair" origens={origens} dica="Pode vir de um cálculo de arrastamento: volte ao acidente e adicione." />
          <Medida a={a} k="saida2" rotulo="Direção em que V2 saiu" unidade="°" />
          <Velocidade a={a} k="apos2" rotulo="Velocidade de V2 ao sair" origens={origens} />
        </Grupo>
        <Grupo titulo="Massas, com ocupantes e carga">
          <Medida a={a} k="massa1" rotulo="V1" unidade="kg" />
          <Medida a={a} k="massa2" rotulo="V2" unidade="kg" />
        </Grupo>
      </>
    ),
    video: () => (
      <>
        <DiagramaVideo />
        <Medida a={a} k="distancia" rotulo="Distância entre os dois pontos" unidade="m" dica="Medida no local, na linha por onde o veículo passou. Quanto mais longe um do outro, melhor." />
        <Escolha
          rotulo="Tempo" valor={(c.modo || 'quadros') as 'quadros' | 'tempo'} mudar={(v) => a.por({ modo: v })}
          opcoes={[['quadros', 'Contar quadros'], ['tempo', 'Já tenho em segundos']]}
        />
        {c.modo === 'tempo' ? (
          <Medida a={a} k="tempo" rotulo="Tempo entre os dois pontos" unidade="s" />
        ) : (
          <>
            <Medida a={a} k="quadros" rotulo="Quadros entre os dois pontos" unidade="quadros" dica="Conte quantas vezes a imagem avança de um ponto ao outro." />
            <Medida a={a} k="fps" rotulo="Taxa do vídeo" unidade="por segundo" dica="A taxa real do arquivo. Câmera de segurança costuma variar: confira pelo relógio da imagem num trecho longo." />
          </>
        )}
      </>
    ),
    pista: () => (
      <>
        <Escolha
          rotulo="Raio da curva" valor={(c.modo || 'corda') as 'corda' | 'raio'} mudar={(v) => a.por({ modo: v })}
          opcoes={[['corda', 'Medir com trena'], ['raio', 'Já tenho o raio']]}
        />
        {c.modo === 'raio' ? (
          <Medida a={a} k="raio" rotulo="Raio" unidade="m" />
        ) : (
          <>
            <DiagramaCurva pista />
            <Medida a={a} k="corda" rotulo="Corda" unidade="m" dica="Entre dois pontos da borda ou da faixa, no trecho onde o veículo saiu." />
            <Medida a={a} k="flecha" rotulo="Flecha no meio da corda" unidade="m" />
          </>
        )}
        <Medida a={a} k="superelevacao" rotulo="Superelevação" unidade="%" semMargem dica="Vazio se plana. Positiva se a pista inclina para dentro da curva." />
        <Atrito a={a} coef={coef} deQue={PNEU} sugestao="curva" />
        <Grupo titulo="Tombamento, para veículo alto">
          <p className="dica">Opcional. Caminhão carregado pode tombar antes de escorregar.</p>
          <Medida a={a} k="bitola" rotulo="Bitola" unidade="m" />
          <Medida a={a} k="altura" rotulo="Altura do centro de massa" unidade="m" />
        </Grupo>
      </>
    ),
    evitar: () => (
      <>
        <Velocidade
          a={a} k="v" rotulo="Velocidade do veículo" origens={origens}
          dica="Pode ficar vazia se a distância foi medida: a resposta sai só para a velocidade regulamentada, informada na página do acidente."
        />
        <Escolha
          rotulo="Onde o veículo estava quando o perigo apareceu?" valor={(c.modo || 'medida') as 'medida' | 'travessia'} mudar={(v) => a.por({ modo: v })}
          opcoes={[['medida', 'Medi a distância'], ['travessia', 'Calcular pela travessia']]}
        />
        {c.modo === 'travessia' ? (
          <>
            <p className="dica">Enquanto a pessoa ou o outro veículo entrava na pista, o veículo se aproximava. Isso dá a distância retroagida (DR).</p>
            <Medida a={a} k="caminhada" rotulo="Quanto a pessoa andou até o impacto" unidade="m" />
            <Intervalo a={a} k="passo" rotulo="Velocidade dela" unidade="m/s" />
          </>
        ) : (
          <Medida a={a} k="distancia" rotulo="Distância até o ponto de impacto" unidade="m" dica="De onde o condutor já podia ver o perigo: saída de curva, fim da vegetação, alcance do farol." />
        )}
        <Intervalo a={a} k="reacao" rotulo="Tempo de reação" unidade="s" dica="Do estímulo à ação: percepção, identificação, decisão e reação." />
        {c.mu_modo !== 'prova' && (
          <Medida a={a} k="inclinacao" rotulo="Inclinação" unidade="%" semMargem dica="Vazio se plana. Subida é positiva; descida, negativa: -4." />
        )}
        <Atrito a={a} coef={coef} deQue={PNEU} sugestao="frenagem" />
      </>
    ),
  };
  return <div className="formulario">{forms[calc.tipo]()}</div>;
}
