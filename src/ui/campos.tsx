import { useId, type ReactNode } from 'react';
import { lerNumero } from '../formato';

interface Base {
  rotulo: string;
  valor: string;
  mudar: (v: string) => void;
  dica?: string;
}

export function Texto({
  rotulo, valor, mudar, dica, linhas, sugestoes, exemplo, tipo = 'text', acao,
}: Base & {
  linhas?: number;
  sugestoes?: readonly string[];
  exemplo?: string;
  tipo?: 'text' | 'date' | 'time';
  acao?: ReactNode;
}) {
  const id = useId();
  const comum = {
    id,
    value: valor,
    placeholder: exemplo,
    'aria-describedby': dica ? `${id}-d` : undefined,
    onChange: (e: { target: { value: string } }) => mudar(e.target.value),
  };
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      <div className="linha">
        {linhas ? (
          <textarea rows={linhas} {...comum} />
        ) : (
          <input type={tipo} list={sugestoes ? `${id}-l` : undefined} autoComplete="off" {...comum} />
        )}
        {acao}
      </div>
      {sugestoes && (
        <datalist id={`${id}-l`}>
          {sugestoes.map((s) => <option key={s} value={s} />)}
        </datalist>
      )}
      {dica && <p className="dica" id={`${id}-d`}>{dica}</p>}
    </div>
  );
}

export function Numero({
  rotulo, valor, mudar, dica, unidade, margem,
}: Base & { unidade: string; margem?: { valor: string; mudar: (v: string) => void } }) {
  const id = useId();
  const ruim = (t: string) => Number.isNaN(lerNumero(t) ?? 0);
  const invalido = ruim(valor) || (margem !== undefined && ruim(margem.valor));
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      <div className="linha">
        <span className="medida">
          <input
            id={id} inputMode="decimal" autoComplete="off" value={valor} aria-invalid={ruim(valor)}
            aria-describedby={dica || invalido ? `${id}-d` : undefined}
            onChange={(e) => mudar(e.target.value)}
          />
          <span className="unidade">{unidade}</span>
        </span>
        {margem && (
          <span className="medida margem">
            <span className="unidade" aria-hidden="true">±</span>
            <input
              inputMode="decimal" autoComplete="off" value={margem.valor} aria-label={`Margem: ${rotulo}`}
              aria-invalid={ruim(margem.valor)} onChange={(e) => margem.mudar(e.target.value)}
            />
            <span className="unidade">{unidade}</span>
          </span>
        )}
      </div>
      {invalido ? (
        <p className="dica erro" id={`${id}-d`}>Use só o número, com vírgula. Ex.: 7,9</p>
      ) : (
        dica && <p className="dica" id={`${id}-d`}>{dica}</p>
      )}
    </div>
  );
}

/** Opções em botões grandes. Tocar de novo na opção marcada limpa a resposta. */
export function Escolha<T extends string>({
  rotulo, valor, opcoes, mudar, dica,
}: {
  rotulo: string;
  valor: T;
  opcoes: readonly (readonly [T, string])[];
  mudar: (v: T) => void;
  dica?: string;
}) {
  const id = useId();
  return (
    <div className="campo" role="group" aria-labelledby={id}>
      <span className="rotulo" id={id}>{rotulo}</span>
      <div className="opcoes">
        {opcoes.map(([v, nome]) => (
          <button
            key={v} type="button" aria-pressed={valor === v}
            onClick={() => mudar(valor === v ? ('' as T) : v)}
          >
            {nome}
          </button>
        ))}
      </div>
      {dica && <p className="dica">{dica}</p>}
    </div>
  );
}

export const SIM_NAO = [['sim', 'Sim'], ['nao', 'Não']] as const;

export function Selecao<T extends string>({
  rotulo, valor, opcoes, mudar, vazio, dica,
}: {
  rotulo: string;
  valor: T;
  opcoes: readonly (readonly [T, string])[];
  mudar: (v: T) => void;
  vazio?: string;
  dica?: string;
}) {
  const id = useId();
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      <select id={id} value={valor} onChange={(e) => mudar(e.target.value as T)}>
        {vazio !== undefined && <option value="">{vazio}</option>}
        {opcoes.map(([v, nome]) => <option key={v} value={v}>{nome}</option>)}
      </select>
      {dica && <p className="dica">{dica}</p>}
    </div>
  );
}

export function Marcar({ rotulo, valor, mudar }: { rotulo: string; valor: boolean; mudar: (v: boolean) => void }) {
  return (
    <label className="marcar">
      <input type="checkbox" checked={valor} onChange={(e) => mudar(e.target.checked)} />
      <span>{rotulo}</span>
    </label>
  );
}
