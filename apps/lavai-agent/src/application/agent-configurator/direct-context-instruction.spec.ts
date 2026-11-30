import {
  extractPriceFactLines,
  isConfiguratorQuestion,
  tryDirectContextInstruction,
  tryManualContextPersist,
} from './direct-context-instruction';

describe('isConfiguratorQuestion', () => {
  it('trata pergunta sem instrução', () => {
    expect(isConfiguratorQuestion('Qual é a saudação?')).toBe(true);
  });

  it('não trata "deve ser" como pergunta', () => {
    expect(isConfiguratorQuestion('A saudação de abertura deve ser: Olá')).toBe(false);
  });
});

describe('tryDirectContextInstruction', () => {
  it('extrai saudação de abertura', () => {
    const result = tryDirectContextInstruction(
      'A saudação de abertura deve ser: Olá Qualito!',
      'contexto vazio',
    );
    expect(result?.writesContext).toBe(true);
    expect(result?.addition).toContain('Qualito');
  });

  it('sincroniza personaPatch ao definir saudação com nome', () => {
    const result = tryDirectContextInstruction(
      'A saudação de abertura deve ser: Olá! Sou **Qualito**, assistente da lavanderia.',
      '',
    );
    expect(result?.personaPatch?.personaName).toBe('Qualito');
    expect(result?.confirmationMessage).toContain('Qualito');
  });

  it('não grava de novo quando o bloco formatado já está no contexto', () => {
    const context = [
      '### Saudação de abertura',
      'Na primeira resposta da conversa, use exatamente esta mensagem:',
      '',
      'Olá Qualito!',
    ].join('\n');
    const result = tryDirectContextInstruction('A saudação de abertura deve ser: Olá Qualito!', context);
    expect(result?.writesContext).toBe(false);
    expect(result?.confirmationMessage).toContain('já estava');
  });

  it('grava quando só parte do texto aparece no contexto antigo', () => {
    const result = tryDirectContextInstruction(
      'A saudação de abertura deve ser: Olá Qualito!',
      'Olá Qualito! já aparecia solto, sem o bloco de saudação',
    );
    expect(result?.writesContext).toBe(true);
  });

  it('grava parágrafo informativo sem comando mágico', () => {
    const text =
      'no sábado o horário da lavanderia é até às 16h porque a equipe sai mais cedo no fim de semana';
    const result = tryDirectContextInstruction(text, '');
    expect(result?.writesContext).toBe(true);
    expect(result?.confirmationMessage).toContain('Gravei');
  });

  it('não grava pergunta curta', () => {
    expect(tryDirectContextInstruction('Qual é a saudação?', '')).toBeNull();
  });

  it('gravação manual aceita texto curto informativo', () => {
    const result = tryManualContextPersist('Cobertor solteiro custa R$ 40', '');
    expect(result?.writesContext).toBe(true);
  });

  it('grava preços informados em texto livre (cobertor)', () => {
    const text =
      'valor para lavar cobertor de casal o valor para lavar é de R$ 50,00. qual valor do cobertor solteiro? o valor é de R$ 40,00';
    expect(extractPriceFactLines(text)).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/cobertor de casal/i),
        expect.stringMatching(/cobertor solteiro/i),
      ]),
    );
    const result = tryDirectContextInstruction(text, '');
    expect(result?.writesContext).toBe(true);
    expect(result?.addition).toContain('R$ 40,00');
  });
});