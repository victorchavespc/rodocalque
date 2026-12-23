/** Leitura e escrita de números e datas em português. */

/** Lê número digitado com vírgula ou ponto. Vazio devolve null; texto inválido devolve NaN. */
export function lerNumero(texto: string): number | null {
  let t = texto.trim();
  if (!t) return null;
  if (t.includes(',')) t = t.replaceAll('.', '').replace(',', '.');
  return /^[+-]?\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
}

export const numero = (v: number, casasMin = 0, casasMax = 3): string =>
  v
    .toLocaleString('pt-BR', { minimumFractionDigits: casasMin, maximumFractionDigits: casasMax, useGrouping: false })
    .replace(/^-0$/, '0');

/** ["a","b","c"] → "a, b e c". */
export const lista = (itens: string[]): string =>
  itens.length <= 1 ? (itens[0] ?? '') : `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}`;

export const maiuscula = (t: string): string => t.charAt(0).toLocaleUpperCase('pt-BR') + t.slice(1);

/** Carimbo de tempo → 14/05/2026. */
export const dataCurta = (instante: number): string => new Date(instante).toLocaleDateString('pt-BR');

/** Data local de hoje em ISO, para nome de arquivo. */
export function hoje(d = new Date()): string {
  const dois = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
}
