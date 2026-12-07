import { NextResponse } from "next/server";
import { asc, desc } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { members, ministries, ministrySchedules } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireSession } from "@/lib/auth";

const createSchema = z.object({
  name: z.string().min(2, "Informe o nome do ministério."),
  category: z.string().min(2, "Selecione a categoria."),
  leaderName: z.string().min(2, "Informe o líder."),
  description: z.string().min(3, "Informe uma breve descrição."),
  meetingSchedule: z.string().min(2, "Informe o dia/horário de encontro."),
  volunteersCount: z.number().int().min(0).default(1),
  color: z.string().default("#34c398"),
});

export async function GET() {
  try {
    await ensureSeeded();
    const [allMinistries, allSchedules, allMembers] = await Promise.all([
      db.select().from(ministries).orderBy(desc(ministries.id)),
      db.select().from(ministrySchedules).orderBy(asc(ministrySchedules.eventDate), asc(ministrySchedules.eventTime)),
      db.select({ id: members.id, fullName: members.fullName }).from(members),
    ]);

    const ministryMap = new Map(allMinistries.map((m) => [m.id, m]));
    return NextResponse.json({
      ministries: allMinistries.map((m) => ({
        ...m,
        schedulesCount: allSchedules.filter((s) => s.ministryId === m.id).length,
      })),
      schedules: allSchedules.map((s) => ({
        ...s,
        ministryName: ministryMap.get(s.ministryId)?.name || "Ministério",
        ministryColor: ministryMap.get(s.ministryId)?.color || "#34c398",
      })),
      members: allMembers,
    });
  } catch (err) {
    console.error("Ministries GET error:", err);
    return NextResponse.json({ error: "Erro ao carregar ministérios." }, { status: 500 });
  }
}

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
      .insert(ministries)
      .values({
        name: d.name.trim(),
        category: d.category.trim(),
        leaderName: d.leaderName.trim(),
        description: d.description.trim(),
        meetingSchedule: d.meetingSchedule.trim(),
        volunteersCount: d.volunteersCount,
        color: d.color,
      })
      .returning();

    return NextResponse.json({ ministry: created }, { status: 201 });
  } catch (err) {
    console.error("Ministries POST error:", err);
    return NextResponse.json({ error: "Erro ao criar ministério." }, { status: 500 });
  }
}
