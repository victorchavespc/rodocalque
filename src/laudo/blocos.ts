/** Representação do laudo em parágrafos, com negrito e lacunas marcados dentro do texto. */

export type TipoBloco =
  | 'paragrafo' | 'titulo' | 'quesito' | 'legenda' | 'data' | 'linha' | 'nome' | 'cadastro' | 'vazio';

export type Topico =
  | 'historico' | 'isolamento' | 'local' | 'vestigios' | 'veiculos' | 'vitimas' | 'velocidade'
  | 'discussao' | 'conclusao' | 'quesitos' | 'fecho';

export interface Bloco {
  topico: Topico;
  tipo: TipoBloco;
  texto: string;
}

export interface Trecho {
  texto: string;
  negrito: boolean;
  lacuna: boolean;
}

// Caracteres de uso privado do Unicode: não aparecem em texto digitado.
const N1 = '\uE000';
const N0 = '\uE001';
const L1 = '\uE002';
const L0 = '\uE003';

export const negrito = (t: string): string => `${N1}${t}${N0}`;
/** Marca um dado que falta e sem o qual a frase não se sustenta. */
export const lacuna = (t: string): string => `${L1}[${t}]${L0}`;

export function trechos(texto: string): Trecho[] {
  const r: Trecho[] = [];
  let b = false;
  let l = false;
  for (const parte of texto.split(/([\uE000-\uE003])/)) {
    if (parte === N1) b = true;
    else if (parte === N0) b = false;
    else if (parte === L1) l = true;
    else if (parte === L0) l = false;
    else if (parte) r.push({ texto: parte, negrito: b, lacuna: l });
  }
  return r;
}

export const textoPuro = (texto: string): string => texto.replace(/[\uE000-\uE003]/g, '');

export const contarLacunas = (blocos: Bloco[]): number =>
  blocos.reduce((n, b) => n + b.texto.split(L1).length - 1, 0);

const escapar = (t: string): string =>
  t.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

const FONTE = "font-family:'Times New Roman',Times,serif;color:#000;line-height:normal";
const ESTILO: Record<TipoBloco, string> = {
  paragrafo: 'margin:0 0 10pt 0;text-align:justify;font-size:12pt',
  titulo: 'margin:0 0 4pt 0;text-align:justify;font-size:12pt',
  quesito: 'margin:0 0 5pt 1.25cm;text-align:justify;font-size:12pt',
  legenda: 'margin:0 0 10pt 0;text-align:center;font-size:11pt',
  data: 'margin:14pt 0 0 0;text-align:center;font-size:12pt',
  vazio: 'margin:0pt 0pt 0pt 0pt;text-align:center;font-size:12pt',
  linha: 'margin:0pt 0pt 0pt 0pt;text-align:center;font-size:12pt',
  nome: 'margin:0pt 0pt 0pt 0pt;text-align:center;font-size:11pt',
  cadastro: 'margin:0pt 0pt 0pt 0pt;text-align:center;font-size:11pt',
};

/** HTML com estilo embutido, para colar no Word preservando fonte, negrito e recuo. */
export function paraHtml(blocos: Bloco[]): string {
  return blocos
    .map((b) => {
      const dentro = trechos(b.texto)
        .map((t) => {
          let h = escapar(t.texto);
          if (t.negrito) h = `<b>${h}</b>`;
          if (t.lacuna) h = `<span style="background:#ff0">${h}</span>`;
          return h;
        })
        .join('');
      return `<p style="${ESTILO[b.tipo]};${FONTE}">${dentro || '&nbsp;'}</p>`;
    })
    .join('\n');
}

export const paraTexto = (blocos: Bloco[]): string =>
  blocos.map((b) => textoPuro(b.texto)).join('\n\n');

/** Documento que o Word abre direto, em A4. */
export const paraDocumento = (blocos: Bloco[]): string =>
  `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head><meta charset="utf-8"><title>Laudo</title>
<style>@page S1{size:21cm 29.7cm;margin:2cm 2cm 2cm 2cm}div.S1{page:S1}</style></head>
<body><div class="S1">
${paraHtml(blocos)}
</div></body></html>`;
