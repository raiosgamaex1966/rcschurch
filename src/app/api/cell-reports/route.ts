import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { cellGroups, cellReports, transactions } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireStaffSession } from "@/lib/auth";
import { todayISO } from "@/lib/format";

const reportCreateSchema = z.object({
  cellGroupId: z.number().int().positive("Selecione a célula."),
  meetingDate: z.string().min(8).default(todayISO()),
  theme: z.string().min(2, "Informe o tema da ministração."),
  membersPresent: z.number().int().min(0).default(0),
  visitorsCount: z.number().int().min(0).default(0),
  childrenCount: z.number().int().min(0).default(0),
  decisionsCount: z.number().int().min(0).default(0),
  offeringCents: z.number().int().min(0).default(0),
  submittedBy: z.string().optional(),
  prayerRequests: z.string().optional(),
  notes: z.string().optional(),
  launchOfferingToFinance: z.boolean().optional(),
});

export async function GET() {
  try {
    await ensureSeeded();
    const [allReports, allCells] = await Promise.all([
      db.select().from(cellReports).orderBy(desc(cellReports.meetingDate), desc(cellReports.id)),
      db.select().from(cellGroups),
    ]);
    const cellMap = new Map(allCells.map((c) => [c.id, c]));
    return NextResponse.json({
      reports: allReports.map((r) => ({
        ...r,
        cellName: cellMap.get(r.cellGroupId)?.name || "Célula",
        network: cellMap.get(r.cellGroupId)?.network || "",
      })),
    });
  } catch (err) {
    console.error("CellReports GET error:", err);
    return NextResponse.json({ error: "Erro ao carregar relatórios." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireStaffSession();
  if (auth.error) return auth.error;

  try {
    await ensureSeeded();
    const body = await req.json();
    const parsed = reportCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const [cell] = await db
      .select()
      .from(cellGroups)
      .where(eq(cellGroups.id, d.cellGroupId))
      .limit(1);
    if (!cell) {
      return NextResponse.json({ error: "Célula não encontrada." }, { status: 404 });
    }

    const [created] = await db
      .insert(cellReports)
      .values({
        cellGroupId: d.cellGroupId,
        meetingDate: d.meetingDate,
        theme: d.theme.trim(),
        membersPresent: d.membersPresent,
        visitorsCount: d.visitorsCount,
        childrenCount: d.childrenCount,
        decisionsCount: d.decisionsCount,
        offeringCents: d.offeringCents,
        status: "pendente",
        submittedBy: d.submittedBy?.trim() || auth.session.name,
        prayerRequests: d.prayerRequests?.trim() || null,
        notes: d.notes?.trim() || null,
      })
      .returning();

    if (d.launchOfferingToFinance && d.offeringCents > 0) {
      const code = `FIN-CEL-${Date.now().toString().slice(-6)}`;
      await db.insert(transactions).values({
        code,
        type: "entrada",
        category: "oferta_celula",
        description: `Oferta semanal — ${cell.name}`,
        amountCents: d.offeringCents,
        paymentMethod: "pix",
        status: "pendente",
        transactionDate: d.meetingDate,
        memberName: cell.leaderName,
        cellGroupId: cell.id,
        costCenter: "Rede de Células",
        notes: `Gerado automaticamente do relatório #${created.id}.`,
      });
    }

    return NextResponse.json({ report: created }, { status: 201 });
  } catch (err) {
    console.error("CellReports POST error:", err);
    return NextResponse.json({ error: "Erro ao enviar relatório." }, { status: 500 });
  }
}
