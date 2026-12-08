import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CampaignMessagesFilterDto } from './campaign-messages-filter.dto';

describe('CampaignMessagesFilterDto.hasSale', () => {
  const parse = (query: Record<string, string>) => {
    const dto = plainToInstance(CampaignMessagesFilterDto, query);
    return { dto, errors: validateSync(dto) };
  };

  it('lê "true" e "false" da query string', () => {
    expect(parse({ hasSale: 'true' }).dto.hasSale).toBe(true);
    expect(parse({ hasSale: 'false' }).dto.hasSale).toBe(false);
  });

  it('fica ausente quando não vem na query', () => {
    const { dto, errors } = parse({});
    expect(dto.hasSale).toBeUndefined();
    expect(errors).toHaveLength(0);
  });

  it('recusa valor que não é booleano', () => {
    expect(parse({ hasSale: 'talvez' }).errors.map((e) => e.property)).toContain('hasSale');
  });
});
