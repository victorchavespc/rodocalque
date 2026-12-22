import { useMemo, useState } from 'react';
import { baixar, copiarFormatado, nomeDeArquivo } from '../armazenamento';
import { NUMEROS_QUESITOS, novaFoto, type Ajustes, type Caso, type LugarFoto } from '../caso/caso';
import type { Pendencia, Secao as NomeSecao } from '../caso/pendencias';
import { contarLacunas, paraDocumento, paraHtml, paraTexto, textoPuro, trechos, type Bloco, type Topico } from '../laudo/blocos';
import {
  FATORES, QUESITOS, montarLaudo, numerarFotos, rascunhoConclusao, rascunhoDiscussao, respostaAutomatica,
} from '../laudo/texto';
import { hoje } from '../formato';
import type { Mudar } from './App';
import { Escolha, Marcar, Numero, Selecao, Texto } from './campos';
import { Secao } from './Secao';

const NATUREZAS = [
  'Colisão frontal', 'Colisão traseira', 'Colisão transversal', 'Colisão lateral', 'Choque contra obstáculo fixo',
  'Saída de pista', 'Saída de pista seguida de capotamento', 'Saída de pista seguida de queda em ribanceira',
  'Tombamento', 'Capotamento', 'Queda do condutor ao solo e tombamento da motocicleta', 'Atropelamento',
];

const LUGARES: [LugarFoto, string][] = [
  ['historico', 'Histórico'], ['isolamento', 'Isolamento'], ['local', 'Local'], ['vestigios', 'Vestígios'],
  ['veiculos', 'Veículos'], ['vitimas', 'Vítimas'], ['discussao', 'Discussão'],
];

const NOME_TOPICO: Record<Topico, string> = {
  historico: 'Histórico', isolamento: 'Isolamento', local: 'Local', vestigios: 'Vestígios', veiculos: 'Veículos',
  vitimas: 'Vítimas', velocidade: 'Velocidade', discussao: 'Discussão', conclusao: 'Conclusão', quesitos: 'Quesitos',
  fecho: 'Fecho',
};

export function AbaLaudo({
  caso, mudar, ajustes, abertas, alternar, faltas,
}: {
  caso: Caso;
  mudar: Mudar;
  ajustes: Ajustes;
  abertas: ReadonlySet<NomeSecao>;
  alternar: (s: NomeSecao) => void;
  faltas: Pendencia[];
}) {
  const s = { abertas, alternar, faltas };
  const [quesitosAbertos, setQuesitos] = useState(false);
  const { rotulos, total } = numerarFotos(caso);

  const rascunho = (campo: 'discussao' | 'conclusao') => {
    const texto = campo === 'discussao' ? rascunhoDiscussao(caso) : rascunhoConclusao(caso);
    return (
      <button
        type="button" disabled={!texto}
        onClick={() => {
          if (caso[campo].trim() && !confirm('Trocar o texto atual pelo rascunho?')) return;
          mudar((c) => { c[campo] = texto; });
        }}
      >
        {texto ? 'Montar rascunho com os dados do caso' : 'Informe a natureza para montar o rascunho'}
      </button>
    );
  };

  return (
    <div className="duas-colunas">
      <div>
        <Secao nome="redacao" titulo="Redação" {...s}>
          <Texto rotulo="Natureza do acidente" valor={caso.natureza} sugestoes={NATUREZAS} mudar={(v) => mudar((c) => { c.natureza = v; })} />
          <Texto
            rotulo="Relato histórico da requisição: consta que..." linhas={4} valor={caso.historico} mudar={(v) => mudar((c) => { c.historico = v; })}
          />
          <Escolha
            rotulo="Causa (quesito 8)" valor={caso.causa.tipo} mudar={(v) => mudar((c) => { c.causa.tipo = v; })}
            opcoes={[['indeterminada', 'Não dá para determinar'], ['fatores', 'Fatores da via e do ambiente'], ['outra', 'Escrever']]}
          />
          {caso.causa.tipo === 'fatores' && FATORES.map((f) => (
            <Marcar
              key={f} rotulo={f.replace(/^(a|o) (.)/, (_, _a, x: string) => x.toUpperCase())} valor={caso.causa.fatores.includes(f)}
              mudar={(v) => mudar((c) => {
                c.causa.fatores = FATORES.filter((x) => (x === f ? v : c.causa.fatores.includes(x)));
              })}
            />
          ))}
          {caso.causa.tipo === 'outra' && <Texto rotulo="Resposta ao quesito 8" linhas={3} valor={caso.causa.texto} mudar={(v) => mudar((c) => { c.causa.texto = v; })} />}
          <Texto rotulo="Discussão" linhas={8} valor={caso.discussao} mudar={(v) => mudar((c) => { c.discussao = v; })} />
          {rascunho('discussao')}
          <Texto rotulo="Conclusão" linhas={5} valor={caso.conclusao} mudar={(v) => mudar((c) => { c.conclusao = v; })} />
          {rascunho('conclusao')}
          <div className="par">
            <Texto
              rotulo="Data do laudo" tipo="date" valor={caso.dataLaudo} mudar={(v) => mudar((c) => { c.dataLaudo = v; })}
              acao={!caso.dataLaudo && <button type="button" onClick={() => mudar((c) => { c.dataLaudo = hoje(); })}>Hoje</button>}
            />
            <Numero rotulo="Número de folhas" unidade="folhas" valor={caso.folhas} mudar={(v) => mudar((c) => { c.folhas = v; })} />
          </div>
          <button type="button" aria-expanded={quesitosAbertos} onClick={() => setQuesitos(!quesitosAbertos)}>
            {quesitosAbertos ? 'Fechar as respostas aos quesitos' : 'Reescrever respostas aos quesitos'}
          </button>
          {quesitosAbertos && NUMEROS_QUESITOS.map((n) => (
            <Texto
              key={n} rotulo={`${n}º) ${QUESITOS[n]}`} linhas={2} valor={caso.quesitos[n]} mudar={(v) => mudar((c) => { c.quesitos[n] = v; })}
              exemplo={textoPuro(respostaAutomatica(caso, n))}
            />
          ))}
        </Secao>
        <Secao nome="fotos" titulo={`Fotografias${total ? ` (${total})` : ''}`} {...s}>
          <p className="dica">Aqui vão só as legendas. A numeração acompanha a ordem do laudo; as imagens você cola no Word, acima de cada legenda.</p>
          {caso.fotos.map((f, k) => (
            <article className="cartao" key={f.id}>
              <div className="cartao-topo">
                <h3>{rotulos.get(f.id)}</h3>
                <button type="button" onClick={() => mudar((c) => { c.fotos.splice(k, 1); })}>Remover</button>
              </div>
              <Texto rotulo="Legenda" valor={f.legenda} mudar={(v) => mudar((c) => { c.fotos[k]!.legenda = v; })} />
              <Selecao rotulo="Depois do tópico" valor={f.lugar} opcoes={LUGARES} mudar={(v) => mudar((c) => { c.fotos[k]!.lugar = v; })} />
              <Marcar rotulo="Duas fotos lado a lado com esta legenda" valor={f.dupla} mudar={(v) => mudar((c) => { c.fotos[k]!.dupla = v; })} />
            </article>
          ))}
          <button type="button" onClick={() => mudar((c) => { c.fotos.push(novaFoto(c.fotos.at(-1)?.lugar ?? 'historico')); })}>Adicionar legenda</button>
        </Secao>
      </div>
      <Previa caso={caso} ajustes={ajustes} />
    </div>
  );
}

function Previa({ caso, ajustes }: { caso: Caso; ajustes: Ajustes }) {
  const blocos = useMemo(() => montarLaudo(caso, ajustes), [caso, ajustes]);
  const [msg, setMsg] = useState('');
  const lacunas = contarLacunas(blocos);
  const topicos = [...new Set(blocos.map((b) => b.topico))];

  const copiar = async (quais: Bloco[], nome: string) => {
    const ok = await copiarFormatado(paraHtml(quais), paraTexto(quais));
    setMsg(ok ? `${nome} copiado. Cole no Word mantendo a formatação de origem.` : 'O navegador não deixou copiar. Use "Baixar para o Word".');
  };

  return (
    <section className="previa">
      <div className="previa-topo">
        <h2>Texto do laudo</h2>
        <div className="acoes">
          <button type="button" className="principal" onClick={() => void copiar(blocos, 'Laudo')}>Copiar tudo</button>
          <button type="button" onClick={() => baixar(nomeDeArquivo(caso, 'doc'), '\ufeff' + paraDocumento(blocos), 'application/msword')}>Baixar para o Word</button>
        </div>
        <p className="dica" role="status">
          {msg || (lacunas ? `${lacunas === 1 ? 'Há 1 lacuna' : `Há ${lacunas} lacunas`} em amarelo no texto.` : 'Sem lacunas.')}
        </p>
      </div>
      <div className="folha">
        {topicos.map((t) => {
          const doTopico = blocos.filter((b) => b.topico === t);
          return (
            <div key={t} className="topico">
              <button type="button" className="copiar" aria-label={`Copiar ${NOME_TOPICO[t]}`} onClick={() => void copiar(doTopico, NOME_TOPICO[t])}>Copiar</button>
              {doTopico.map((b, k) => (
                <p key={k} className={`b-${b.tipo}`}>
                  {trechos(b.texto).map((x, j) =>
                    x.lacuna ? <mark key={j}>{x.texto}</mark> : x.negrito ? <b key={j}>{x.texto}</b> : <span key={j}>{x.texto}</span>,
                  )}
                </p>
              ))}
            </div>
          );
        })}
      </div>
    </section>
  );
}
