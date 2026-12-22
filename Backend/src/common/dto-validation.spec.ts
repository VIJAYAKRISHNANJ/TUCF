import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RegisterDto } from '../auth/Dto/register.dto';
import { LoginDto } from '../auth/Dto/login.dto';
import { ApplyJobDto } from '../jobs/dto/apply-job.dto';
import { UpgradeSubscriptionDto } from '../subscription/dto/upgrade-subscription.dto';

// Same steps the ValidationPipe runs: plain JSON -> DTO instance (transforms) -> validate.
async function check<T extends object>(cls: new () => T, body: object) {
  const dto = plainToInstance(cls, body);
  const errors = await validate(dto, { whitelist: true });
  return { dto, fields: errors.map((e) => e.property) };
}

const goodRegister = {
  name: 'Asha',
  email: 'asha@example.com',
  password: 'longenough',
};

describe('RegisterDto', () => {
  it('accepts a valid body', async () => {
    expect((await check(RegisterDto, goodRegister)).fields).toEqual([]);
  });

  it.each([
    ['email', { ...goodRegister, email: 'not-an-email' }],
    ['password', { ...goodRegister, password: 'short' }],
    ['password', { ...goodRegister, password: 'x'.repeat(73) }],
    ['name', { ...goodRegister, name: '   ' }],
    ['name', { email: goodRegister.email, password: goodRegister.password }],
  ])('rejects a bad %s', async (field, body) => {
    expect((await check(RegisterDto, body)).fields).toContain(field);
  });

  it('trims name and email', async () => {
    const { dto, fields } = await check(RegisterDto, {
      ...goodRegister,
      name: '  Asha  ',
      email: '  asha@example.com ',
    });
    expect(fields).toEqual([]);
    expect(dto.name).toBe('Asha');
    expect(dto.email).toBe('asha@example.com');
  });
});

describe('LoginDto', () => {
  it('accepts any non-empty password (rules are not revealed at login)', async () => {
    expect(
      (await check(LoginDto, { email: 'a@b.co', password: 'x' })).fields,
    ).toEqual([]);
  });

  it('rejects a missing password', async () => {
    expect((await check(LoginDto, { email: 'a@b.co' })).fields).toContain(
      'password',
    );
  });
});

describe('ApplyJobDto', () => {
  it('rejects blank fields', async () => {
    const { fields } = await check(ApplyJobDto, {
      jobId: '1',
      title: ' ',
      company: '',
    });
    expect(fields).toEqual(expect.arrayContaining(['title', 'company']));
  });
});

describe('UpgradeSubscriptionDto', () => {
  it('accepts lower-case plan names', async () => {
    const { dto, fields } = await check(UpgradeSubscriptionDto, {
      plan: 'pro',
    });
    expect(fields).toEqual([]);
    expect(dto.plan).toBe('PRO');
  });

  it('rejects unknown plans', async () => {
    expect(
      (await check(UpgradeSubscriptionDto, { plan: 'gold' })).fields,
    ).toContain('plan');
  });
});
