import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { members } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireStaffSession } from "@/lib/auth";

const memberUpdateSchema = z.object({
  fullName: z.string().min(2).optional(),
  email: z.string().email().optional().or(z.literal("")).nullable(),
  phone: z.string().min(6).optional(),
  whatsapp: z.string().optional().nullable(),
  cpf: z.string().optional().nullable(),
  birthDate: z.string().optional().nullable(),
  gender: z.enum(["M", "F"]).optional(),
  maritalStatus: z.enum(["solteiro", "casado", "divorciado", "viuvo"]).optional(),
  status: z.enum(["ativo", "visitante", "novo_convertido", "afastado", "transferido"]).optional(),
  role: z
    .enum(["membro", "lider_celula", "co_lider", "diacono", "presbitero", "pastor", "obreiro"])
    .optional(),
  baptismDate: z.string().optional().nullable(),
  conversionDate: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  neighborhood: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  familyId: z.number().int().positive().nullable().optional(),
  familyRole: z.string().optional().nullable(),
  cellGroupId: z.number().int().positive().nullable().optional(),
  discipleshipTrack: z
    .enum(["nao_iniciado", "consolidacao", "encontro", "batismo", "escola_lideres", "concluido"])
    .optional(),
  notes: z.string().optional().nullable(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  await ensureSeeded();
  const { id } = await context.params;
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) {
    return NextResponse.json({ error: "ID inválido." }, { status: 400 });
  }
  const [row] = await db.select().from(members).where(eq(members.id, numId)).limit(1);
  if (!row) return NextResponse.json({ error: "Membro não encontrado." }, { status: 404 });
  return NextResponse.json({ member: row });
}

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
    const parsed = memberUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const [updated] = await db
      .update(members)
      .set({
        ...d,
        email: d.email === "" ? null : d.email,
        birthDate: d.birthDate === "" ? null : d.birthDate,
        baptismDate: d.baptismDate === "" ? null : d.baptismDate,
        conversionDate: d.conversionDate === "" ? null : d.conversionDate,
      })
      .where(eq(members.id, numId))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Membro não encontrado." }, { status: 404 });
    }

    return NextResponse.json({ member: updated });
  } catch (err) {
    console.error("Member PATCH error:", err);
    return NextResponse.json({ error: "Erro ao atualizar membro." }, { status: 500 });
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

    const [deleted] = await db.delete(members).where(eq(members.id, numId)).returning();
    if (!deleted) {
      return NextResponse.json({ error: "Membro não encontrado." }, { status: 404 });
    }

    return NextResponse.json({ ok: true, id: numId });
  } catch (err) {
    console.error("Member DELETE error:", err);
    return NextResponse.json({ error: "Erro ao remover membro." }, { status: 500 });
  }
}
