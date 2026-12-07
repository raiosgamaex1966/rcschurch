import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  assets,
  cellGroups,
  cellReports,
  churchSettings,
  events,
  families,
  members,
  ministries,
  ministrySchedules,
  secretaryDocuments,
  transactions,
  whatsappAutomations,
  whatsappMessages,
} from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireStaffSession } from "@/lib/auth";

const MONTH_NAMES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

export async function GET() {
  const auth = await requireStaffSession();
  if (auth.error) return auth.error;

  try {
    await ensureSeeded();
    const cid = auth.session.churchId;

    const [
      allMembers,
      allFamilies,
      allCells,
      allReports,
      allMinistries,
      allSchedules,
      allTx,
      allDocs,
      allAssets,
      allEvents,
      allAutomations,
      recentMessages,
      [settings],
    ] = await Promise.all([
      cid ? db.select().from(members).where(eq(members.churchId, cid)) : db.select().from(members),
      cid ? db.select().from(families).where(eq(families.churchId, cid)) : db.select().from(families),
      cid ? db.select().from(cellGroups).where(eq(cellGroups.churchId, cid)) : db.select().from(cellGroups),
      cid
        ? db.select().from(cellReports).where(eq(cellReports.churchId, cid)).orderBy(desc(cellReports.meetingDate))
        : db.select().from(cellReports).orderBy(desc(cellReports.meetingDate)),
      cid ? db.select().from(ministries).where(eq(ministries.churchId, cid)) : db.select().from(ministries),
      cid
        ? db.select().from(ministrySchedules).where(eq(ministrySchedules.churchId, cid)).orderBy(asc(ministrySchedules.eventDate))
        : db.select().from(ministrySchedules).orderBy(asc(ministrySchedules.eventDate)),
      cid
        ? db.select().from(transactions).where(eq(transactions.churchId, cid)).orderBy(desc(transactions.transactionDate), desc(transactions.id))
        : db.select().from(transactions).orderBy(desc(transactions.transactionDate), desc(transactions.id)),
      cid
        ? db.select().from(secretaryDocuments).where(eq(secretaryDocuments.churchId, cid)).orderBy(desc(secretaryDocuments.createdAt))
        : db.select().from(secretaryDocuments).orderBy(desc(secretaryDocuments.createdAt)),
      cid ? db.select().from(assets).where(eq(assets.churchId, cid)) : db.select().from(assets),
      cid ? db.select().from(events).where(eq(events.churchId, cid)).orderBy(asc(events.startDate)) : db.select().from(events).orderBy(asc(events.startDate)),
      cid ? db.select().from(whatsappAutomations).where(eq(whatsappAutomations.churchId, cid)) : db.select().from(whatsappAutomations),
      cid
        ? db.select().from(whatsappMessages).where(eq(whatsappMessages.churchId, cid)).orderBy(desc(whatsappMessages.createdAt)).limit(6)
        : db.select().from(whatsappMessages).orderBy(desc(whatsappMessages.createdAt)).limit(6),
      cid
        ? db.select().from(churchSettings).where(eq(churchSettings.churchId, cid)).limit(1)
        : db.select().from(churchSettings).limit(1),
    ]);

    const now = new Date();
    const currentYearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const currentMonthNum = String(now.getMonth() + 1).padStart(2, "0");

    // Financial current month
    const monthTx = allTx.filter(
      (t) => t.transactionDate.startsWith(currentYearMonth) && t.status !== "cancelado"
    );
    const monthIncomeCents = monthTx
      .filter((t) => t.type === "entrada" && t.status === "confirmado")
      .reduce((acc, t) => acc + t.amountCents, 0);
    const monthExpenseCents = monthTx
      .filter((t) => t.type === "saida" && t.status === "confirmado")
      .reduce((acc, t) => acc + t.amountCents, 0);
    const pixIncomeCents = monthTx
      .filter((t) => t.type === "entrada" && t.paymentMethod === "pix" && t.status === "confirmado")
      .reduce((acc, t) => acc + t.amountCents, 0);
    const totalBalanceCents = allTx
      .filter((t) => t.status === "confirmado")
      .reduce((acc, t) => acc + (t.type === "entrada" ? t.amountCents : -t.amountCents), 0);

    // 6-month cash flow series
    const cashFlow = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = MONTH_NAMES[d.getMonth()];
      const entradas = allTx
        .filter((t) => t.transactionDate.startsWith(ym) && t.type === "entrada" && t.status === "confirmado")
        .reduce((a, b) => a + b.amountCents, 0);
      const saidas = allTx
        .filter((t) => t.transactionDate.startsWith(ym) && t.type === "saida" && t.status === "confirmado")
        .reduce((a, b) => a + b.amountCents, 0);
      cashFlow.push({
        month: label,
        ym,
        entradas: Math.round(entradas / 100),
        saidas: Math.round(saidas / 100),
        saldo: Math.round((entradas - saidas) / 100),
      });
    }

    // Weekly cell attendance chart (last 6 weeks)
    const weeklyAttendance = [];
    for (let w = 5; w >= 0; w--) {
      const end = new Date(now);
      end.setDate(now.getDate() - w * 7);
      const start = new Date(end);
      start.setDate(end.getDate() - 6);
      const startIso = start.toISOString().slice(0, 10);
      const endIso = end.toISOString().slice(0, 10);

      const weekReports = allReports.filter(
        (r) => r.meetingDate >= startIso && r.meetingDate <= endIso
      );
      weeklyAttendance.push({
        semana: `Sem ${6 - w}`,
        membros: weekReports.reduce((a, r) => a + r.membersPresent, 0),
        visitantes: weekReports.reduce((a, r) => a + r.visitorsCount, 0),
        decisoes: weekReports.reduce((a, r) => a + r.decisionsCount, 0),
      });
    }

    // Member lifecycle stats
    const activeMembers = allMembers.filter((m) => m.status === "ativo").length;
    const visitors = allMembers.filter((m) => m.status === "visitante").length;
    const newConverts = allMembers.filter((m) => m.status === "novo_convertido").length;
    const awayMembers = allMembers.filter((m) => m.status === "afastado").length;
    const baptizedMembers = allMembers.filter((m) => Boolean(m.baptismDate)).length;

    const memberDistribution = [
      { name: "Ativos", value: activeMembers, color: "#34c398" },
      { name: "Novos Convertidos", value: newConverts, color: "#7ec4ee" },
      { name: "Visitantes", value: visitors, color: "#f0c06c" },
      { name: "Afastados", value: awayMembers, color: "#f48f82" },
    ].filter((d) => d.value > 0);

    // Birthdays this month
    const birthdays = allMembers
      .filter((m) => m.birthDate && m.birthDate.slice(5, 7) === currentMonthNum)
      .sort((a, b) => (a.birthDate?.slice(8, 10) || "").localeCompare(b.birthDate?.slice(8, 10) || ""))
      .map((m) => ({
        id: m.id,
        fullName: m.fullName,
        birthDate: m.birthDate,
        day: m.birthDate?.slice(8, 10),
        phone: m.phone,
        role: m.role,
      }));

    // Cell lookup for pending reports
    const cellMap = new Map(allCells.map((c) => [c.id, c]));
    const pendingReports = allReports
      .filter((r) => r.status === "pendente")
      .map((r) => ({
        ...r,
        cellName: cellMap.get(r.cellGroupId)?.name || "Célula",
        network: cellMap.get(r.cellGroupId)?.network || "",
      }));

    // Cell network breakdown
    const networkCounts = new Map<string, number>();
    for (const cell of allCells) {
      networkCounts.set(cell.network, (networkCounts.get(cell.network) || 0) + 1);
    }

    const totalReportsAttendance = allReports
      .slice(0, 7)
      .reduce((acc, r) => acc + r.membersPresent + r.visitorsCount, 0);
    const totalDecisions = allReports.reduce((acc, r) => acc + r.decisionsCount, 0);
    const totalAssetsCents = allAssets
      .filter((a) => a.condition !== "baixado")
      .reduce((acc, a) => acc + a.valueCents, 0);
    const activeAutomations = allAutomations.filter((a) => a.active).length;
    const totalWaSent = allAutomations.reduce((acc, a) => acc + a.sentCount, 0);
    const openPrayers = allDocs.filter(
      (d) => d.type === "pedido_oracao" && d.status === "em_andamento"
    ).length;

    return NextResponse.json({
      church: settings,
      kpis: {
        totalMembers: allMembers.length,
        activeMembers,
        visitors,
        newConverts,
        awayMembers,
        baptizedMembers,
        totalFamilies: allFamilies.length,
        totalCells: allCells.length,
        activeCells: allCells.filter((c) => c.status !== "em_pausa").length,
        multiplyingCells: allCells.filter((c) => c.status === "multiplicando").length,
        pendingReportsCount: pendingReports.length,
        weeklyCellAttendance: totalReportsAttendance,
        totalDecisions,
        totalMinistries: allMinistries.filter((m) => m.active).length,
        pendingSchedules: allSchedules.filter((s) => s.status === "pendente").length,
        monthIncomeCents,
        monthExpenseCents,
        monthNetCents: monthIncomeCents - monthExpenseCents,
        pixIncomeCents,
        pixSharePercent:
          monthIncomeCents > 0 ? Math.round((pixIncomeCents / monthIncomeCents) * 100) : 0,
        totalBalanceCents,
        totalAssetsCents,
        assetsMaintenance: allAssets.filter((a) => a.condition === "manutencao").length,
        openPrayers,
        activeAutomations,
        totalWaSent,
      },
      cashFlow,
      weeklyAttendance,
      memberDistribution,
      birthdays,
      pendingReports: pendingReports.slice(0, 5),
      recentTransactions: allTx.slice(0, 6),
      upcomingEvents: allEvents.slice(0, 4),
      recentMessages,
      topCells: allCells.slice(0, 5).map((cell) => {
        const cellReps = allReports.filter((r) => r.cellGroupId === cell.id);
        const latest = cellReps[0];
        const memberCount = allMembers.filter((m) => m.cellGroupId === cell.id).length;
        return {
          id: cell.id,
          name: cell.name,
          network: cell.network,
          neighborhood: cell.neighborhood,
          leaderName: cell.leaderName,
          dayOfWeek: cell.dayOfWeek,
          meetingTime: cell.meetingTime,
          status: cell.status,
          capacity: cell.capacity,
          memberCount,
          lastAttendance: latest ? latest.membersPresent + latest.visitorsCount : memberCount,
        };
      }),
    });
  } catch (err) {
    console.error("Dashboard API error:", err);
    return NextResponse.json(
      { error: "Erro ao carregar indicadores do painel." },
      { status: 500 }
    );
  }
}
