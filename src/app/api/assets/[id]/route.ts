import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { assets } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireSession } from "@/lib/auth";

const patchSchema = z.object({
  name: z.string().min(2).optional(),
  category: z
    .enum(["som_video", "instrumentos", "mobiliario", "informatica", "climatizacao", "imovel", "veiculo"])
    .optional(),
  location: z.string().optional(),
  condition: z.enum(["excelente", "bom", "manutencao", "baixado"]).optional(),
  valueCents: z.number().int().min(0).optional(),
  responsibleName: z.string().optional(),
  serialNumber: z.string().optional().nullable(),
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
      return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
    }
    const [updated] = await db
      .update(assets)
      .set(parsed.data)
      .where(eq(assets.id, numId))
      .returning();
    if (!updated) return NextResponse.json({ error: "Item não encontrado." }, { status: 404 });
    return NextResponse.json({ asset: updated });
  } catch (err) {
    console.error("Asset PATCH error:", err);
    return NextResponse.json({ error: "Erro ao atualizar patrimônio." }, { status: 500 });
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
    const [deleted] = await db.delete(assets).where(eq(assets.id, numId)).returning();
    if (!deleted) return NextResponse.json({ error: "Item não encontrado." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Asset DELETE error:", err);
    return NextResponse.json({ error: "Erro ao remover item." }, { status: 500 });
  }
}
