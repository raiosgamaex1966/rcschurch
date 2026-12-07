import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import {
  attachSessionCookie,
  createSessionToken,
  getChurchAccessStatus,
  isSuperAdminRole,
  verifyPassword,
} from "@/lib/auth";

const loginSchema = z.object({
  email: z.string().email("Informe um e-mail válido."),
  password: z.string().min(4, "Informe sua senha."),
});

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!user || !user.active) {
      return NextResponse.json(
        { error: "E-mail ou senha incorretos." },
        { status: 401 }
      );
    }

    const ok = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!ok) {
      return NextResponse.json(
        { error: "E-mail ou senha incorretos." },
        { status: 401 }
      );
    }

    let churchStatus: string | null = null;
    let churchName: string | null = null;
    if (!isSuperAdminRole(user.role) && user.churchId) {
      const church = await getChurchAccessStatus(user.churchId);
      if (church) {
        churchStatus = church.status;
        churchName = church.name;
        if (church.status === "suspenso" || church.status === "cancelado") {
          return NextResponse.json(
            {
              error:
                church.suspendedReason ||
                "Acesso suspenso ou cancelado por pendência financeira. Entre em contato com o suporte.",
              code: "CHURCH_SUSPENDED",
            },
            { status: 403 }
          );
        }
      }
    }

    const token = createSessionToken(user);
    const res = NextResponse.json({
      user: {
        id: user.id,
        churchId: user.churchId,
        churchStatus,
        churchName,
        name: user.name,
        email: user.email,
        role: user.role,
        roleLabel: user.roleLabel,
        avatarInitials: user.avatarInitials,
        memberId: user.memberId,
        cellGroupId: user.cellGroupId,
        isDemo: false,
      },
    });
    return attachSessionCookie(res, token);
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Erro interno ao autenticar." }, { status: 500 });
  }
}
