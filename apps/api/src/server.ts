import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildApp } from "./app";
import { loadConfig } from "./config";
import { createPool } from "./db/pool";
import { seedAdmin } from "./modules/auth/seed";

const envFile = fileURLToPath(new URL("../../../.env", import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

const config = loadConfig();
const db = createPool(config.databaseUrl);
const app = buildApp({ config, db }, { logger: true });
app.addHook("onClose", () => db.end());
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.once(signal, () => {
    void app.close();
  });

if (config.adminEmail && config.adminPassword) {
  const result = await seedAdmin(db, config.adminEmail, config.adminPassword);
  if (result === "email-taken") {
    app.log.warn("Admin not seeded: ADMIN_EMAIL already belongs to a non-admin account");
  }
}

app.listen({ port: config.port, host: "0.0.0.0" }).catch((error) => {
  app.log.error(error);
  process.exit(1);
});
