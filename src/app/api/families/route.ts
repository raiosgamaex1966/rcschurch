import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { families, members } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireStaffSession } from "@/lib/auth";

const familySchema = z.object({
  name: z.string().min(2, "Informe o nome da família."),
  surname: z.string().min(2, "Informe o sobrenome."),
  headName: z.string().min(2, "Informe o(s) responsável(is)."),
  address: z.string().min(3, "Informe o endereço."),
  neighborhood: z.string().min(2, "Informe o bairro."),
  city: z.string().default("São Paulo"),
  homePhone: z.string().optional(),
  weddingAnniversary: z.string().optional(),
  notes: z.string().optional(),
});

export async function GET() {
  try {
    await ensureSeeded();
    const [allFamilies, allMembers] = await Promise.all([
      db.select().from(families).orderBy(desc(families.id)),
      db.select().from(members),
    ]);

    const enriched = allFamilies.map((f) => {
      const famMembers = allMembers
        .filter((m) => m.familyId === f.id)
        .map((m) => ({
          id: m.id,
          fullName: m.fullName,
          familyRole: m.familyRole || "Membro",
          status: m.status,
          phone: m.phone,
          birthDate: m.birthDate,
        }));
      return {
        ...f,
        members: famMembers,
        memberCount: famMembers.length,
      };
    });

    return NextResponse.json({
      families: enriched,
      unassignedMembers: allMembers
        .filter((m) => !m.familyId)
        .map((m) => ({ id: m.id, fullName: m.fullName, phone: m.phone })),
    });
  } catch (err) {
    console.error("Families GET error:", err);
    return NextResponse.json({ error: "Erro ao listar famílias." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireStaffSession();
  if (auth.error) return auth.error;

  try {
    await ensureSeeded();
    const body = await req.json();
    const parsed = familySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const [created] = await db
      .insert(families)
      .values({
        name: d.name.trim(),
        surname: d.surname.trim(),
        headName: d.headName.trim(),
        address: d.address.trim(),
        neighborhood: d.neighborhood.trim(),
        city: d.city.trim(),
        homePhone: d.homePhone?.trim() || null,
        weddingAnniversary: d.weddingAnniversary || null,
        notes: d.notes?.trim() || null,
      })
      .returning();

    return NextResponse.json({ family: created }, { status: 201 });
  } catch (err) {
    console.error("Families POST error:", err);
    return NextResponse.json({ error: "Erro ao criar família." }, { status: 500 });
  }
}
