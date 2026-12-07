import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { cellPosts } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { isStaffRole, requireSession } from "@/lib/auth";

const patchSchema = z.object({
  title: z.string().min(3).optional(),
  content: z.string().min(5).optional(),
  pinned: z.boolean().optional(),
  bibleReference: z.string().nullable().optional(),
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

    const [existing] = await db
      .select()
      .from(cellPosts)
      .where(eq(cellPosts.id, numId))
      .limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Publicação não encontrada." }, { status: 404 });
    }

    const staff = isStaffRole(auth.session.role);
    if (!staff && existing.authorUserId !== auth.session.userId) {
      return NextResponse.json(
        { error: "Sem permissão para editar esta publicação." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
    }

    const updateData = { ...parsed.data };
    if (!staff) delete updateData.pinned;

    const [updated] = await db
      .update(cellPosts)
      .set(updateData)
      .where(eq(cellPosts.id, numId))
      .returning();

    return NextResponse.json({ post: updated });
  } catch (err) {
    console.error("CellPost PATCH error:", err);
    return NextResponse.json({ error: "Erro ao atualizar publicação." }, { status: 500 });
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

    const [existing] = await db
      .select()
      .from(cellPosts)
      .where(eq(cellPosts.id, numId))
      .limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Publicação não encontrada." }, { status: 404 });
    }

    const staff = isStaffRole(auth.session.role);
    if (!staff && existing.authorUserId !== auth.session.userId) {
      return NextResponse.json(
        { error: "Sem permissão para excluir esta publicação." },
        { status: 403 }
      );
    }

    await db.delete(cellPosts).where(eq(cellPosts.id, numId));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("CellPost DELETE error:", err);
    return NextResponse.json({ error: "Erro ao excluir publicação." }, { status: 500 });
  }
}
