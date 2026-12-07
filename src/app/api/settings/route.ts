import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { churchSettings } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireStaffSession } from "@/lib/auth";

const settingsSchema = z.object({
  name: z.string().min(2).optional(),
  slogan: z.string().optional(),
  cnpj: z.string().optional(),
  pastorName: z.string().optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  whatsapp: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().max(4).optional(),
  pixKey: z.string().optional(),
  pixKeyType: z.enum(["cnpj", "email", "telefone", "aleatoria"]).optional(),
  pixBeneficiary: z.string().optional(),
  defaultTheme: z.enum(["dark", "light"]).optional(),
  frostLevel: z.number().min(0.1).max(1).optional(),
  density: z.enum(["comfy", "compact"]).optional(),
  cellTerm: z.string().min(1).max(24).optional(),
  aiAssistantName: z.string().min(2).optional(),
  aiSystemPrompt: z.string().optional(),
  aiAutoReply: z.boolean().optional(),
  whatsappConnected: z.boolean().optional(),
});

export async function GET() {
  const auth = await requireStaffSession();
  if (auth.error) return auth.error;

  try {
    await ensureSeeded();
    const cid = auth.session.churchId;
    const [row] = cid
      ? await db.select().from(churchSettings).where(eq(churchSettings.churchId, cid)).limit(1)
      : await db.select().from(churchSettings).limit(1);
    return NextResponse.json({ settings: row });
  } catch (err) {
    console.error("Settings GET error:", err);
    return NextResponse.json({ error: "Erro ao carregar configurações." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const auth = await requireStaffSession();
  if (auth.error) return auth.error;

  try {
    await ensureSeeded();
    const body = await req.json();
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const cid = auth.session.churchId;
    const [existing] = cid
      ? await db.select().from(churchSettings).where(eq(churchSettings.churchId, cid)).limit(1)
      : await db.select().from(churchSettings).limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Configuração não encontrada." }, { status: 404 });
    }

    const [updated] = await db
      .update(churchSettings)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(churchSettings.id, existing.id))
      .returning();

    return NextResponse.json({ settings: updated });
  } catch (err) {
    console.error("Settings PATCH error:", err);
    return NextResponse.json({ error: "Erro ao salvar configurações." }, { status: 500 });
  }
}
