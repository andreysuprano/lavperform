import { AutomaticCampaignMapper } from '../../../src/automatic-campaign/infrastructure/persistence/mappers/automatic-campaign.mapper';

const baseRow = {
  id: 'c1',
  name: 'Teste',
  type: 'REACTIVATION',
  channel: 'WHATSAPP_WEB',
  status: 'ACTIVE',
  maxDailySends: 50,
  active: true,
  sendMode: 'COVER_BATCH',
  daysOfWeek: [],
  images: '',
  segmentation: null,
  targetingMode: 'SEGMENTATION',
  messageText: '',
  startDate: new Date(),
  endDate: null,
  companyId: 'co1',
  couponId: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
  lastProcessedAt: null,
} as any;

describe('AutomaticCampaignMapper.toDomain', () => {
  it('mantém o horário fixo de envio', () => {
    const entity = AutomaticCampaignMapper.toDomain({ ...baseRow, sendTimeStart: '10:00', sendTimeEnd: null });
    expect(entity.sendTimeStart).toBe('10:00');
    expect(entity.sendTimeEnd).toBeNull();
  });

  it('mantém o intervalo de envio', () => {
    const entity = AutomaticCampaignMapper.toDomain({ ...baseRow, sendTimeStart: '09:00', sendTimeEnd: '16:00' });
    expect(entity.sendTimeStart).toBe('09:00');
    expect(entity.sendTimeEnd).toBe('16:00');
  });

  it('usa null quando a campanha segue o horário da empresa', () => {
    const entity = AutomaticCampaignMapper.toDomain({ ...baseRow, sendTimeStart: null, sendTimeEnd: null });
    expect(entity.sendTimeStart).toBeNull();
    expect(entity.sendTimeEnd).toBeNull();
  });
});
