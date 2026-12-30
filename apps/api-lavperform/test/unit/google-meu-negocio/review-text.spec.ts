import {
  originalReviewText,
  withOriginalReviewText,
} from 'src/google-meu-negocio/review-text';

describe('originalReviewText', () => {
  it('remove a tradução que vem depois do texto original', () => {
    expect(
      originalReviewText(
        'Serviço impecável.\n\n(Translated by Google)\nImpeccable service.',
      ),
    ).toBe('Serviço impecável.');
  });

  it('remove a tradução que vem antes do texto original', () => {
    expect(
      originalReviewText(
        '(Translated by Google) Impeccable service.\n\n(Original)\nServiço impecável.',
      ),
    ).toBe('Serviço impecável.');
  });

  it('preserva parágrafos do texto original', () => {
    expect(
      originalReviewText('Ótimo.\n\nVoltarei.\n\n(Translated by Google)\nGreat.'),
    ).toBe('Ótimo.\n\nVoltarei.');
  });

  it('mantém textos sem tradução ou em formato desconhecido', () => {
    expect(originalReviewText('Produto (Original) bom')).toBe(
      'Produto (Original) bom',
    );
    expect(originalReviewText('(Translated by Google) Great')).toBe(
      '(Translated by Google) Great',
    );
    expect(originalReviewText(null)).toBeNull();
  });
});

describe('withOriginalReviewText', () => {
  it('limpa o comentário e a resposta', () => {
    expect(
      withOriginalReviewText({
        reviewId: 'r1',
        comment: 'Ótimo (Translated by Google) Great',
        replyComment: 'Obrigado (Translated by Google) Thanks',
      }),
    ).toEqual({ reviewId: 'r1', comment: 'Ótimo', replyComment: 'Obrigado' });
  });
});
