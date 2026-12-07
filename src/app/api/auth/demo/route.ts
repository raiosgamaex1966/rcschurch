import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { attachSessionCookie, createSessionToken } from "@/lib/auth";

const ALLOWED_DEMO_ROLES = new Set(["admin", "lider", "tesoureiro", "secretaria", "membro"]);

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    let requestedRole = "admin";
    try {
      const body = (await req.json()) as { role?: string };
      if (body?.role && ALLOWED_DEMO_ROLES.has(body.role)) {
        requestedRole = body.role;
      }
    } catch {
      // Allow empty POST body -> defaults to Pastor Presidente (admin) demo account
    }

    let [demoUser] = await db
      .select()
      .from(users)
      .where(and(eq(users.isDemo, true), eq(users.role, requestedRole)))
      .limit(1);

    if (!demoUser) {
      [demoUser] = await db
        .select()
        .from(users)
        .where(eq(users.isDemo, true))
        .limit(1);
    }

    if (!demoUser) {
      return NextResponse.json(
        { error: "Conta de demonstração indisponível." },
        { status: 404 }
      );
    }

    const token = createSessionToken(demoUser);
    const res = NextResponse.json({
      user: {
        id: demoUser.id,
        name: demoUser.name,
        email: demoUser.email,
        role: demoUser.role,
        roleLabel: demoUser.roleLabel,
        avatarInitials: demoUser.avatarInitials,
        memberId: demoUser.memberId,
        cellGroupId: demoUser.cellGroupId,
        isDemo: demoUser.isDemo,
      },
    });
    return attachSessionCookie(res, token);
  } catch (err) {
    console.error("Demo login error:", err);
    return NextResponse.json(
      { error: "Erro ao iniciar demonstração." },
      { status: 500 }
    );
  }
}
