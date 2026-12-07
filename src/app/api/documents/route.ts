import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { members, secretaryDocuments } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireStaffSession } from "@/lib/auth";
import { todayISO } from "@/lib/format";

const docCreateSchema = z.object({
  type: z.enum([
    "certificado_batismo",
    "carta_transferencia",
    "apresentacao_crianca",
    "ata_reuniao",
    "oficio",
    "pedido_oracao",
  ]),
  title: z.string().min(3, "Informe o título do documento."),
  memberId: z.number().int().positive().nullable().optional(),
  recipientName: z.string().min(2, "Informe o destinatário / membro."),
  issueDate: z.string().min(8).default(todayISO()),
  status: z.enum(["emitido", "assinado", "rascunho", "em_andamento", "concluido"]).default("emitido"),
  content: z.string().min(5, "Informe o conteúdo."),
  signedBy: z.string().default("Pr. Rafael Costa"),
});

export async function GET(req: Request) {
  try {
    await ensureSeeded();
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type") || "todos";

    const [allDocs, allMembers] = await Promise.all([
      db.select().from(secretaryDocuments).orderBy(desc(secretaryDocuments.id)),
      db.select({ id: members.id, fullName: members.fullName }).from(members),
    ]);

    const filtered = type === "todos" ? allDocs : allDocs.filter((d) => d.type === type);
    return NextResponse.json({
      documents: filtered,
      members: allMembers,
      stats: {
        total: allDocs.length,
        certificados: allDocs.filter((d) => d.type.includes("certificado") || d.type === "apresentacao_crianca").length,
        atas: allDocs.filter((d) => d.type === "ata_reuniao").length,
        oracoesAbertas: allDocs.filter((d) => d.type === "pedido_oracao" && d.status === "em_andamento").length,
      },
    });
  } catch (err) {
    console.error("Documents GET error:", err);
    return NextResponse.json({ error: "Erro ao listar documentos." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireStaffSession();
  if (auth.error) return auth.error;

  try {
    await ensureSeeded();
    const body = await req.json();
    const parsed = docCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const protocol = `SEC-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 899))}`;
    const [created] = await db
      .insert(secretaryDocuments)
      .values({
        protocol,
        type: d.type,
        title: d.title.trim(),
        memberId: d.memberId ?? null,
        recipientName: d.recipientName.trim(),
        issueDate: d.issueDate,
        status: d.status,
        content: d.content.trim(),
        signedBy: d.signedBy.trim(),
      })
      .returning();

    return NextResponse.json({ document: created }, { status: 201 });
  } catch (err) {
    console.error("Documents POST error:", err);
    return NextResponse.json({ error: "Erro ao emitir documento." }, { status: 500 });
  }
}
