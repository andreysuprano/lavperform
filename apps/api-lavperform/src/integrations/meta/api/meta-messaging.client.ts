import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { AxiosError } from 'axios';
import { firstValueFrom } from 'rxjs';
import { META_MEDIA_HTTP_TIMEOUT_MS } from '../utils/meta-media.constants';
import {
  assertMediaWithinMetaLimit,
  buildSafeMediaFileName,
  resolveMediaContentType,
} from '../utils/meta-media.utils';

export interface MetaMessageContact {
  input: string;
  wa_id: string;
}

export interface MetaMessageResult {
  id: string;
  message_status?: string;
}

export interface MetaSendMessageResponse {
  messaging_product: 'whatsapp';
  contacts?: MetaMessageContact[];
  messages: MetaMessageResult[];
}

export interface MetaTemplateMessageComponent {
  type: string;
  parameters?: Array<Record<string, unknown>>;
  sub_type?: string;
  index?: string;
}

export interface MetaMediaUploadResponse {
  id: string;
}

@Injectable()
export class MetaMessagingClient {
  private readonly baseUrl = 'https://graph.facebook.com/v25.0';
  private readonly logger = new Logger(MetaMessagingClient.name);

  constructor(private readonly httpService: HttpService) {}

  async sendTextMessage(
    phoneNumberId: string,
    to: string,
    text: string,
    accessToken: string,
  ): Promise<MetaSendMessageResponse> {
    const url = `${this.baseUrl}/${phoneNumberId}/messages`;
    const { data } = await firstValueFrom(
      this.httpService.post<MetaSendMessageResponse>(
        url,
        {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to,
          type: 'text',
          text: {
            preview_url: false,
            body: text,
          },
        },
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      ),
    );

    return data;
  }

  async sendTemplateMessage(
    phoneNumberId: string,
    to: string,
    templateName: string,
    languageCode: string,
    components: MetaTemplateMessageComponent[],
    accessToken: string,
  ): Promise<MetaSendMessageResponse> {
    const url = `${this.baseUrl}/${phoneNumberId}/messages`;
    const { data } = await firstValueFrom(
      this.httpService.post<MetaSendMessageResponse>(
        url,
        {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to,
          type: 'template',
          template: {
            name: templateName,
            language: { code: languageCode },
            ...(components.length > 0 ? { components } : {}),
          },
        },
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      ),
    );

    return data;
  }

  /**
   * Faz upload de uma imagem (a partir de uma URL pública) para o endpoint
   * de mídia do Cloud API e retorna o `media_id` que pode ser usado em
   * mensagens (ex: `image.id` no header de um template).
   *
   * Endpoint (v25):
   *   POST /{Phone-Number-ID}/media
   *   Authorization: Bearer <access_token>
   *   multipart/form-data:
   *     - messaging_product=whatsapp
   *     - file=<binário>
   *     - type=<mime-type>
   *
   * Diferente do Resumable Upload API (/{APP_ID}/uploads), o endpoint
   * /media é específico do Cloud API e retorna um `id` numérico válido
   * por ~30 dias para uso em mensagens reais.
   */
  async uploadMediaFromUrl(
    phoneNumberId: string,
    imageUrl: string,
    accessToken: string,
  ): Promise<MetaMediaUploadResponse> {
    const { data: imageData, headers: imageHeaders } = await firstValueFrom(
      this.httpService.get<ArrayBuffer>(imageUrl, {
        responseType: 'arraybuffer',
        timeout: META_MEDIA_HTTP_TIMEOUT_MS,
      }),
    );

    const fileBytes = Buffer.from(imageData);
    // Magic bytes primeiro: URLs do Firebase Storage vêm com
    // `Content-Type: application/octet-stream`.
    const contentType = resolveMediaContentType(
      fileBytes,
      imageHeaders['content-type'] as string | undefined,
    );
    assertMediaWithinMetaLimit(fileBytes, contentType);
    const fileName = buildSafeMediaFileName(imageUrl, contentType);

    this.logger.debug(
      `Upload de mídia para Cloud API: ${fileName} (${fileBytes.length} bytes, ${contentType})`,
    );

    const form = new FormData();
    form.append('messaging_product', 'whatsapp');
    form.append('type', contentType);
    form.append(
      'file',
      new Blob([new Uint8Array(fileBytes)], { type: contentType }),
      fileName,
    );

    const url = `${this.baseUrl}/${phoneNumberId}/media`;
    try {
      const { data } = await firstValueFrom(
        this.httpService.post<MetaMediaUploadResponse>(url, form, {
          headers: { Authorization: `Bearer ${accessToken}` },
          timeout: META_MEDIA_HTTP_TIMEOUT_MS,
          maxBodyLength: Infinity,
          maxContentLength: Infinity,
        }),
      );

      if (!data?.id) {
        throw new Error(
          'Meta /media endpoint não retornou um media id na resposta de upload',
        );
      }

      this.logger.debug(`Media ID obtido em /media: ${data.id}`);
      return data;
    } catch (err) {
      this.logMetaError('upload de mídia em /media', err, {
        phoneNumberId,
        fileName,
        fileLength: fileBytes.length,
        contentType,
      });
      throw err;
    }
  }

  private logMetaError(
    operation: string,
    err: unknown,
    context: Record<string, unknown>,
  ): void {
    const axiosErr = err as AxiosError<{
      error?: {
        message?: string;
        type?: string;
        code?: number;
        error_subcode?: number;
        error_user_msg?: string;
        fbtrace_id?: string;
      };
    }>;
    const metaError = axiosErr?.response?.data?.error;
    const status = axiosErr?.response?.status;

    if (metaError) {
      this.logger.error(
        `Meta recusou ${operation}: status=${status} code=${metaError.code} subcode=${metaError.error_subcode} ` +
          `type=${metaError.type} msg="${metaError.error_user_msg || metaError.message}" ` +
          `fbtrace=${metaError.fbtrace_id} ctx=${JSON.stringify(context)}`,
      );
      return;
    }

    this.logger.error(
      `Falha em ${operation}: status=${status} message=${
        axiosErr?.message
      } body=${JSON.stringify(axiosErr?.response?.data)} ctx=${JSON.stringify(context)}`,
    );
  }
}
