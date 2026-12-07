import { NextResponse } from "next/server";
import { asc, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { churchSettings, whatsappAutomations, whatsappMessages } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireStaffSession } from "@/lib/auth";
import { generatePastoralAiReply } from "@/lib/ai-pastoral";
import { todayISO } from "@/lib/format";

const automationSchema = z.object({
  action: z.literal("create_automation"),
  name: z.string().min(2, "Informe o nome do fluxo."),
  trigger: z.enum([
    "novo_visitante",
    "aniversariante",
    "relatorio_pendente",
    "lembrete_escala",
    "ausencia_celula",
    "agradecimento_dizimo",
    "pedido_oracao",
  ]),
  aiEnabled: z.boolean().default(true),
  delayMinutes: z.number().int().min(0).default(15),
  templateText: z.string().min(5, "Informe o texto do modelo."),
});

const chatSimulateSchema = z.object({
  action: z.literal("simulate_inbound"),
  contactName: z.string().min(2),
  contactPhone: z.string().min(6),
  body: z.string().min(1, "Digite uma mensagem."),
  useAi: z.boolean().default(true),
});

const staffSendSchema = z.object({
  action: z.literal("send_staff"),
  contactName: z.string().min(2),
  contactPhone: z.string().min(6),
  body: z.string().min(1, "Digite uma mensagem."),
});

const triggerRunSchema = z.object({
  action: z.literal("run_automation"),
  automationId: z.number().int().positive(),
  batchSize: z.number().int().min(1).max(200).default(4),
});

export async function GET() {
  try {
    await ensureSeeded();
    const [automations, messages, [settings]] = await Promise.all([
      db.select().from(whatsappAutomations).orderBy(desc(whatsappAutomations.id)),
      db.select().from(whatsappMessages).orderBy(asc(whatsappMessages.id)),
      db.select().from(churchSettings).limit(1),
    ]);

    const totalSent = automations.reduce((a, b) => a + b.sentCount, 0);
    const avgReplyRate =
      automations.length > 0
        ? Math.round(automations.reduce((a, b) => a + b.replyRate, 0) / automations.length)
        : 0;

    return NextResponse.json({
      automations,
      messages,
      aiConfig: {
        assistantName: settings?.aiAssistantName || "Ester · IA Pastoral",
        systemPrompt: settings?.aiSystemPrompt || "",
        autoReply: settings?.aiAutoReply ?? true,
        connected: settings?.whatsappConnected ?? true,
        whatsappNumber: settings?.whatsapp || "(11) 99482-1700",
      },
      stats: {
        activeFlows: automations.filter((a) => a.active).length,
        totalFlows: automations.length,
        totalSent,
        avgReplyRate,
        aiRepliesCount: messages.filter((m) => m.senderType === "ai").length,
      },
    });
  } catch (err) {
    console.error("WhatsApp GET error:", err);
    return NextResponse.json({ error: "Erro ao carregar módulo WhatsApp IA." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireStaffSession();
  if (auth.error) return auth.error;

  try {
    await ensureSeeded();
    const body = await req.json();

    if (body?.action === "create_automation") {
      const parsed = automationSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Dados inválidos." },
          { status: 400 }
        );
      }
      const d = parsed.data;
      const [created] = await db
        .insert(whatsappAutomations)
        .values({
          name: d.name.trim(),
          trigger: d.trigger,
          aiEnabled: d.aiEnabled,
          active: true,
          delayMinutes: d.delayMinutes,
          templateText: d.templateText.trim(),
          sentCount: 0,
          replyRate: 82,
        })
        .returning();
      return NextResponse.json({ automation: created }, { status: 201 });
    }

    if (body?.action === "simulate_inbound") {
      const parsed = chatSimulateSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Mensagem inválida." },
          { status: 400 }
        );
      }
      const d = parsed.data;
      const [inbound] = await db
        .insert(whatsappMessages)
        .values({
          contactName: d.contactName.trim(),
          contactPhone: d.contactPhone.trim(),
          direction: "inbound",
          senderType: "member",
          status: "lida",
          body: d.body.trim(),
        })
        .returning();

      let aiMessage = null;
      let createdPrayerProtocol: string | undefined;
      if (d.useAi) {
        const ai = await generatePastoralAiReply({
          contactName: d.contactName.trim(),
          message: d.body.trim(),
        });
        createdPrayerProtocol = ai.createdPrayerProtocol;
        await db
          .update(whatsappMessages)
          .set({ intent: ai.intent })
          .where(eq(whatsappMessages.id, inbound.id));

        const [outbound] = await db
          .insert(whatsappMessages)
          .values({
            contactName: d.contactName.trim(),
            contactPhone: d.contactPhone.trim(),
            direction: "outbound",
            senderType: "ai",
            status: "entregue",
            intent: ai.intent,
            body: ai.reply,
          })
          .returning();
        aiMessage = outbound;
      }

      return NextResponse.json(
        { inbound, aiMessage, createdPrayerProtocol },
        { status: 201 }
      );
    }

    if (body?.action === "send_staff") {
      const parsed = staffSendSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "Mensagem inválida." }, { status: 400 });
      }
      const d = parsed.data;
      const [outbound] = await db
        .insert(whatsappMessages)
        .values({
          contactName: d.contactName.trim(),
          contactPhone: d.contactPhone.trim(),
          direction: "outbound",
          senderType: "staff",
          status: "entregue",
          intent: "geral",
          body: d.body.trim(),
        })
        .returning();
      return NextResponse.json({ message: outbound }, { status: 201 });
    }

    if (body?.action === "run_automation") {
      const parsed = triggerRunSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "Fluxo inválido." }, { status: 400 });
      }
      const [updated] = await db
        .update(whatsappAutomations)
        .set({
          sentCount: sql`${whatsappAutomations.sentCount} + ${parsed.data.batchSize}`,
          lastRunAt: todayISO(),
        })
        .where(eq(whatsappAutomations.id, parsed.data.automationId))
        .returning();
      if (!updated) return NextResponse.json({ error: "Fluxo não encontrado." }, { status: 404 });
      return NextResponse.json({ automation: updated, dispatched: parsed.data.batchSize });
    }

    return NextResponse.json({ error: "Ação não suportada." }, { status: 400 });
  } catch (err) {
    console.error("WhatsApp POST error:", err);
    return NextResponse.json({ error: "Erro ao processar ação WhatsApp." }, { status: 500 });
  }
}
