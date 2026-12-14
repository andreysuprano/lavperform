import { isMetaAssetAccessError, metaGraphErrorMessage } from 'src/integrations/meta/utils/meta-access-error';

function graphError(code: number, subcode?: number, message = 'falhou') {
  return { response: { data: { error: { code, error_subcode: subcode, message } } } };
}

describe('isMetaAssetAccessError', () => {
  it('reconhece a WABA inacessível (code 100, subcode 33)', () => {
    const error = graphError(
      100,
      33,
      "Unsupported post request. Object with ID '3708988095909840' does not exist",
    );
    expect(isMetaAssetAccessError(error)).toBe(true);
    expect(metaGraphErrorMessage(error)).toContain('3708988095909840');
  });

  it('reconhece token inválido', () => {
    expect(isMetaAssetAccessError(graphError(190))).toBe(true);
  });

  it('ignora rejeição de conteúdo do template', () => {
    expect(isMetaAssetAccessError(graphError(100, 2388023, 'categoria inválida'))).toBe(false);
    expect(isMetaAssetAccessError(new Error('timeout'))).toBe(false);
  });
});
