"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  Network,
  Wallet,
  MessageCircle,
  QrCode,
  ClipboardCheck,
  Check,
  ArrowUpRight,
  Cake,
  CalendarDays,
  Sparkles,
  TrendingUp,
  ArrowDownLeft,
  Bot,
  Heart,
  MapPin,
} from "lucide-react";
import {
  Badge,
  GlassLoader,
  KpiCard,
  PageHeader,
  useToast,
} from "@/components/ui/GlassPrimitives";
import {
  CashFlowChart,
  CellAttendanceChart,
  MemberDonutChart,
  type AttendancePoint,
  type CashFlowPoint,
  type DistributionPoint,
} from "@/components/DashboardCharts";
import {
  CELL_STATUS_LABELS,
  EVENT_CATEGORY_LABELS,
  PAYMENT_METHOD_LABELS,
  TX_CATEGORY_LABELS,
  formatBRL,
  formatBRLCompact,
  formatShortDateBR,
} from "@/lib/format";
import { useAppShell } from "@/components/AppShell";

interface DashboardData {
  church: {
    name: string;
    slogan: string;
    pastorName: string;
    city: string;
    state: string;
    aiAssistantName: string;
  };
  kpis: {
    totalMembers: number;
    activeMembers: number;
    visitors: number;
    newConverts: number;
    awayMembers: number;
    baptizedMembers: number;
    totalFamilies: number;
    totalCells: number;
    activeCells: number;
    multiplyingCells: number;
    pendingReportsCount: number;
    weeklyCellAttendance: number;
    totalDecisions: number;
    totalMinistries: number;
    pendingSchedules: number;
    monthIncomeCents: number;
    monthExpenseCents: number;
    monthNetCents: number;
    pixIncomeCents: number;
    pixSharePercent: number;
    totalBalanceCents: number;
    totalAssetsCents: number;
    assetsMaintenance: number;
    openPrayers: number;
    activeAutomations: number;
    totalWaSent: number;
  };
  cashFlow: CashFlowPoint[];
  weeklyAttendance: AttendancePoint[];
  memberDistribution: DistributionPoint[];
  birthdays: Array<{
    id: number;
    fullName: string;
    day: string;
    phone: string;
    role: string;
  }>;
  pendingReports: Array<{
    id: number;
    cellName: string;
    network: string;
    meetingDate: string;
    theme: string;
    membersPresent: number;
    visitorsCount: number;
    decisionsCount: number;
    offeringCents: number;
    submittedBy: string;
  }>;
  recentTransactions: Array<{
    id: number;
    code: string;
    type: string;
    category: string;
    description: string;
    amountCents: number;
    paymentMethod: string;
    status: string;
    transactionDate: string;
    memberName: string | null;
  }>;
  upcomingEvents: Array<{
    id: number;
    title: string;
    category: string;
    startDate: string;
    startTime: string;
    location: string;
    confirmedCount: number;
    expectedAttendance: number;
  }>;
  recentMessages: Array<{
    id: number;
    contactName: string;
    senderType: string;
    intent: string | null;
    body: string;
  }>;
  topCells: Array<{
    id: number;
    name: string;
    network: string;
    neighborhood: string;
    leaderName: string;
    dayOfWeek: string;
    meetingTime: string;
    status: string;
    capacity: number;
    lastAttendance: number;
  }>;
}

export default function DashboardPage() {
  const { user, ensureDemoSession } = useAppShell();
  const { toast } = useToast();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [chartTab, setChartTab] = useState<"finance" | "cells">("finance");
  const [sideTab, setSideTab] = useState<"agenda" | "birthdays">("agenda");
  const [approvingId, setApprovingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (res.ok) {
        setData((await res.json()) as DashboardData);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleApproveReport = async (id: number, cellName: string) => {
    setApprovingId(id);
    try {
      if (!user) await ensureDemoSession();
      const res = await fetch(`/api/cell-reports/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "aprovado" }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        toast(err.error || "Não foi possível aprovar.", "bad");
        return;
      }
      toast(`Relatório da ${cellName} aprovado!`, "good");
      await load();
    } finally {
      setApprovingId(null);
    }
  };

  if (loading || !data) {
    return <GlassLoader label="Carregando visão geral da RCS Church..." />;
  }

  const { kpis } = data;
  const formattedToday = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  }).format(new Date());

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`${data.church?.name || "RCS Church"} · ${formattedToday}`}
        title={`Graça e paz, ${(user?.name || data.church?.pastorName || "Pastor").split(" ").slice(0, 2).join(" ")}`}
        description="Resumo pastoral, frequência das células, fluxo financeiro via PIX e atendimento automatizado em tempo real."
        actions={
          <>
            <Link
              href="/mural"
              className="rcs-btn-ghost h-9 px-3.5 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-[var(--sig)]" />
              <span>Mural / App Membro</span>
            </Link>
            <Link
              href="/celulas?relatorio=1"
              className="rcs-btn-ghost h-9 px-3.5 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <ClipboardCheck className="w-3.5 h-3.5 text-[var(--sig)]" />
              <span>Novo relatório</span>
            </Link>
            <Link
              href="/financeiro?pix=1"
              className="rcs-btn-sig h-9 px-4 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>Gerar PIX</span>
            </Link>
          </>
        }
      />

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Membresia & Famílias"
          value={kpis.totalMembers}
          trend={`${kpis.activeMembers} ativos`}
          trendTone="good"
          hint={`${kpis.totalFamilies} famílias · ${kpis.newConverts} novos convertidos`}
          icon={<Users className="w-4 h-4" />}
        />
        <KpiCard
          label="Células & Presença"
          value={`${kpis.activeCells}/${kpis.totalCells}`}
          trend={`${kpis.weeklyCellAttendance} na semana`}
          trendTone="sig"
          hint={`${kpis.multiplyingCells} multiplicando · ${kpis.totalDecisions} decisões`}
          icon={<Network className="w-4 h-4" />}
          accent
        />
        <KpiCard
          label="Entradas do Mês"
          value={formatBRLCompact(kpis.monthIncomeCents)}
          trend={`${kpis.pixSharePercent}% via PIX`}
          trendTone="good"
          hint={`Saldo mês: ${formatBRLCompact(kpis.monthNetCents)}`}
          icon={<Wallet className="w-4 h-4" />}
        />
        <KpiCard
          label="WhatsApp IA · Ester"
          value={kpis.totalWaSent.toLocaleString("pt-BR")}
          trend={`${kpis.activeAutomations} fluxos ativos`}
          trendTone="info"
          hint={`${kpis.openPrayers} pedidos de oração abertos`}
          icon={<MessageCircle className="w-4 h-4" />}
        />
      </div>

      {/* Main Analytics + Pending Approvals */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="rcs-card p-5 lg:col-span-8 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-[var(--ink)] tracking-tight">
                {chartTab === "finance"
                  ? "Fluxo Financeiro · Últimos 6 meses"
                  : "Frequência nas Células · 6 semanas"}
              </h2>
              <p className="text-xs text-[var(--muted)] mt-0.5">
                {chartTab === "finance"
                  ? `Saldo acumulado em caixa: ${formatBRL(kpis.totalBalanceCents)} · Patrimônio: ${formatBRLCompact(kpis.totalAssetsCents)}`
                  : "Acompanhamento consolidado de membros presentes e visitantes nas reuniões"}
              </p>
            </div>
            <div className="inline-flex p-1 rounded-full bg-[var(--well)] border border-[var(--line)] self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setChartTab("finance")}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  chartTab === "finance"
                    ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "text-[var(--muted)] hover:text-[var(--ink)]"
                }`}
              >
                Financeiro
              </button>
              <button
                type="button"
                onClick={() => setChartTab("cells")}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  chartTab === "cells"
                    ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "text-[var(--muted)] hover:text-[var(--ink)]"
                }`}
              >
                Células
              </button>
            </div>
          </div>

          {chartTab === "finance" ? (
            <CashFlowChart data={data.cashFlow} />
          ) : (
            <CellAttendanceChart data={data.weeklyAttendance} />
          )}

          <div className="flex items-center justify-between flex-wrap gap-3 pt-3 mt-3 border-t border-[var(--line)] text-xs">
            <div className="flex items-center gap-4">
              {chartTab === "finance" ? (
                <>
                  <span className="inline-flex items-center gap-1.5 text-[var(--ink-2)]">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[var(--sig)]" />
                    Entradas ({formatBRLCompact(kpis.monthIncomeCents)})
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[var(--muted)]">
                    <span
                      className="w-2.5 h-2.5 rounded-sm"
                      style={{ background: "var(--chart-out)" }}
                    />
                    Saídas ({formatBRLCompact(kpis.monthExpenseCents)})
                  </span>
                </>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1.5 text-[var(--ink-2)]">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#34c398]" />
                    Membros
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[var(--muted)]">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#7ec4ee]" />
                    Visitantes
                  </span>
                </>
              )}
            </div>
            <Link
              href={chartTab === "finance" ? "/financeiro" : "/celulas"}
              className="text-[var(--sig-text)] font-semibold hover:underline inline-flex items-center gap-1"
            >
              <span>Ver relatório completo</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </section>

        {/* Central de Aprovações — Relatórios Pendentes */}
        <section className="rcs-card p-5 lg:col-span-4 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-base font-bold text-[var(--ink)] tracking-tight">
                Aprovações Pendentes
              </h2>
              <p className="text-xs text-[var(--muted)]">
                Relatórios semanais aguardando visto pastoral
              </p>
            </div>
            <Badge tone={data.pendingReports.length > 0 ? "warn" : "good"}>
              {data.pendingReports.length}
            </Badge>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto max-h-[300px] pr-0.5">
            {data.pendingReports.length === 0 ? (
              <div className="rounded-2xl bg-[var(--well)] border border-[var(--line)] p-6 text-center space-y-1.5 my-4">
                <Sparkles className="w-5 h-5 text-[var(--good)] mx-auto" />
                <div className="text-xs font-semibold text-[var(--ink)]">
                  Tudo em dia!
                </div>
                <p className="text-[11px] text-[var(--muted)]">
                  Todos os relatórios semanais já foram aprovados pela supervisão.
                </p>
              </div>
            ) : (
              data.pendingReports.map((rep) => (
                <div
                  key={rep.id}
                  className="rounded-2xl bg-[var(--well)] border border-[var(--line)] p-3 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[var(--ink)] truncate">
                        {rep.cellName}
                      </div>
                      <div className="text-[11px] text-[var(--muted)] truncate">
                        {formatShortDateBR(rep.meetingDate)} · {rep.submittedBy}
                      </div>
                    </div>
                    <span className="font-mono-num text-[11px] font-semibold text-[var(--sig-text)] whitespace-nowrap">
                      {formatBRL(rep.offeringCents)}
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--ink-2)] line-clamp-1">
                    {rep.theme}
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1.5 text-[10px] text-[var(--muted)] font-mono-num">
                      <span>{rep.membersPresent} mem</span>
                      <span>·</span>
                      <span>{rep.visitorsCount} vis</span>
                      {rep.decisionsCount > 0 && (
                        <>
                          <span>·</span>
                          <span className="text-[var(--good)] font-semibold">
                            +{rep.decisionsCount} dec
                          </span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={approvingId === rep.id}
                      onClick={() => void handleApproveReport(rep.id, rep.cellName)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[var(--sig-soft)] text-[var(--sig-text)] hover:bg-[var(--sig)] hover:text-[#061814] transition-colors cursor-pointer"
                    >
                      <Check className="w-3 h-3" />
                      <span>{approvingId === rep.id ? "..." : "Aprovar"}</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <Link
            href="/celulas"
            className="mt-3 pt-3 border-t border-[var(--line)] text-xs font-semibold text-[var(--sig-text)] hover:underline inline-flex items-center justify-between"
          >
            <span>Gerenciar todas as células</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </section>
      </div>

      {/* Middle 3-Card Bento: Membresia Donut + Saúde das Células + Agenda/Aniversariantes */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4">
        {/* Member Distribution */}
        <section className="rcs-card p-5 lg:col-span-4 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 className="text-base font-bold text-[var(--ink)] tracking-tight">
                Perfil da Membresia
              </h2>
              <p className="text-xs text-[var(--muted)]">
                {kpis.baptizedMembers} batizados nas águas
              </p>
            </div>
            <Link
              href="/membros"
              className="text-xs font-semibold text-[var(--sig-text)] hover:underline"
            >
              Ver rol
            </Link>
          </div>
          <MemberDonutChart data={data.memberDistribution} />
          <div className="grid grid-cols-2 gap-2 mt-2">
            {data.memberDistribution.map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-[var(--well)] text-xs"
              >
                <span className="inline-flex items-center gap-1.5 text-[var(--ink-2)] truncate">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="truncate">{item.name}</span>
                </span>
                <span className="font-mono-num font-semibold text-[var(--ink)] ml-1">
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Top Células Saúde & Ocupação */}
        <section className="rcs-card p-5 lg:col-span-4 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-base font-bold text-[var(--ink)] tracking-tight">
                Saúde das Células
              </h2>
              <p className="text-xs text-[var(--muted)]">
                Ocupação rumo à multiplicação
              </p>
            </div>
            <Badge tone="sig">{kpis.multiplyingCells} multiplicando</Badge>
          </div>

          <div className="space-y-3 flex-1">
            {data.topCells.map((cell) => {
              const pct = Math.min(
                100,
                Math.round((cell.lastAttendance / Math.max(1, cell.capacity)) * 100)
              );
              return (
                <div key={cell.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <div className="min-w-0">
                      <span className="font-semibold text-[var(--ink)] truncate">
                        {cell.name}
                      </span>
                      <span className="text-[11px] text-[var(--muted)] ml-1.5">
                        {cell.neighborhood}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {cell.status === "multiplicando" && (
                        <span className="text-[10px] font-semibold text-[var(--sig-text)]">
                          {CELL_STATUS_LABELS[cell.status]}
                        </span>
                      )}
                      <span className="font-mono-num text-[11px] text-[var(--ink-2)]">
                        {cell.lastAttendance}/{cell.capacity}
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--well)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${pct}%`,
                        background:
                          pct >= 85
                            ? "var(--sig)"
                            : pct >= 60
                            ? "var(--good)"
                            : "var(--info)",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <Link
            href="/celulas"
            className="mt-3 pt-3 border-t border-[var(--line)] text-xs font-semibold text-[var(--sig-text)] hover:underline inline-flex items-center justify-between"
          >
            <span>Mapa de redes e relatórios</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </section>

        {/* Agenda & Aniversariantes Switcher */}
        <section className="rcs-card p-5 md:col-span-2 lg:col-span-4 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="inline-flex p-1 rounded-full bg-[var(--well)] border border-[var(--line)]">
              <button
                type="button"
                onClick={() => setSideTab("agenda")}
                className={`px-2.5 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                  sideTab === "agenda"
                    ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "text-[var(--muted)] hover:text-[var(--ink)]"
                }`}
              >
                <CalendarDays className="w-3 h-3" />
                <span>Agenda</span>
              </button>
              <button
                type="button"
                onClick={() => setSideTab("birthdays")}
                className={`px-2.5 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                  sideTab === "birthdays"
                    ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "text-[var(--muted)] hover:text-[var(--ink)]"
                }`}
              >
                <Cake className="w-3 h-3" />
                <span>Aniversários ({data.birthdays.length})</span>
              </button>
            </div>
          </div>

          {sideTab === "agenda" ? (
            <div className="space-y-2.5 flex-1">
              {data.upcomingEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center gap-3 p-2.5 rounded-2xl bg-[var(--well)] border border-[var(--line)]"
                >
                  <div className="w-11 h-11 rounded-xl bg-[var(--sig-soft)] text-[var(--sig-text)] flex flex-col items-center justify-center shrink-0 leading-none">
                    <span className="font-mono-num text-sm font-bold">
                      {ev.startDate.slice(8, 10)}
                    </span>
                    <span className="text-[9px] uppercase font-semibold mt-0.5">
                      {formatShortDateBR(ev.startDate).split(" ")[1]}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-[var(--ink)] truncate">
                      {ev.title}
                    </div>
                    <div className="text-[11px] text-[var(--muted)] flex items-center gap-1 truncate mt-0.5">
                      <span>{ev.startTime}</span>
                      <span>·</span>
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span className="truncate">{ev.location}</span>
                    </div>
                  </div>
                  <Badge tone="neutral">
                    {EVENT_CATEGORY_LABELS[ev.category] || ev.category}
                  </Badge>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-2 flex-1">
              {data.birthdays.length === 0 ? (
                <div className="text-xs text-[var(--muted)] text-center py-8">
                  Nenhum aniversariante este mês.
                </div>
              ) : (
                data.birthdays.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between gap-2.5 p-2.5 rounded-2xl bg-[var(--well)] border border-[var(--line)]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[var(--warn-soft)] text-[var(--warn)] font-mono-num text-xs font-bold flex items-center justify-center shrink-0">
                        {b.day}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[var(--ink)] truncate">
                          {b.fullName}
                        </div>
                        <div className="text-[11px] text-[var(--muted)] truncate">
                          {b.phone}
                        </div>
                      </div>
                    </div>
                    <Link
                      href="/whatsapp"
                      className="text-[10px] font-semibold px-2.5 py-1 rounded-full bg-[var(--sig-soft)] text-[var(--sig-text)] hover:opacity-90 whitespace-nowrap"
                    >
                      Parabenizar IA
                    </Link>
                  </div>
                ))
              )}
            </div>
          )}

          <Link
            href={sideTab === "agenda" ? "/agenda" : "/membros"}
            className="mt-3 pt-3 border-t border-[var(--line)] text-xs font-semibold text-[var(--sig-text)] hover:underline inline-flex items-center justify-between"
          >
            <span>
              {sideTab === "agenda" ? "Ver calendário completo" : "Ver todos os membros"}
            </span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </section>
      </div>

      {/* Bottom Row: Recent Transactions + WhatsApp AI Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="rcs-card p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-base font-bold text-[var(--ink)] tracking-tight">
                Últimos Lançamentos · Dízimos, Ofertas & Despesas
              </h2>
              <p className="text-xs text-[var(--muted)]">
                PIX arrecadado no mês: {formatBRL(kpis.pixIncomeCents)}
              </p>
            </div>
            <Link
              href="/financeiro"
              className="text-xs font-semibold text-[var(--sig-text)] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>Abrir financeiro</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--line)] text-[11px] uppercase tracking-wider text-[var(--muted)]">
                  <th className="py-2 pr-3 font-semibold">Descrição</th>
                  <th className="py-2 px-2 font-semibold hidden sm:table-cell">Categoria</th>
                  <th className="py-2 px-2 font-semibold">Forma</th>
                  <th className="py-2 pl-2 text-right font-semibold">Valor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)] text-xs">
                {data.recentTransactions.map((tx) => {
                  const isIn = tx.type === "entrada";
                  return (
                    <tr key={tx.id} className="hover:bg-[var(--well)]/60 transition-colors">
                      <td className="density-row pr-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                              isIn
                                ? "bg-[var(--good-soft)] text-[var(--good)]"
                                : "bg-[var(--bad-soft)] text-[var(--bad)]"
                            }`}
                          >
                            {isIn ? (
                              <TrendingUp className="w-3.5 h-3.5" />
                            ) : (
                              <ArrowDownLeft className="w-3.5 h-3.5" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-[var(--ink)] truncate max-w-[230px]">
                              {tx.description}
                            </div>
                            <div className="text-[11px] text-[var(--muted)]">
                              {formatShortDateBR(tx.transactionDate)}
                              {tx.memberName ? ` · ${tx.memberName}` : ""}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="density-row px-2 hidden sm:table-cell text-[var(--ink-2)] whitespace-nowrap">
                        {TX_CATEGORY_LABELS[tx.category] || tx.category}
                      </td>
                      <td className="density-row px-2">
                        <Badge tone={tx.paymentMethod === "pix" ? "sig" : "neutral"}>
                          {PAYMENT_METHOD_LABELS[tx.paymentMethod] || tx.paymentMethod}
                        </Badge>
                      </td>
                      <td className="density-row pl-2 text-right whitespace-nowrap">
                        <div
                          className={`font-mono-num font-semibold ${
                            isIn ? "text-[var(--good)]" : "text-[var(--bad)]"
                          }`}
                        >
                          {isIn ? "+" : "-"} {formatBRL(tx.amountCents)}
                        </div>
                        {tx.status === "pendente" && (
                          <span className="text-[10px] text-[var(--warn)]">Pendente</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* WhatsApp IA Activity Feed */}
        <section className="rcs-card p-5 lg:col-span-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-[var(--sig-soft)] text-[var(--sig)] flex items-center justify-center">
                <Bot className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[var(--ink)] tracking-tight">
                  {data.church?.aiAssistantName || "Ester · IA Pastoral"}
                </h2>
                <p className="text-xs text-[var(--muted)]">
                  Atendimento WhatsApp 24h integrado ao CRM
                </p>
              </div>
            </div>
            <Badge tone="good" dot>
              Online
            </Badge>
          </div>

          <div className="space-y-2 flex-1 max-h-[260px] overflow-y-auto pr-0.5">
            {data.recentMessages.slice(0, 4).map((m) => (
              <div
                key={m.id}
                className={`p-3 rounded-2xl text-xs leading-relaxed border ${
                  m.senderType === "ai"
                    ? "bg-[var(--sig-soft)]/55 border-[var(--sig)]/25 text-[var(--ink)]"
                    : "bg-[var(--well)] border-[var(--line)] text-[var(--ink-2)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-semibold text-[11px] text-[var(--ink)]">
                    {m.senderType === "ai"
                      ? "Ester · IA → " + m.contactName
                      : m.contactName}
                  </span>
                  {m.intent && (
                    <span className="text-[10px] uppercase tracking-wider text-[var(--sig-text)] font-semibold">
                      {m.intent === "oracao" ? (
                        <span className="inline-flex items-center gap-0.5">
                          <Heart className="w-2.5 h-2.5" /> oração
                        </span>
                      ) : (
                        m.intent.replace("_", " ")
                      )}
                    </span>
                  )}
                </div>
                <p className="line-clamp-2 text-[11.5px]">{m.body.replace(/\*\*/g, "")}</p>
              </div>
            ))}
          </div>

          <Link
            href="/whatsapp"
            className="rcs-btn-ghost w-full py-2 mt-3 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <MessageCircle className="w-3.5 h-3.5 text-[var(--sig)]" />
            <span>Abrir central WhatsApp IA & Simulador</span>
          </Link>
        </section>
      </div>
    </div>
  );
}
