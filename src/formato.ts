/** Leitura e escrita de números, datas e listas em português. */

/** Lê número digitado com vírgula ou ponto. Vazio devolve null; texto inválido devolve NaN. */
export function lerNumero(texto: string): number | null {
  let t = texto.trim();
  if (!t) return null;
  if (t.includes(',')) t = t.replaceAll('.', '').replace(',', '.');
  return /^[+-]?\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
}

export const numero = (v: number, casasMin = 0, casasMax = 3): string =>
  v
    .toLocaleString('pt-BR', {
      minimumFractionDigits: casasMin,
      maximumFractionDigits: casasMax,
      useGrouping: false,
    })
    .replace(/^-0$/, '0');

const UNIDADES = [
  'zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze',
  'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove',
];
const DEZENAS = [
  '', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa',
];

/** Extenso de 0 a 199. */
export function extenso(n: number, feminino = false): string {
  if (!Number.isInteger(n) || n < 0 || n > 199) throw new RangeError(`Fora do intervalo: ${n}`);
  if (n === 100) return 'cem';
  if (n > 100) return `cento e ${extenso(n - 100, feminino)}`;
  if (n < 20) {
    if (feminino && n === 1) return 'uma';
    if (feminino && n === 2) return 'duas';
    return UNIDADES[n]!;
  }
  const resto = n % 10;
  const dezena = DEZENAS[Math.floor(n / 10)]!;
  return resto ? `${dezena} e ${extenso(resto, feminino)}` : dezena;
}

export const doisDigitos = (n: number): string => String(n).padStart(2, '0');

/** 5 → "05 (cinco)". */
export const comExtenso = (n: number, feminino = false): string =>
  `${doisDigitos(n)} (${extenso(n, feminino)})`;

const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro',
  'outubro', 'maio', 'dezembro',
];

const partesData = (iso: string): [string, string, string] | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? [m[1]!, m[2]!, m[3]!] : null;
};

/** 2026-05-14 → 14/05/2026. */
export function dataCurta(iso: string): string {
  const p = partesData(iso);
  return p ? `${p[2]}/${p[1]}/${p[0]}` : '';
}

/** 2026-05-14 → 14 de maio de 2026. */
export function dataLonga(iso: string): string {
  const p = partesData(iso);
  return p ? `${p[2]} de ${MESES[Number(p[1]) - 1]} de ${p[0]}` : '';
}

/** 01:40 → "à 01h40min"; 15:25 → "às 15h25min". */
export function horaComCrase(hora: string): string {
  const m = /^(\d{2}):(\d{2})$/.exec(hora);
  return m ? `${m[1] === '01' ? 'à' : 'às'} ${m[1]}h${m[2]}min` : '';
}

/** Data local de hoje em ISO. */
export function hoje(d = new Date()): string {
  return `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}-${doisDigitos(d.getDate())}`;
}

export const horaAgora = (d = new Date()): string =>
  `${doisDigitos(d.getHours())}:${doisDigitos(d.getMinutes())}`;

/** ["a","b","c"] → "a, b e c". */
export function lista(itens: string[], conjuncao = 'e'): string {
  if (itens.length <= 1) return itens[0] ?? '';
  return `${itens.slice(0, -1).join(', ')} ${conjuncao} ${itens.at(-1)}`;
}

/** Garante o ponto final, sem mexer na inicial: para texto que completa uma frase. */
export function comPonto(texto: string): string {
  const t = texto.trim();
  return !t || /[.!?…]["”)]?$/.test(t) ? t : `${t.replace(/[,;:]$/, '')}.`;
}

/** Prepara texto digitado para virar frase própria: maiúscula inicial e ponto final. */
export function frase(texto: string): string {
  const t = comPonto(texto);
  return t && t[0]!.toLocaleUpperCase('pt-BR') + t.slice(1);
}

/** Prepara texto digitado para entrar no meio de uma frase: sem ponto final. */
export const miolo = (texto: string): string => texto.trim().replace(/[.;,\s]+$/, '');

/** Junta frases com espaço, ignorando as vazias. */
export const juntar = (...partes: string[]): string => partes.filter(Boolean).join(' ');
