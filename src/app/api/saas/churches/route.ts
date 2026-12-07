import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { churches, churchSettings, members, users } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { computeInitials, hashPassword, requireSuperAdminSession } from "@/lib/auth";
import { todayISO } from "@/lib/format";

const createChurchSchema = z.object({
  name: z.string().min(2, "Informe o nome da igreja."),
  cnpj: z.string().optional(),
  pastorName: z.string().min(2, "Informe o nome do pastor/responsável."),
  email: z.string().email("Informe um e-mail válido para o responsável."),
  password: z.string().min(6, "A senha inicial deve ter ao menos 6 caracteres."),
  phone: z.string().optional(),
  city: z.string().optional(),
  state: z.string().max(4).optional(),
  plan: z.enum(["basico", "pro", "enterprise"]).default("pro"),
  monthlyPriceCents: z.number().int().min(0).default(19900),
  status: z.enum(["ativo", "teste"]).default("ativo"),
  billingDueDate: z.string().optional(),
  notes: z.string().optional(),
});

function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export async function GET() {
  const auth = await requireSuperAdminSession();
  if (auth.error) return auth.error;

  try {
    await ensureSeeded();
    const [allChurches, allUsers, allMembers] = await Promise.all([
      db.select().from(churches).orderBy(desc(churches.id)),
      db.select({ id: users.id, churchId: users.churchId, role: users.role }).from(users),
      db.select({ id: members.id, churchId: members.churchId }).from(members),
    ]);

    const enriched = allChurches.map((c) => {
      const cUsers = allUsers.filter((u) => u.churchId === c.id);
      const cMembers = allMembers.filter((m) => m.churchId === c.id);
      return {
        ...c,
        usersCount: cUsers.length,
        membersCount: cMembers.length,
      };
    });

    const active = allChurches.filter((c) => c.status === "ativo");
    const mrrCents = active.reduce((sum, c) => sum + c.monthlyPriceCents, 0);

    return NextResponse.json({
      churches: enriched,
      summary: {
        total: allChurches.length,
        ativos: active.length,
        teste: allChurches.filter((c) => c.status === "teste").length,
        inadimplentes: allChurches.filter((c) => c.status === "inadimplente").length,
        suspensos: allChurches.filter(
          (c) => c.status === "suspenso" || c.status === "cancelado"
        ).length,
        mrrCents,
      },
    });
  } catch (err) {
    console.error("SaaS churches GET error:", err);
    return NextResponse.json({ error: "Erro ao carregar igrejas." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireSuperAdminSession();
  if (auth.error) return auth.error;

  try {
    await ensureSeeded();
    const body = await req.json();
    const parsed = createChurchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const email = d.email.trim().toLowerCase();

    const existingUser = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (existingUser.length > 0) {
      return NextResponse.json(
        { error: "Já existe um usuário cadastrado com este e-mail." },
        { status: 409 }
      );
    }

    const baseSlug = slugify(d.name) || "igreja";
    const slug = `${baseSlug}-${Math.floor(100 + Math.random() * 899)}`;

    const nextDue = new Date();
    nextDue.setMonth(nextDue.getMonth() + 1);
    const billingDueDate = d.billingDueDate || nextDue.toISOString().slice(0, 10);

    const [createdChurch] = await db
      .insert(churches)
      .values({
        name: d.name.trim(),
        slug,
        cnpj: d.cnpj?.trim() || null,
        pastorName: d.pastorName.trim(),
        email,
        phone: d.phone?.trim() || null,
        city: d.city?.trim() || "São Paulo",
        state: d.state?.trim() || "SP",
        plan: d.plan,
        monthlyPriceCents: d.monthlyPriceCents,
        status: d.status,
        billingDueDate,
        lastPaymentDate: d.status === "ativo" ? todayISO() : null,
        notes: d.notes?.trim() || null,
      })
      .returning();

    await db.insert(churchSettings).values({
      churchId: createdChurch.id,
      name: createdChurch.name,
      pastorName: createdChurch.pastorName,
      email,
      phone: createdChurch.phone || "(11) 0000-0000",
      whatsapp: createdChurch.phone || "(11) 90000-0000",
      cnpj: createdChurch.cnpj || "",
      city: createdChurch.city || "São Paulo",
      state: createdChurch.state || "SP",
      pixBeneficiary: createdChurch.name.toUpperCase().slice(0, 25),
    });

    const passwordHash = await hashPassword(d.password);
    await db.insert(users).values({
      churchId: createdChurch.id,
      name: d.pastorName.trim(),
      email,
      passwordHash,
      role: "admin",
      roleLabel: "Pastor · Admin da Igreja",
      avatarInitials: computeInitials(d.pastorName),
      phone: d.phone?.trim() || null,
      isDemo: false,
      active: true,
    });

    return NextResponse.json({ church: createdChurch }, { status: 201 });
  } catch (err) {
    console.error("SaaS churches POST error:", err);
    return NextResponse.json({ error: "Erro ao cadastrar igreja." }, { status: 500 });
  }
}
