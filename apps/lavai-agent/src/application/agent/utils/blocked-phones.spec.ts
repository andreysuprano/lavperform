import { isBlockedPhone, normalizePhoneList } from './blocked-phones';

describe('normalizePhoneList', () => {
  it('padroniza uma lista separada por vírgula, com máscara e sem DDI', () => {
    expect(normalizePhoneList('(11) 99999-8888, 41 3333-4444; +55 21 98888-7777')).toEqual({
      phones: ['5511999998888', '554133334444', '5521988887777'],
      invalid: [],
    });
  });

  it('aceita array, remove repetidos e separa o que não é telefone', () => {
    expect(normalizePhoneList(['11999998888', '5511999998888', 'abc', '123'])).toEqual({
      phones: ['5511999998888'],
      invalid: ['abc', '123'],
    });
  });

  it('mantém DDI estrangeiro quando vem com +', () => {
    expect(normalizePhoneList('+1 202 555 0100').phones).toEqual(['12025550100']);
  });

  it('lista vazia fica vazia', () => {
    expect(normalizePhoneList('  ')).toEqual({ phones: [], invalid: [] });
  });
});

describe('isBlockedPhone', () => {
  const blocked = ['5511999998888'];

  it('bloqueia o mesmo número em outro formato', () => {
    expect(isBlockedPhone(['11999998888'], blocked)).toBe(true);
    expect(isBlockedPhone(['5511999998888@s.whatsapp.net'], blocked)).toBe(true);
  });

  it('bloqueia o celular que chega sem o nono dígito', () => {
    expect(isBlockedPhone(['551199998888'], blocked)).toBe(true);
    expect(isBlockedPhone(['5511999998888'], ['551199998888'])).toBe(true);
  });

  it('não bloqueia outro número nem lista vazia', () => {
    expect(isBlockedPhone(['5511999997777'], blocked)).toBe(false);
    expect(isBlockedPhone(['5511999998888'], [])).toBe(false);
    expect(isBlockedPhone([null, ''], blocked)).toBe(false);
  });
});
