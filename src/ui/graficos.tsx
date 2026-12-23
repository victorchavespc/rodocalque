import { emKmhInteiros } from '../fisica/fisica';
import type { Acidente } from '../analise/acidente';
import { NOME, avaliar, chegada, metros, velocidadeEmTexto, type Avaliacao, type Saida } from '../analise/avaliar';
import { lerNumero, maiuscula, numero } from '../formato';

const pct = (x: number, total: number) => `${(100 * x) / total}%`;

/** Todas as velocidades do acidente na mesma escala, contra a regulamentada. */
export function Quadro({ ac }: { ac: Acidente }) {
  const linhas = ac.calculos.flatMap((c) => {
    const a = avaliar(ac, c);
    return a.estado === 'ok' ? a.saidas.map((s) => ({ c, s, k: emKmhInteiros(s.v) })) : [];
  });
  if (!linhas.length) return null;
  const limite = lerNumero(ac.limite) || 0;
  const maior = Math.max(limite, ...linhas.map((l) => (l.s.minima ? l.k.min * 1.3 : l.k.max)));
  const passo = maior > 160 ? 40 : 20;
  const total = Math.ceil((maior * 1.02) / passo) * passo;
  const grupo = (titulo: string, ls: typeof linhas, classe: string) =>
    ls.length > 0 && (
      <div className="quadro-grupo">
        <h3>{titulo}</h3>
        {ls.map(({ c, s, k }) => (
          <a key={c.id + s.id} href={`#/a/${ac.id}/${c.id}`} className="quadro-linha">
            <span className="quadro-texto">
              <span>{maiuscula([s.quem, c.tipo === 'evitar' ? 'para parar a tempo' : NOME[c.tipo].toLocaleLowerCase('pt-BR')].filter(Boolean).join(', '))}</span>
              <b>{velocidadeEmTexto(s.v, s.minima)}</b>
            </span>
            <span className="trilho">
              <span
                className={`barra ${classe}${s.minima ? ' aberta' : ''}`}
                style={{ left: pct(k.min, total), width: s.minima ? pct(total - k.min, total) : `max(4px, ${pct(k.max - k.min, total)})` }}
              />
            </span>
          </a>
        ))}
      </div>
    );
  return (
    <section className="quadro" aria-label="Velocidades do acidente">
      {limite > 0 && <p className="quadro-limite-nome"><span style={{ marginLeft: pct(limite, total) }}>limite {numero(limite)}</span></p>}
      <div className="quadro-corpo">
        {limite > 0 && <span className="quadro-limite" style={{ left: pct(limite, total) }} />}
        {grupo('Velocidade estimada', linhas.filter((l) => !l.s.permitida), 'estimada')}
        {grupo('Velocidade que o local permitia', linhas.filter((l) => l.s.permitida), 'permitida')}
      </div>
      <div className="quadro-eixo" aria-hidden="true">
        {Array.from({ length: total / passo + 1 }, (_, i) => (
          <span key={i} style={{ left: pct(i * passo, total) }}>{i * passo}</span>
        ))}
        <span className="quadro-unidade">km/h</span>
      </div>
    </section>
  );
}

type Evitar = NonNullable<Extract<Avaliacao, { estado: 'ok' }>['evitar']>;

/** PNE de cada velocidade contra a distância que havia (DR), com o ponto de impacto à direita. */
export function LinhaDoTempo({ e, s }: { e: Evitar; s?: Saida }) {
  const linhas = [
    ...(e.referencia ? [{ nome: `A ${numero(e.limite!)} km/h (limite)`, cen: e.referencia, minima: false }] : []),
    ...(e.real ? [{ nome: `Na velocidade estimada${s ? `, ${velocidadeEmTexto(s.v, s.minima)}` : ''}`, cen: e.real, minima: !!s?.minima }] : []),
  ];
  const total = Math.max(e.distancia.max, ...linhas.map((l) => l.cen.parada.max)) * 1.06;
  return (
    <section className="evitar">
      <p>
        O veículo estava a {metros(e.distancia)} do impacto (DR), entre as linhas tracejadas. A barra é a distância para parar (PNE), e a parte
        clara varia com as faixas. Barra que passa do tracejado: não dava para parar.
      </p>
      <div className="evitar-corpo">
        <span className="evitar-dr" style={{ right: pct(e.distancia.min, total), width: `max(2px, ${pct(e.distancia.max - e.distancia.min, total)})` }} />
        {linhas.map(({ nome, cen, minima }) => (
          <div key={nome} className="evitar-linha">
            <p>
              <b>{nome}</b>
              <span>
                {minima && 'no mínimo '}{metros(minima ? { min: cen.parada.min, max: cen.parada.min } : cen.parada)} para parar. {maiuscula(chegada(cen, minima))}.
              </span>
            </p>
            <span className="trilho">
              <span className="barra estimada possivel" style={{ right: 0, width: pct(cen.parada.max, total) }} />
              <span className="barra estimada" style={{ right: 0, width: pct(cen.parada.min, total) }} />
            </span>
          </div>
        ))}
      </div>
      <p className="evitar-pi">ponto de impacto</p>
    </section>
  );
}
