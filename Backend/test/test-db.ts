/**
 * Safety check for e2e tests: the test setup empties every table, so it must
 * only ever run against a database whose name ends in "_test".
 * Returns the database name, or throws.
 */
export function assertTestDatabase(url: string): string {
  let dbName: string;
  try {
    dbName = new URL(url).pathname.replace(/^\//, '');
  } catch {
    throw new Error('DATABASE_URL in .env.test is missing or not a valid URL.');
  }
  if (!dbName.endsWith('_test')) {
    throw new Error(
      `Refusing to wipe database "${dbName}": e2e tests only run on a *_test database.`,
    );
  }
  return dbName;
}
