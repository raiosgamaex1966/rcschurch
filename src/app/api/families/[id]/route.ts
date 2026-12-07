import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { families, members } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireSession } from "@/lib/auth";

const familyPatchSchema = z.object({
  name: z.string().min(2).optional(),
  surname: z.string().min(2).optional(),
  headName: z.string().min(2).optional(),
  address: z.string().min(3).optional(),
  neighborhood: z.string().min(2).optional(),
  city: z.string().optional(),
  homePhone: z.string().optional().nullable(),
  weddingAnniversary: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  linkMemberId: z.number().int().positive().optional(),
  linkMemberRole: z.string().optional(),
  unlinkMemberId: z.number().int().positive().optional(),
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
    const parsed = familyPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const { linkMemberId, linkMemberRole, unlinkMemberId, ...fields } = parsed.data;

    if (linkMemberId) {
      await db
        .update(members)
        .set({ familyId: numId, familyRole: linkMemberRole || "Membro" })
        .where(eq(members.id, linkMemberId));
    }
    if (unlinkMemberId) {
      await db
        .update(members)
        .set({ familyId: null, familyRole: null })
        .where(eq(members.id, unlinkMemberId));
    }

    if (Object.keys(fields).length > 0) {
      const [updated] = await db
        .update(families)
        .set({
          ...fields,
          weddingAnniversary: fields.weddingAnniversary === "" ? null : fields.weddingAnniversary,
        })
        .where(eq(families.id, numId))
        .returning();
      if (!updated) {
        return NextResponse.json({ error: "Família não encontrada." }, { status: 404 });
      }
      return NextResponse.json({ family: updated });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Family PATCH error:", err);
    return NextResponse.json({ error: "Erro ao atualizar família." }, { status: 500 });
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

    const [deleted] = await db.delete(families).where(eq(families.id, numId)).returning();
    if (!deleted) {
      return NextResponse.json({ error: "Família não encontrada." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Family DELETE error:", err);
    return NextResponse.json({ error: "Erro ao remover família." }, { status: 500 });
  }
}
