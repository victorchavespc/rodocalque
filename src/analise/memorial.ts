/** Memorial de cálculo em texto, para levar ao laudo. */

import { lerNumero, maiuscula, numero } from '../formato';
import { VERSAO } from '../versao';
import type { Acidente, Calculo } from './acidente';
import { NOME, avaliar, compararComLimite } from './avaliar';

export interface Paragrafo {
  /** Início em negrito. */
  titulo: string;
  texto: string;
}

export function memorialDoCalculo(ac: Acidente, c: Calculo): Paragrafo[] {
  const a = avaliar(ac, c);
  if (a.estado !== 'ok') return [];
  const m = a.memorial;
  const limite = lerNumero(ac.limite);
  const comparacoes = limite
    ? a.saidas.filter((s) => !s.permitida).map((s) => {
        const r = compararComLimite(s, limite);
        const l = `à velocidade regulamentada (${numero(limite)} km/h)`;
        const quem = a.saidas.length > 1 ? `${s.quem}: ` : '';
        return `${quem}${r === 'acima' ? `superior ${l} em toda a faixa` : r === 'dentro' ? `no momento indicado, não superior ${l}, o que não exclui velocidade maior antes dele` : `não permite afirmar se era superior ${l}`}.`;
      })
    : [];
  return [
    { titulo: `${[c.quem.trim(), NOME[c.tipo]].filter(Boolean).join(': ')}`, texto: '' },
    { titulo: 'Expressão:', texto: `${m.expressao}.` },
    { titulo: 'Dados:', texto: `${m.dados.join('; ')}.` },
    { titulo: 'Resultado:', texto: [...m.resultado.map((r) => (/[.]$/.test(r) ? r : `${r}.`)), ...comparacoes].map(maiuscula).join(' ') },
    ...(a.detalhes.length || a.alertas.length ? [{ titulo: 'Observações:', texto: [...a.detalhes, ...a.alertas].join(' ') }] : []),
  ];
}

export function memorial(ac: Acidente, calculos: Calculo[] = ac.calculos): Paragrafo[] {
  const partes = calculos.flatMap((c) => memorialDoCalculo(ac, c));
  if (!partes.length) return [];
  return [
    ...partes,
    {
      titulo: 'Método:',
      texto: `os valores entraram como faixas, e o resultado cobre as combinações extremas, arredondado para fora em km/h inteiros. Cálculos feitos com o programa RodoCalque, versão ${VERSAO}.`,
    },
  ];
}

const escapar = (t: string): string => t.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export const memorialEmTexto = (ps: Paragrafo[]): string =>
  ps.map((p) => (p.texto ? `${p.titulo} ${p.texto}` : `\n${p.titulo}`)).join('\n').trim();

export const memorialEmHtml = (ps: Paragrafo[]): string =>
  ps
    .map(
      (p) =>
        `<p style="margin:${p.texto ? '0pt' : '10pt'} 0pt 4pt 0pt;text-align:justify;font-size:12pt;font-family:'Times New Roman',Times,serif;color:#000;line-height:normal"><b>${escapar(p.titulo)}</b> ${escapar(p.texto)}</p>`,
    )
    .join('\n');
