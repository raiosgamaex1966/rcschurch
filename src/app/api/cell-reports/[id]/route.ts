import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { cellReports } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireSession } from "@/lib/auth";

const patchSchema = z.object({
  status: z.enum(["aprovado", "pendente", "revisao"]).optional(),
  notes: z.string().optional().nullable(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSession();
  if (auth.error) return auth.error;

  try {
    await ensureSeeded();
    const { id } = await context.params;
    const numId = Number(id);
    if (!Number.isInteger(numId) || numId <= 0) {
      return NextResponse.json({ error: "ID inválido." }, { status: 400 });
    }
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Status inválido." }, { status: 400 });
    }

    const [updated] = await db
      .update(cellReports)
      .set(parsed.data)
      .where(eq(cellReports.id, numId))
      .returning();

    if (!updated) return NextResponse.json({ error: "Relatório não encontrado." }, { status: 404 });
    return NextResponse.json({ report: updated });
  } catch (err) {
    console.error("CellReport PATCH error:", err);
    return NextResponse.json({ error: "Erro ao atualizar relatório." }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSession();
  if (auth.error) return auth.error;

  try {
    await ensureSeeded();
    const { id } = await context.params;
    const numId = Number(id);
    if (!Number.isInteger(numId) || numId <= 0) {
      return NextResponse.json({ error: "ID inválido." }, { status: 400 });
    }
    const [deleted] = await db.delete(cellReports).where(eq(cellReports.id, numId)).returning();
    if (!deleted) return NextResponse.json({ error: "Relatório não encontrado." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("CellReport DELETE error:", err);
    return NextResponse.json({ error: "Erro ao excluir relatório." }, { status: 500 });
  }
}
