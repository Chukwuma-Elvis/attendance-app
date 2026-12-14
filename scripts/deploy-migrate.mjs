import { spawnSync } from "node:child_process";

const rawDbUrl =
  process.env.DATABASE_URL_UNPOOLED ||
  process.env.DIRECT_URL ||
  process.env.DATABASE_URL ||
  "";

// Only run migrations when pointing at a real PostgreSQL database (e.g. Neon on Vercel / Render).
// Skips GitHub Actions CI dummy DATABASE_URL ("file:./dev.db") and offline local builds.
if (!rawDbUrl.startsWith("postgres://") && !rawDbUrl.startsWith("postgresql://")) {
  console.log("[deploy-migrate] Skipping DB migration (no PostgreSQL DATABASE_URL configured).");
  process.exit(0);
}

// Neon pooled URLs contain "-pooler." (PgBouncer transaction mode), which breaks session-level
// pg_advisory_lock in `prisma migrate deploy`. Derive the direct Neon host when needed.
let migrationUrl = rawDbUrl;
if (migrationUrl.includes("-pooler.") && migrationUrl.includes("neon.tech")) {
  migrationUrl = migrationUrl.replace("-pooler.", ".");
  console.log("[deploy-migrate] Derived direct Neon connection URL for migration.");
}

const migrateEnv = {
  ...process.env,
  DATABASE_URL: migrationUrl,
  PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK: "1",
};

function runPrisma(args) {
  const res = spawnSync("npx", ["prisma", ...args], {
    encoding: "utf-8",
    shell: process.platform === "win32",
    env: migrateEnv,
  });
  if (res.stdout) process.stdout.write(res.stdout);
  if (res.stderr) process.stderr.write(res.stderr);
  return {
    status: res.status ?? 1,
    output: `${res.stdout || ""}\n${res.stderr || ""}`,
  };
}

console.log("[deploy-migrate] PostgreSQL DATABASE_URL detected — applying pending Prisma migrations...");

let migrate = runPrisma(["migrate", "deploy"]);

// Retry once on transient Neon cold-start / timeout (P1002)
if (migrate.status !== 0 && migrate.output.includes("P1002")) {
  console.log("[deploy-migrate] Transient timeout (P1002) — retrying migration once...");
  migrate = runPrisma(["migrate", "deploy"]);
}

if (migrate.status === 0) {
  console.log("[deploy-migrate] Prisma migrations applied successfully.");
  process.exit(0);
}

// If the database was previously synced with `prisma db push` (no _prisma_migrations baseline),
// fall back to additive-only `prisma db push --skip-generate` (strictly WITHOUT --accept-data-loss).
if (migrate.output.includes("P3005")) {
  console.log("[deploy-migrate] Existing schema without migration baseline (P3005) — running safe additive `prisma db push --skip-generate`...");
  const push = runPrisma(["db", "push", "--skip-generate"]);
  process.exit(push.status);
}

process.exit(migrate.status);
