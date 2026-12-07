"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Network,
  Plus,
  ClipboardCheck,
  MapPin,
  Clock,
  Users,
  Sparkles,
  Check,
  RotateCcw,
  Trash2,
  Wallet,
  Heart,
  Megaphone,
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
import {
  CELL_STATUS_LABELS,
  formatBRL,
  formatDateBR,
  parseCurrencyToCents,
  todayISO,
} from "@/lib/format";
import { useAppShell } from "@/components/AppShell";

interface CellRow {
  id: number;
  name: string;
  network: string;
  leaderName: string;
  coLeaderName: string | null;
  hostName: string | null;
  supervisorName: string | null;
  dayOfWeek: string;
  meetingTime: string;
  address: string;
  neighborhood: string;
  capacity: number;
  status: string;
  multiplicationGoalDate: string | null;
  notes: string | null;
  memberCount: number;
  members: Array<{ id: number; fullName: string; role: string; phone: string }>;
  reportsCount: number;
  pendingReports: number;
  avgAttendance: number;
  totalDecisions: number;
  totalOfferingCents: number;
  lastAttendance: number;
}

interface ReportRow {
  id: number;
  cellGroupId: number;
  cellName: string;
  network: string;
  meetingDate: string;
  theme: string;
  membersPresent: number;
  visitorsCount: number;
  childrenCount: number;
  decisionsCount: number;
  offeringCents: number;
  status: string;
  submittedBy: string;
  prayerRequests: string | null;
  notes: string | null;
}

const NETWORKS = [
  "Todas",
  "Rede Família",
  "Rede Jovem",
  "Rede Casais",
  "Rede Mulheres",
  "Rede Homens",
  "Rede Teens",
];

const STATUS_TONE: Record<string, BadgeTone> = {
  ativa: "good",
  multiplicando: "sig",
  em_pausa: "warn",
};

function CelulasContent() {
  const searchParams = useSearchParams();
  const { user, ensureDemoSession } = useAppShell();
  const { toast } = useToast();

  const [tab, setTab] = useState<"cells" | "reports">("cells");
  const [networkFilter, setNetworkFilter] = useState("Todas");
  const [cells, setCells] = useState<CellRow[]>([]);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [summary, setSummary] = useState({
    totalCells: 0,
    activeCells: 0,
    multiplyingCells: 0,
    pendingReports: 0,
    totalDecisions: 0,
    totalOfferingsCents: 0,
  });
  const [loading, setLoading] = useState(true);

  const [cellModal, setCellModal] = useState(false);
  const [reportModal, setReportModal] = useState(false);
  const [selectedCell, setSelectedCell] = useState<CellRow | null>(null);
  const [saving, setSaving] = useState(false);

  const [cellForm, setCellForm] = useState({
    name: "",
    network: "Rede Família",
    leaderName: "",
    coLeaderName: "",
    hostName: "",
    dayOfWeek: "Quarta",
    meetingTime: "20:00",
    address: "",
    neighborhood: "",
    capacity: "18",
    status: "ativa",
    notes: "",
  });

  const [repForm, setRepForm] = useState({
    cellGroupId: "",
    meetingDate: todayISO(),
    theme: "",
    membersPresent: "12",
    visitorsCount: "2",
    childrenCount: "2",
    decisionsCount: "0",
    offeringValue: "150,00",
    prayerRequests: "",
    notes: "",
    launchOfferingToFinance: true,
  });

  const load = useCallback(async () => {
    const res = await fetch("/api/cells", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setCells(data.cells || []);
      setReports(data.reports || []);
      setSummary(data.summary);
      if (data.cells?.length && !repForm.cellGroupId) {
        setRepForm((prev) => ({ ...prev, cellGroupId: String(data.cells[0].id) }));
      }
    }
    setLoading(false);
  }, [repForm.cellGroupId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (searchParams.get("relatorio") === "1") {
      setReportModal(true);
    }
  }, [searchParams]);

  const handleCreateCell = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (!user) await ensureDemoSession();
      const res = await fetch("/api/cells", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...cellForm,
          capacity: Number(cellForm.capacity) || 18,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Erro ao criar célula.", "bad");
        return;
      }
      toast(`${cellForm.name} criada com sucesso!`, "good");
      setCellModal(false);
      setCellForm({
        name: "",
        network: "Rede Família",
        leaderName: "",
        coLeaderName: "",
        hostName: "",
        dayOfWeek: "Quarta",
        meetingTime: "20:00",
        address: "",
        neighborhood: "",
        capacity: "18",
        status: "ativa",
        notes: "",
      });
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleCreateReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (!user) await ensureDemoSession();
      const offeringCents = parseCurrencyToCents(repForm.offeringValue);
      const res = await fetch("/api/cell-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cellGroupId: Number(repForm.cellGroupId),
          meetingDate: repForm.meetingDate,
          theme: repForm.theme,
          membersPresent: Number(repForm.membersPresent) || 0,
          visitorsCount: Number(repForm.visitorsCount) || 0,
          childrenCount: Number(repForm.childrenCount) || 0,
          decisionsCount: Number(repForm.decisionsCount) || 0,
          offeringCents,
          prayerRequests: repForm.prayerRequests,
          notes: repForm.notes,
          launchOfferingToFinance: repForm.launchOfferingToFinance,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Erro ao enviar relatório.", "bad");
        return;
      }
      toast(
        repForm.launchOfferingToFinance && offeringCents > 0
          ? "Relatório enviado e oferta lançada no Financeiro!"
          : "Relatório semanal enviado para aprovação!",
        "good"
      );
      setReportModal(false);
      setTab("reports");
      setRepForm((p) => ({ ...p, theme: "", prayerRequests: "", notes: "" }));
      await load();
    } finally {
      setSaving(false);
    }
  };

  const updateReportStatus = async (id: number, status: "aprovado" | "revisao") => {
    if (!user) await ensureDemoSession();
    const res = await fetch(`/api/cell-reports/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      toast(
        status === "aprovado" ? "Relatório aprovado!" : "Devolvido para revisão.",
        status === "aprovado" ? "good" : "info"
      );
      await load();
    }
  };

  const handleToggleCellStatus = async (cell: CellRow, nextStatus: string) => {
    if (!user) await ensureDemoSession();
    const res = await fetch(`/api/cells/${cell.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      toast(`Status da ${cell.name} atualizado.`, "good");
      setSelectedCell(null);
      await load();
    }
  };

  const handleDeleteCell = async (cell: CellRow) => {
    if (!window.confirm(`Excluir ${cell.name} e seus relatórios?`)) return;
    if (!user) await ensureDemoSession();
    const res = await fetch(`/api/cells/${cell.id}`, { method: "DELETE" });
    if (res.ok) {
      toast(`${cell.name} excluída.`, "info");
      setSelectedCell(null);
      await load();
    }
  };

  const visibleCells =
    networkFilter === "Todas"
      ? cells
      : cells.filter((c) => c.network === networkFilter);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Comunidade · Visão Celular"
        title="Células & Relatórios"
        description="Acompanhe redes, frequência semanal, ofertas, decisões por Cristo e metas de multiplicação."
        actions={
          <>
            <Link
              href="/mural?publicar=1"
              className="rcs-btn-ghost h-9 px-3.5 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Megaphone className="w-3.5 h-3.5 text-[var(--sig)]" />
              <span>Publicar p/ Membros</span>
            </Link>
            <button
              type="button"
              onClick={() => setReportModal(true)}
              className="rcs-btn-ghost h-9 px-3.5 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <ClipboardCheck className="w-3.5 h-3.5 text-[var(--sig)]" />
              <span>Enviar Relatório</span>
            </button>
            <button
              type="button"
              onClick={() => setCellModal(true)}
              className="rcs-btn-sig h-9 px-4 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nova Célula</span>
            </button>
          </>
        }
      />

      {/* Atmospheric Banner */}
      <div className="rcs-card relative overflow-hidden p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <img
          src="/images/cell-gathering.jpg"
          alt="Comunhão em célula"
          className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "linear-gradient(90deg, rgba(10,24,21,0.92) 0%, rgba(10,24,21,0.72) 55%, rgba(10,24,21,0.45) 100%)",
          }}
        />
        <div className="relative z-10 space-y-1 max-w-xl">
          <Badge tone="sig" dot>
            {summary.multiplyingCells} células em fase de multiplicação
          </Badge>
          <h2 className="text-lg font-bold text-[#f1f8f5]">
            A igreja nas casas crescendo com saúde e cuidado pastoral
          </h2>
          <p className="text-xs text-[#c5dbd3]">
            Líderes lançam a presença em menos de 1 minuto e as ofertas integram automaticamente com o Financeiro da RCS Church.
          </p>
        </div>
        <div className="relative z-10 flex items-center gap-4 shrink-0 text-[#f1f8f5]">
          <div className="text-right">
            <div className="font-mono-num text-2xl font-bold text-[#56d7ae]">
              {summary.totalDecisions}
            </div>
            <div className="text-[11px] text-[#c5dbd3]">decisões registradas</div>
          </div>
          <div className="h-9 w-px bg-white/15" />
          <div className="text-right">
            <div className="font-mono-num text-2xl font-bold">
              {formatBRL(summary.totalOfferingsCents)}
            </div>
            <div className="text-[11px] text-[#c5dbd3]">ofertas em células</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiCard label="Células Ativas" value={`${summary.activeCells}/${summary.totalCells}`} icon={<Network className="w-4 h-4" />} />
        <KpiCard label="Multiplicando" value={summary.multiplyingCells} trend="Meta ativa" trendTone="sig" icon={<Sparkles className="w-4 h-4" />} />
        <KpiCard label="Relatórios Pendentes" value={summary.pendingReports} trend={summary.pendingReports > 0 ? "Aprovar" : "Em dia"} trendTone={summary.pendingReports > 0 ? "warn" : "good"} icon={<ClipboardCheck className="w-4 h-4" />} />
        <KpiCard label="Ofertas Acumuladas" value={formatBRL(summary.totalOfferingsCents)} icon={<Wallet className="w-4 h-4" />} />
      </div>

      {/* Main Switch Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="inline-flex p-1 rounded-full bg-[var(--well)] border border-[var(--line)] self-start">
          <button
            type="button"
            onClick={() => setTab("cells")}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap ${
              tab === "cells"
                ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                : "text-[var(--muted)] hover:text-[var(--ink)]"
            }`}
          >
            Rede de Células ({cells.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("reports")}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
              tab === "reports"
                ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                : "text-[var(--muted)] hover:text-[var(--ink)]"
            }`}
          >
            <span>Relatórios Semanais ({reports.length})</span>
            {summary.pendingReports > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-[var(--warn)] text-[#091613] font-bold leading-none">
                {summary.pendingReports}
              </span>
            )}
          </button>
        </div>

        {tab === "cells" && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {NETWORKS.map((net) => (
              <button
                key={net}
                type="button"
                onClick={() => setNetworkFilter(net)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap cursor-pointer ${
                  networkFilter === net
                    ? "bg-[var(--sig-soft)] text-[var(--sig-text)] font-semibold"
                    : "bg-[var(--well)] text-[var(--muted)] hover:text-[var(--ink)]"
                }`}
              >
                {net}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <GlassLoader />
      ) : tab === "cells" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleCells.map((cell) => {
            const pct = Math.min(
              100,
              Math.round((cell.avgAttendance / Math.max(1, cell.capacity)) * 100)
            );
            return (
              <article
                key={cell.id}
                onClick={() => setSelectedCell(cell)}
                className="rcs-card rcs-card-interactive p-5 flex flex-col justify-between gap-4 cursor-pointer"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-[var(--sig-text)]">
                        {cell.network}
                      </div>
                      <h3 className="text-base font-bold text-[var(--ink)] truncate">
                        {cell.name}
                      </h3>
                    </div>
                    <Badge tone={STATUS_TONE[cell.status] || "neutral"} dot>
                      {CELL_STATUS_LABELS[cell.status] || cell.status}
                    </Badge>
                  </div>

                  <div className="space-y-1.5 text-xs text-[var(--muted)]">
                    <div className="flex items-center gap-2 text-[var(--ink-2)]">
                      <Users className="w-3.5 h-3.5 text-[var(--sig)] shrink-0" />
                      <span className="truncate">
                        Líder: <strong className="text-[var(--ink)]">{cell.leaderName}</strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {cell.dayOfWeek}-feira · {cell.meetingTime}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {cell.neighborhood} — {cell.address}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[var(--muted)]">Média de presença</span>
                      <span className="font-mono-num font-semibold text-[var(--ink)]">
                        {cell.avgAttendance}/{cell.capacity} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--well)] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          background: pct >= 85 ? "var(--sig)" : "var(--good)",
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[var(--line)] text-[11px] text-[var(--muted)]">
                  <span>{cell.reportsCount} relatório(s)</span>
                  <span className="font-mono-num text-[var(--sig-text)] font-semibold">
                    {formatBRL(cell.totalOfferingCents)}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rcs-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--line)] text-[11px] uppercase tracking-wider text-[var(--muted)] bg-[var(--well)]/40">
                  <th className="py-3 px-4 font-semibold">Célula & Tema</th>
                  <th className="py-3 px-3 font-semibold">Data</th>
                  <th className="py-3 px-3 font-semibold">Presença</th>
                  <th className="py-3 px-3 font-semibold hidden sm:table-cell">Oferta</th>
                  <th className="py-3 px-3 font-semibold">Status</th>
                  <th className="py-3 px-4 text-right font-semibold">Supervisão</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)] text-xs">
                {reports.map((r) => (
                  <tr key={r.id} className="hover:bg-[var(--well)]/60">
                    <td className="density-row px-4">
                      <div className="font-semibold text-[var(--ink)]">{r.cellName}</div>
                      <div className="text-[11px] text-[var(--muted)] truncate max-w-[260px]">
                        {r.theme}
                      </div>
                      {r.prayerRequests && (
                        <div className="text-[10.5px] text-[var(--sig-text)] inline-flex items-center gap-1 mt-0.5">
                          <Heart className="w-2.5 h-2.5" />
                          <span className="truncate max-w-[240px]">{r.prayerRequests}</span>
                        </div>
                      )}
                    </td>
                    <td className="density-row px-3 font-mono-num whitespace-nowrap text-[var(--ink-2)]">
                      {formatDateBR(r.meetingDate)}
                    </td>
                    <td className="density-row px-3 font-mono-num whitespace-nowrap">
                      <span className="font-semibold text-[var(--ink)]">{r.membersPresent}</span>{" "}
                      <span className="text-[var(--muted)]">mem</span> ·{" "}
                      <span className="text-[var(--info)] font-semibold">{r.visitorsCount}</span>{" "}
                      <span className="text-[var(--muted)]">vis</span>
                      {r.decisionsCount > 0 && (
                        <span className="ml-1.5 text-[var(--good)] font-bold">
                          +{r.decisionsCount} dec
                        </span>
                      )}
                    </td>
                    <td className="density-row px-3 font-mono-num hidden sm:table-cell text-[var(--sig-text)] font-semibold whitespace-nowrap">
                      {formatBRL(r.offeringCents)}
                    </td>
                    <td className="density-row px-3">
                      <Badge
                        tone={
                          r.status === "aprovado"
                            ? "good"
                            : r.status === "pendente"
                            ? "warn"
                            : "bad"
                        }
                        dot
                      >
                        {r.status === "aprovado"
                          ? "Aprovado"
                          : r.status === "pendente"
                          ? "Pendente"
                          : "Revisão"}
                      </Badge>
                    </td>
                    <td className="density-row px-4 text-right whitespace-nowrap">
                      {r.status !== "aprovado" ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void updateReportStatus(r.id, "aprovado")}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[var(--good-soft)] text-[var(--good)] hover:opacity-90 cursor-pointer"
                          >
                            <Check className="w-3 h-3" />
                            Aprovar
                          </button>
                          <button
                            type="button"
                            onClick={() => void updateReportStatus(r.id, "revisao")}
                            className="w-7 h-7 rounded-full hover:bg-[var(--warn-soft)] text-[var(--muted)] hover:text-[var(--warn)] inline-flex items-center justify-center cursor-pointer"
                            title="Pedir revisão"
                          >
                            <RotateCcw className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-[var(--muted)]">Validado</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Cell Detail Modal */}
      <Modal
        open={Boolean(selectedCell)}
        onClose={() => setSelectedCell(null)}
        title={selectedCell?.name || ""}
        subtitle={
          selectedCell
            ? `${selectedCell.network} · ${selectedCell.dayOfWeek}-feira às ${selectedCell.meetingTime}`
            : ""
        }
      >
        {selectedCell && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="p-3 rounded-2xl bg-[var(--well)] text-center">
                <div className="font-mono-num text-xl font-bold text-[var(--ink)]">
                  {selectedCell.avgAttendance}
                </div>
                <div className="text-[11px] text-[var(--muted)]">Média/reunião</div>
              </div>
              <div className="p-3 rounded-2xl bg-[var(--well)] text-center">
                <div className="font-mono-num text-xl font-bold text-[var(--sig-text)]">
                  {selectedCell.totalDecisions}
                </div>
                <div className="text-[11px] text-[var(--muted)]">Decisões</div>
              </div>
              <div className="p-3 rounded-2xl bg-[var(--well)] text-center">
                <div className="font-mono-num text-base font-bold text-[var(--ink)]">
                  {formatBRL(selectedCell.totalOfferingCents)}
                </div>
                <div className="text-[11px] text-[var(--muted)]">Ofertas</div>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-[var(--well)] border border-[var(--line)] space-y-1.5">
              <div>
                <span className="text-[var(--muted)]">Liderança: </span>
                <strong className="text-[var(--ink)]">{selectedCell.leaderName}</strong>
                {selectedCell.coLeaderName ? ` & ${selectedCell.coLeaderName}` : ""}
              </div>
              <div>
                <span className="text-[var(--muted)]">Anfitrião: </span>
                <span className="text-[var(--ink)]">{selectedCell.hostName || "—"}</span>
              </div>
              <div>
                <span className="text-[var(--muted)]">Endereço: </span>
                <span className="text-[var(--ink)]">
                  {selectedCell.address} — {selectedCell.neighborhood}
                </span>
              </div>
              {selectedCell.notes && (
                <div className="pt-1 text-[var(--ink-2)]">{selectedCell.notes}</div>
              )}
            </div>

            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-2">
                Membros vinculados ({selectedCell.members.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {selectedCell.members.map((m) => (
                  <span
                    key={m.id}
                    className="px-2.5 py-1 rounded-full bg-[var(--well)] border border-[var(--line)] text-[var(--ink)]"
                  >
                    {m.fullName}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between flex-wrap gap-2 pt-3 border-t border-[var(--line)]">
              <div className="flex items-center gap-1.5">
                {(["ativa", "multiplicando", "em_pausa"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => void handleToggleCellStatus(selectedCell, st)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                      selectedCell.status === st
                        ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                        : "bg-[var(--well)] text-[var(--muted)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {CELL_STATUS_LABELS[st]}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void handleDeleteCell(selectedCell)}
                className="inline-flex items-center gap-1 text-[var(--bad)] hover:underline cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Excluir
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* New Cell Modal */}
      <Modal
        open={cellModal}
        onClose={() => setCellModal(false)}
        title="Nova Célula"
        subtitle="Abra ou multiplique um novo pequeno grupo na RCS Church."
      >
        <form onSubmit={handleCreateCell} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Nome da célula" required>
              <input
                type="text"
                required
                value={cellForm.name}
                onChange={(e) => setCellForm({ ...cellForm, name: e.target.value })}
                placeholder="Ex: Célula Esperança"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Rede" required>
              <select
                value={cellForm.network}
                onChange={(e) => setCellForm({ ...cellForm, network: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              >
                {NETWORKS.filter((n) => n !== "Todas").map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Líder" required>
              <input
                type="text"
                required
                value={cellForm.leaderName}
                onChange={(e) => setCellForm({ ...cellForm, leaderName: e.target.value })}
                placeholder="Nome do líder"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Co-líder">
              <input
                type="text"
                value={cellForm.coLeaderName}
                onChange={(e) => setCellForm({ ...cellForm, coLeaderName: e.target.value })}
                placeholder="Nome do co-líder"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Dia da semana">
              <select
                value={cellForm.dayOfWeek}
                onChange={(e) => setCellForm({ ...cellForm, dayOfWeek: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              >
                {["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"].map((d) => (
                  <option key={d} value={d}>
                    {d}-feira
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Horário">
              <input
                type="time"
                value={cellForm.meetingTime}
                onChange={(e) => setCellForm({ ...cellForm, meetingTime: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Bairro" required>
              <input
                type="text"
                required
                value={cellForm.neighborhood}
                onChange={(e) => setCellForm({ ...cellForm, neighborhood: e.target.value })}
                placeholder="Ex: Brooklin"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Capacidade (meta multiplicação)">
              <input
                type="number"
                min={6}
                max={80}
                value={cellForm.capacity}
                onChange={(e) => setCellForm({ ...cellForm, capacity: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Endereço completo" required className="sm:col-span-2">
              <input
                type="text"
                required
                value={cellForm.address}
                onChange={(e) => setCellForm({ ...cellForm, address: e.target.value })}
                placeholder="Rua, número e apartamento"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--line)]">
            <button type="button" onClick={() => setCellModal(false)} className="rcs-btn-ghost px-4 py-2 text-xs">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="rcs-btn-sig px-5 py-2 text-xs">
              {saving ? "Salvando..." : "Criar Célula"}
            </button>
          </div>
        </form>
      </Modal>

      {/* New Weekly Report Modal */}
      <Modal
        open={reportModal}
        onClose={() => setReportModal(false)}
        title="Enviar Relatório Semanal de Célula"
        subtitle="Preenchimento rápido com integração opcional ao Financeiro."
      >
        <form onSubmit={handleCreateReport} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Célula" required>
              <select
                required
                value={repForm.cellGroupId}
                onChange={(e) => setRepForm({ ...repForm, cellGroupId: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              >
                {cells.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name} ({c.neighborhood})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Data da reunião" required>
              <input
                type="date"
                required
                value={repForm.meetingDate}
                onChange={(e) => setRepForm({ ...repForm, meetingDate: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Tema / Palavra ministrada" required className="sm:col-span-2">
              <input
                type="text"
                required
                value={repForm.theme}
                onChange={(e) => setRepForm({ ...repForm, theme: e.target.value })}
                placeholder="Ex: Vivendo em Unidade e Propósito (Sl 133)"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Membros presentes">
              <input
                type="number"
                min={0}
                value={repForm.membersPresent}
                onChange={(e) => setRepForm({ ...repForm, membersPresent: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm font-mono-num"
              />
            </Field>
            <Field label="Visitantes">
              <input
                type="number"
                min={0}
                value={repForm.visitorsCount}
                onChange={(e) => setRepForm({ ...repForm, visitorsCount: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm font-mono-num"
              />
            </Field>
            <Field label="Crianças">
              <input
                type="number"
                min={0}
                value={repForm.childrenCount}
                onChange={(e) => setRepForm({ ...repForm, childrenCount: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm font-mono-num"
              />
            </Field>
            <Field label="Decisões por Cristo">
              <input
                type="number"
                min={0}
                value={repForm.decisionsCount}
                onChange={(e) => setRepForm({ ...repForm, decisionsCount: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm font-mono-num"
              />
            </Field>
            <Field label="Oferta arrecadada (R$)" className="sm:col-span-2">
              <input
                type="text"
                value={repForm.offeringValue}
                onChange={(e) => setRepForm({ ...repForm, offeringValue: e.target.value })}
                placeholder="150,00"
                className="rcs-input w-full h-10 px-3 text-sm font-mono-num"
              />
            </Field>
            <Field label="Pedidos de oração" className="sm:col-span-2">
              <textarea
                rows={2}
                value={repForm.prayerRequests}
                onChange={(e) => setRepForm({ ...repForm, prayerRequests: e.target.value })}
                placeholder="Motivos para a Torre de Intercessão..."
                className="rcs-input w-full p-3 text-sm"
              />
            </Field>
          </div>
          <label className="flex items-center gap-2.5 text-xs text-[var(--ink-2)] p-3 rounded-xl bg-[var(--well)] border border-[var(--line)] cursor-pointer">
            <input
              type="checkbox"
              checked={repForm.launchOfferingToFinance}
              onChange={(e) =>
                setRepForm({ ...repForm, launchOfferingToFinance: e.target.checked })
              }
              className="accent-[var(--sig)] w-4 h-4"
            />
            <span>Lançar oferta automaticamente no módulo Financeiro como entrada pendente (PIX)</span>
          </label>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--line)]">
            <button type="button" onClick={() => setReportModal(false)} className="rcs-btn-ghost px-4 py-2 text-xs">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="rcs-btn-sig px-5 py-2 text-xs">
              {saving ? "Enviando..." : "Enviar Relatório"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function CelulasPage() {
  return (
    <Suspense fallback={<GlassLoader />}>
      <CelulasContent />
    </Suspense>
  );
}
