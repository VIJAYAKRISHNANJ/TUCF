import { assertTestDatabase } from './test-db';

// The e2e setup wipes tables, so it must refuse any database not named *_test.
describe('assertTestDatabase', () => {
  it('accepts a *_test database', () => {
    expect(
      assertTestDatabase('postgresql://u:p@localhost:5433/tucf_test'),
    ).toBe('tucf_test');
  });

  it.each([
    'postgresql://u:p@localhost:5433/tucf',
    'postgresql://u:p@localhost:5433/tucf_testing',
    'postgresql://u:p@localhost:5433/production',
  ])('refuses %s', (url) => {
    expect(() => assertTestDatabase(url)).toThrow(/Refusing to wipe/);
  });

  it('refuses a missing URL', () => {
    expect(() => assertTestDatabase('')).toThrow(/missing or not a valid URL/);
  });
});
