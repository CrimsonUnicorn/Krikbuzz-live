import pg from "pg";

export type Pool = pg.Pool;

export function createPool(databaseUrl: string, options: pg.PoolConfig = {}): Pool {
  const pool = new pg.Pool({ connectionString: databaseUrl, ...options });
  pool.on("error", (error) => {
    console.error("Unexpected Postgres pool error", error);
  });
  return pool;
}
