import { spawnSync } from "node:child_process";

const dbUrl = process.env.DATABASE_URL || "";

// Only run migrations when pointing at a real PostgreSQL database (e.g. Render).
// Skips GitHub Actions CI dummy DATABASE_URL ("file:./dev.db") and offline local builds.
if (!dbUrl.startsWith("postgres://") && !dbUrl.startsWith("postgresql://")) {
  console.log("[deploy-migrate] Skipping DB migration (no PostgreSQL DATABASE_URL configured).");
  process.exit(0);
}

console.log("[deploy-migrate] PostgreSQL DATABASE_URL detected — applying pending Prisma migrations...");

const migrate = spawnSync("npx", ["prisma", "migrate", "deploy"], {
  encoding: "utf-8",
  shell: process.platform === "win32",
});

if (migrate.stdout) process.stdout.write(migrate.stdout);
if (migrate.stderr) process.stderr.write(migrate.stderr);

if (migrate.status === 0) {
  console.log("[deploy-migrate] Prisma migrations applied successfully.");
  process.exit(0);
}

const combinedOutput = `${migrate.stdout || ""}\n${migrate.stderr || ""}`;

// If the database was previously synced with `prisma db push` (no _prisma_migrations baseline),
// fall back to additive-only `prisma db push --skip-generate` (strictly WITHOUT --accept-data-loss).
if (combinedOutput.includes("P3005")) {
  console.log("[deploy-migrate] Existing schema without migration baseline (P3005) — running safe additive `prisma db push --skip-generate`...");
  const push = spawnSync("npx", ["prisma", "db", "push", "--skip-generate"], {
    encoding: "utf-8",
    shell: process.platform === "win32",
  });
  if (push.stdout) process.stdout.write(push.stdout);
  if (push.stderr) process.stderr.write(push.stderr);
  process.exit(push.status ?? 1);
}

process.exit(migrate.status ?? 1);
