import { BadRequestException } from '@nestjs/common';
import { META_WHATSAPP_MEDIA_MAX_BYTES } from 'src/integrations/meta/utils/meta-media.constants';
import {
  assertMediaWithinMetaLimit,
  buildSafeMediaFileName,
  detectContentTypeFromMagicBytes,
  resolveMediaContentType,
} from 'src/integrations/meta/utils/meta-media.utils';

const PNG_HEADER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0,
]);

describe('meta-media.utils', () => {
  it('detecta PNG pelos magic bytes', () => {
    expect(detectContentTypeFromMagicBytes(PNG_HEADER)).toBe('image/png');
  });

  it('prefere os magic bytes ao content-type genérico do storage', () => {
    expect(resolveMediaContentType(PNG_HEADER, 'application/octet-stream')).toBe(
      'image/png',
    );
    expect(resolveMediaContentType(Buffer.alloc(16), 'application/octet-stream')).toBe(
      'image/jpeg',
    );
    expect(resolveMediaContentType(Buffer.alloc(16), 'image/jpg; charset=binary')).toBe(
      'image/jpeg',
    );
  });

  it('aceita imagem dentro do limite de 5 MB', () => {
    expect(() =>
      assertMediaWithinMetaLimit(Buffer.alloc(1024), 'image/jpeg', 'IMAGE'),
    ).not.toThrow();
  });

  it('recusa imagem acima de 5 MB com o tamanho na mensagem', () => {
    expect(() =>
      assertMediaWithinMetaLimit(
        Buffer.alloc(META_WHATSAPP_MEDIA_MAX_BYTES.IMAGE + 1),
        'image/jpeg',
        'IMAGE',
      ),
    ).toThrow(BadRequestException);
  });

  it('usa o limite do formato do header, não o do content-type', () => {
    const tenMb = Buffer.alloc(10 * 1024 * 1024);
    expect(() => assertMediaWithinMetaLimit(tenMb, 'video/mp4', 'VIDEO')).not.toThrow();
    expect(() => assertMediaWithinMetaLimit(tenMb, 'video/mp4', 'IMAGE')).toThrow(
      BadRequestException,
    );
  });

  it('gera nome de arquivo seguro com a extensão do tipo real', () => {
    expect(
      buildSafeMediaFileName(
        'https://firebasestorage.googleapis.com/v0/b/app/o/criativos%2Ffoto%20lavanderia?alt=media',
        'image/png',
      ),
    ).toBe('foto_lavanderia.png');
    expect(buildSafeMediaFileName('https://cdn.test/banner.jpg', 'image/jpeg')).toBe(
      'banner.jpg',
    );
  });
});
