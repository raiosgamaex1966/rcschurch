"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Ban,
  Building2,
  CheckCircle2,
  CreditCard,
  Plus,
  RefreshCw,
  ShieldCheck,
  Users,
  XCircle,
} from "lucide-react";
import {
  Badge,
  Field,
  GlassLoader,
  KpiCard,
  Modal,
  PageHeader,
  useToast,
  type BadgeTone,
} from "@/components/ui/GlassPrimitives";
import { formatBRL, formatDateBR, parseCurrencyToCents } from "@/lib/format";

interface ChurchRow {
  id: number;
  name: string;
  slug: string;
  cnpj: string | null;
  pastorName: string;
  email: string;
  phone: string | null;
  city: string | null;
  state: string | null;
  plan: string;
  monthlyPriceCents: number;
  status: "ativo" | "teste" | "inadimplente" | "suspenso" | "cancelado";
  billingDueDate: string | null;
  lastPaymentDate: string | null;
  suspendedReason: string | null;
  usersCount: number;
  membersCount: number;
}

const STATUS_LABELS: Record<string, string> = {
  ativo: "Ativo",
  teste: "Em Teste",
  inadimplente: "Inadimplente",
  suspenso: "Suspenso",
  cancelado: "Cancelado",
};

const STATUS_TONE: Record<string, BadgeTone> = {
  ativo: "good",
  teste: "info",
  inadimplente: "warn",
  suspenso: "bad",
  cancelado: "bad",
};

const PLAN_LABELS: Record<string, string> = {
  basico: "Básico",
  pro: "Pro",
  enterprise: "Enterprise",
};

export default function SaasAdminPage() {
  const { toast } = useToast();
  const [churches, setChurches] = useState<ChurchRow[]>([]);
  const [summary, setSummary] = useState({
    total: 0,
    ativos: 0,
    teste: 0,
    inadimplentes: 0,
    suspensos: 0,
    mrrCents: 0,
  });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("todos");

  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    pastorName: "",
    email: "",
    password: "",
    phone: "",
    cnpj: "",
    city: "São Paulo",
    state: "SP",
    plan: "pro" as "basico" | "pro" | "enterprise",
    monthlyValue: "199,00",
    status: "ativo" as "ativo" | "teste",
  });

  const load = useCallback(async () => {
    const res = await fetch("/api/saas/churches", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setChurches(data.churches || []);
      setSummary(data.summary);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/saas/churches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          monthlyPriceCents: parseCurrencyToCents(form.monthlyValue),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Erro ao cadastrar igreja.", "bad");
        return;
      }
      toast(`${form.name} cadastrada com acesso ativo!`, "good");
      setCreateOpen(false);
      setForm({
        name: "",
        pastorName: "",
        email: "",
        password: "",
        phone: "",
        cnpj: "",
        city: "São Paulo",
        state: "SP",
        plan: "pro",
        monthlyValue: "199,00",
        status: "ativo",
      });
      await load();
    } finally {
      setSaving(false);
    }
  };

  const runAction = async (
    church: ChurchRow,
    action: "registrar_pagamento" | "marcar_inadimplente" | "suspender" | "cancelar" | "reativar"
  ) => {
    if (
      (action === "suspender" || action === "cancelar") &&
      !window.confirm(
        `Confirmar ${action === "suspender" ? "suspensão" : "cancelamento"} de acesso para ${church.name}? Todos os usuários desta igreja serão bloqueados imediatamente.`
      )
    ) {
      return;
    }

    const res = await fetch(`/api/saas/churches/${church.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast(data.error || "Falha ao atualizar situação.", "bad");
      return;
    }
    const msgs: Record<string, string> = {
      registrar_pagamento: `Pagamento registrado para ${church.name}. Acesso ativo!`,
      marcar_inadimplente: `${church.name} marcada como inadimplente.`,
      suspender: `Acesso de ${church.name} suspenso por falta de pagamento.`,
      cancelar: `Assinatura de ${church.name} cancelada.`,
      reativar: `Acesso de ${church.name} reativado!`,
    };
    toast(msgs[action], action === "suspender" || action === "cancelar" ? "info" : "good");
    await load();
  };

  const visible =
    statusFilter === "todos"
      ? churches
      : churches.filter((c) => c.status === statusFilter);

  if (loading) {
    return <GlassLoader label="Carregando painel SaaS..." />;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Controle SaaS · Multi-Igrejas"
        title="Gestão de Igrejas & Assinaturas"
        description="Acompanhe a situação financeira de cada igreja, registre pagamentos e suspenda ou cancele acessos em caso de inadimplência."
        actions={
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="rcs-btn-sig h-9 px-4 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nova Igreja</span>
          </button>
        }
      />

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <KpiCard
          label="Total de Igrejas"
          value={summary.total}
          hint="Contas cadastradas"
          icon={<Building2 className="w-4 h-4" />}
        />
        <KpiCard
          label="Ativas"
          value={summary.ativos}
          hint={`${summary.teste} em teste`}
          icon={<CheckCircle2 className="w-4 h-4" />}
        />
        <KpiCard
          label="Inadimplentes"
          value={summary.inadimplentes}
          hint="Fatura em aberto"
          icon={<AlertTriangle className="w-4 h-4" />}
        />
        <KpiCard
          label="Suspensas / Cancel."
          value={summary.suspensos}
          hint="Acesso bloqueado"
          icon={<Ban className="w-4 h-4" />}
        />
        <KpiCard
          label="MRR Ativo"
          value={formatBRL(summary.mrrCents)}
          hint="Receita mensal"
          icon={<CreditCard className="w-4 h-4" />}
          accent
        />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-1.5">
        {[
          { id: "todos", label: "Todas" },
          { id: "ativo", label: "Ativas" },
          { id: "teste", label: "Em Teste" },
          { id: "inadimplente", label: "Inadimplentes" },
          { id: "suspenso", label: "Suspensas" },
          { id: "cancelado", label: "Canceladas" },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setStatusFilter(f.id)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${
              statusFilter === f.id
                ? "bg-[var(--accent)] text-[var(--accent-ink)] font-semibold"
                : "bg-[var(--well)] text-[var(--muted)] hover:text-[var(--ink)]"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Churches table */}
      <div className="rcs-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--line)] text-[11px] uppercase tracking-wider text-[var(--muted)] bg-[var(--well)]/40">
                <th className="py-3 px-4 font-semibold">Igreja & Responsável</th>
                <th className="py-3 px-3 font-semibold">Plano</th>
                <th className="py-3 px-3 font-semibold">Vencimento</th>
                <th className="py-3 px-3 font-semibold">Base</th>
                <th className="py-3 px-3 font-semibold">Situação</th>
                <th className="py-3 px-4 text-right font-semibold">Controle de Acesso</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)] text-xs">
              {visible.map((c) => (
                <tr key={c.id} className="hover:bg-[var(--well)]/60">
                  <td className="density-row px-4">
                    <div className="font-semibold text-[var(--ink)]">{c.name}</div>
                    <div className="text-[11px] text-[var(--muted)]">
                      {c.pastorName} · {c.email}
                    </div>
                  </td>
                  <td className="density-row px-3 whitespace-nowrap">
                    <div className="font-semibold text-[var(--ink)]">
                      {PLAN_LABELS[c.plan] || c.plan}
                    </div>
                    <div className="font-mono-num text-[11px] text-[var(--sig-text)]">
                      {formatBRL(c.monthlyPriceCents)}/mês
                    </div>
                  </td>
                  <td className="density-row px-3 font-mono-num whitespace-nowrap text-[var(--ink-2)]">
                    <div>{c.billingDueDate ? formatDateBR(c.billingDueDate) : "—"}</div>
                    {c.lastPaymentDate && (
                      <div className="text-[10px] text-[var(--muted)]">
                        Pago: {formatDateBR(c.lastPaymentDate)}
                      </div>
                    )}
                  </td>
                  <td className="density-row px-3 whitespace-nowrap text-[var(--muted)]">
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3 h-3" />
                      {c.membersCount} membros · {c.usersCount} logins
                    </span>
                  </td>
                  <td className="density-row px-3">
                    <Badge tone={STATUS_TONE[c.status] || "neutral"} dot>
                      {STATUS_LABELS[c.status] || c.status}
                    </Badge>
                  </td>
                  <td className="density-row px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void runAction(c, "registrar_pagamento")}
                        className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[var(--good-soft)] text-[var(--good)] hover:opacity-90 cursor-pointer inline-flex items-center gap-1"
                        title="Registrar pagamento e renovar por 30 dias"
                      >
                        <CreditCard className="w-3 h-3" />
                        Pago
                      </button>

                      {c.status !== "inadimplente" &&
                        c.status !== "suspenso" &&
                        c.status !== "cancelado" && (
                          <button
                            type="button"
                            onClick={() => void runAction(c, "marcar_inadimplente")}
                            className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[var(--warn-soft)] text-[var(--warn)] hover:opacity-90 cursor-pointer"
                            title="Sinalizar pendência financeira"
                          >
                            Inadimplente
                          </button>
                        )}

                      {c.status === "suspenso" || c.status === "cancelado" ? (
                        <button
                          type="button"
                          onClick={() => void runAction(c, "reativar")}
                          className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[var(--sig-soft)] text-[var(--sig-text)] hover:opacity-90 cursor-pointer inline-flex items-center gap-1"
                        >
                          <RefreshCw className="w-3 h-3" />
                          Reativar
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => void runAction(c, "suspender")}
                            className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[var(--bad-soft)] text-[var(--bad)] hover:opacity-90 cursor-pointer inline-flex items-center gap-1"
                            title="Suspender acesso por falta de pagamento"
                          >
                            <Ban className="w-3 h-3" />
                            Suspender
                          </button>
                          <button
                            type="button"
                            onClick={() => void runAction(c, "cancelar")}
                            className="w-7 h-7 rounded-full hover:bg-[var(--bad-soft)] text-[var(--muted)] hover:text-[var(--bad)] inline-flex items-center justify-center cursor-pointer"
                            title="Cancelar assinatura"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Church Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Cadastrar Nova Igreja"
        subtitle="Cria o ambiente isolado da igreja e o login do Pastor/Responsável."
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Nome da Igreja" required>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Ex: Igreja Batista Vida Nova"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Pastor / Responsável" required>
              <input
                type="text"
                required
                value={form.pastorName}
                onChange={(e) => setForm({ ...form, pastorName: e.target.value })}
                placeholder="Ex: Pr. Marcos Silva"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="E-mail de acesso (Admin da Igreja)" required>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="pastor@igreja.com.br"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Senha inicial" required>
              <input
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Mínimo 6 caracteres"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Plano">
              <select
                value={form.plan}
                onChange={(e) =>
                  setForm({
                    ...form,
                    plan: e.target.value as "basico" | "pro" | "enterprise",
                  })
                }
                className="rcs-input w-full h-10 px-3 text-sm"
              >
                <option value="basico">Básico</option>
                <option value="pro">Pro</option>
                <option value="enterprise">Enterprise</option>
              </select>
            </Field>
            <Field label="Mensalidade (R$)">
              <input
                type="text"
                value={form.monthlyValue}
                onChange={(e) => setForm({ ...form, monthlyValue: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm font-mono-num"
              />
            </Field>
            <Field label="Status inicial">
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as "ativo" | "teste" })
                }
                className="rcs-input w-full h-10 px-3 text-sm"
              >
                <option value="ativo">Ativo (Pago)</option>
                <option value="teste">Em Teste</option>
              </select>
            </Field>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rcs-btn-ghost px-4 py-2 text-xs"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rcs-btn-sig px-5 py-2 text-xs inline-flex items-center gap-1.5"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{saving ? "Cadastrando..." : "Cadastrar Igreja"}</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
