import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function parseArgs(argv: string[]) {
  const confirm = argv.includes("--confirm");
  const deptIdx = argv.indexOf("--department");
  const departmentName = deptIdx !== -1 ? argv[deptIdx + 1] : undefined;
  return { confirm, departmentName };
}

async function main() {
  const { confirm, departmentName } = parseArgs(process.argv.slice(2));
  const now = new Date();
  const todayUTC = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const cutoffISO = todayUTC.toISOString().slice(0, 10);

  let departmentId: string | undefined;
  if (departmentName) {
    const dept = await prisma.department.findFirst({
      where: { name: { equals: departmentName, mode: "insensitive" } },
      select: { id: true, name: true },
    });
    if (!dept) {
      console.error(`Department not found: "${departmentName}"`);
      process.exit(1);
    }
    departmentId = dept.id;
    console.log(`Scope: Department "${dept.name}" (${dept.id})`);
  } else {
    console.log("Scope: ALL departments");
  }

  console.log(`Cutoff date (UTC): < ${cutoffISO} (records on or after ${cutoffISO} are untouched)`);

  const empFilter = departmentId ? { employee: { departmentId } } : {};
  const deptFilter = departmentId ? { departmentId } : {};

  const [infractionCount, lateOrAbsentCount, pendingCount, preservedCount] = await Promise.all([
    prisma.infraction.count({
      where: { ...empFilter, date: { lt: todayUTC } },
    }),
    prisma.attendance.count({
      where: { ...empFilter, date: { lt: todayUTC }, status: { in: ["LATE", "ABSENT"] } },
    }),
    prisma.pendingChange.count({
      where: {
        ...deptFilter,
        status: "PENDING",
        kind: { in: ["ATTENDANCE", "INFRACTION"] },
        createdAt: { lt: todayUTC },
      },
    }),
    prisma.attendance.count({
      where: { ...empFilter, date: { lt: todayUTC }, status: { in: ["PRESENT", "EXCUSED"] } },
    }),
  ]);

  console.log("\nPreview counts:");
  console.log(`  - Infractions (< ${cutoffISO}):                 ${infractionCount}`);
  console.log(`  - LATE / ABSENT attendance (< ${cutoffISO}):    ${lateOrAbsentCount}`);
  console.log(`  - Stale PENDING approvals (< ${cutoffISO}):     ${pendingCount}`);
  console.log(`  - Preserved PRESENT / EXCUSED (< ${cutoffISO}): ${preservedCount} (will NOT be deleted)`);

  if (!confirm) {
    console.log("\nDRY RUN ONLY — no records were modified.");
    console.log("Re-run with --confirm to execute this purge:");
    console.log(
      `  npm run db:purge-deductions -- --confirm${departmentName ? ` --department "${departmentName}"` : ""}`
    );
    return;
  }

  const deleted = await prisma.$transaction(async (tx) => {
    const inf = await tx.infraction.deleteMany({
      where: { ...empFilter, date: { lt: todayUTC } },
    });
    const att = await tx.attendance.deleteMany({
      where: { ...empFilter, date: { lt: todayUTC }, status: { in: ["LATE", "ABSENT"] } },
    });
    const pend = await tx.pendingChange.deleteMany({
      where: {
        ...deptFilter,
        status: "PENDING",
        kind: { in: ["ATTENDANCE", "INFRACTION"] },
        createdAt: { lt: todayUTC },
      },
    });
    return { infractions: inf.count, lateOrAbsent: att.count, pending: pend.count };
  });

  console.log("\nPURGE COMPLETE:");
  console.log(`  - Deleted infractions:            ${deleted.infractions}`);
  console.log(`  - Deleted LATE/ABSENT attendance: ${deleted.lateOrAbsent}`);
  console.log(`  - Deleted stale pending changes:  ${deleted.pending}`);
}

main()
  .catch((err) => {
    console.error("Purge failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
