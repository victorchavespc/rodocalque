import { useCallback, useEffect, useRef, useState } from 'react';
import {
  abrirAcidente, abrirCoeficientes, apagarAcidente, baixar, copiaCompleta, copiarFormatado, ehChaveDoAcidente,
  lerArquivo, listarAcidentes, nomeDeArquivo, salvarAcidente, salvarCoeficientes,
} from '../armazenamento';
import { novoAcidente, novoCalculo, novoId, type Acidente, type Calculo, type Coeficiente, type Tipo } from '../analise/acidente';
import { NOME, avaliar, compararComLimite, velocidadeEmTexto, type Avaliacao, type Saida } from '../analise/avaliar';
import { acidenteDeExemplo } from '../analise/exemplo';
import { memorial, memorialEmHtml, memorialEmTexto } from '../analise/memorial';
import { dataCurta, hoje, lerNumero, maiuscula, numero } from '../formato';
import { VERSAO } from '../versao';
import { Numero, Texto } from './campos';
import { Formulario, type Coeficientes } from './formularios';
import { LinhaDoTempo, Quadro } from './graficos';
import { QUANDO, SO_VALE_SE } from './textos';

const ir = (rota: string) => {
  location.hash = rota;
};

function useRota(): string[] {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const f = () => {
      setHash(location.hash);
      scrollTo(0, 0);
    };
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  return hash.replace(/^#\/?/, '').split('/').filter(Boolean);
}

export function App() {
  const [lista, setLista] = useState<Coeficiente[]>(abrirCoeficientes);
  const [falha, setFalha] = useState(false);
  const [pagina, id, parte] = useRota();
  const mudarLista = (c: Coeficiente[]) => {
    setLista(c);
    setFalha(!salvarCoeficientes(c));
  };
  const coef: Coeficientes = { lista, guardar: (c) => mudarLista([...lista, { ...c, id: novoId() }]) };

  return (
    <>
      <header className="topo">
        <a href="#/" className="marca-nome">RodoCalque</a>
        <a href="#/ajustes">Ajustes</a>
      </header>
      {falha && (
        <p className="aviso erro" role="alert">O navegador não deixou salvar neste aparelho. Exporte o acidente antes de fechar a página.</p>
      )}
      <main>
        {pagina === 'a' && id ? (
          <TelaAcidente key={id} id={id} parte={parte} coef={coef} avisarFalha={setFalha} />
        ) : pagina === 'ajustes' ? (
          <TelaAjustes lista={lista} mudar={mudarLista} />
        ) : (
          <TelaInicio juntar={(novos) => mudarLista([...lista, ...novos.filter((n) => !lista.some((c) => c.id === n.id))])} />
        )}
      </main>
    </>
  );
}

const titulo = (a: Acidente): string =>
  a.titulo.trim() || a.calculos.map((c) => c.quem.trim() || NOME[c.tipo]).filter((x, k, l) => l.indexOf(x) === k).join(', ') || 'Acidente sem nome';

/* ---------- Escolha do método ---------- */

const GRUPOS: [string, Tipo[]][] = [
  ['Achar a velocidade', ['trechos', 'curva', 'salto', 'projecao', 'colisao', 'video']],
  ['Esclarecer o acidente', ['evitar', 'pista']],
];

function Metodos({ escolher }: { escolher: (t: Tipo) => void }) {
  return GRUPOS.map(([nome, tipos]) => (
    <section key={nome} className="metodos">
      <h2>{nome}</h2>
      <ul>
        {tipos.map((t) => (
          <li key={t}>
            <button type="button" onClick={() => escolher(t)}>
              <strong>{NOME[t]}</strong>
              <span>{QUANDO[t]}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  ));
}

/* ---------- Início ---------- */

function TelaInicio({ juntar }: { juntar: (c: Coeficiente[]) => void }) {
  const [acidentes, setAcidentes] = useState(listarAcidentes);
  const [msg, setMsg] = useState('');
  const arquivo = useRef<HTMLInputElement>(null);

  const abrir = (a: Acidente, parte = '') => {
    if (salvarAcidente(a)) ir(`#/a/${a.id}${parte && `/${parte}`}`);
    else setMsg('O navegador não deixou salvar neste aparelho. Abra fora do modo anônimo.');
  };
  const importar = async (f: File) => {
    const lido = lerArquivo(await f.text());
    if (!lido) return setMsg('Este arquivo não é do RodoCalque 2.');
    let n = 0;
    for (const a of lido.acidentes) {
      const atual = abrirAcidente(a.id);
      if (atual && atual.alteradoEm > a.alteradoEm &&
        !confirm(`"${titulo(a)}" já está neste aparelho em versão mais recente. Trocar pela do arquivo?`)) continue;
      if (salvarAcidente(a)) n += 1;
    }
    if (lido.coeficientes.length) juntar(lido.coeficientes);
    setAcidentes(listarAcidentes());
    setMsg(n === 1 ? '1 acidente importado.' : `${n} acidentes importados.`);
  };

  return (
    <div className="estreito">
      {acidentes.length > 0 && (
        <section>
          <h1>Acidentes</h1>
          <ul className="casos">
            {acidentes.map((a) => (
              <li key={a.id}>
                <a href={`#/a/${a.id}`}>
                  <strong>{titulo(a)}</strong>
                  <span>{a.calculos.length === 1 ? '1 cálculo' : `${a.calculos.length} cálculos`}, {dataCurta(a.alteradoEm)}</span>
                </a>
                <button
                  type="button" aria-label={`Apagar ${titulo(a)}`}
                  onClick={() => {
                    if (!confirm(`Apagar "${titulo(a)}" deste aparelho? Não dá para desfazer.`)) return;
                    apagarAcidente(a.id);
                    setAcidentes(listarAcidentes());
                  }}
                >
                  Apagar
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {acidentes.length > 0 ? <h1 className="segundo">Novo acidente</h1> : <h1>O que o local do acidente mostra?</h1>}
      <Metodos
        escolher={(t) => {
          const c = novoCalculo(t);
          abrir(novoAcidente([c]), c.id);
        }}
      />
      <div className="acoes">
        <button type="button" onClick={() => abrir(acidenteDeExemplo())}>Ver um exemplo pronto</button>
        <button type="button" onClick={() => arquivo.current?.click()}>Importar</button>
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
      <p className="rodape">Tudo fica só neste aparelho e neste navegador. Para levar do celular ao computador, exporte e importe no outro.</p>
    </div>
  );
}

/* ---------- Acidente ---------- */

function TelaAcidente({ id, parte, coef, avisarFalha }: { id: string; parte?: string; coef: Coeficientes; avisarFalha: (f: boolean) => void }) {
  const [ac, setAc] = useState(() => abrirAcidente(id));
  const atual = useRef(ac);

  const mudar = useCallback((alterar: (a: Acidente) => void) => {
    if (!atual.current) return;
    const novo = structuredClone(atual.current);
    alterar(novo);
    novo.alteradoEm = Date.now();
    atual.current = novo;
    setAc(novo);
    avisarFalha(!salvarAcidente(novo));
  }, [avisarFalha]);

  // Se o mesmo acidente for alterado em outra aba, adota a versão gravada.
  useEffect(() => {
    const f = (e: StorageEvent) => {
      if (!ehChaveDoAcidente(e.key, id)) return;
      atual.current = abrirAcidente(id);
      setAc(atual.current);
    };
    addEventListener('storage', f);
    return () => removeEventListener('storage', f);
  }, [id]);

  if (!ac) return <p className="estreito vazio">Este acidente não está neste aparelho. <a href="#/">Voltar ao início</a></p>;

  const adicionar = (t: Tipo) => {
    const nomes = [...new Set(ac.calculos.map((c) => c.quem.trim()).filter(Boolean))];
    const c = novoCalculo(t, nomes.length === 1 ? nomes[0] : '');
    mudar((a) => { a.calculos.push(c); });
    ir(`#/a/${id}/${c.id}`);
  };

  if (parte === 'novo')
    return (
      <div className="estreito">
        <a href={`#/a/${id}`}>Voltar ao acidente</a>
        <h1>Adicionar cálculo</h1>
        <Metodos escolher={adicionar} />
      </div>
    );

  const calc = ac.calculos.find((c) => c.id === parte);
  if (calc) return <TelaCalculo key={calc.id} ac={ac} calc={calc} mudar={mudar} coef={coef} />;

  return (
    <div className="estreito">
      <Texto rotulo="Nome deste acidente" valor={ac.titulo} mudar={(v) => mudar((a) => { a.titulo = v; })} exemplo="Laudo, rodovia ou data" />
      <Numero
        rotulo="Velocidade regulamentada" unidade="km/h" valor={ac.limite} mudar={(v) => mudar((a) => { a.limite = v; })}
        dica="Aparece como referência no quadro e em “Dava para evitar?”."
      />
      <Quadro ac={ac} />
      <section>
        <h2>Cálculos</h2>
        <ul className="casos">
          {ac.calculos.map((c) => (
            <li key={c.id}>
              <a href={`#/a/${id}/${c.id}`}>
                <strong>{maiuscula([c.quem.trim(), NOME[c.tipo].toLocaleLowerCase('pt-BR')].filter(Boolean).join(', '))}</strong>
                <span>{resumo(avaliar(ac, c))}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
      <div className="acoes">
        <a className="botao principal" href={`#/a/${id}/novo`}>Adicionar cálculo</a>
        <Copiar ac={ac} calculos={ac.calculos} rotulo="Copiar memorial" />
        <button type="button" onClick={() => baixar(nomeDeArquivo(ac), JSON.stringify(ac))}>Exportar</button>
      </div>
    </div>
  );
}

const resumo = (a: Avaliacao): string =>
  a.estado === 'falta'
    ? 'Incompleto'
    : a.estado === 'erro'
      ? a.erros[0]!
      : (a.evitar?.conclusao ?? a.saidas.map((s) => `${a.saidas.length > 1 ? `${s.quem}: ` : ''}${velocidadeEmTexto(s.v, s.minima)}`).join('; '));

function Copiar({ ac, calculos, rotulo }: { ac: Acidente; calculos: Calculo[]; rotulo: string }) {
  const [msg, setMsg] = useState('');
  const ps = memorial(ac, calculos);
  return (
    <button
      type="button" disabled={!ps.length} aria-live="polite"
      onClick={async () => {
        setMsg((await copiarFormatado(memorialEmHtml(ps), memorialEmTexto(ps))) ? 'Copiado' : 'O navegador não deixou copiar');
        setTimeout(() => setMsg(''), 2500);
      }}
    >
      {msg || rotulo}
    </button>
  );
}

/* ---------- Cálculo ---------- */

function TelaCalculo({ ac, calc, mudar, coef }: { ac: Acidente; calc: Calculo; mudar: (f: (a: Acidente) => void) => void; coef: Coeficientes }) {
  const a = avaliar(ac, calc);
  const mudarCalculo = (f: (c: Calculo) => void) =>
    mudar((x) => {
      const c = x.calculos.find((y) => y.id === calc.id);
      if (c) f(c);
    });
  const usadoPor = ac.calculos.filter((c) => Object.entries(c.campos).some(([k, v]) => k.endsWith('_de') && v.startsWith(`${calc.id}:`)));
  return (
    <>
      <div className="calculo">
        <div className="calculo-form">
          <a href={`#/a/${ac.id}`}>Voltar ao acidente</a>
          <h1>{NOME[calc.tipo]}</h1>
          <Texto
            rotulo={calc.tipo === 'projecao' ? 'Pessoa' : calc.tipo === 'colisao' ? 'Veículo (V1)' : 'Veículo'}
            valor={calc.quem} mudar={(v) => mudarCalculo((c) => { c.quem = v; })}
            exemplo={calc.tipo === 'projecao' ? 'Condutor da motocicleta' : 'Automóvel'}
          />
          <Formulario ac={ac} calc={calc} mudar={mudarCalculo} coef={coef} />
          <button
            type="button" className="remover"
            onClick={() => {
              const aviso = usadoPor.length ? ' Outro cálculo usa este resultado e ficará incompleto.' : '';
              if (!confirm(`Remover este cálculo?${aviso}`)) return;
              mudar((x) => { x.calculos = x.calculos.filter((c) => c.id !== calc.id); });
              ir(`#/a/${ac.id}`);
            }}
          >
            Remover este cálculo
          </button>
        </div>
        <Resultado ac={ac} calc={calc} a={a} />
      </div>
      <a
        className={`barra-resultado${a.estado === 'ok' ? '' : ' falta'}`} href="#resultado"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('resultado')?.scrollIntoView();
        }}
      >
        {a.estado === 'falta' ? (a.faltas.length === 1 ? `Falta: ${a.faltas[0]}` : `Faltam ${a.faltas.length} dados`) : resumo(a)}
      </a>
    </>
  );
}

function Resultado({ ac, calc, a }: { ac: Acidente; calc: Calculo; a: Avaliacao }) {
  const limite = lerNumero(ac.limite);
  const comparacao = (s: Saida) => {
    if (!limite || s.permitida) return null;
    const r = compararComLimite(s, limite);
    return r === 'acima' ? `Acima do limite de ${numero(limite)} km/h em toda a faixa.`
      : r === 'dentro' ? `Nesse momento, não passava do limite de ${numero(limite)} km/h. Antes dele, podia vir mais rápido.`
        : `Não permite afirmar se passava do limite de ${numero(limite)} km/h.`;
  };
  return (
    <section className="resultado" id="resultado" aria-label="Resultado">
      {a.estado === 'falta' && (
        <>
          <h2>Falta informar</h2>
          <ul>{a.faltas.map((f) => <li key={f}>{maiuscula(f)}</li>)}</ul>
        </>
      )}
      {a.estado === 'erro' && (
        <>
          <h2>Confira os dados</h2>
          {a.erros.map((e) => <p key={e} className="erro">{e}</p>)}
        </>
      )}
      {a.estado === 'ok' && (
        <>
          {a.evitar && <p className="veredito">{a.evitar.conclusao}</p>}
          {a.saidas.map((s) => (
            <div key={s.id} className={a.evitar ? 'valor menor' : 'valor'}>
              {a.saidas.length > 1 && <span>{s.quem}</span>}
              <p><b>{velocidadeEmTexto(s.v, s.minima).replace(' km/h', '')}</b> km/h</p>
              <span>{s.instante}</span>
              {comparacao(s) && <span>{comparacao(s)}</span>}
            </div>
          ))}
          {a.evitar && <LinhaDoTempo e={a.evitar} s={velocidadeUsada(ac, calc)} />}
          {a.detalhes.map((d) => <p key={d}>{d}</p>)}
          {a.maisPesa && <p>O que mais alarga essa faixa: <b>{a.maisPesa}</b>. Medir melhor esse dado é o que mais ajuda.</p>}
          {a.alertas.map((x) => <p key={x} className="erro">{x}</p>)}
          {a.semFonte && <p className="erro">Falta a fonte do atrito. Sem ela, o resultado não se sustenta num laudo.</p>}
        </>
      )}
      <div>
        <h3>Só vale se</h3>
        <ul>{SO_VALE_SE[calc.tipo].map((x) => <li key={x}>{x}</li>)}</ul>
      </div>
      {a.estado === 'ok' && (
        <details>
          <summary>Memorial de cálculo</summary>
          {memorial(ac, [calc]).map((p) => <p key={p.titulo}><b>{p.titulo}</b> {p.texto}</p>)}
        </details>
      )}
      <Copiar ac={ac} calculos={[calc]} rotulo="Copiar memorial" />
    </section>
  );
}

/** Velocidade que alimentou "Dava para evitar?", para o rótulo do gráfico. */
function velocidadeUsada(ac: Acidente, calc: Calculo): Saida | undefined {
  const [idCalculo, idSaida] = (calc.campos.v_de ?? '').split(':');
  const origem = ac.calculos.find((c) => c.id === idCalculo);
  if (!origem) return undefined;
  const r = avaliar(ac, origem);
  return r.estado === 'ok' ? r.saidas.find((s) => s.id === idSaida) : undefined;
}

/* ---------- Ajustes ---------- */

function TelaAjustes({ lista, mudar }: { lista: Coeficiente[]; mudar: (c: Coeficiente[]) => void }) {
  return (
    <div className="estreito">
      <h1>Ajustes</h1>
      <section>
        <h2>Meus coeficientes de atrito</h2>
        {lista.length === 0 ? (
          <p>Nenhum ainda. Ao preencher um cálculo com valor e fonte, toque em “Guardar para usar de novo”.</p>
        ) : (
          <ul className="casos">
            {lista.map((c) => (
              <li key={c.id}>
                <div>
                  <strong>{c.descricao}</strong> μ {c.min}{c.max && c.max !== c.min ? ` a ${c.max}` : ''}
                  <p className="dica">{c.fonte}</p>
                </div>
                <button type="button" aria-label={`Apagar ${c.descricao}`} onClick={() => mudar(lista.filter((x) => x.id !== c.id))}>Apagar</button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <h2>Cópia de segurança</h2>
        <p>Limpar os dados do navegador apaga os acidentes. Guarde uma cópia de tempos em tempos.</p>
        <button type="button" onClick={() => baixar(`rodocalque-copia-${hoje()}.json`, JSON.stringify(copiaCompleta()))}>Exportar tudo</button>
      </section>
      <p className="rodape">RodoCalque, versão {VERSAO}</p>
    </div>
  );
}
