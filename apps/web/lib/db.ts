import postgres from "postgres";

const DATABASE_URL = process.env.DATABASE_URL;

// Singleton — reused across hot reloads in dev
declare global {
  // eslint-disable-next-line no-var
  var _pgClient: postgres.Sql | undefined;
}

function createClient(): postgres.Sql | null {
  if (!DATABASE_URL) return null;
  return postgres(DATABASE_URL, {
    max: 5,
    idle_timeout: 30,
    connect_timeout: 5,
  });
}

export const db: postgres.Sql | null =
  global._pgClient ?? (global._pgClient = createClient() ?? undefined) ?? null;

export const hasDb = db !== null;
