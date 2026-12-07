import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { cellGroups, cellReports, members } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireStaffSession } from "@/lib/auth";
import { todayISO } from "@/lib/format";

const cellCreateSchema = z.object({
  name: z.string().min(2, "Informe o nome da célula."),
  network: z.string().min(2, "Selecione a rede."),
  leaderName: z.string().min(2, "Informe o líder."),
  coLeaderName: z.string().optional(),
  hostName: z.string().optional(),
  supervisorName: z.string().optional(),
  dayOfWeek: z.string().min(2, "Selecione o dia da semana."),
  meetingTime: z.string().min(3, "Informe o horário."),
  address: z.string().min(3, "Informe o endereço."),
  neighborhood: z.string().min(2, "Informe o bairro."),
  capacity: z.number().int().min(4).max(120).default(18),
  status: z.enum(["ativa", "multiplicando", "em_pausa"]).default("ativa"),
  multiplicationGoalDate: z.string().optional(),
  notes: z.string().optional(),
});

export async function GET() {
  const auth = await requireStaffSession();
  if (auth.error) return auth.error;

  try {
    await ensureSeeded();
    const cid = auth.session.churchId;
    const [allCells, allMembers, allReports] = await Promise.all([
      cid
        ? db.select().from(cellGroups).where(eq(cellGroups.churchId, cid)).orderBy(desc(cellGroups.id))
        : db.select().from(cellGroups).orderBy(desc(cellGroups.id)),
      cid ? db.select().from(members).where(eq(members.churchId, cid)) : db.select().from(members),
      cid
        ? db
            .select()
            .from(cellReports)
            .where(eq(cellReports.churchId, cid))
            .orderBy(desc(cellReports.meetingDate), desc(cellReports.id))
        : db.select().from(cellReports).orderBy(desc(cellReports.meetingDate), desc(cellReports.id)),
    ]);

    const enrichedCells = allCells.map((cell) => {
      const cellMembers = allMembers.filter((m) => m.cellGroupId === cell.id);
      const cellReps = allReports.filter((r) => r.cellGroupId === cell.id);
      const avgAttendance =
        cellReps.length > 0
          ? Math.round(
              cellReps.reduce((a, r) => a + r.membersPresent + r.visitorsCount, 0) /
                cellReps.length
            )
          : cellMembers.length;
      const totalDecisions = cellReps.reduce((a, r) => a + r.decisionsCount, 0);
      const totalOfferingCents = cellReps.reduce((a, r) => a + r.offeringCents, 0);
      return {
        ...cell,
        memberCount: cellMembers.length,
        members: cellMembers.map((m) => ({
          id: m.id,
          fullName: m.fullName,
          role: m.role,
          status: m.status,
          phone: m.phone,
        })),
        reportsCount: cellReps.length,
        pendingReports: cellReps.filter((r) => r.status === "pendente").length,
        avgAttendance,
        totalDecisions,
        totalOfferingCents,
        lastMeetingDate: cellReps[0]?.meetingDate || null,
        lastAttendance: cellReps[0]
          ? cellReps[0].membersPresent + cellReps[0].visitorsCount
          : 0,
      };
    });

    const cellMap = new Map(allCells.map((c) => [c.id, c]));
    const enrichedReports = allReports.map((r) => ({
      ...r,
      cellName: cellMap.get(r.cellGroupId)?.name || "Célula",
      network: cellMap.get(r.cellGroupId)?.network || "",
    }));

    return NextResponse.json({
      cells: enrichedCells,
      reports: enrichedReports,
      summary: {
        totalCells: allCells.length,
        activeCells: allCells.filter((c) => c.status !== "em_pausa").length,
        multiplyingCells: allCells.filter((c) => c.status === "multiplicando").length,
        pendingReports: allReports.filter((r) => r.status === "pendente").length,
        totalDecisions: allReports.reduce((a, r) => a + r.decisionsCount, 0),
        totalOfferingsCents: allReports.reduce((a, r) => a + r.offeringCents, 0),
      },
    });
  } catch (err) {
    console.error("Cells GET error:", err);
    return NextResponse.json({ error: "Erro ao carregar células." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireStaffSession();
  if (auth.error) return auth.error;

  try {
    await ensureSeeded();
    const body = await req.json();
    const parsed = cellCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const [created] = await db
      .insert(cellGroups)
      .values({
        churchId: auth.session.churchId ?? null,
        name: d.name.trim(),
        network: d.network.trim(),
        leaderName: d.leaderName.trim(),
        coLeaderName: d.coLeaderName?.trim() || null,
        hostName: d.hostName?.trim() || null,
        supervisorName: d.supervisorName?.trim() || "Pr. Rafael Costa",
        dayOfWeek: d.dayOfWeek,
        meetingTime: d.meetingTime,
        address: d.address.trim(),
        neighborhood: d.neighborhood.trim(),
        capacity: d.capacity,
        status: d.status,
        foundedAt: todayISO(),
        multiplicationGoalDate: d.multiplicationGoalDate || null,
        notes: d.notes?.trim() || null,
      })
      .returning();

    return NextResponse.json({ cell: created }, { status: 201 });
  } catch (err) {
    console.error("Cells POST error:", err);
    return NextResponse.json({ error: "Erro ao criar célula." }, { status: 500 });
  }
}
