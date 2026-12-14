import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { MetaAccessIssueService } from '../application/meta-access-issue.service';

/** Confere de manhã se as WABAs ativas ainda respondem, antes dos disparos do dia. */
@Injectable()
export class MetaAccessCheckTasks {
  private readonly logger = new Logger(MetaAccessCheckTasks.name);
  private running = false;

  constructor(private readonly accessIssues: MetaAccessIssueService) {}

  @Cron('40 7 * * *', { timeZone: 'America/Sao_Paulo' })
  async handleMorningCheck(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const result = await this.accessIssues.checkActiveIntegrations();
      this.logger.log(
        `Checagem de WABA: ${result.checked} contas, ${result.lost} perderam acesso, ${result.restored} voltaram`,
      );
    } catch (error) {
      this.logger.error(`Falha na checagem de acesso das WABAs: ${String(error)}`);
    } finally {
      this.running = false;
    }
  }
}
