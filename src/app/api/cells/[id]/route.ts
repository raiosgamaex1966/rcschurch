import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { cellGroups } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireSession } from "@/lib/auth";

const cellPatchSchema = z.object({
  name: z.string().min(2).optional(),
  network: z.string().min(2).optional(),
  leaderName: z.string().min(2).optional(),
  coLeaderName: z.string().optional().nullable(),
  hostName: z.string().optional().nullable(),
  supervisorName: z.string().optional().nullable(),
  dayOfWeek: z.string().optional(),
  meetingTime: z.string().optional(),
  address: z.string().optional(),
  neighborhood: z.string().optional(),
  capacity: z.number().int().min(4).max(120).optional(),
  status: z.enum(["ativa", "multiplicando", "em_pausa"]).optional(),
  multiplicationGoalDate: z.string().optional().nullable(),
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
    const parsed = cellPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const [updated] = await db
      .update(cellGroups)
      .set({
        ...parsed.data,
        multiplicationGoalDate:
          parsed.data.multiplicationGoalDate === "" ? null : parsed.data.multiplicationGoalDate,
      })
      .where(eq(cellGroups.id, numId))
      .returning();

    if (!updated) return NextResponse.json({ error: "Célula não encontrada." }, { status: 404 });
    return NextResponse.json({ cell: updated });
  } catch (err) {
    console.error("Cell PATCH error:", err);
    return NextResponse.json({ error: "Erro ao atualizar célula." }, { status: 500 });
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

    const [deleted] = await db.delete(cellGroups).where(eq(cellGroups.id, numId)).returning();
    if (!deleted) return NextResponse.json({ error: "Célula não encontrada." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Cell DELETE error:", err);
    return NextResponse.json({ error: "Erro ao excluir célula." }, { status: 500 });
  }
}
