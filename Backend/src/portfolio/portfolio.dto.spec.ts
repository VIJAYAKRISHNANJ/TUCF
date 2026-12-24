import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SavePortfolioDto } from './dto/portfolio.dto';

/** The validation messages for a request body, flattened. */
async function errorsOf(body: object) {
  const dto = plainToInstance(SavePortfolioDto, body);
  const errors = await validate(dto, { whitelist: true });
  const flat = (list: typeof errors): string[] =>
    list.flatMap((e) => [
      ...Object.values(e.constraints ?? {}),
      ...flat(e.children ?? []),
    ]);
  return { dto, messages: flat(errors) };
}

describe('SavePortfolioDto', () => {
  const valid = { slug: 'asha-rao', displayName: 'Asha Rao' };

  it('accepts a simple portfolio and lower-cases the slug', async () => {
    const { dto, messages } = await errorsOf({ ...valid, slug: ' Asha-Rao ' });
    expect(messages).toEqual([]);
    expect(dto.slug).toBe('asha-rao');
  });

  it.each([
    ['ab', 'The address must be 3 to 40 characters'],
    ['-asha', 'The address can use letters'],
    ['asha--rao', 'The address can use letters'],
    ['asha rao', 'The address can use letters'],
    ['admin', 'That address is reserved'],
  ])('rejects the slug "%s"', async (slug, message) => {
    const { messages } = await errorsOf({ ...valid, slug });
    expect(messages.join(' | ')).toContain(message);
  });

  it('allows only http(s) links, so the public page cannot run a javascript: link', async () => {
    const { messages } = await errorsOf({
      ...valid,
      links: [{ label: 'Click me', url: 'javascript:alert(1)' }],
      projects: [{ name: 'X', url: 'ftp://example.com' }],
    });
    expect(messages).toEqual(
      expect.arrayContaining([
        'A link must start with http:// or https://',
        'A project link must start with http:// or https://',
      ]),
    );
  });

  it('caps the number of projects and links', async () => {
    const { messages } = await errorsOf({
      ...valid,
      projects: Array.from({ length: 13 }, (_, i) => ({ name: `P${i}` })),
      links: Array.from({ length: 9 }, () => ({
        label: 'x',
        url: 'https://example.com',
      })),
    });
    expect(messages.length).toBeGreaterThanOrEqual(2);
  });
});
