/** Desenhos de apoio: o que medir em cada vestígio. */

const Seta = () => (
  <defs>
    <marker id="ponta" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M0 0 8 4 0 8z" fill="currentColor" />
    </marker>
  </defs>
);
const cota = { stroke: 'currentColor', strokeWidth: 1.5, markerStart: 'url(#ponta)', markerEnd: 'url(#ponta)' };

export function DiagramaMarca({ arrasto }: { arrasto?: boolean }) {
  return (
    <svg viewBox="0 0 320 110" className="diagrama" role="img"
      aria-label="Meça o comprimento total da marca, do início ao fim, e a inclinação da pista no trecho.">
      <Seta />
      <rect x="0" y="22" width="320" height="50" className="pista" />
      <path d="M0 47H320" className="faixa" strokeDasharray="18 14" />
      {arrasto ? (
        <path d="M50 60l22-3 18 4 26-5 20 4 30-3 24 3 40-4" className="marca fina" />
      ) : (
        <path d="M50 60H230" className="marca" />
      )}
      <rect x="236" y="51" width="46" height="18" rx="4" className="veiculo" />
      <path d="M50 88H230" {...cota} />
      <text x="140" y="104" textAnchor="middle">comprimento</text>
      <text x="50" y="16">início</text>
      <text x="230" y="16" textAnchor="end">fim</text>
    </svg>
  );
}

export function DiagramaCurva() {
  return (
    <svg viewBox="0 0 320 130" className="diagrama" role="img"
      aria-label="Estique a trena em linha reta entre dois pontos da marca: essa é a corda. No meio dela, meça até a marca: essa é a flecha.">
      <Seta />
      <path d="M20 118Q160 -22 300 118" className="marca" fill="none" />
      <path d="M62 82H258" {...cota} />
      <path d="M160 80V52" {...cota} />
      <text x="172" y="71">flecha</text>
      <text x="160" y="102" textAnchor="middle">corda</text>
      <text x="160" y="36" textAnchor="middle">marca do pneu externo</text>
    </svg>
  );
}

export function DiagramaQueda() {
  return (
    <svg viewBox="0 0 320 140" className="diagrama" role="img"
      aria-label="Meça na horizontal da borda até o primeiro contato com o solo e, na vertical, o desnível. Não use a posição final do veículo.">
      <Seta />
      <path d="M0 40H96L112 112H320V140H0Z" className="pista" />
      <path d="M96 38Q180 40 226 110" className="trajeto" fill="none" />
      <circle cx="226" cy="111" r="5" className="ponto" />
      <path d="M98 126H226" {...cota} />
      <path d="M250 42V110" {...cota} />
      <path d="M98 40H256" className="guia" />
      <text x="162" y="122" textAnchor="middle">distância</text>
      <text x="258" y="80">desnível</text>
      <text x="8" y="30">borda da pista</text>
      <text x="236" y="106" className="pequeno" />
    </svg>
  );
}
