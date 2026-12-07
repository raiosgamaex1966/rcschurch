import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { ministries } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireSession } from "@/lib/auth";

const patchSchema = z.object({
  name: z.string().min(2).optional(),
  category: z.string().optional(),
  leaderName: z.string().optional(),
  description: z.string().optional(),
  meetingSchedule: z.string().optional(),
  volunteersCount: z.number().int().min(0).optional(),
  color: z.string().optional(),
  active: z.boolean().optional(),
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
      return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
    }
    const [updated] = await db
      .update(ministries)
      .set(parsed.data)
      .where(eq(ministries.id, numId))
      .returning();
    if (!updated) return NextResponse.json({ error: "Ministério não encontrado." }, { status: 404 });
    return NextResponse.json({ ministry: updated });
  } catch (err) {
    console.error("Ministry PATCH error:", err);
    return NextResponse.json({ error: "Erro ao atualizar ministério." }, { status: 500 });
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
    const [deleted] = await db.delete(ministries).where(eq(ministries.id, numId)).returning();
    if (!deleted) return NextResponse.json({ error: "Ministério não encontrado." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Ministry DELETE error:", err);
    return NextResponse.json({ error: "Erro ao excluir ministério." }, { status: 500 });
  }
}
