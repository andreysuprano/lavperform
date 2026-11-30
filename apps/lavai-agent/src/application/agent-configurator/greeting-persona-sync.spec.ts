import { extractAssistantNameFromGreeting, greetingPersonaPatch } from './greeting-persona-sync';

describe('extractAssistantNameFromGreeting', () => {
  it('extrai Qualito com negrito markdown', () => {
    const text =
      'Olá! Seja bem-vindo(a) à Quali Clean! Sou **Qualito**, seu assistente virtual da lavanderia.';
    expect(extractAssistantNameFromGreeting(text)).toBe('Qualito');
  });

  it('não confunde com assistente virtual genérico', () => {
    expect(extractAssistantNameFromGreeting('Sou a Lili, assistente virtual da lavanderia')).toBe('Lili');
  });
});

describe('greetingPersonaPatch', () => {
  it('preenche nome e welcomeMessage', () => {
    const patch = greetingPersonaPatch('Olá! Sou **Qualito**, prazer!');
    expect(patch?.personaName).toBe('Qualito');
    expect(patch?.welcomeMessage).toContain('Qualito');
  });
});