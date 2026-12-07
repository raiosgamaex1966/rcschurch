import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { whatsappAutomations } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireSession } from "@/lib/auth";

const patchSchema = z.object({
  active: z.boolean().optional(),
  aiEnabled: z.boolean().optional(),
  name: z.string().min(2).optional(),
  templateText: z.string().min(5).optional(),
  delayMinutes: z.number().int().min(0).optional(),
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
      .update(whatsappAutomations)
      .set(parsed.data)
      .where(eq(whatsappAutomations.id, numId))
      .returning();
    if (!updated) return NextResponse.json({ error: "Fluxo não encontrado." }, { status: 404 });
    return NextResponse.json({ automation: updated });
  } catch (err) {
    console.error("WhatsApp PATCH error:", err);
    return NextResponse.json({ error: "Erro ao atualizar fluxo." }, { status: 500 });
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
    const [deleted] = await db
      .delete(whatsappAutomations)
      .where(eq(whatsappAutomations.id, numId))
      .returning();
    if (!deleted) return NextResponse.json({ error: "Fluxo não encontrado." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("WhatsApp DELETE error:", err);
    return NextResponse.json({ error: "Erro ao excluir fluxo." }, { status: 500 });
  }
}
