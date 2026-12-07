import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { cellGroups, families, members } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireStaffSession } from "@/lib/auth";
import { todayISO } from "@/lib/format";

const memberCreateSchema = z.object({
  fullName: z.string().min(2, "Informe o nome completo."),
  email: z.string().email("E-mail inválido.").optional().or(z.literal("")),
  phone: z.string().min(6, "Informe o telefone / WhatsApp."),
  whatsapp: z.string().optional(),
  cpf: z.string().optional(),
  birthDate: z.string().optional(),
  gender: z.enum(["M", "F"]).optional(),
  maritalStatus: z.enum(["solteiro", "casado", "divorciado", "viuvo"]).optional(),
  status: z.enum(["ativo", "visitante", "novo_convertido", "afastado", "transferido"]).default("ativo"),
  role: z
    .enum(["membro", "lider_celula", "co_lider", "diacono", "presbitero", "pastor", "obreiro"])
    .default("membro"),
  baptismDate: z.string().optional(),
  conversionDate: z.string().optional(),
  joinedAt: z.string().optional(),
  address: z.string().optional(),
  neighborhood: z.string().optional(),
  city: z.string().optional(),
  familyId: z.number().int().positive().nullable().optional(),
  familyRole: z.string().optional(),
  cellGroupId: z.number().int().positive().nullable().optional(),
  discipleshipTrack: z
    .enum(["nao_iniciado", "consolidacao", "encontro", "batismo", "escola_lideres", "concluido"])
    .default("nao_iniciado"),
  notes: z.string().optional(),
});

export async function GET(req: Request) {
  const auth = await requireStaffSession();
  if (auth.error) return auth.error;

  try {
    await ensureSeeded();
    const cid = auth.session.churchId;
    const { searchParams } = new URL(req.url);
    const search = (searchParams.get("search") || "").trim().toLowerCase();
    const status = searchParams.get("status") || "";
    const cellId = searchParams.get("cellId") || "";

    const [allMembers, allFamilies, allCells] = await Promise.all([
      cid
        ? db.select().from(members).where(eq(members.churchId, cid)).orderBy(desc(members.id))
        : db.select().from(members).orderBy(desc(members.id)),
      cid ? db.select().from(families).where(eq(families.churchId, cid)) : db.select().from(families),
      cid ? db.select().from(cellGroups).where(eq(cellGroups.churchId, cid)) : db.select().from(cellGroups),
    ]);

    const familyMap = new Map(allFamilies.map((f) => [f.id, f.name]));
    const cellMap = new Map(allCells.map((c) => [c.id, c.name]));

    const enriched = allMembers
      .map((m) => ({
        ...m,
        familyName: m.familyId ? familyMap.get(m.familyId) || null : null,
        cellName: m.cellGroupId ? cellMap.get(m.cellGroupId) || null : null,
      }))
      .filter((m) => {
        if (status && status !== "todos" && m.status !== status) return false;
        if (cellId && cellId !== "todas" && String(m.cellGroupId || "") !== cellId) return false;
        if (search) {
          const hay = `${m.fullName} ${m.code} ${m.email || ""} ${m.phone} ${m.neighborhood || ""} ${m.cellName || ""} ${m.familyName || ""}`.toLowerCase();
          return hay.includes(search);
        }
        return true;
      });

    return NextResponse.json({
      members: enriched,
      families: allFamilies.map((f) => ({ id: f.id, name: f.name })),
      cells: allCells.map((c) => ({ id: c.id, name: c.name, network: c.network })),
      stats: {
        total: allMembers.length,
        ativos: allMembers.filter((m) => m.status === "ativo").length,
        visitantes: allMembers.filter((m) => m.status === "visitante").length,
        novosConvertidos: allMembers.filter((m) => m.status === "novo_convertido").length,
        afastados: allMembers.filter((m) => m.status === "afastado").length,
        batizados: allMembers.filter((m) => Boolean(m.baptismDate)).length,
      },
    });
  } catch (err) {
    console.error("Members GET error:", err);
    return NextResponse.json({ error: "Erro ao listar membros." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireStaffSession();
  if (auth.error) return auth.error;

  try {
    await ensureSeeded();
    const body = await req.json();
    const parsed = memberCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const latest = await db.select({ id: members.id }).from(members).orderBy(desc(members.id)).limit(1);
    const nextNum = (latest[0]?.id ?? 0) + 1;
    const code = `RCS-${String(nextNum).padStart(3, "0")}-${Math.floor(10 + Math.random() * 89)}`.slice(0, 10);
    const digits = d.phone.replace(/\D/g, "");

    const [created] = await db
      .insert(members)
      .values({
        churchId: auth.session.churchId ?? null,
        code,
        fullName: d.fullName.trim(),
        email: d.email?.trim() || null,
        phone: d.phone.trim(),
        whatsapp: d.whatsapp?.trim() || (digits ? `55${digits}` : null),
        cpf: d.cpf?.trim() || null,
        birthDate: d.birthDate || null,
        gender: d.gender || "M",
        maritalStatus: d.maritalStatus || "solteiro",
        status: d.status,
        role: d.role,
        baptismDate: d.baptismDate || null,
        conversionDate: d.conversionDate || null,
        joinedAt: d.joinedAt || todayISO(),
        address: d.address?.trim() || null,
        neighborhood: d.neighborhood?.trim() || null,
        city: d.city?.trim() || "São Paulo",
        familyId: d.familyId ?? null,
        familyRole: d.familyRole?.trim() || null,
        cellGroupId: d.cellGroupId ?? null,
        discipleshipTrack: d.discipleshipTrack,
        notes: d.notes?.trim() || null,
      })
      .returning();

    return NextResponse.json({ member: created }, { status: 201 });
  } catch (err) {
    console.error("Members POST error:", err);
    return NextResponse.json({ error: "Erro ao cadastrar membro." }, { status: 500 });
  }
}
