import { describe, expect, it } from 'vitest';
import {
  comExtenso, dataCurta, dataLonga, extenso, frase, horaComCrase, lerNumero, lista, miolo, numero,
} from './formato';

describe('formato', () => {
  it('lê números com vírgula e recusa texto', () => {
    expect(lerNumero('7,9')).toBe(7.9);
    expect(lerNumero('7.9')).toBe(7.9);
    expect(lerNumero('1.200,5')).toBe(1200.5);
    expect(lerNumero(' -3 ')).toBe(-3);
    expect(lerNumero('')).toBeNull();
    expect(lerNumero('uns 8')).toBeNaN();
    expect(lerNumero('8 m')).toBeNaN();
  });
  it('escreve números com vírgula', () => {
    expect(numero(7.9, 1)).toBe('7,9');
    expect(numero(8, 1)).toBe('8,0');
    expect(numero(-0.0001, 0, 1)).toBe('0');
  });
  it('escreve por extenso, com gênero', () => {
    expect(comExtenso(5, true)).toBe('05 (cinco)');
    expect(comExtenso(2, true)).toBe('02 (duas)');
    expect(comExtenso(21, true)).toBe('21 (vinte e uma)');
    expect(comExtenso(21)).toBe('21 (vinte e um)');
    expect(extenso(100)).toBe('cem');
    expect(extenso(142, true)).toBe('cento e quarenta e duas');
  });
  it('escreve datas e horas', () => {
    expect(dataCurta('2026-05-14')).toBe('14/05/2026');
    expect(dataLonga('2026-03-01')).toBe('01 de março de 2026');
    expect(horaComCrase('01:40')).toBe('à 01h40min');
    expect(horaComCrase('15:25')).toBe('às 15h25min');
    expect(horaComCrase('')).toBe('');
  });
  it('trata listas e frases', () => {
    expect(lista(['a'])).toBe('a');
    expect(lista(['a', 'b', 'c'])).toBe('a, b e c');
    expect(frase('havia óleo na pista')).toBe('Havia óleo na pista.');
    expect(frase('Havia óleo.')).toBe('Havia óleo.');
    expect(frase('  ')).toBe('');
    expect(miolo('em pé, sobre a pista. ')).toBe('em pé, sobre a pista');
  });
});
