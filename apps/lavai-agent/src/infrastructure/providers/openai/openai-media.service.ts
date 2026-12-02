import { Injectable, Logger } from '@nestjs/common';
import OpenAI from 'openai';
import { toFile } from 'openai';
import type { MediaProcessorPort } from '../../../application/webhook/ports/media-processor.port';
import { AGENT_MODEL } from '../../../application/agent/agent-model-defaults';

/**
 * Implementa MediaProcessorPort:
 *  - Whisper da OpenAI (audio.transcriptions) para transcrição de áudio
 *  - GLM 5.3 Flash via OpenRouter (chat.completions) para interpretação de imagens e frames de vídeo
 */
@Injectable()
export class OpenAiMediaService implements MediaProcessorPort {
  private readonly logger = new Logger(OpenAiMediaService.name);
  private readonly client: OpenAI;
  private readonly visionClient: OpenAI;

  constructor() {
    this.client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
    this.visionClient = new OpenAI({
      baseURL: process.env.OPENROUTER_BASE_URL ?? 'https://openrouter.ai/api/v1',
      apiKey: process.env.OPENROUTER_API_KEY ?? '',
      defaultHeaders: {
        'HTTP-Referer': process.env.OPENROUTER_APP_URL ?? 'https://lavperform.com',
        'X-Title': process.env.OPENROUTER_APP_NAME ?? 'lavai-agent',
      },
    });
  }

  async transcribeAudio(audioBuffer: Buffer, mimeType: string, filename: string): Promise<string> {
    this.logger.log(`Transcrevendo áudio: ${filename} (${mimeType}, ${audioBuffer.length} bytes)`);

    const file = await toFile(audioBuffer, filename, { type: mimeType });

    const transcription = await this.client.audio.transcriptions.create({
      file,
      model: 'whisper-1',
      response_format: 'text',
    }) as unknown as string;

    this.logger.log(`Transcrição concluída: "${transcription.slice(0, 80)}..."`);
    return transcription;
  }

  async interpretImage(imageBase64: string, mimeType: string, extractionPrompt: string): Promise<string> {
    this.logger.log(`Interpretando imagem via Vision (${mimeType})`);

    const imageUrl = `data:${mimeType};base64,${imageBase64}`;

    const response = await this.visionClient.chat.completions.create({
      model: AGENT_MODEL,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: extractionPrompt,
            },
            {
              type: 'image_url',
              image_url: { url: imageUrl, detail: 'auto' },
            },
          ],
        },
      ],
      max_tokens: 1024,
    });

    const result = response.choices[0]?.message?.content ?? '';
    this.logger.log(`Interpretação concluída: "${result.slice(0, 80)}..."`);
    return result;
  }
}
