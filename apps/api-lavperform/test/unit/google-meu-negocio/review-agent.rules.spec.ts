import {
  isNewReview,
  needsHumanByStars,
  parseSentiment,
  starCount,
} from 'src/google-meu-negocio/review-agent.rules';

describe('review-agent.rules', () => {
  it('conta as estrelas em inglês do Google', () => {
    expect(starCount('FIVE')).toBe(5);
    expect(starCount('THREE')).toBe(3);
    expect(starCount(null)).toBe(0);
  });

  it('manda 1 a 3 estrelas para a fila da loja', () => {
    expect(needsHumanByStars('ONE')).toBe(true);
    expect(needsHumanByStars('THREE')).toBe(true);
    expect(needsHumanByStars('FOUR')).toBe(false);
    expect(needsHumanByStars('FIVE')).toBe(false);
  });

  it('só trata avaliação criada depois de ligar o agente', () => {
    const enabledAt = new Date('2026-12-29T12:00:00.000Z');
    expect(isNewReview('2026-12-29T12:00:01.000Z', enabledAt)).toBe(true);
    expect(isNewReview('2026-12-29T11:59:59.000Z', enabledAt)).toBe(false);
    expect(isNewReview(null, enabledAt)).toBe(false);
  });

  it('lê o sentimento da IA e manda dúvida para a loja', () => {
    expect(parseSentiment('{"sentiment":"positive"}')).toBe('positive');
    expect(parseSentiment('{"sentiment":"complaint"}')).toBe('complaint');
    expect(parseSentiment('não sei')).toBe('unclear');
  });
});
