import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { cellGroups, members, users } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import {
  attachSessionCookie,
  computeInitials,
  createSessionToken,
  hashPassword,
} from "@/lib/auth";

const registerSchema = z.object({
  name: z.string().min(2, "Informe seu nome completo."),
  email: z.string().email("Informe um e-mail válido."),
  password: z.string().min(6, "A senha deve ter ao menos 6 caracteres."),
  phone: z.string().optional(),
  role: z.enum(["membro", "pastor", "lider", "tesoureiro", "secretaria"]).optional(),
  cellGroupId: z.number().int().positive().nullable().optional(),
});

const ROLE_LABEL_MAP: Record<string, string> = {
  membro: "Membro",
  pastor: "Pastor",
  lider: "Líder de Célula",
  tesoureiro: "Tesouraria",
  secretaria: "Secretaria",
};

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (existing.length > 0) {
      return NextResponse.json(
        { error: "Este e-mail já está cadastrado na RCS Church." },
        { status: 409 }
      );
    }

    const role = parsed.data.role || "membro";
    let cellGroupId: number | null = parsed.data.cellGroupId ?? null;
    let roleLabel = ROLE_LABEL_MAP[role] || "Membro";

    if (cellGroupId) {
      const [cell] = await db
        .select({ id: cellGroups.id, name: cellGroups.name })
        .from(cellGroups)
        .where(eq(cellGroups.id, cellGroupId))
        .limit(1);
      if (cell) {
        if (role === "membro") roleLabel = `Membro · ${cell.name}`;
      } else {
        cellGroupId = null;
      }
    } else if (role === "membro") {
      const [defaultCell] = await db
        .select({ id: cellGroups.id, name: cellGroups.name })
        .from(cellGroups)
        .limit(1);
      if (defaultCell) {
        cellGroupId = defaultCell.id;
        roleLabel = `Membro · ${defaultCell.name}`;
      }
    }

    // Link automatically if member exists with same e-mail
    const [matchedMember] = await db
      .select({ id: members.id, cellGroupId: members.cellGroupId })
      .from(members)
      .where(eq(members.email, email))
      .limit(1);

    const passwordHash = await hashPassword(parsed.data.password);
    const [created] = await db
      .insert(users)
      .values({
        name: parsed.data.name.trim(),
        email,
        passwordHash,
        phone: parsed.data.phone?.trim() || null,
        role,
        roleLabel,
        avatarInitials: computeInitials(parsed.data.name),
        memberId: matchedMember?.id ?? null,
        cellGroupId: matchedMember?.cellGroupId ?? cellGroupId,
        isDemo: false,
      })
      .returning();

    const token = createSessionToken(created);
    const res = NextResponse.json(
      {
        user: {
          id: created.id,
          name: created.name,
          email: created.email,
          role: created.role,
          roleLabel: created.roleLabel,
          avatarInitials: created.avatarInitials,
          memberId: created.memberId,
          cellGroupId: created.cellGroupId,
          isDemo: created.isDemo,
        },
      },
      { status: 201 }
    );
    return attachSessionCookie(res, token);
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "Erro interno ao criar conta." }, { status: 500 });
  }
}
