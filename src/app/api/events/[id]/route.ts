import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { events } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireSession, requireStaffSession } from "@/lib/auth";

const patchSchema = z.object({
  incrementRsvp: z.boolean().optional(),
  title: z.string().min(2).optional(),
  startDate: z.string().optional(),
  startTime: z.string().optional(),
  location: z.string().optional(),
  expectedAttendance: z.number().int().min(1).optional(),
  confirmedCount: z.number().int().min(0).optional(),
  description: z.string().optional().nullable(),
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

    if (parsed.data.incrementRsvp) {
      const [updated] = await db
        .update(events)
        .set({ confirmedCount: sql`${events.confirmedCount} + 1` })
        .where(eq(events.id, numId))
        .returning();
      if (!updated) return NextResponse.json({ error: "Evento não encontrado." }, { status: 404 });
      return NextResponse.json({ event: updated });
    }

    const staffAuth = await requireStaffSession();
    if (staffAuth.error) return staffAuth.error;

    const { incrementRsvp: _unused, ...fields } = parsed.data;
    const [updated] = await db
      .update(events)
      .set(fields)
      .where(eq(events.id, numId))
      .returning();
    if (!updated) return NextResponse.json({ error: "Evento não encontrado." }, { status: 404 });
    return NextResponse.json({ event: updated });
  } catch (err) {
    console.error("Event PATCH error:", err);
    return NextResponse.json({ error: "Erro ao atualizar evento." }, { status: 500 });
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
    const [deleted] = await db.delete(events).where(eq(events.id, numId)).returning();
    if (!deleted) return NextResponse.json({ error: "Evento não encontrado." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Event DELETE error:", err);
    return NextResponse.json({ error: "Erro ao excluir evento." }, { status: 500 });
  }
}
