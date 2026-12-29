import { ForbiddenException } from '@nestjs/common';
import { CompanyAccessGuard } from 'src/google-meu-negocio/company-access.guard';

describe('CompanyAccessGuard', () => {
  const prisma = { userCompany: { findUnique: jest.fn() } };
  const guard = new CompanyAccessGuard(prisma as never);

  function ctx(userId?: string, companyId?: string) {
    return {
      switchToHttp: () => ({
        getRequest: () => ({ user: { userId }, params: { companyId } }),
      }),
    };
  }

  it('rejects a user from another company', async () => {
    prisma.userCompany.findUnique.mockResolvedValue(null);
    await expect(guard.canActivate(ctx('u1', 'c1') as never)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('allows a linked user', async () => {
    prisma.userCompany.findUnique.mockResolvedValue({ id: 'link' });
    await expect(guard.canActivate(ctx('u1', 'c1') as never)).resolves.toBe(true);
  });
});
