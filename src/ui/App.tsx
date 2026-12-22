import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  abrirAjustes, abrirCaso, abrirCoeficientes, apagarCaso, baixar, copiaCompleta, ehChaveDoCaso,
  lerArquivo, listarCasos, nomeDeArquivo, salvarAjustes, salvarCaso, salvarCoeficientes,
} from '../armazenamento';
import { novoCaso, type Ajustes, type Caso, type Coeficiente } from '../caso/caso';
import { pendencias, type Pendencia, type Secao } from '../caso/pendencias';
import { dataCurta, hoje } from '../formato';
import { VERSAO } from '../versao';
import { AbaCampo } from './AbaCampo';
import { AbaLaudo } from './AbaLaudo';
import { AbaVelocidade } from './AbaVelocidade';
import { Texto } from './campos';

type Aba = 'campo' | 'velocidade' | 'laudo';
const ABAS: [Aba, string][] = [['campo', 'Campo'], ['velocidade', 'Velocidade'], ['laudo', 'Laudo']];

const ABA_DA_SECAO: Record<Exclude<Secao, 'ajustes'>, Aba> = {
  exame: 'campo', isolamento: 'campo', local: 'campo', vestigios: 'campo', veiculos: 'campo',
  vitimas: 'campo', velocidade: 'velocidade', fotos: 'laudo', redacao: 'laudo',
};

/** Altera uma cópia do caso; quem chama escreve direto no rascunho. */
export type Mudar = (alterar: (rascunho: Caso) => void) => void;

const ir = (rota: string) => {
  location.hash = rota;
};

function useRota(): string[] {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const f = () => setHash(location.hash);
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  return hash.replace(/^#\/?/, '').split('/').filter(Boolean);
}

export function App() {
  const [ajustes, setAjustes] = useState<Ajustes>(abrirAjustes);
  const [coeficientes, setCoeficientes] = useState<Coeficiente[]>(abrirCoeficientes);
  const [falhaAoSalvar, setFalha] = useState(false);
  const [pagina, id, aba] = useRota();

  const mudarAjustes = (a: Ajustes) => {
    setAjustes(a);
    setFalha(!salvarAjustes(a));
  };
  const mudarCoeficientes = (c: Coeficiente[]) => {
    setCoeficientes(c);
    setFalha(!salvarCoeficientes(c));
  };

  return (
    <>
      <header className="topo">
        <a href="#/" className="marca-nome">RodoCalque</a>
        <a href="#/ajustes">Ajustes</a>
      </header>
      {falhaAoSalvar && (
        <p className="aviso erro" role="alert">
          O navegador não deixou salvar neste aparelho. Exporte o caso antes de fechar a página.
        </p>
      )}
      <main>
        {pagina === 'caso' && id ? (
          <TelaCaso
            key={id} id={id} aba={ABAS.some(([a]) => a === aba) ? (aba as Aba) : 'campo'}
            ajustes={ajustes} coeficientes={coeficientes} mudarCoeficientes={mudarCoeficientes}
            avisarFalha={setFalha}
          />
        ) : pagina === 'ajustes' ? (
          <TelaAjustes
            ajustes={ajustes} mudar={mudarAjustes}
            coeficientes={coeficientes} mudarCoeficientes={mudarCoeficientes}
          />
        ) : (
          <TelaInicio
            restaurar={(copia) => {
              mudarAjustes(copia.ajustes);
              const novos = copia.coeficientes.filter((n) => !coeficientes.some((c) => c.id === n.id));
              mudarCoeficientes([...coeficientes, ...novos]);
            }}
            temAjustes={!!(ajustes.nome || ajustes.cadastro)}
          />
        )}
      </main>
    </>
  );
}

/* ---------- Início ---------- */

function TelaInicio({
  restaurar, temAjustes,
}: {
  restaurar: (c: { ajustes: Ajustes; coeficientes: Coeficiente[] }) => void;
  temAjustes: boolean;
}) {
  const [casos, setCasos] = useState(listarCasos);
  const [msg, setMsg] = useState('');
  const arquivo = useRef<HTMLInputElement>(null);

  const criar = () => {
    const c = novoCaso();
    if (salvarCaso(c)) ir(`#/caso/${c.id}/campo`);
    else setMsg('O navegador não deixou salvar neste aparelho. Abra fora do modo anônimo.');
  };

  const importar = async (f: File) => {
    const lido = lerArquivo(await f.text());
    if (!lido) return setMsg('Este arquivo não é um caso do RodoCalque.');
    let n = 0;
    for (const c of lido.casos) {
      const atual = abrirCaso(c.id);
      if (atual && atual.alteradoEm > c.alteradoEm &&
        !confirm(`"${titulo(c)}" já está neste aparelho em versão mais recente. Trocar pela do arquivo?`)) continue;
      if (salvarCaso(c)) n += 1;
    }
    if (lido.copia && (!temAjustes || confirm('Trocar também o nome e o cadastro pelos do arquivo?'))) restaurar(lido.copia);
    setCasos(listarCasos());
    setMsg(n === 1 ? '1 caso importado.' : `${n} casos importados.`);
  };

  return (
    <div className="estreito">
      <div className="cabecalho">
        <h1>Casos</h1>
        <div className="acoes">
          <button type="button" onClick={() => arquivo.current?.click()}>Importar</button>
          <button type="button" className="principal" onClick={criar}>Novo caso</button>
        </div>
      </div>
      <input
        ref={arquivo} type="file" accept=".json,application/json" hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void importar(f);
          e.target.value = '';
        }}
      />
      {msg && <p className="aviso" role="status">{msg}</p>}
      {casos.length === 0 ? (
        <p className="vazio">
          Crie um caso ao chegar ao local. O checklist mostra o que falta medir antes de sair, e o texto do laudo
          se monta com o que for preenchido.
        </p>
      ) : (
        <ul className="casos">
          {casos.map((c) => (
            <li key={c.id}>
              <a href={`#/caso/${c.id}/campo`}>
                <strong>{titulo(c)}</strong>
                <span>{[c.natureza && c.numero ? c.natureza : '', c.local.municipio, dataCurta(c.exame.data)].filter(Boolean).join(' · ') || 'Sem dados ainda'}</span>
              </a>
              <button
                type="button" aria-label={`Apagar ${titulo(c)}`}
                onClick={() => {
                  if (!confirm(`Apagar "${titulo(c)}" deste aparelho? Não dá para desfazer.`)) return;
                  apagarCaso(c.id);
                  setCasos(listarCasos());
                }}
              >
                Apagar
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="rodape">
        Os casos ficam só neste aparelho e neste navegador. Para levar do celular ao computador, exporte o caso e
        importe no outro.
      </p>
    </div>
  );
}

const titulo = (c: Caso): string => (c.numero ? `Laudo ${c.numero}` : c.natureza || 'Caso sem número');

/* ---------- Caso ---------- */

function TelaCaso({
  id, aba, ajustes, coeficientes, mudarCoeficientes, avisarFalha,
}: {
  id: string;
  aba: Aba;
  ajustes: Ajustes;
  coeficientes: Coeficiente[];
  mudarCoeficientes: (c: Coeficiente[]) => void;
  avisarFalha: (f: boolean) => void;
}) {
  const [caso, setCaso] = useState(() => abrirCaso(id));
  const [abertas, setAbertas] = useState<ReadonlySet<Secao>>(() => new Set<Secao>(['exame', 'redacao']));
  const atual = useRef(caso);

  const mudar = useCallback<Mudar>((alterar) => {
    if (!atual.current) return;
    const novo = structuredClone(atual.current);
    alterar(novo);
    novo.alteradoEm = Date.now();
    atual.current = novo;
    setCaso(novo);
    avisarFalha(!salvarCaso(novo));
  }, [avisarFalha]);

  // Se o mesmo caso for alterado em outra aba, adota a versão gravada.
  useEffect(() => {
    const f = (e: StorageEvent) => {
      if (!ehChaveDoCaso(e.key, id)) return;
      atual.current = abrirCaso(id);
      setCaso(atual.current);
    };
    addEventListener('storage', f);
    return () => removeEventListener('storage', f);
  }, [id]);

  const faltas = useMemo(() => (caso ? pendencias(caso, ajustes) : []), [caso, ajustes]);

  if (!caso) return <p className="vazio">Este caso não está neste aparelho. <a href="#/">Ver os casos</a></p>;

  const alternar = (s: Secao) =>
    setAbertas((a) => {
      const n = new Set(a);
      if (!n.delete(s)) n.add(s);
      return n;
    });

  const irPara = (p: Pendencia) => {
    if (p.secao === 'ajustes') return ir('#/ajustes');
    ir(`#/caso/${id}/${ABA_DA_SECAO[p.secao]}`);
    setAbertas((a) => new Set(a).add(p.secao));
    // Espera a aba e a seção aparecerem.
    setTimeout(() => {
      const alvo = (p.itemId && document.getElementById(`${p.secao}-${p.itemId}`)) || document.getElementById(`secao-${p.secao}`);
      alvo?.scrollIntoView({ block: 'start' });
    }, 60);
  };

  const comum = { caso, mudar, abertas, alternar, faltas };
  return (
    <>
      <div className="barra-caso">
        <div className="barra-dentro">
          <input
            className="numero-laudo" aria-label="Número do laudo" placeholder="Nº do laudo (2026 12 PC ...)"
            value={caso.numero} onChange={(e) => mudar((c) => { c.numero = e.target.value; })}
          />
          <button type="button" onClick={() => baixar(nomeDeArquivo(caso, 'json'), JSON.stringify(caso), 'application/json')}>
            Exportar
          </button>
        </div>
        <nav className="abas" aria-label="Etapas do caso">
          {ABAS.map(([a, nome]) => (
            <a key={a} href={`#/caso/${id}/${a}`} aria-current={aba === a ? 'page' : undefined}>{nome}</a>
          ))}
        </nav>
      </div>
      <Checklist faltas={faltas} irPara={irPara} aba={aba} />
      {aba === 'campo' && <AbaCampo {...comum} />}
      {aba === 'velocidade' && (
        <AbaVelocidade caso={caso} mudar={mudar} coeficientes={coeficientes} mudarCoeficientes={mudarCoeficientes} />
      )}
      {aba === 'laudo' && <AbaLaudo {...comum} ajustes={ajustes} />}
    </>
  );
}

function Checklist({ faltas, irPara, aba }: { faltas: Pendencia[]; irPara: (p: Pendencia) => void; aba: Aba }) {
  const [aberto, setAberto] = useState(false);
  const campo = faltas.filter((p) => p.fase === 'campo');
  const gabinete = faltas.filter((p) => p.fase === 'gabinete');
  const resumo =
    campo.length > 0
      ? `${campo.length === 1 ? 'Falta 1 item' : `Faltam ${campo.length} itens`} antes de sair do local`
      : gabinete.length > 0
        ? `Campo completo. ${gabinete.length === 1 ? 'Falta 1 item' : `Faltam ${gabinete.length} itens`} no gabinete`
        : 'Tudo preenchido';
  const grupo = (nome: string, lista: Pendencia[]) =>
    lista.length > 0 && (
      <div key={nome}>
        <h3>{nome}</h3>
        <ul>
          {lista.map((p, k) => (
            <li key={k}>
              <button type="button" className={p.alerta ? 'alerta' : ''} onClick={() => { setAberto(false); irPara(p); }}>
                {p.alerta ? `Confira: ${p.texto}` : p.texto}
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  const grupos = [grupo('No local', campo), grupo('No gabinete', gabinete)];
  return (
    <section className={`checklist${campo.length ? ' falta' : ''}`}>
      <button type="button" className="resumo" aria-expanded={aberto} disabled={!faltas.length} onClick={() => setAberto(!aberto)}>
        <span>{resumo}</span>
        {faltas.length > 0 && <span>{aberto ? 'Fechar' : 'Ver'}</span>}
      </button>
      {aberto && <div className="faltas">{aba === 'campo' ? grupos : grupos.reverse()}</div>}
    </section>
  );
}

/* ---------- Ajustes ---------- */

function TelaAjustes({
  ajustes, mudar, coeficientes, mudarCoeficientes,
}: {
  ajustes: Ajustes;
  mudar: (a: Ajustes) => void;
  coeficientes: Coeficiente[];
  mudarCoeficientes: (c: Coeficiente[]) => void;
}) {
  return (
    <div className="estreito">
      <h1>Ajustes</h1>
      <section className="cartao">
        <h2>Assinatura do laudo</h2>
        <Texto rotulo="Nome completo" valor={ajustes.nome} mudar={(nome) => mudar({ ...ajustes, nome })} />
        <Texto rotulo="Cadastro" valor={ajustes.cadastro} mudar={(cadastro) => mudar({ ...ajustes, cadastro })} />
        <Texto rotulo="Cidade" valor={ajustes.cidade} mudar={(cidade) => mudar({ ...ajustes, cidade })} />
      </section>
      <section className="cartao">
        <h2>Meus coeficientes de atrito</h2>
        {coeficientes.length === 0 ? (
          <p>
            Nenhum ainda. Ao preencher um cálculo na aba Velocidade, salve ali o coeficiente com a fonte (livro, edição
            e página) para usar de novo.
          </p>
        ) : (
          <ul className="coeficientes">
            {coeficientes.map((c) => (
              <li key={c.id}>
                <div>
                  <strong>{c.descricao}</strong> μ {c.min}{c.max && c.max !== c.min ? ` a ${c.max}` : ''}
                  <p className="dica">{c.fonte}</p>
                </div>
                <button type="button" aria-label={`Apagar ${c.descricao}`} onClick={() => mudarCoeficientes(coeficientes.filter((x) => x.id !== c.id))}>
                  Apagar
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="cartao">
        <h2>Cópia de segurança</h2>
        <p>Limpar os dados do navegador apaga os casos. Guarde uma cópia de tempos em tempos, em lugar restrito: ela contém dados de vítimas.</p>
        <button type="button" onClick={() => baixar(`rodocalque-copia-${hoje()}.json`, JSON.stringify(copiaCompleta()), 'application/json')}>
          Exportar tudo
        </button>
      </section>
      <p className="rodape">RodoCalque, versão {VERSAO}</p>
    </div>
  );
}
