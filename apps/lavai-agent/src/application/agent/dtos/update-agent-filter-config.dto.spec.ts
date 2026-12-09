import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateAgentFilterConfigDto } from './update-agent-filter-config.dto';

const phones = (n: number) =>
  Array.from({ length: n }, (_, i) => `55119${String(i).padStart(8, '0')}`);

describe('UpdateAgentFilterConfigDto', () => {
  it('aceita 2000 telefones bloqueados', async () => {
    const dto = plainToInstance(UpdateAgentFilterConfigDto, { blockedPhones: phones(2000) });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('recusa 2001 telefones bloqueados', async () => {
    const dto = plainToInstance(UpdateAgentFilterConfigDto, { blockedPhones: phones(2001) });
    const errors = await validate(dto);
    expect(errors.some((error) => error.property === 'blockedPhones')).toBe(true);
  });
});
