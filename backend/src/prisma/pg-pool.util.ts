import { Pool } from 'pg';

export function createPgPool(connectionString: string): Pool {
  const needsSsl =
    process.env.NODE_ENV === 'production' ||
    connectionString.includes('render.com') ||
    /sslmode=(require|verify-full|verify-ca)/i.test(connectionString);

  return new Pool({
    connectionString,
    ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
  });
}
