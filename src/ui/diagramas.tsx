/** Desenhos de apoio: o que medir em cada vestígio. */

import { lerNumero } from '../formato';
import type { Campos } from '../analise/acidente';

const Seta = () => (
  <defs>
    <marker id="ponta" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M0 0 8 4 0 8z" fill="context-stroke" />
    </marker>
  </defs>
);
const cota = { stroke: 'currentColor', strokeWidth: 1.5, markerStart: 'url(#ponta)', markerEnd: 'url(#ponta)' };

export const DiagramaMarca = () => (
  <svg viewBox="0 0 320 110" className="diagrama" role="img" aria-label="O comprimento vai do início ao fim da marca, no sentido em que o veículo ia.">
    <Seta />
    <rect x="0" y="22" width="320" height="50" className="pista" />
    <path d="M0 47H320" className="faixa" strokeDasharray="18 14" />
    <path d="M50 60H230" className="marca" />
    <rect x="236" y="51" width="46" height="18" rx="4" className="veiculo" />
    <path d="M50 88H230" {...cota} />
    <text x="140" y="104" textAnchor="middle">comprimento</text>
    <text x="50" y="16">início</text>
    <text x="230" y="16" textAnchor="end">fim</text>
  </svg>
);

export const DiagramaCurva = ({ pista }: { pista?: boolean }) => (
  <svg viewBox="0 0 320 130" className="diagrama" role="img" aria-label="Estique a trena em linha reta entre dois pontos do arco: essa é a corda. No meio dela, meça até o arco: essa é a flecha.">
    <Seta />
    <path d="M20 118Q160 -22 300 118" className={pista ? 'faixa' : 'marca'} fill="none" />
    <path d="M62 82H258" {...cota} />
    <path d="M160 80V52" {...cota} />
    <text x="172" y="71">flecha</text>
    <text x="160" y="102" textAnchor="middle">corda</text>
    <text x="160" y="36" textAnchor="middle">{pista ? 'borda ou faixa da pista' : 'marca do pneu externo'}</text>
  </svg>
);

export const DiagramaSalto = () => (
  <svg viewBox="0 0 320 146" className="diagrama" role="img" aria-label="Meça na horizontal da borda até o primeiro contato com o solo e, na vertical, o desnível. Não use a posição final do veículo.">
    <Seta />
    <path d="M0 40H96L112 112H320V146H0Z" className="pista" />
    <path d="M96 38Q180 40 226 110" className="trajeto" fill="none" />
    <circle cx="226" cy="111" r="5" className="ponto" />
    <path d="M98 126H226" {...cota} />
    <path d="M250 42V110" {...cota} />
    <path d="M98 40H256" className="guia" />
    <text x="162" y="139" textAnchor="middle">distância</text>
    <text x="258" y="80">desnível</text>
    <text x="8" y="30">borda</text>
  </svg>
);

export const DiagramaProjecao = () => (
  <svg viewBox="0 0 320 120" className="diagrama" role="img" aria-label="A distância vai do ponto de impacto até o repouso do corpo, somando o voo e o arrasto.">
    <Seta />
    <rect x="0" y="82" width="320" height="38" className="pista" />
    <rect x="8" y="58" width="46" height="24" rx="5" className="veiculo" />
    <path d="M60 56Q120 14 186 80H262" className="trajeto" fill="none" />
    <circle cx="268" cy="79" r="5" className="ponto" />
    <path d="M60 97H268" {...cota} />
    <text x="164" y="114" textAnchor="middle">distância total</text>
    <text x="60" y="20">impacto</text>
    <text x="268" y="66" textAnchor="middle">repouso</text>
  </svg>
);

export const DiagramaVideo = () => (
  <svg viewBox="0 0 320 104" className="diagrama" role="img" aria-label="Escolha dois pontos fixos que aparecem no vídeo e meça a distância entre eles no local.">
    <Seta />
    <rect x="0" y="30" width="320" height="44" className="pista" />
    <rect x="34" y="42" width="46" height="20" rx="4" className="veiculo" />
    <rect x="214" y="42" width="46" height="20" rx="4" className="veiculo claro" />
    <path d="M80 24V80M260 24V80" className="guia" />
    <path d="M80 86H260" {...cota} />
    <text x="170" y="101" textAnchor="middle">distância medida no local</text>
    <text x="80" y="18" textAnchor="middle">1º quadro</text>
    <text x="260" y="18" textAnchor="middle">último quadro</text>
  </svg>
);

/** Desenha as direções como foram digitadas, para a pessoa ver se bate com o croqui. */
export function DiagramaColisao({ c, v1, v2 }: { c: Campos; v1: string; v2: string }) {
  const [cx, cy, R] = [160, 110, 78];
  const n = (k: string) => {
    const x = lerNumero(c[k] ?? '');
    return x === null || Number.isNaN(x) ? null : (x * Math.PI) / 180;
  };
  const ponto = (a: number, r: number) => [cx + r * Math.sin(a), cy - r * Math.cos(a)] as const;
  const entrada = (a: number, classe: string, nome: string) => {
    const [x, y] = ponto(a + Math.PI, R);
    const [x2, y2] = ponto(a + Math.PI, 8);
    const [tx, ty] = ponto(a + Math.PI, R + 12);
    return (
      <g className={classe}>
        <path d={`M${x} ${y}L${x2} ${y2}`} markerEnd="url(#ponta)" />
        <text x={tx} y={ty + 4} textAnchor="middle">{nome}</text>
      </g>
    );
  };
  const saida = (a: number, classe: string) => {
    const [x, y] = ponto(a, 8);
    const [x2, y2] = ponto(a, R);
    return <path className={classe} d={`M${x} ${y}L${x2} ${y2}`} strokeDasharray="7 5" markerEnd="url(#ponta)" />;
  };
  const [e2, s1, s2] = [n('entrada2'), n('saida1'), n('saida2')];
  return (
    <figure className="figura">
      <svg viewBox="0 0 320 220" className="diagrama setas" role="img" aria-label="Direções digitadas: linhas cheias antes da batida, tracejadas depois. V1 sobe na tela.">
        <Seta />
        <circle cx={cx} cy={cy} r="4" className="ponto" />
        {entrada(0, 'seta1', 'V1')}
        {e2 !== null && entrada(e2, 'seta2', 'V2')}
        {s1 !== null && saida(s1, 'seta1')}
        {s2 !== null && saida(s2, 'seta2')}
      </svg>
      <figcaption>
        <span className="chave1">V1: {v1}</span> <span className="chave2">V2: {v2}</span> Linha cheia: antes. Tracejada: depois.
      </figcaption>
    </figure>
  );
}
