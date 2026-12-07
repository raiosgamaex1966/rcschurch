import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { cellGroups, members, users } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import {
  computeInitials,
  hashPassword,
  requireStaffSession,
} from "@/lib/auth";

const createAccessSchema = z.object({
  name: z.string().min(2, "Informe o nome completo."),
  email: z.string().email("Informe um e-mail válido."),
  password: z.string().min(6, "A senha deve ter ao menos 6 caracteres."),
  phone: z.string().optional(),
  role: z.enum(["membro", "pastor", "lider", "tesoureiro", "secretaria"]).default("membro"),
  memberId: z.number().int().positive().nullable().optional(),
  cellGroupId: z.number().int().positive().nullable().optional(),
});

const ROLE_LABEL_MAP: Record<string, string> = {
  membro: "Membro",
  pastor: "Pastor",
  lider: "Líder de Célula",
  tesoureiro: "Tesouraria",
  secretaria: "Secretaria",
};

/**
 * Apenas o responsável pela igreja (equipe/admin) pode criar acessos para membros e líderes.
 * Membros não se auto-cadastram publicamente.
 */
export async function POST(req: Request) {
  const auth = await requireStaffSession();
  if (auth.error) return auth.error;

  try {
    await ensureSeeded();
    const churchId = auth.session.churchId;
    if (!churchId) {
      return NextResponse.json(
        { error: "Selecione ou gerencie uma igreja pelo painel SaaS." },
        { status: 400 }
      );
    }

    const body = await req.json();
    const parsed = createAccessSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (existing.length > 0) {
      return NextResponse.json(
        { error: "Este e-mail já possui acesso cadastrado." },
        { status: 409 }
      );
    }

    const role = parsed.data.role || "membro";
    let cellGroupId: number | null = parsed.data.cellGroupId ?? null;
    let memberId: number | null = parsed.data.memberId ?? null;
    let roleLabel = ROLE_LABEL_MAP[role] || "Membro";

    if (memberId) {
      const [m] = await db
        .select({ id: members.id, cellGroupId: members.cellGroupId })
        .from(members)
        .where(and(eq(members.id, memberId), eq(members.churchId, churchId)))
        .limit(1);
      if (m) {
        memberId = m.id;
        if (!cellGroupId && m.cellGroupId) cellGroupId = m.cellGroupId;
      } else {
        memberId = null;
      }
    }

    if (cellGroupId) {
      const [cell] = await db
        .select({ id: cellGroups.id, name: cellGroups.name })
        .from(cellGroups)
        .where(and(eq(cellGroups.id, cellGroupId), eq(cellGroups.churchId, churchId)))
        .limit(1);
      if (cell) {
        if (role === "membro") roleLabel = `Membro · ${cell.name}`;
      } else {
        cellGroupId = null;
      }
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const [created] = await db
      .insert(users)
      .values({
        churchId,
        name: parsed.data.name.trim(),
        email,
        passwordHash,
        phone: parsed.data.phone?.trim() || null,
        role,
        roleLabel,
        avatarInitials: computeInitials(parsed.data.name),
        memberId,
        cellGroupId,
        isDemo: false,
      })
      .returning();

    return NextResponse.json(
      {
        user: {
          id: created.id,
          churchId: created.churchId,
          name: created.name,
          email: created.email,
          role: created.role,
          roleLabel: created.roleLabel,
          avatarInitials: created.avatarInitials,
          memberId: created.memberId,
          cellGroupId: created.cellGroupId,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create member/staff access error:", err);
    return NextResponse.json({ error: "Erro interno ao criar acesso." }, { status: 500 });
  }
}
