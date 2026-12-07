import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";

export const SESSION_COOKIE_NAME = "rcs_church_session";
export const LOGGED_OUT_COOKIE_NAME = "rcs_logged_out";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface SessionPayload {
  userId: number;
  email: string;
  name: string;
  role: string;
  roleLabel: string;
  avatarInitials: string;
  memberId: number | null;
  cellGroupId: number | null;
  isDemo: boolean;
  exp: number;
}

export const STAFF_ROLES = new Set([
  "admin",
  "pastor",
  "lider",
  "tesoureiro",
  "secretaria",
]);

export function isStaffRole(role?: string | null): boolean {
  return Boolean(role && STAFF_ROLES.has(role));
}

function getSecret(): string {
  const secret = process.env.SESSION_SECRET || process.env.DATABASE_URL;
  if (!secret) {
    throw new Error("SESSION_SECRET or DATABASE_URL must be defined");
  }
  return crypto.createHash("sha256").update(`rcs-church-v1:${secret}`).digest("hex");
}

function sign(data: string): string {
  return crypto.createHmac("sha256", getSecret()).update(data).digest("base64url");
}

export function createSessionToken(user: {
  id: number;
  email: string;
  name: string;
  role: string;
  roleLabel: string;
  avatarInitials: string;
  memberId?: number | null;
  cellGroupId?: number | null;
  isDemo: boolean;
}): string {
  const payload: SessionPayload = {
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    roleLabel: user.roleLabel,
    avatarInitials: user.avatarInitials,
    memberId: user.memberId ?? null,
    cellGroupId: user.cellGroupId ?? null,
    isDemo: user.isDemo,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = sign(encoded);
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;

  const expected = sign(encoded);
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionPayload;
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function computeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "RC";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function isExplicitlyLoggedOut(): Promise<boolean> {
  const cookieStore = await cookies();
  return cookieStore.get(LOGGED_OUT_COOKIE_NAME)?.value === "1";
}

export function attachSessionCookie(res: NextResponse, token: string): NextResponse {
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.FORCE_HTTPS === "true",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  res.cookies.set(LOGGED_OUT_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}

export function clearSessionCookie(res: NextResponse): NextResponse {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  res.cookies.set(LOGGED_OUT_COOKIE_NAME, "1", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24,
  });
  return res;
}

export async function requireSession(): Promise<
  { session: SessionPayload; error?: never } | { session?: never; error: NextResponse }
> {
  const session = await getSession();
  if (!session) {
    return {
      error: NextResponse.json(
        { error: "Sessão expirada ou não autenticada. Faça login ou acesse a demonstração." },
        { status: 401 }
      ),
    };
  }
  return { session };
}

export async function requireStaffSession(): Promise<
  { session: SessionPayload; error?: never } | { session?: never; error: NextResponse }
> {
  const result = await requireSession();
  if (result.error) return result;
  if (!isStaffRole(result.session.role)) {
    return {
      error: NextResponse.json(
        { error: "Acesso restrito à liderança e equipe administrativa da RCS Church." },
        { status: 403 }
      ),
    };
  }
  return result;
}

export async function getCurrentUserFromDb(session: SessionPayload | null) {
  if (!session) return null;
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      roleLabel: users.roleLabel,
      avatarInitials: users.avatarInitials,
      phone: users.phone,
      memberId: users.memberId,
      cellGroupId: users.cellGroupId,
      isDemo: users.isDemo,
      active: users.active,
    })
    .from(users)
    .where(eq(users.id, session.userId))
    .limit(1);
  return rows[0] ?? null;
}
