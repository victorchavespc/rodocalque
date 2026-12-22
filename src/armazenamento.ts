/** Guarda os casos só neste aparelho (localStorage). Nada é enviado pela rede. */

import { lerCaso, type Ajustes, type Caso, type Coeficiente } from './caso/caso';

const CASO = 'rodocalque:caso:';
const AJUSTES = 'rodocalque:ajustes';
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

export function listarCasos(): Caso[] {
  try {
    return Object.keys(localStorage)
      .filter((k) => k.startsWith(CASO))
      .flatMap((k) => lerCaso(ler(k)) ?? [])
      .sort((a, b) => b.alteradoEm - a.alteradoEm);
  } catch {
    return [];
  }
}

export const abrirCaso = (id: string): Caso | null => lerCaso(ler(CASO + id));
export const salvarCaso = (c: Caso): boolean => gravar(CASO + c.id, c);
export const apagarCaso = (id: string): void => localStorage.removeItem(CASO + id);
export const ehChaveDoCaso = (chave: string | null, id: string): boolean => chave === CASO + id;

const texto = (v: unknown): string => (typeof v === 'string' ? v : '');

const lerAjustes = (v: unknown): Ajustes => {
  const o = (v ?? {}) as Record<string, unknown>;
  return { nome: texto(o.nome), cadastro: texto(o.cadastro), cidade: texto(o.cidade) };
};
const lerCoeficientes = (v: unknown): Coeficiente[] =>
  (Array.isArray(v) ? v : [])
    .filter((x) => x && typeof x === 'object' && typeof x.id === 'string')
    .map((x) => ({
      id: x.id, descricao: texto(x.descricao), min: texto(x.min), max: texto(x.max), fonte: texto(x.fonte),
    }));

export const abrirAjustes = (): Ajustes => lerAjustes(ler(AJUSTES));
export const salvarAjustes = (a: Ajustes): boolean => gravar(AJUSTES, a);
export const abrirCoeficientes = (): Coeficiente[] => lerCoeficientes(ler(COEFICIENTES));
export const salvarCoeficientes = (c: Coeficiente[]): boolean => gravar(COEFICIENTES, c);

/* ---------- Arquivos ---------- */

export interface Copia {
  tipo: 'rodocalque-copia';
  casos: Caso[];
  ajustes: Ajustes;
  coeficientes: Coeficiente[];
}

export const copiaCompleta = (): Copia => ({
  tipo: 'rodocalque-copia',
  casos: listarCasos(),
  ajustes: abrirAjustes(),
  coeficientes: abrirCoeficientes(),
});

/** Lê um arquivo exportado: um caso ou a cópia completa. Null se não for do RodoCalque. */
export function lerArquivo(conteudo: string): { casos: Caso[]; copia?: Pick<Copia, 'ajustes' | 'coeficientes'> } | null {
  let bruto: unknown;
  try {
    bruto = JSON.parse(conteudo);
  } catch {
    return null;
  }
  const o = bruto as Record<string, unknown> | null;
  if (o?.tipo === 'rodocalque-copia' && Array.isArray(o.casos))
    return {
      casos: o.casos.flatMap((c) => lerCaso(c) ?? []),
      copia: { ajustes: lerAjustes(o.ajustes), coeficientes: lerCoeficientes(o.coeficientes) },
    };
  const caso = lerCaso(bruto);
  return caso ? { casos: [caso] } : null;
}

export function baixar(nome: string, conteudo: string, tipo: string): void {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const nomeDeArquivo = (c: Caso, extensao: string): string =>
  `rodocalque-${(c.numero || c.natureza || c.id).trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60)}.${extensao}`;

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
