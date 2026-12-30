import {
  describeMetaSocialError,
  MetaSocialApiError,
  translatePublishError,
} from '../../../src/meta-social/meta-social-errors';

describe('describeMetaSocialError', () => {
  it('never answers 401 to the app', () => {
    const body = describeMetaSocialError(
      new MetaSocialApiError('API key inválida.', 401, '/posts'),
    );
    expect(body.statusCode).toBe(502);
    expect(body.action).toBe('retry');
  });

  it('keeps validation messages from the scheduler', () => {
    const body = describeMetaSocialError(
      new MetaSocialApiError(
        'O agendamento precisa estar no futuro.',
        400,
        '/posts',
      ),
    );
    expect(body).toMatchObject({
      statusCode: 400,
      code: 'INVALID_REQUEST',
      message: 'O agendamento precisa estar no futuro.',
    });
  });

  it('asks to reconnect when the Meta token expired', () => {
    const body = describeMetaSocialError(
      new MetaSocialApiError('expired', 422, '/posts/1', { code: 190 }),
    );
    expect(body).toMatchObject({
      code: 'RECONNECT_REQUIRED',
      action: 'connection',
    });
  });

  it('maps rate limits and outages to retry', () => {
    expect(
      describeMetaSocialError(new MetaSocialApiError('x', 429, '/posts')),
    ).toMatchObject({ code: 'RATE_LIMITED', action: 'retry' });
    expect(
      describeMetaSocialError(new MetaSocialApiError('x', 503, '/posts')),
    ).toMatchObject({ code: 'UNAVAILABLE', action: 'retry' });
  });

  it('maps missing items and large files', () => {
    expect(
      describeMetaSocialError(new MetaSocialApiError('x', 404, '/posts/1'))
        .code,
    ).toBe('NOT_FOUND');
    expect(
      describeMetaSocialError(new MetaSocialApiError('x', 413, '/media')).code,
    ).toBe('FILE_TOO_LARGE');
  });
});

describe('translatePublishError', () => {
  it('returns null without an error', () => {
    expect(translatePublishError(null)).toBeNull();
  });

  it('explains known Meta codes', () => {
    expect(translatePublishError('Error validating access token', 190)).toMatch(
      /Reconecte/,
    );
    expect(translatePublishError('(#200) permission', 200)).toMatch(
      /permissão/,
    );
    expect(translatePublishError('limit', 4)).toMatch(/limite/);
  });

  it('recognises media problems by text', () => {
    expect(translatePublishError('The aspect ratio is not supported.')).toMatch(
      /proporção/,
    );
    expect(
      translatePublishError('Container do Instagram falhou com status ERROR'),
    ).toMatch(/arquivo/);
  });

  it('hides unknown technical messages', () => {
    expect(translatePublishError('weird internal thing')).toBe(
      'A Meta não conseguiu publicar este post. Tente novamente.',
    );
  });
});
