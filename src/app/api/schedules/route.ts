import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { ministrySchedules } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireSession } from "@/lib/auth";

const createSchema = z.object({
  ministryId: z.number().int().positive("Selecione o ministério."),
  eventTitle: z.string().min(2, "Informe o culto ou evento."),
  eventDate: z.string().min(8, "Informe a data."),
  eventTime: z.string().min(3, "Informe o horário."),
  volunteerName: z.string().min(2, "Informe o voluntário."),
  memberId: z.number().int().positive().nullable().optional(),
  roleName: z.string().min(2, "Informe a função."),
  status: z.enum(["confirmado", "pendente", "substituicao"]).default("pendente"),
  notes: z.string().optional(),
});

export async function POST(req: Request) {
  const auth = await requireSession();
  if (auth.error) return auth.error;

  try {
    await ensureSeeded();
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }
    const d = parsed.data;
    const [created] = await db
      .insert(ministrySchedules)
      .values({
        ministryId: d.ministryId,
        eventTitle: d.eventTitle.trim(),
        eventDate: d.eventDate,
        eventTime: d.eventTime,
        volunteerName: d.volunteerName.trim(),
        memberId: d.memberId ?? null,
        roleName: d.roleName.trim(),
        status: d.status,
        notes: d.notes?.trim() || null,
      })
      .returning();

    return NextResponse.json({ schedule: created }, { status: 201 });
  } catch (err) {
    console.error("Schedule POST error:", err);
    return NextResponse.json({ error: "Erro ao criar escala." }, { status: 500 });
  }
}
