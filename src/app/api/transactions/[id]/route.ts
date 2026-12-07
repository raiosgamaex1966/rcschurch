import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { transactions } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireStaffSession } from "@/lib/auth";

const patchSchema = z.object({
  status: z.enum(["confirmado", "pendente", "cancelado"]).optional(),
  description: z.string().min(2).optional(),
  amountCents: z.number().int().positive().optional(),
  notes: z.string().optional().nullable(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaffSession();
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
      .update(transactions)
      .set(parsed.data)
      .where(eq(transactions.id, numId))
      .returning();
    if (!updated) return NextResponse.json({ error: "Lançamento não encontrado." }, { status: 404 });
    return NextResponse.json({ transaction: updated });
  } catch (err) {
    console.error("Transaction PATCH error:", err);
    return NextResponse.json({ error: "Erro ao atualizar lançamento." }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaffSession();
  if (auth.error) return auth.error;

  try {
    await ensureSeeded();
    const { id } = await context.params;
    const numId = Number(id);
    if (!Number.isInteger(numId) || numId <= 0) {
      return NextResponse.json({ error: "ID inválido." }, { status: 400 });
    }
    const [deleted] = await db.delete(transactions).where(eq(transactions.id, numId)).returning();
    if (!deleted) return NextResponse.json({ error: "Lançamento não encontrado." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Transaction DELETE error:", err);
    return NextResponse.json({ error: "Erro ao excluir lançamento." }, { status: 500 });
  }
}
