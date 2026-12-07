import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { secretaryDocuments } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireSession } from "@/lib/auth";

const patchSchema = z.object({
  status: z.enum(["emitido", "assinado", "rascunho", "em_andamento", "concluido"]).optional(),
  title: z.string().min(3).optional(),
  content: z.string().min(5).optional(),
  signedBy: z.string().optional(),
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
      .update(secretaryDocuments)
      .set(parsed.data)
      .where(eq(secretaryDocuments.id, numId))
      .returning();
    if (!updated) return NextResponse.json({ error: "Documento não encontrado." }, { status: 404 });
    return NextResponse.json({ document: updated });
  } catch (err) {
    console.error("Document PATCH error:", err);
    return NextResponse.json({ error: "Erro ao atualizar documento." }, { status: 500 });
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
      .delete(secretaryDocuments)
      .where(eq(secretaryDocuments.id, numId))
      .returning();
    if (!deleted) return NextResponse.json({ error: "Documento não encontrado." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Document DELETE error:", err);
    return NextResponse.json({ error: "Erro ao excluir documento." }, { status: 500 });
  }
}
