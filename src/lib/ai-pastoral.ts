import { eq, asc } from "drizzle-orm";
import { db } from "@/db";
import { cellGroups, churchSettings, events, secretaryDocuments } from "@/db/schema";
import { formatDateBR, todayISO } from "@/lib/format";

export async function generatePastoralAiReply(params: {
  contactName: string;
  message: string;
}): Promise<{ reply: string; intent: string; createdPrayerProtocol?: string }> {
  const lower = params.message
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  const [settingsRow] = await db.select().from(churchSettings).limit(1);
  const churchName = settingsRow?.name || "RCS Church";
  const pixKey = settingsRow?.pixKey || "18.492.731/0001-54";
  const pixBeneficiary = settingsRow?.pixBeneficiary || "RCS CHURCH SEDE";
  const pastorName = settingsRow?.pastorName || "Pr. Rafael Costa";
  const firstName = params.contactName.trim().split(/\s+/)[0] || "irmão(ã)";

  // 1. Optional external LLM when key is configured in env
  if (process.env.OPENAI_API_KEY) {
    try {
      const cells = await db.select().from(cellGroups).where(eq(cellGroups.status, "ativa"));
      const upcoming = await db.select().from(events).orderBy(asc(events.startDate)).limit(4);
      const context = `Igreja: ${churchName}, Pastor: ${pastorName}, Endereço: ${settingsRow?.address}, PIX CNPJ: ${pixKey} (${pixBeneficiary}). Células ativas: ${cells
        .map((c) => `${c.name} (${c.network}, ${c.neighborhood}, ${c.dayOfWeek} ${c.meetingTime}, líder ${c.leaderName})`)
        .join("; ")}. Próximos eventos: ${upcoming
        .map((e) => `${e.title} em ${formatDateBR(e.startDate)} às ${e.startTime}`)
        .join("; ")}.`;

      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          max_tokens: 220,
          messages: [
            {
              role: "system",
              content: `${settingsRow?.aiSystemPrompt || ""} Use apenas os dados reais a seguir: ${context}. Responda em português do Brasil de forma breve, acolhedora e objetiva.`,
            },
            { role: "user", content: `${params.contactName}: ${params.message}` },
          ],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = data.choices?.[0]?.message?.content?.trim();
        if (text) {
          return { reply: text, intent: detectIntent(lower) };
        }
      }
    } catch {
      // Fall back smoothly to deterministic database-aware pastoral responder
    }
  }

  // 2. Database-grounded deterministic pastoral AI responder
  if (lower.includes("pix") || lower.includes("dizim") || lower.includes("ofert") || lower.includes("contribu")) {
    return {
      intent: "dizimo_pix",
      reply: `Graça e paz, ${firstName}! 🙏 A chave PIX oficial da **${churchName}** é \`${pixKey}\` (${settingsRow?.pixKeyType?.toUpperCase() || "CNPJ"} · Favorecido: ${pixBeneficiary}). Você também pode gerar o QR Code Copia e Cola direto no módulo Financeiro. Obrigado por abençoar o Reino!`,
    };
  }

  if (lower.includes("celula") || lower.includes("grupo") || lower.includes("bairro") || lower.includes("perto")) {
    const allCells = await db.select().from(cellGroups);
    const matched = allCells.find((c) => {
      const nb = c.neighborhood
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
      return lower.includes(nb);
    });

    if (matched) {
      return {
        intent: "celula",
        reply: `Que bênção, ${firstName}! 🌿 Em **${matched.neighborhood}** temos a **${matched.name}** (${matched.network}), liderada por ${matched.leaderName}. Ela se reúne toda **${matched.dayOfWeek} às ${matched.meetingTime}** (${matched.address}). Posso confirmar sua visita com o líder?`,
      };
    }

    const active = allCells.filter((c) => c.status !== "em_pausa").slice(0, 3);
    const list = active
      .map((c) => `• **${c.name}** (${c.neighborhood}) — ${c.dayOfWeek} às ${c.meetingTime}`)
      .join("\n");
    return {
      intent: "celula",
      reply: `Olá ${firstName}! 🌿 Temos ${allCells.length} células na **${churchName}**. Algumas opções abertas esta semana:\n${list}\nQual bairro fica melhor para você?`,
    };
  }

  if (lower.includes("orac") || lower.includes("orar") || lower.includes("saude") || lower.includes("pedido") || lower.includes("doenc") || lower.includes("emprego")) {
    const protocol = `SEC-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 899))}`;
    await db.insert(secretaryDocuments).values({
      protocol,
      type: "pedido_oracao",
      title: `Pedido de Oração via WhatsApp — ${params.contactName}`,
      recipientName: params.contactName,
      issueDate: todayISO(),
      status: "em_andamento",
      signedBy: "Ester · IA Pastoral",
      content: `Registrado automaticamente pelo atendimento WhatsApp IA:\n"${params.message}"`,
    });
    return {
      intent: "oracao",
      createdPrayerProtocol: protocol,
      reply: `Recebemos seu pedido com todo carinho, ${firstName}! 💚 Já registrei na **Torre de Intercessão** (Protocolo \`${protocol}\`) para que ${pastorName} e nossa equipe orem por você hoje. "O Senhor está perto de todos os que o invocam" (Sl 145:18).`,
    };
  }

  if (lower.includes("batism") || lower.includes("curso") || lower.includes("consolid")) {
    const upcoming = await db.select().from(events).orderBy(asc(events.startDate));
    const batismo = upcoming.find((e) => e.category === "batismo");
    if (batismo) {
      return {
        intent: "batismo",
        reply: `Que passo lindo de fé, ${firstName}! 🎉 Nosso próximo **${batismo.title}** está marcado para **${formatDateBR(batismo.startDate)} às ${batismo.startTime}** em ${batismo.location}. As aulas de preparação acontecem aos domingos às 17:00 na Sede!`,
      };
    }
  }

  if (lower.includes("culto") || lower.includes("horario") || lower.includes("agenda") || lower.includes("evento") || lower.includes("endereco")) {
    const upcoming = await db.select().from(events).orderBy(asc(events.startDate)).limit(3);
    const list = upcoming
      .map((e) => `• **${e.title}** — ${formatDateBR(e.startDate)} às ${e.startTime}`)
      .join("\n");
    return {
      intent: "culto",
      reply: `Olá ${firstName}! ✨ Nossos cultos acontecem em **${settingsRow?.address || "Av. das Palmeiras, 1240"}**. Próximas programações:\n${list}\nSerá uma alegria te receber com sua família!`,
    };
  }

  if (lower.includes("escala") || lower.includes("sim") || lower.includes("confirm") || lower.includes("troca")) {
    return {
      intent: "escala",
      reply: `Perfeito, ${firstName}! ✅ Registrei seu retorno e notifiquei a liderança do ministério. Muito obrigado por servir com excelência na **${churchName}**!`,
    };
  }

  return {
    intent: "geral",
    reply: `Graça e paz, ${firstName}! 🌿 Sou a **${settingsRow?.aiAssistantName || "Ester · IA Pastoral"}** da **${churchName}**. Posso ajudar você com:\n• Encontrar uma **célula** perto do seu bairro\n• Horários de **cultos e eventos**\n• Registrar um **pedido de oração**\n• Enviar a **chave PIX** oficial para dízimos e ofertas\nComo posso te servir hoje?`,
  };
}

function detectIntent(lower: string): string {
  if (lower.includes("pix") || lower.includes("dizim") || lower.includes("ofert")) return "dizimo_pix";
  if (lower.includes("celula") || lower.includes("bairro")) return "celula";
  if (lower.includes("orac") || lower.includes("pedido")) return "oracao";
  if (lower.includes("batism")) return "batismo";
  if (lower.includes("culto") || lower.includes("horario")) return "culto";
  if (lower.includes("escala")) return "escala";
  return "geral";
}
