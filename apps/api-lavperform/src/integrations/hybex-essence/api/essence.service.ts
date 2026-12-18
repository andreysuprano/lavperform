import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { catchError, firstValueFrom } from 'rxjs';
import { formatError } from '../../../common/utils/formatters';
import {
  sleep as paceSleep,
  with429Retry,
} from '../../sales-import/partner-http-pace';
import {
  EssenceCliente,
  EssenceCredentials,
  EssenceTicket,
} from './essence.types';
import {
  EssenceRateLimitError,
  parseEssenceSelectRows,
} from './essence-select.util';

const DEFAULT_BASE_URL = 'https://viewinterface-essence.hybex.com.br';
/** View Essence: limite de ~20 chamadas/min — intervalo seguro entre páginas. */
const INTER_REQUEST_DELAY_MS = Number(
  process.env.HYBEX_ESSENCE_REQUEST_DELAY_MS ?? 3_200,
);
const RATE_LIMIT_COOLDOWN_MS = Number(
  process.env.HYBEX_ESSENCE_RATE_LIMIT_COOLDOWN_MS ?? 65_000,
);
const RATE_LIMIT_MAX_RETRIES = 8;
const TICKETS_PAGE_SIZE = 50;
const CUSTOMERS_PAGE_SIZE = 50;

export function nextUtcDateOnly(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, day));
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}

@Injectable()
export class EssenceService {
  private readonly logger = new Logger(EssenceService.name);
  private readonly baseUrl: string;

  constructor(private readonly httpService: HttpService) {
    this.baseUrl = process.env.HYBEX_ESSENCE_API_URL ?? DEFAULT_BASE_URL;
  }

  async listTicketsInDateRange(
    credentials: EssenceCredentials,
    startDate: string,
    endDate: string,
  ): Promise<EssenceTicket[]> {
    const start = `${startDate} 00:00:00`;
    const end = `${nextUtcDateOnly(endDate)} 00:00:00`;
    const all: EssenceTicket[] = [];
    let page = 1;

    for (;;) {
      const pageRows = await this.select<EssenceTicket>(
        credentials,
        'pAPI_Tickets',
        [
          credentials.storeGuid,
          credentials.integrationKey,
          page,
          TICKETS_PAGE_SIZE,
          '',
          '',
          start,
          end,
        ],
      );
      all.push(...pageRows);
      if (pageRows.length < TICKETS_PAGE_SIZE) break;
      page += 1;
      await this.sleep(INTER_REQUEST_DELAY_MS);
    }

    return all;
  }

  /**
   * Fallback quando a API não aceita intervalo longo — pagina dia a dia.
   */
  async listTicketsForEachDay(
    credentials: EssenceCredentials,
    dates: string[],
  ): Promise<EssenceTicket[]> {
    const bySequencia = new Map<number, EssenceTicket>();
    for (const date of dates) {
      const dayRows = await this.listTicketsForDay(credentials, date);
      for (const ticket of dayRows) {
        bySequencia.set(ticket.Sequencia, ticket);
      }
    }
    return [...bySequencia.values()];
  }

  async listTicketsForDay(
    credentials: EssenceCredentials,
    date: string,
  ): Promise<EssenceTicket[]> {
    const start = `${date} 00:00:00`;
    const end = `${nextUtcDateOnly(date)} 00:00:00`;
    const all: EssenceTicket[] = [];
    let page = 1;

    for (;;) {
      const pageRows = await this.select<EssenceTicket>(
        credentials,
        'pAPI_Tickets',
        [
          credentials.storeGuid,
          credentials.integrationKey,
          page,
          TICKETS_PAGE_SIZE,
          '',
          '',
          start,
          end,
        ],
      );
      all.push(...pageRows);
      if (pageRows.length < TICKETS_PAGE_SIZE) break;
      page += 1;
      await this.sleep(INTER_REQUEST_DELAY_MS);
    }

    return all;
  }

  async listAllCustomers(
    credentials: EssenceCredentials,
  ): Promise<EssenceCliente[]> {
    return this.listCustomers(credentials);
  }

  /** Filtra pela data de cadastro (GMT 0); não traz clientes só alterados. */
  async listCustomersRegisteredBetween(
    credentials: EssenceCredentials,
    startDate: string,
    endDate: string,
  ): Promise<EssenceCliente[]> {
    return this.listCustomers(credentials, [
      '',
      '',
      `${startDate} 00:00:00`,
      `${nextUtcDateOnly(endDate)} 00:00:00`,
    ]);
  }

  async listCustomersByCodes(
    credentials: EssenceCredentials,
    codes: string[],
  ): Promise<EssenceCliente[]> {
    const all: EssenceCliente[] = [];
    for (const code of codes) {
      await this.sleep(INTER_REQUEST_DELAY_MS);
      const rows = await this.select<EssenceCliente>(
        credentials,
        'pAPI_Clientes',
        [
          credentials.storeGuid,
          credentials.integrationKey,
          1,
          CUSTOMERS_PAGE_SIZE,
          code,
        ],
      );
      all.push(...rows.filter((row) => row.Codigo?.trim() === code));
    }
    return all;
  }

  /** Os filtros são posicionais: código, CPF, cadastro inicial, cadastro final. */
  private async listCustomers(
    credentials: EssenceCredentials,
    filters: string[] = [],
  ): Promise<EssenceCliente[]> {
    const all: EssenceCliente[] = [];
    let page = 1;

    for (;;) {
      const pageRows = await this.select<EssenceCliente>(
        credentials,
        'pAPI_Clientes',
        [
          credentials.storeGuid,
          credentials.integrationKey,
          page,
          CUSTOMERS_PAGE_SIZE,
          ...filters,
        ],
      );
      all.push(...pageRows);
      if (pageRows.length < CUSTOMERS_PAGE_SIZE) break;
      page += 1;
      await this.sleep(INTER_REQUEST_DELAY_MS);
    }

    return all;
  }

  private sleep(ms: number): Promise<void> {
    return paceSleep(ms);
  }

  private async select<T>(
    credentials: EssenceCredentials,
    name: string,
    parameters: Array<number | string>,
  ): Promise<T[]> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= RATE_LIMIT_MAX_RETRIES; attempt++) {
      try {
        this.logger.log(`Essence ${name} loja ${credentials.storeGuid}`);

        const response = await with429Retry(
          () =>
            firstValueFrom(
              this.httpService
                .post<unknown>(`${this.baseUrl}/api/View/Select`, { name, parameters }, {
                  headers: {
                    accept: 'application/json',
                    'Content-Type': 'application/json',
                    ApiPassword: credentials.apiPassword,
                  },
                })
                .pipe(
                  catchError((error) => {
                    throw error;
                  }),
                ),
            ),
          { logger: this.logger, sleep: (ms) => this.sleep(ms) },
        );

        const rows = parseEssenceSelectRows<T>(response.data);
        this.logger.log(`Essence ${name}: ${rows.length} registros`);
        return rows;
      } catch (error) {
        if (error instanceof EssenceRateLimitError) {
          lastError = error;
          this.logger.warn(
            `${error.message} — aguardando ${RATE_LIMIT_COOLDOWN_MS}ms (tentativa ${attempt + 1}/${RATE_LIMIT_MAX_RETRIES + 1})`,
          );
          await this.sleep(RATE_LIMIT_COOLDOWN_MS);
          continue;
        }
        const errorMessage = formatError(error);
        this.logger.error(`Erro ao consultar Essence ${name}: ${errorMessage}`);
        throw new Error(
          `Não foi possível consultar Essence ${name}: ${errorMessage}`,
        );
      }
    }

    throw new Error(
      `Não foi possível consultar Essence ${name}: limite de chamadas persistente (${String(lastError)})`,
    );
  }
}