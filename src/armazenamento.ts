/** Guarda os acidentes só neste aparelho (localStorage). Nada é enviado pela rede. */

import { lerAcidente, type Acidente, type Coeficiente } from './analise/acidente';

const ACIDENTE = 'rodocalque:acidente:';
const COEFICIENTES = 'rodocalque:coeficientes';

const ler = (chave: string): unknown => {
  try {
    return JSON.parse(localStorage.getItem(chave) ?? 'null');
  } catch {
    return null;
  }
};

/** Devolve false se o navegador recusou gravar (espaço esgotado ou armazenamento bloqueado). */
const gravar = (chave: string, valor: unknown): boolean => {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
    return true;
  } catch {
    return false;
  }
};

export function listarAcidentes(): Acidente[] {
  try {
    return Object.keys(localStorage)
      .filter((k) => k.startsWith(ACIDENTE))
      .flatMap((k) => lerAcidente(ler(k)) ?? [])
      .sort((a, b) => b.alteradoEm - a.alteradoEm);
  } catch {
    return [];
  }
}

export const abrirAcidente = (id: string): Acidente | null => lerAcidente(ler(ACIDENTE + id));
export const salvarAcidente = (a: Acidente): boolean => gravar(ACIDENTE + a.id, a);
export const apagarAcidente = (id: string): void => localStorage.removeItem(ACIDENTE + id);
export const ehChaveDoAcidente = (chave: string | null, id: string): boolean => chave === ACIDENTE + id;

const texto = (v: unknown): string => (typeof v === 'string' ? v : '');
const lerCoeficientes = (v: unknown): Coeficiente[] =>
  (Array.isArray(v) ? v : [])
    .filter((x) => x && typeof x === 'object' && typeof x.id === 'string')
    .map((x) => ({ id: x.id, descricao: texto(x.descricao), min: texto(x.min), max: texto(x.max), fonte: texto(x.fonte) }));

export const abrirCoeficientes = (): Coeficiente[] => lerCoeficientes(ler(COEFICIENTES));
export const salvarCoeficientes = (c: Coeficiente[]): boolean => gravar(COEFICIENTES, c);

/* ---------- Arquivos ---------- */

export const copiaCompleta = () => ({
  tipo: 'rodocalque-copia',
  acidentes: listarAcidentes(),
  coeficientes: abrirCoeficientes(),
});

/** Lê um arquivo exportado: um acidente ou a cópia completa. Null se não for do RodoCalque. */
export function lerArquivo(conteudo: string): { acidentes: Acidente[]; coeficientes: Coeficiente[] } | null {
  let bruto: unknown;
  try {
    bruto = JSON.parse(conteudo);
  } catch {
    return null;
  }
  const o = bruto as Record<string, unknown> | null;
  if (o?.tipo === 'rodocalque-copia' && Array.isArray(o.acidentes))
    return { acidentes: o.acidentes.flatMap((a) => lerAcidente(a) ?? []), coeficientes: lerCoeficientes(o.coeficientes) };
  const a = lerAcidente(bruto);
  return a ? { acidentes: [a], coeficientes: [] } : null;
}

export function baixar(nome: string, conteudo: string): void {
  const url = URL.createObjectURL(new Blob([conteudo], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const nomeDeArquivo = (a: Acidente): string =>
  `rodocalque-${(a.titulo.trim() || a.id).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60)}.json`;

/** Copia com formatação; se a API recusar, usa a seleção da própria página. */
export async function copiarFormatado(html: string, puro: string): Promise<boolean> {
  try {
    await navigator.clipboard.write([
      new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([puro], { type: 'text/plain' }),
      }),
    ]);
    return true;
  } catch {
    const caixa = document.createElement('div');
    caixa.innerHTML = html;
    caixa.style.cssText = 'position:fixed;left:-9999px;top:0;background:#fff';
    document.body.append(caixa);
    const selecao = getSelection();
    selecao?.selectAllChildren(caixa);
    const ok = document.execCommand('copy');
    selecao?.removeAllRanges();
    caixa.remove();
    return ok;
  }
}
