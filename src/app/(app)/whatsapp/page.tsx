"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bot,
  MessageCircle,
  Send,
  Sparkles,
  Zap,
  Play,
  Plus,
  Trash2,
  CheckCheck,
  User,
} from "lucide-react";
import {
  Badge,
  Field,
  GlassLoader,
  KpiCard,
  Modal,
  PageHeader,
  useToast,
} from "@/components/ui/GlassPrimitives";
import { TRIGGER_LABELS, formatDateBR } from "@/lib/format";
import { useAppShell } from "@/components/AppShell";

interface AutomationRow {
  id: number;
  name: string;
  trigger: string;
  aiEnabled: boolean;
  active: boolean;
  delayMinutes: number;
  templateText: string;
  sentCount: number;
  replyRate: number;
  lastRunAt: string | null;
}

interface MessageRow {
  id: number;
  contactName: string;
  contactPhone: string;
  direction: string;
  senderType: string;
  status: string;
  intent: string | null;
  body: string;
  createdAt: string;
}

const QUICK_PROMPTS = [
  "Oi! Moro em Pinheiros, tem alguma célula perto?",
  "Pode me enviar a chave PIX para o dízimo?",
  "Quero pedir oração pela saúde da minha família",
  "Qual o horário dos próximos cultos e batismo?",
];

export default function WhatsappPage() {
  const { user, ensureDemoSession } = useAppShell();
  const { toast } = useToast();

  const [tab, setTab] = useState<"chat" | "flows">("chat");
  const [automations, setAutomations] = useState<AutomationRow[]>([]);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [aiConfig, setAiConfig] = useState({
    assistantName: "Ester · IA Pastoral",
    autoReply: true,
    connected: true,
    whatsappNumber: "(11) 99482-1700",
  });
  const [stats, setStats] = useState({
    activeFlows: 0,
    totalFlows: 0,
    totalSent: 0,
    avgReplyRate: 0,
    aiRepliesCount: 0,
  });
  const [loading, setLoading] = useState(true);

  const [selectedContact, setSelectedContact] = useState<string>("Carolina Teixeira");
  const [composeMode, setComposeMode] = useState<"simulate" | "staff">("simulate");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  const [flowModal, setFlowModal] = useState(false);
  const [flowForm, setFlowForm] = useState({
    name: "",
    trigger: "novo_visitante",
    aiEnabled: true,
    delayMinutes: "15",
    templateText:
      "Olá {{nome}}! 🌿 A equipe da RCS Church está orando por você. Como podemos te abençoar esta semana?",
  });

  const endRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/whatsapp", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setAutomations(data.automations || []);
      setMessages(data.messages || []);
      setAiConfig(data.aiConfig);
      setStats(data.stats);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const contacts = useMemo(() => {
    const map = new Map<string, { name: string; phone: string; lastBody: string; intent: string | null }>();
    for (const m of messages) {
      map.set(m.contactName, {
        name: m.contactName,
        phone: m.contactPhone,
        lastBody: m.body,
        intent: m.intent,
      });
    }
    return Array.from(map.values());
  }, [messages]);

  const activeThread = useMemo(
    () => messages.filter((m) => m.contactName === selectedContact),
    [messages, selectedContact]
  );

  const activeContactInfo = contacts.find((c) => c.name === selectedContact) || {
    name: "Visitante Demo",
    phone: "(11) 99000-1234",
  };

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeThread.length, selectedContact]);

  const sendMessage = async (textOverride?: string) => {
    const body = (textOverride ?? draft).trim();
    if (!body) return;
    setSending(true);
    try {
      if (!user) await ensureDemoSession();
      const payload =
        composeMode === "simulate"
          ? {
              action: "simulate_inbound",
              contactName: activeContactInfo.name,
              contactPhone: activeContactInfo.phone,
              body,
              useAi: true,
            }
          : {
              action: "send_staff",
              contactName: activeContactInfo.name,
              contactPhone: activeContactInfo.phone,
              body,
            };

      const res = await fetch("/api/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Erro ao enviar mensagem.", "bad");
        return;
      }
      setDraft("");
      if (data.createdPrayerProtocol) {
        toast(
          `Ester IA criou automaticamente o pedido de oração ${data.createdPrayerProtocol} na Secretaria!`,
          "good"
        );
      }
      await load();
    } finally {
      setSending(false);
    }
  };

  const toggleFlow = async (flow: AutomationRow, field: "active" | "aiEnabled") => {
    if (!user) await ensureDemoSession();
    const res = await fetch(`/api/whatsapp/${flow.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [field]: !flow[field] }),
    });
    if (res.ok) {
      toast("Fluxo atualizado!", "good");
      await load();
    }
  };

  const runFlowNow = async (flow: AutomationRow) => {
    if (!user) await ensureDemoSession();
    const res = await fetch("/api/whatsapp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "run_automation", automationId: flow.id, batchSize: 5 }),
    });
    if (res.ok) {
      toast(`Disparo concluído: 5 mensagens enviadas pelo fluxo "${flow.name}"!`, "good");
      await load();
    }
  };

  const createFlow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) await ensureDemoSession();
    const res = await fetch("/api/whatsapp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_automation",
        name: flowForm.name,
        trigger: flowForm.trigger,
        aiEnabled: flowForm.aiEnabled,
        delayMinutes: Number(flowForm.delayMinutes) || 0,
        templateText: flowForm.templateText,
      }),
    });
    if (res.ok) {
      toast("Novo fluxo de automação criado!", "good");
      setFlowModal(false);
      setFlowForm((p) => ({ ...p, name: "" }));
      await load();
    }
  };

  const deleteFlow = async (flow: AutomationRow) => {
    if (!window.confirm(`Excluir fluxo "${flow.name}"?`)) return;
    if (!user) await ensureDemoSession();
    const res = await fetch(`/api/whatsapp/${flow.id}`, { method: "DELETE" });
    if (res.ok) {
      toast("Fluxo removido.", "info");
      await load();
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Automação · Atendimento Inteligente 24h"
        title="WhatsApp com IA"
        description={`${aiConfig.assistantName} conectada ao número ${aiConfig.whatsappNumber} — consulta células reais, envia PIX e registra orações na Secretaria.`}
        actions={
          <>
            <Badge tone="good" dot className="h-9 px-3.5 text-xs">
              WhatsApp Conectado
            </Badge>
            <button
              type="button"
              onClick={() => setFlowModal(true)}
              className="rcs-btn-sig h-9 px-4 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Novo Fluxo</span>
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiCard label="Mensagens Disparadas" value={stats.totalSent.toLocaleString("pt-BR")} icon={<MessageCircle className="w-4 h-4" />} accent />
        <KpiCard label="Fluxos Ativos" value={`${stats.activeFlows}/${stats.totalFlows}`} trend="Automático" trendTone="sig" icon={<Zap className="w-4 h-4" />} />
        <KpiCard label="Taxa de Resposta" value={`${stats.avgReplyRate}%`} trendTone="good" icon={<Sparkles className="w-4 h-4" />} />
        <KpiCard label="Respostas da IA" value={stats.aiRepliesCount} hint="Conectada ao CRM" icon={<Bot className="w-4 h-4" />} />
      </div>

      <div className="inline-flex p-1 rounded-full bg-[var(--well)] border border-[var(--line)]">
        <button
          type="button"
          onClick={() => setTab("chat")}
          className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
            tab === "chat"
              ? "bg-[var(--accent)] text-[var(--accent-ink)]"
              : "text-[var(--muted)] hover:text-[var(--ink)]"
          }`}
        >
          <Bot className="w-3.5 h-3.5" />
          <span>Central & Simulador IA</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("flows")}
          className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
            tab === "flows"
              ? "bg-[var(--accent)] text-[var(--accent-ink)]"
              : "text-[var(--muted)] hover:text-[var(--ink)]"
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          <span>Fluxos de Automação ({automations.length})</span>
        </button>
      </div>

      {loading ? (
        <GlassLoader />
      ) : tab === "chat" ? (
        <div className="rcs-card overflow-hidden grid grid-cols-1 lg:grid-cols-[290px_1fr] min-h-[540px]">
          {/* Contacts list */}
          <aside className="border-b lg:border-b-0 lg:border-r border-[var(--line)] flex flex-col">
            <div className="px-4 py-3 border-b border-[var(--line)] text-xs font-bold text-[var(--ink)] flex items-center justify-between">
              <span>Conversas recentes</span>
              <Badge tone="sig">{contacts.length}</Badge>
            </div>
            <div className="divide-y divide-[var(--line)] overflow-y-auto max-h-56 lg:max-h-[490px]">
              {contacts.map((c) => {
                const active = c.name === selectedContact;
                return (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => setSelectedContact(c.name)}
                    className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                      active ? "bg-[var(--sig-soft)]" : "hover:bg-[var(--well)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--ink)] truncate">
                        {c.name}
                      </span>
                      {c.intent && (
                        <span className="text-[9.5px] uppercase font-bold text-[var(--sig-text)]">
                          {c.intent.replace("_", " ")}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono-num text-[var(--muted)]">{c.phone}</div>
                    <p className="text-[11px] text-[var(--ink-2)] truncate mt-1">
                      {c.lastBody.replace(/\*\*/g, "")}
                    </p>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Active Chat Thread */}
          <div className="flex flex-col min-h-[460px]">
            <div className="px-5 py-3 border-b border-[var(--line)] flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-[var(--ink)]">
                  {activeContactInfo.name}
                </div>
                <div className="text-[11px] text-[var(--muted)] font-mono-num">
                  {activeContactInfo.phone} · Ester IA ativa
                </div>
              </div>
              <div className="inline-flex p-0.5 rounded-full bg-[var(--well)] border border-[var(--line)] text-[11px]">
                <button
                  type="button"
                  onClick={() => setComposeMode("simulate")}
                  className={`px-2.5 py-1 rounded-full font-semibold cursor-pointer ${
                    composeMode === "simulate"
                      ? "bg-[var(--sig)] text-[#061814]"
                      : "text-[var(--muted)]"
                  }`}
                >
                  Testar como membro (IA responde)
                </button>
                <button
                  type="button"
                  onClick={() => setComposeMode("staff")}
                  className={`px-2.5 py-1 rounded-full font-semibold cursor-pointer ${
                    composeMode === "staff"
                      ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                      : "text-[var(--muted)]"
                  }`}
                >
                  Responder humano
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 max-h-[370px]">
              {activeThread.map((m) => {
                const isOutbound = m.direction === "outbound";
                return (
                  <div
                    key={m.id}
                    className={`flex ${isOutbound ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                        m.senderType === "ai"
                          ? "bg-[var(--sig-soft)] border border-[var(--sig)]/30 text-[var(--ink)] rounded-br-sm"
                          : isOutbound
                          ? "bg-[var(--accent)] text-[var(--accent-ink)] rounded-br-sm"
                          : "bg-[var(--well)] border border-[var(--line)] text-[var(--ink)] rounded-bl-sm"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-[10px] font-bold opacity-80 mb-1">
                        {m.senderType === "ai" ? (
                          <>
                            <Bot className="w-3 h-3 text-[var(--sig)]" />
                            <span className="text-[var(--sig-text)]">{aiConfig.assistantName}</span>
                          </>
                        ) : isOutbound ? (
                          <span>Equipe Pastoral</span>
                        ) : (
                          <>
                            <User className="w-3 h-3" />
                            <span>{m.contactName}</span>
                          </>
                        )}
                      </div>
                      <div>{m.body.replace(/\*\*/g, "")}</div>
                      {isOutbound && (
                        <div className="flex justify-end mt-1 opacity-60">
                          <CheckCheck className="w-3 h-3" />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              <div ref={endRef} />
            </div>

            {/* Quick AI test prompts */}
            {composeMode === "simulate" && (
              <div className="px-4 py-2 border-t border-[var(--line)] flex items-center gap-1.5 overflow-x-auto bg-[var(--well)]/40">
                <span className="text-[10px] font-semibold text-[var(--muted)] uppercase shrink-0">
                  Testar:
                </span>
                {QUICK_PROMPTS.map((qp) => (
                  <button
                    key={qp}
                    type="button"
                    disabled={sending}
                    onClick={() => void sendMessage(qp)}
                    className="px-2.5 py-1 rounded-full bg-[var(--card-2)] hover:bg-[var(--sig-soft)] hover:text-[var(--sig-text)] text-[11px] text-[var(--ink-2)] border border-[var(--line)] whitespace-nowrap cursor-pointer transition-colors"
                  >
                    {qp}
                  </button>
                ))}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage();
              }}
              className="p-3.5 border-t border-[var(--line)] flex items-center gap-2"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={
                  composeMode === "simulate"
                    ? "Digite como membro para ver a Ester IA responder usando o banco real..."
                    : "Enviar mensagem manual como equipe pastoral..."
                }
                className="rcs-input flex-1 h-10 px-3.5 text-sm"
              />
              <button
                type="submit"
                disabled={sending || !draft.trim()}
                className="rcs-btn-sig h-10 px-4 text-xs inline-flex items-center gap-1.5 shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{sending ? "..." : "Enviar"}</span>
              </button>
            </form>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {automations.map((flow) => (
            <article key={flow.id} className="rcs-card p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-semibold text-[var(--sig-text)]">
                      Gatilho: {TRIGGER_LABELS[flow.trigger] || flow.trigger}
                    </div>
                    <h3 className="text-base font-bold text-[var(--ink)]">{flow.name}</h3>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {flow.aiEnabled && <Badge tone="sig">IA</Badge>}
                    <Badge tone={flow.active ? "good" : "neutral"} dot>
                      {flow.active ? "Ativo" : "Pausado"}
                    </Badge>
                  </div>
                </div>
                <p className="text-xs text-[var(--ink-2)] p-3 rounded-xl bg-[var(--well)] border border-[var(--line)] leading-relaxed">
                  {flow.templateText}
                </p>
                <div className="flex items-center gap-4 text-xs text-[var(--muted)] font-mono-num">
                  <span>{flow.sentCount} enviados</span>
                  <span>·</span>
                  <span className="text-[var(--good)]">{flow.replyRate}% resposta</span>
                  {flow.lastRunAt && (
                    <>
                      <span>·</span>
                      <span>Último: {formatDateBR(flow.lastRunAt)}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between flex-wrap gap-2 pt-3 border-t border-[var(--line)]">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void toggleFlow(flow, "active")}
                    className="rcs-btn-ghost px-3 py-1.5 text-[11px] font-semibold"
                  >
                    {flow.active ? "Pausar" : "Ativar"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleFlow(flow, "aiEnabled")}
                    className="rcs-btn-ghost px-3 py-1.5 text-[11px] font-semibold"
                  >
                    {flow.aiEnabled ? "Desligar IA" : "Ativar IA"}
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void runFlowNow(flow)}
                    className="px-3 py-1.5 rounded-full bg-[var(--sig-soft)] text-[var(--sig-text)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-90"
                  >
                    <Play className="w-3 h-3" />
                    Disparar lote
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteFlow(flow)}
                    className="w-7 h-7 rounded-lg hover:bg-[var(--bad-soft)] text-[var(--muted)] hover:text-[var(--bad)] inline-flex items-center justify-center cursor-pointer"
                    title="Excluir fluxo"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal open={flowModal} onClose={() => setFlowModal(false)} title="Novo Fluxo WhatsApp IA">
        <form onSubmit={createFlow} className="space-y-3.5">
          <Field label="Nome do fluxo" required>
            <input
              type="text"
              required
              value={flowForm.name}
              onChange={(e) => setFlowForm({ ...flowForm, name: e.target.value })}
              placeholder="Ex: Acompanhamento Pós-Encontro com Deus"
              className="rcs-input w-full h-10 px-3 text-sm"
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Gatilho automático">
              <select
                value={flowForm.trigger}
                onChange={(e) => setFlowForm({ ...flowForm, trigger: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              >
                {Object.entries(TRIGGER_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Atraso (minutos)">
              <input
                type="number"
                min={0}
                value={flowForm.delayMinutes}
                onChange={(e) => setFlowForm({ ...flowForm, delayMinutes: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm font-mono-num"
              />
            </Field>
          </div>
          <Field label="Modelo da mensagem" required>
            <textarea
              rows={3}
              required
              value={flowForm.templateText}
              onChange={(e) => setFlowForm({ ...flowForm, templateText: e.target.value })}
              className="rcs-input w-full p-3 text-sm"
            />
          </Field>
          <label className="flex items-center gap-2 text-xs text-[var(--ink-2)] cursor-pointer">
            <input
              type="checkbox"
              checked={flowForm.aiEnabled}
              onChange={(e) => setFlowForm({ ...flowForm, aiEnabled: e.target.checked })}
              className="accent-[var(--sig)] w-4 h-4"
            />
            <span>Permitir que a Ester IA personalize o tom e responda dúvidas automaticamente</span>
          </label>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--line)]">
            <button type="button" onClick={() => setFlowModal(false)} className="rcs-btn-ghost px-4 py-2 text-xs">
              Cancelar
            </button>
            <button type="submit" className="rcs-btn-sig px-5 py-2 text-xs">
              Criar Fluxo
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
