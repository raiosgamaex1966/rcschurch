import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { events } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireStaffSession } from "@/lib/auth";

const eventCreateSchema = z.object({
  title: z.string().min(2, "Informe o título do evento."),
  category: z.enum([
    "culto",
    "conferencia",
    "batismo",
    "treinamento",
    "encontro",
    "reuniao",
    "celula_especial",
  ]),
  startDate: z.string().min(8, "Informe a data."),
  startTime: z.string().min(3, "Informe o horário."),
  endTime: z.string().optional(),
  location: z.string().min(2, "Informe o local."),
  expectedAttendance: z.number().int().min(1).default(100),
  leaderName: z.string().min(2, "Informe o responsável."),
  description: z.string().optional(),
});

export async function GET() {
  try {
    await ensureSeeded();
    const allEvents = await db.select().from(events).orderBy(asc(events.startDate), asc(events.startTime));
    return NextResponse.json({ events: allEvents });
  } catch (err) {
    console.error("Events GET error:", err);
    return NextResponse.json({ error: "Erro ao carregar agenda." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireStaffSession();
  if (auth.error) return auth.error;

  try {
    await ensureSeeded();
    const body = await req.json();
    const parsed = eventCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const [created] = await db
      .insert(events)
      .values({
        title: d.title.trim(),
        category: d.category,
        startDate: d.startDate,
        startTime: d.startTime,
        endTime: d.endTime?.trim() || null,
        location: d.location.trim(),
        expectedAttendance: d.expectedAttendance,
        confirmedCount: 1,
        leaderName: d.leaderName.trim(),
        description: d.description?.trim() || null,
      })
      .returning();

    return NextResponse.json({ event: created }, { status: 201 });
  } catch (err) {
    console.error("Events POST error:", err);
    return NextResponse.json({ error: "Erro ao criar evento." }, { status: 500 });
  }
}
