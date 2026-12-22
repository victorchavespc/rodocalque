import { useState } from 'react';
import {
  novaVitima, novoVeiculo, novoVestigio, type Caso, type TipoVeiculo, type TipoVestigio, type Veiculo, type Vestigio,
  type Vitima,
} from '../caso/caso';
import { NOME_VESTIGIO, SEM_ATRIBUICAO, VEICULOS, nomeDoTipo, siglaVeiculo } from '../caso/nomes';
import { rotuloVestigio, type Pendencia, type Secao as NomeSecao } from '../caso/pendencias';
import { hoje, horaAgora } from '../formato';
import type { Mudar } from './App';
import { Escolha, Marcar, Numero, SIM_NAO, Selecao, Texto } from './campos';
import { DiagramaCurva, DiagramaMarca, DiagramaQueda } from './diagramas';
import { Secao } from './Secao';

interface Props {
  caso: Caso;
  mudar: Mudar;
  abertas: ReadonlySet<NomeSecao>;
  alternar: (s: NomeSecao) => void;
  faltas: Pendencia[];
}

export const opcoesVeiculos = (caso: Caso): [string, string][] =>
  caso.veiculos.map((v) => [v.id, `${siglaVeiculo(caso, v)}: ${nomeDoTipo(v)}${v.placa ? ` ${v.placa}` : ''}`]);

export function AbaCampo({ caso, mudar, abertas, alternar, faltas }: Props) {
  const s = { abertas, alternar, faltas };
  const { exame: e, isolamento: i, local: l } = caso;
  const local = <K extends keyof Caso['local']>(k: K) => (v: Caso['local'][K]) => mudar((c) => { c.local[k] = v; });
  const isol = <K extends keyof Caso['isolamento']>(k: K) => (v: Caso['isolamento'][K]) => mudar((c) => { c.isolamento[k] = v; });

  return (
    <div className="estreito">
      <Secao nome="exame" titulo="Exame" {...s}>
        <div className="par">
          <Texto rotulo="Data" tipo="date" valor={e.data} mudar={(v) => mudar((c) => { c.exame.data = v; })} />
          <Texto rotulo="Hora" tipo="time" valor={e.hora} mudar={(v) => mudar((c) => { c.exame.hora = v; })} />
        </div>
        {(!e.data || !e.hora) && (
          <button type="button" onClick={() => mudar((c) => { c.exame.data ||= hoje(); c.exame.hora ||= horaAgora(); })}>
            Usar data e hora de agora
          </button>
        )}
        <Escolha rotulo="Vítima fatal" valor={e.vitimaFatal} opcoes={SIM_NAO} mudar={(v) => mudar((c) => { c.exame.vitimaFatal = v; })} />
      </Secao>

      <Secao nome="isolamento" titulo="Isolamento e preservação" {...s}>
        <Escolha rotulo="O local estava isolado?" valor={i.isolado} opcoes={SIM_NAO} mudar={isol('isolado')} />
        <Escolha rotulo="Estava preservado?" valor={i.preservado} opcoes={SIM_NAO} mudar={isol('preservado')} />
        <Escolha rotulo="Autoridade policial presente?" valor={i.autoridade} opcoes={SIM_NAO} mudar={isol('autoridade')} />
        <Texto
          rotulo="Guarnição no local" linhas={2} valor={i.guarnicao} mudar={isol('guarnicao')}
          exemplo="A guarnição da Polícia Militar, composta por..., acompanhou a equipe pericial"
          dica="Se não havia ninguém, escreva isso."
        />
        <Texto
          rotulo="Alterações antes da chegada" linhas={3} valor={i.alteracoes} mudar={isol('alteracoes')}
          exemplo="O corpo encontrava-se recoberto, e o veículo havia sido deslocado..."
        />
        <Escolha
          rotulo="Local considerado" valor={i.idoneidade} mudar={isol('idoneidade')}
          opcoes={[['idoneo', 'Idôneo'], ['inidoneo', 'Inidôneo']]} dica="Opcional. Sem escolha, o laudo não menciona."
        />
      </Secao>

      <Secao nome="local" titulo="Local" {...s}>
        <Escolha rotulo="Tipo de via" valor={l.tipoVia} mudar={local('tipoVia')} opcoes={[['rodovia', 'Rodovia'], ['estrada', 'Estrada vicinal'], ['urbana', 'Via urbana']]} />
        <Texto rotulo="Nome ou número da via" valor={l.denominacao} mudar={local('denominacao')} exemplo="BA-052" />
        <Texto rotulo="Localidade ou referência" valor={l.situacao} mudar={local('situacao')} exemplo="na localidade de..., zona rural" />
        <Texto rotulo="Município" valor={l.municipio} mudar={local('municipio')} exemplo="Itaberaba/BA" />
        <Coordenadas valor={l.coordenadas} mudar={local('coordenadas')} />
        <Selecao
          rotulo="Pavimento" valor={l.pavimento} mudar={local('pavimento')} vazio="Escolha"
          opcoes={[['asfalto', 'Asfalto'], ['terra', 'Terra (leito natural)'], ['cascalho', 'Cascalho'], ['paralelepipedo', 'Paralelepípedo'], ['concreto', 'Concreto']]}
        />
        <Escolha rotulo="Pista" valor={l.pista} mudar={local('pista')} opcoes={[['simples', 'Simples'], ['dupla', 'Dupla']]} />
        <Escolha rotulo="Mão de direção" valor={l.mao} mudar={local('mao')} opcoes={[['dupla', 'Mão dupla'], ['unica', 'Mão única']]} />
        <Numero rotulo="Largura da pista" unidade="m" valor={l.largura} mudar={local('largura')} />
        <Escolha rotulo="Acostamento" valor={l.acostamento} mudar={local('acostamento')} opcoes={[['nao', 'Não há'], ['pavimentado', 'Pavimentado'], ['terra', 'Não pavimentado']]} />
        <Escolha rotulo="Traçado" valor={l.tracado} mudar={local('tracado')} opcoes={[['retilineo', 'Reta'], ['curva', 'Curva']]} />
        <Escolha rotulo="Perfil" valor={l.perfil} mudar={local('perfil')} opcoes={[['plano', 'Plano'], ['aclive', 'Aclive'], ['declive', 'Declive']]} />
        {(l.perfil === 'aclive' || l.perfil === 'declive') && (
          <Texto rotulo={`${l.perfil === 'aclive' ? 'Aclive' : 'Declive'} em qual sentido`} valor={l.sentidoPerfil} mudar={local('sentidoPerfil')} exemplo="Itaberaba–Ipirá" />
        )}
        <Escolha rotulo="Superfície" valor={l.superficie} mudar={local('superficie')} opcoes={[['seca', 'Seca'], ['umida', 'Úmida'], ['molhada', 'Molhada']]} />
        <Escolha rotulo="Estado de conservação" valor={l.conservacao} mudar={local('conservacao')} opcoes={[['bom', 'Bom'], ['regular', 'Regular'], ['ruim', 'Ruim']]} />
        <Texto rotulo="Margens da via" valor={l.margens} mudar={local('margens')} exemplo="vegetação rasteira e arbustiva" />
        <Escolha rotulo="Sinalização horizontal" valor={l.sinalHorizontal} opcoes={SIM_NAO} mudar={local('sinalHorizontal')} />
        {l.sinalHorizontal === 'sim' && <Texto rotulo="Qual sinalização horizontal" valor={l.sinalHorizontalQual} mudar={local('sinalHorizontalQual')} exemplo="linha dupla contínua amarela e linhas de bordo" />}
        <Escolha rotulo="Sinalização vertical" valor={l.sinalVertical} opcoes={SIM_NAO} mudar={local('sinalVertical')} />
        {l.sinalVertical === 'sim' && <Texto rotulo="Qual sinalização vertical" valor={l.sinalVerticalQual} mudar={local('sinalVerticalQual')} exemplo="placa R-7 (proibido ultrapassar)" />}
        <Numero rotulo="Velocidade regulamentada" unidade="km/h" valor={l.limite} mudar={local('limite')} dica="Opcional. Serve para comparar com a velocidade estimada." />
        {l.limite && <Texto rotulo="De onde vem esse limite" valor={l.limiteBase} mudar={local('limiteBase')} exemplo="placa R-19 existente no trecho" />}
        <Escolha rotulo="Iluminação pública" valor={l.iluminacao} opcoes={SIM_NAO} mudar={local('iluminacao')} />
        <Escolha rotulo="Exame realizado" valor={l.periodo} mudar={local('periodo')} opcoes={[['dia', 'De dia'], ['noite', 'À noite']]} />
        <Texto rotulo="Tempo" valor={l.tempo} mudar={local('tempo')} sugestoes={['tempo bom', 'céu nublado, sem chuva', 'chuva leve', 'chuva forte', 'neblina']} />
        <Texto rotulo="Outras observações do local" linhas={2} valor={l.observacoes} mudar={local('observacoes')} />
      </Secao>

      <Secao nome="veiculos" titulo="Veículos" {...s}>
        {caso.veiculos.map((v, k) => <CartaoVeiculo key={v.id} caso={caso} v={v} k={k} mudar={mudar} />)}
        <div className="opcoes adicionar">
          <span className="rotulo">Adicionar</span>
          {(Object.keys(VEICULOS) as TipoVeiculo[]).map((t) => (
            <button key={t} type="button" onClick={() => mudar((c) => { c.veiculos.push(novoVeiculo(t)); })}>
              {t === 'outro' ? 'Outro' : VEICULOS[t].nome.replace(/^./, (x) => x.toUpperCase())}
            </button>
          ))}
        </div>
      </Secao>

      <Secao nome="vestigios" titulo="Vestígios" {...s}>
        {caso.vestigios.map((v, k) => <CartaoVestigio key={v.id} caso={caso} v={v} k={k} mudar={mudar} />)}
        <div className="opcoes adicionar">
          <span className="rotulo">Adicionar</span>
          {(Object.keys(NOME_VESTIGIO) as TipoVestigio[]).map((t) => (
            <button
              key={t} type="button"
              onClick={() => mudar((c) => {
                const novo = novoVestigio(t);
                if (c.veiculos.length === 1 && t !== 'outro') novo.veiculoId = c.veiculos[0]!.id;
                c.vestigios.push(novo);
              })}
            >
              {NOME_VESTIGIO[t]}
            </button>
          ))}
        </div>
        <Escolha
          rotulo="Busca pelas marcas que não estão na lista acima" valor={caso.buscaMarcas}
          opcoes={[['feita', 'Procurei e não há'], ['prejudicada', 'Busca prejudicada']]}
          mudar={(v) => mudar((c) => { c.buscaMarcas = v; })}
          dica="Vale para frenagem, derrapagem e arrastamento. Responde ao quesito 7."
        />
        {caso.buscaMarcas === 'prejudicada' && (
          <Texto rotulo="Motivo" valor={caso.buscaMotivo} mudar={(v) => mudar((c) => { c.buscaMotivo = v; })} exemplo="chuva forte após o evento" />
        )}
        {caso.buscaMarcas === 'feita' && (
          <Marcar
            rotulo="Ressalvar que a circulação antes da chegada da equipe pode ter suprimido vestígios"
            valor={caso.ressalvaCirculacao} mudar={(v) => mudar((c) => { c.ressalvaCirculacao = v; })}
          />
        )}
      </Secao>

      <Secao nome="vitimas" titulo="Vítimas" {...s}>
        {caso.vitimas.map((v, k) => <CartaoVitima key={v.id} caso={caso} v={v} k={k} mudar={mudar} />)}
        <button
          type="button"
          onClick={() => mudar((c) => {
            const nova = novaVitima();
            if (c.veiculos.length === 1) nova.veiculoId = c.veiculos[0]!.id;
            c.vitimas.push(nova);
          })}
        >
          Adicionar vítima
        </button>
      </Secao>
    </div>
  );
}

function Coordenadas({ valor, mudar }: { valor: string; mudar: (v: string) => void }) {
  const [msg, setMsg] = useState('');
  const buscar = () => {
    setMsg('Procurando o sinal do GPS...');
    navigator.geolocation.getCurrentPosition(
      ({ coords: { latitude: lat, longitude: lon, accuracy } }) => {
        mudar(`${Math.abs(lat).toFixed(6)}${lat < 0 ? 'S' : 'N'} / ${Math.abs(lon).toFixed(6)}${lon < 0 ? 'W' : 'E'}`);
        setMsg(`Precisão informada pelo aparelho: ${Math.round(accuracy)} m.`);
      },
      () => setMsg('O aparelho não liberou a localização. Digite as coordenadas da foto carimbada.'),
      { enableHighAccuracy: true, timeout: 20_000 },
    );
  };
  return (
    <Texto
      rotulo="Coordenadas" valor={valor} mudar={mudar} exemplo="12.000000S / 40.000000W" dica={msg}
      acao={'geolocation' in navigator && <button type="button" onClick={buscar}>GPS</button>}
    />
  );
}

function Cartao({
  id, titulo, remover, children,
}: { id: string; titulo: string; remover: () => void; children: React.ReactNode }) {
  return (
    <article className="cartao" id={id}>
      <div className="cartao-topo">
        <h3>{titulo}</h3>
        <button type="button" onClick={() => { if (confirm(`Remover "${titulo}" deste caso?`)) remover(); }}>Remover</button>
      </div>
      {children}
    </article>
  );
}

function CartaoVeiculo({ caso, v, k, mudar }: { caso: Caso; v: Veiculo; k: number; mudar: Mudar }) {
  const set = <K extends keyof Veiculo>(campo: K) => (x: Veiculo[K]) => mudar((c) => { c.veiculos[k]![campo] = x; });
  const nome = nomeDoTipo(v);
  return (
    <Cartao
      id={`veiculos-${v.id}`} titulo={`${siglaVeiculo(caso, v)}: ${nome}`}
      remover={() => mudar((c) => {
        c.veiculos.splice(k, 1);
        for (const x of [...c.vestigios, ...c.vitimas]) if (x.veiculoId === v.id) x.veiculoId = '';
      })}
    >
      {v.tipo === 'outro' && <Texto rotulo="Que veículo" valor={v.tipoOutro} mudar={set('tipoOutro')} exemplo="trator" />}
      <Escolha rotulo="Estava no local?" valor={v.noLocal} opcoes={SIM_NAO} mudar={set('noLocal')} />
      {v.noLocal === 'nao' && <Texto rotulo="Por que não estava" valor={v.motivoAusencia} mudar={set('motivoAusencia')} exemplo="tendo sido removido antes da chegada da equipe pericial" />}
      <div className="par">
        <Texto rotulo="Marca e modelo" valor={v.marcaModelo} mudar={set('marcaModelo')} exemplo="MARCA/MODELO" />
        <Texto rotulo="Cor" valor={v.cor} mudar={set('cor')} />
      </div>
      {!v.semPlaca && <Texto rotulo="Placa" valor={v.placa} mudar={(x) => set('placa')(x.toUpperCase())} />}
      <Marcar rotulo="Sem placa" valor={v.semPlaca} mudar={set('semPlaca')} />
      {v.noLocal !== 'nao' && (
        <>
          <Texto rotulo="Posição de repouso: encontrava-se..." linhas={2} valor={v.repouso} mudar={set('repouso')} exemplo="tombada sobre o lado direito, na margem da via" />
          <Texto rotulo="Avarias" linhas={3} valor={v.avarias} mudar={set('avarias')} exemplo="Observou-se fratura do farol e deformação do garfo dianteiro" />
          <Texto rotulo="Freios, pneus, luzes" linhas={2} valor={v.sistemas} mudar={set('sistemas')} exemplo="Os pneus apresentavam sulcos em bom estado" />
        </>
      )}
    </Cartao>
  );
}

function CartaoVestigio({ caso, v, k, mudar }: { caso: Caso; v: Vestigio; k: number; mudar: Mudar }) {
  const set = <K extends keyof Vestigio>(campo: K) => (x: Vestigio[K]) => mudar((c) => { c.vestigios[k]![campo] = x; });
  const num = (campo: 'comprimento' | 'corda' | 'flecha' | 'distancia' | 'desnivel', m: 'margemComprimento' | 'margemCorda' | 'margemFlecha' | 'margemDistancia' | 'margemDesnivel') => ({
    valor: v[campo], mudar: set(campo), unidade: 'm', margem: { valor: v[m], mudar: set(m) },
  });
  const linear = v.tipo === 'frenagem' || v.tipo === 'arrastamento';
  return (
    <Cartao
      id={`vestigios-${v.id}`} titulo={rotuloVestigio(caso, v)}
      remover={() => mudar((c) => {
        c.vestigios.splice(k, 1);
        for (const x of c.vestigios) if (x.finalVestigioId === v.id) x.finalVestigioId = '';
      })}
    >
      {v.tipo !== 'outro' && (
        <Selecao
          rotulo="Pertence a" valor={v.veiculoId} vazio={caso.veiculos.length ? 'Escolha' : 'Cadastre antes o veículo'} mudar={set('veiculoId')}
          opcoes={[...opcoesVeiculos(caso), [SEM_ATRIBUICAO, 'Não dá para atribuir a nenhum deles']]}
        />
      )}
      {linear && (
        <>
          <DiagramaMarca arrasto={v.tipo === 'arrastamento'} />
          <Numero rotulo="Comprimento da marca" {...num('comprimento', 'margemComprimento')} dica="Se as rodas deixaram marcas de tamanhos diferentes, anote cada uma na descrição." />
          <Texto rotulo="Superfície sob a marca" valor={v.superficie} mudar={set('superficie')} sugestoes={['asfalto seco', 'asfalto molhado', 'terra compactada seca', 'terra solta', 'cascalho', 'vegetação rasteira']} />
          <Numero rotulo="Inclinação da pista" unidade="%" valor={v.inclinacao} mudar={set('inclinacao')} dica="Zero se plana. Subida no sentido do veículo é positiva; descida, negativa." />
          <Escolha
            rotulo="Ao final da marca, o veículo" valor={v.fim} mudar={set('fim')}
            opcoes={[['repouso', 'Parou ali'], ['desconhecida', 'Seguiu ou bateu'], ['vestigio', 'Deixou outro vestígio'], ['conhecida', 'Tinha velocidade conhecida']]}
            dica={v.fim === 'desconhecida' ? 'O cálculo dará só a velocidade mínima.' : v.fim === 'vestigio' || v.fim === 'conhecida' ? 'Complete na aba Velocidade.' : ''}
          />
        </>
      )}
      {v.tipo === 'derrapagem' && (
        <>
          <DiagramaCurva />
          <Escolha rotulo="A marca tem estriações oblíquas?" valor={v.estriasObliquas} opcoes={SIM_NAO} mudar={set('estriasObliquas')} dica="São os riscos inclinados que indicam o pneu girando e escorregando de lado. Fotografe de perto." />
          <Numero rotulo="Corda" {...num('corda', 'margemCorda')} dica="Meça no início da marca, sobre a do pneu externo." />
          <Numero rotulo="Flecha no meio da corda" {...num('flecha', 'margemFlecha')} dica="É a medida que mais pesa no resultado. Meça mais de uma vez." />
          <Numero rotulo="Superelevação da pista" unidade="%" valor={v.superelevacao} mudar={set('superelevacao')} dica="Zero se plana. Positiva se a pista inclina para dentro da curva." />
          <Texto rotulo="Superfície sob a marca" valor={v.superficie} mudar={set('superficie')} sugestoes={['asfalto seco', 'asfalto molhado', 'terra compactada seca']} />
        </>
      )}
      {v.tipo === 'queda' && (
        <>
          <DiagramaQueda />
          <Numero rotulo="Distância da borda ao primeiro contato com o solo" {...num('distancia', 'margemDistancia')} dica="Na horizontal. É o primeiro sulco ou impacto no terreno, não onde o veículo parou." />
          <Numero rotulo="Desnível até esse ponto" {...num('desnivel', 'margemDesnivel')} />
          <Numero rotulo="Inclinação na saída da pista" unidade="%" valor={v.inclinacaoSaida} mudar={set('inclinacaoSaida')} dica="Vazio se plana. Positiva se o terreno sobe em direção à borda." />
        </>
      )}
      {v.tipo === 'tacografo' && (
        <>
          <Selecao
            rotulo="Situação" valor={v.tacografo} vazio="Escolha" mudar={set('tacografo')}
            opcoes={[['legivel', 'Registro legível'], ['sem_disco', 'Sem disco-diagrama'], ['ilegivel', 'Registro ilegível'], ['ausente', 'Veículo sem tacógrafo']]}
          />
          {v.tacografo === 'legivel' && (
            <div className="par">
              <Numero rotulo="Velocidade registrada, de" unidade="km/h" valor={v.tacografoMin} mudar={set('tacografoMin')} />
              <Numero rotulo="até" unidade="km/h" valor={v.tacografoMax} mudar={set('tacografoMax')} />
            </div>
          )}
        </>
      )}
      <Texto
        rotulo={v.tipo === 'outro' ? 'Descrição' : 'Descrição complementar'} linhas={2} valor={v.descricao} mudar={set('descricao')}
        exemplo={v.tipo === 'outro' ? 'Constatou-se sulco no pavimento a 3 metros da borda direita' : ''}
      />
      {v.tipo !== 'outro' && v.tipo !== 'tacografo' && (
        <Texto rotulo="Se não der para medir ou calcular, por quê?" valor={v.naoMedido} mudar={set('naoMedido')} exemplo="marca parcialmente encoberta por terra" dica="Vira a justificativa no laudo e dispensa as medidas." />
      )}
    </Cartao>
  );
}

function CartaoVitima({ caso, v, k, mudar }: { caso: Caso; v: Vitima; k: number; mudar: Mudar }) {
  const set = <K extends keyof Vitima>(campo: K) => (x: Vitima[K]) => mudar((c) => { c.vitimas[k]![campo] = x; });
  return (
    <Cartao id={`vitimas-${v.id}`} titulo={caso.vitimas.length > 1 ? `Vítima ${k + 1}` : 'Vítima'} remover={() => mudar((c) => { c.vitimas.splice(k, 1); })}>
      <Escolha rotulo="Estava no local?" valor={v.noLocal} opcoes={SIM_NAO} mudar={set('noLocal')} />
      {v.noLocal === 'nao' && <Texto rotulo="Por que não estava" valor={v.motivoAusencia} mudar={set('motivoAusencia')} exemplo="tendo sido socorrida antes da chegada da equipe pericial" />}
      <Escolha rotulo="Condição" valor={v.condicao} mudar={set('condicao')} opcoes={[['condutor', 'Conduzia'], ['passageiro', 'Passageiro'], ['pedestre', 'Pedestre']]} />
      {(v.condicao === 'condutor' || v.condicao === 'passageiro') && caso.veiculos.length > 0 && (
        <Selecao rotulo="Veículo em que estava" valor={v.veiculoId} vazio="Escolha" opcoes={opcoesVeiculos(caso)} mudar={set('veiculoId')} />
      )}
      {v.noLocal !== 'nao' && (
        <>
          <Texto rotulo="Posição: o corpo foi encontrado..." linhas={2} valor={v.posicao} mudar={set('posicao')} exemplo="em decúbito ventral, fora da pista, com a cabeça voltada para..." />
          <Numero rotulo="Distância do corpo à borda da pista" unidade="m" valor={v.distanciaBorda} mudar={set('distanciaBorda')} />
          <Texto rotulo="Vestes: trajava..." linhas={2} valor={v.vestes} mudar={set('vestes')} exemplo="calça jeans e camiseta branca, com capacete" />
          <Texto rotulo="Lesões: constataram-se..." linhas={3} valor={v.lesoes} mudar={set('lesoes')} exemplo="escoriações na face e no antebraço direito" />
        </>
      )}
      <Texto rotulo="Nome completo" valor={v.nome} mudar={set('nome')} />
      <div className="par">
        <Numero rotulo="Idade" unidade="anos" valor={v.idade} mudar={set('idade')} />
        <Escolha rotulo="Sexo, conforme o documento" valor={v.sexo} mudar={set('sexo')} opcoes={[['M', 'Masculino'], ['F', 'Feminino']]} />
      </div>
      <Texto rotulo="Identificação" valor={v.identificacao} mudar={set('identificacao')} exemplo="por confronto necropapiloscópico, conforme Laudo nº..." />
      <Texto rotulo="Laudo de necrópsia nº" valor={v.necropsia} mudar={set('necropsia')} />
    </Cartao>
  );
}
