import type { ReactNode } from 'react';
import type { Pendencia, Secao as NomeSecao } from '../caso/pendencias';

export function Secao({
  nome, titulo, abertas, alternar, faltas, children,
}: {
  nome: NomeSecao;
  titulo: string;
  abertas: ReadonlySet<NomeSecao>;
  alternar: (s: NomeSecao) => void;
  faltas: Pendencia[];
  children: ReactNode;
}) {
  const aberta = abertas.has(nome);
  const n = faltas.filter((p) => p.secao === nome).length;
  return (
    <section className="secao" id={`secao-${nome}`}>
      <h2>
        <button type="button" aria-expanded={aberta} onClick={() => alternar(nome)}>
          <span>{titulo}</span>
          <span className={n ? 'conta' : 'conta ok'}>{n ? (n === 1 ? 'falta 1' : `faltam ${n}`) : 'completo'}</span>
        </button>
      </h2>
      {aberta && <div className="secao-corpo">{children}</div>}
    </section>
  );
}
