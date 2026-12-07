import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  cellGroups,
  churchSettings,
  events,
  members,
  ministries,
  ministrySchedules,
  secretaryDocuments,
} from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { isStaffRole, requireSession } from "@/lib/auth";

export async function GET(req: Request) {
  const auth = await requireSession();
  if (auth.error) return auth.error;

  try {
    await ensureSeeded();
    const session = auth.session;
    const churchId = session.churchId;
    const { searchParams } = new URL(req.url);
    const previewCellId = searchParams.get("cellId");

    const allCells = churchId
      ? await db.select().from(cellGroups).where(eq(cellGroups.churchId, churchId))
      : await db.select().from(cellGroups);
    const [settings] = churchId
      ? await db.select().from(churchSettings).where(eq(churchSettings.churchId, churchId)).limit(1)
      : await db.select().from(churchSettings).limit(1);

    // Choose which cell to showcase for the user
    let targetCellId: number | null = session?.cellGroupId ?? null;
    if (session && isStaffRole(session.role) && previewCellId && previewCellId !== "todas" && previewCellId !== "igreja") {
      targetCellId = Number(previewCellId);
    }
    if (!targetCellId) {
      const videira = allCells.find((c) => c.name.includes("Videira")) ?? allCells[0];
      targetCellId = videira?.id ?? null;
    }

    const myCell = allCells.find((c) => c.id === targetCellId) ?? null;

    // Sanitized cell participants list (NEVER expose CPF, email, address or pastoral notes)
    const rawMembers = myCell
      ? await db
          .select({
            id: members.id,
            fullName: members.fullName,
            role: members.role,
            status: members.status,
          })
          .from(members)
          .where(eq(members.cellGroupId, myCell.id))
      : [];

    const [allMinistries, allSchedules, upcomingEvents, allPrayers] = await Promise.all([
      db.select({ id: ministries.id, name: ministries.name, color: ministries.color }).from(ministries),
      db
        .select()
        .from(ministrySchedules)
        .orderBy(asc(ministrySchedules.eventDate), asc(ministrySchedules.eventTime)),
      db
        .select()
        .from(events)
        .orderBy(asc(events.startDate), asc(events.startTime))
        .limit(6),
      db
        .select({
          id: secretaryDocuments.id,
          protocol: secretaryDocuments.protocol,
          title: secretaryDocuments.title,
          recipientName: secretaryDocuments.recipientName,
          issueDate: secretaryDocuments.issueDate,
          status: secretaryDocuments.status,
          content: secretaryDocuments.content,
          memberId: secretaryDocuments.memberId,
        })
        .from(secretaryDocuments)
        .where(eq(secretaryDocuments.type, "pedido_oracao"))
        .orderBy(desc(secretaryDocuments.id))
        .limit(20),
    ]);

    const minMap = new Map(allMinistries.map((m) => [m.id, m]));
    const mySchedules = allSchedules
      .filter((s) => {
        if (!session) return false;
        if (isStaffRole(session.role)) return true;
        return (
          (session.memberId && s.memberId === session.memberId) ||
          s.volunteerName.toLowerCase() === session.name.toLowerCase()
        );
      })
      .slice(0, 8)
      .map((s) => ({
        ...s,
        ministryName: minMap.get(s.ministryId)?.name || "Ministério",
        ministryColor: minMap.get(s.ministryId)?.color || "#34c398",
      }));

    // Members only see their own prayer requests
    const myPrayers = session
      ? isStaffRole(session.role)
        ? allPrayers.slice(0, 6)
        : allPrayers.filter(
            (p) =>
              (session.memberId && p.memberId === session.memberId) ||
              p.recipientName.toLowerCase() === session.name.toLowerCase()
          )
      : [];

    let myProfile = null;
    if (session?.memberId) {
      const [row] = await db
        .select({
          id: members.id,
          code: members.code,
          fullName: members.fullName,
          status: members.status,
          role: members.role,
          baptismDate: members.baptismDate,
          discipleshipTrack: members.discipleshipTrack,
          joinedAt: members.joinedAt,
        })
        .from(members)
        .where(eq(members.id, session.memberId))
        .limit(1);
      myProfile = row ?? null;
    }

    return NextResponse.json({
      church: {
        name: settings?.name || "RCS Church",
        slogan: settings?.slogan || "",
        pastorName: settings?.pastorName || "Pr. Rafael Costa",
        address: settings?.address || "",
        whatsapp: settings?.whatsapp || "",
        pixKey: settings?.pixKey || "18492731000154",
        pixKeyType: settings?.pixKeyType || "cnpj",
        pixBeneficiary: settings?.pixBeneficiary || "RCS CHURCH SEDE",
      },
      myProfile,
      myCell: myCell
        ? {
            id: myCell.id,
            name: myCell.name,
            network: myCell.network,
            leaderName: myCell.leaderName,
            coLeaderName: myCell.coLeaderName,
            hostName: myCell.hostName,
            dayOfWeek: myCell.dayOfWeek,
            meetingTime: myCell.meetingTime,
            address: myCell.address,
            neighborhood: myCell.neighborhood,
            status: myCell.status,
          }
        : null,
      cellMembers: rawMembers,
      mySchedules,
      upcomingEvents,
      myPrayers,
      allCells: allCells.map((c) => ({
        id: c.id,
        name: c.name,
        network: c.network,
        neighborhood: c.neighborhood,
        dayOfWeek: c.dayOfWeek,
        meetingTime: c.meetingTime,
      })),
    });
  } catch (err) {
    console.error("Portal GET error:", err);
    return NextResponse.json(
      { error: "Erro ao carregar portal do membro." },
      { status: 500 }
    );
  }
}
