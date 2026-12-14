import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { badRequestResponse, isValidId, safeErrorResponse } from "@/lib/validation";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    if (!isValidId(id)) {
      return badRequestResponse("Invalid schedule ID.");
    }

    const existing = await prisma.schedulePeriod.findFirst({
      where: { id, departmentId: session.departmentId },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Schedule not found." }, { status: 404 });
    }

    await prisma.schedulePeriod.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return safeErrorResponse(err, "Failed to delete schedule.");
  }
}
