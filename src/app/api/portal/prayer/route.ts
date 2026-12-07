import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { secretaryDocuments } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireSession } from "@/lib/auth";
import { todayISO } from "@/lib/format";

const prayerSchema = z.object({
  title: z.string().min(3, "Informe o assunto do pedido de oração.").max(120),
  content: z.string().min(5, "Escreva seu pedido de oração.").max(1200),
});

export async function POST(req: Request) {
  const auth = await requireSession();
  if (auth.error) return auth.error;

  try {
    await ensureSeeded();
    const body = await req.json();
    const parsed = prayerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const protocol = `SEC-${new Date().getFullYear()}-${String(
      Math.floor(100 + Math.random() * 899)
    )}`;
    const [created] = await db
      .insert(secretaryDocuments)
      .values({
        protocol,
        type: "pedido_oracao",
        title: parsed.data.title.trim(),
        memberId: auth.session.memberId ?? null,
        recipientName: auth.session.name,
        issueDate: todayISO(),
        status: "em_andamento",
        signedBy: "Torre de Intercessão · App do Membro",
        content: parsed.data.content.trim(),
      })
      .returning();

    return NextResponse.json({ prayer: created }, { status: 201 });
  } catch (err) {
    console.error("Portal prayer POST error:", err);
    return NextResponse.json(
      { error: "Erro ao enviar pedido de oração." },
      { status: 500 }
    );
  }
}
