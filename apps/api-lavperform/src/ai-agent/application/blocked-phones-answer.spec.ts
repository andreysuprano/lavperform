import { BadRequestException } from '@nestjs/common';
import { blockedPhonesAnswer, blockedPhonesFrom } from './blocked-phones-answer';

describe('blockedPhonesAnswer', () => {
  it('grava a lista como CSV padronizado, sem repetidos', () => {
    expect(blockedPhonesAnswer('(11) 99999-8888, 41 3333-4444\n+55 11 99999-8888')).toBe(
      '5511999998888,554133334444',
    );
  });

  it('aceita resposta vazia ou "não tem"', () => {
    expect(blockedPhonesAnswer('  ')).toBe('Não tem');
    expect(blockedPhonesAnswer('não tem')).toBe('Não tem');
    expect(blockedPhonesAnswer('Nenhum')).toBe('Não tem');
  });

  it('recusa item que não é telefone', () => {
    expect(() => blockedPhonesAnswer('11999998888, 123')).toThrow(BadRequestException);
  });
});

describe('blockedPhonesFrom', () => {
  it('lê a lista gravada', () => {
    expect(blockedPhonesFrom('5511999998888,554133334444')).toEqual(['5511999998888', '554133334444']);
  });

  it('não tem nada quando não há resposta', () => {
    expect(blockedPhonesFrom(undefined)).toEqual([]);
    expect(blockedPhonesFrom('Não tem')).toEqual([]);
  });
});
