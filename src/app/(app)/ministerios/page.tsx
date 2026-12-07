"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Sparkles,
  Plus,
  CalendarClock,
  Users,
  Check,
  Clock,
  RefreshCw,
  Trash2,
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
import { formatDateBR, todayISO } from "@/lib/format";
import { useAppShell } from "@/components/AppShell";

interface MinistryRow {
  id: number;
  name: string;
  category: string;
  leaderName: string;
  description: string;
  meetingSchedule: string;
  volunteersCount: number;
  color: string;
  active: boolean;
  schedulesCount: number;
}

interface ScheduleRow {
  id: number;
  ministryId: number;
  ministryName: string;
  ministryColor: string;
  eventTitle: string;
  eventDate: string;
  eventTime: string;
  volunteerName: string;
  roleName: string;
  status: string;
}

export default function MinisteriosPage() {
  const { user, ensureDemoSession } = useAppShell();
  const { toast } = useToast();

  const [tab, setTab] = useState<"ministries" | "schedules">("ministries");
  const [ministries, setMinistries] = useState<MinistryRow[]>([]);
  const [schedules, setSchedules] = useState<ScheduleRow[]>([]);
  const [members, setMembers] = useState<Array<{ id: number; fullName: string }>>([]);
  const [loading, setLoading] = useState(true);

  const [minModal, setMinModal] = useState(false);
  const [schModal, setSchModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const [minForm, setMinForm] = useState({
    name: "",
    category: "Louvor",
    leaderName: "",
    description: "",
    meetingSchedule: "",
    volunteersCount: "10",
    color: "#34c398",
  });

  const [schForm, setSchForm] = useState({
    ministryId: "",
    eventTitle: "Culto da Família — Noite",
    eventDate: todayISO(),
    eventTime: "19:00",
    volunteerName: "",
    roleName: "",
    status: "pendente",
  });

  const load = useCallback(async () => {
    const res = await fetch("/api/ministries", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setMinistries(data.ministries || []);
      setSchedules(data.schedules || []);
      setMembers(data.members || []);
      if (data.ministries?.length && !schForm.ministryId) {
        setSchForm((p) => ({ ...p, ministryId: String(data.ministries[0].id) }));
      }
    }
    setLoading(false);
  }, [schForm.ministryId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreateMinistry = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (!user) await ensureDemoSession();
      const res = await fetch("/api/ministries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...minForm,
          volunteersCount: Number(minForm.volunteersCount) || 1,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Erro ao criar ministério.", "bad");
        return;
      }
      toast(`${minForm.name} criado!`, "good");
      setMinModal(false);
      setMinForm({
        name: "",
        category: "Louvor",
        leaderName: "",
        description: "",
        meetingSchedule: "",
        volunteersCount: "10",
        color: "#34c398",
      });
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleCreateSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (!user) await ensureDemoSession();
      const res = await fetch("/api/schedules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...schForm,
          ministryId: Number(schForm.ministryId),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Erro ao escalar voluntário.", "bad");
        return;
      }
      toast(`Escala de ${schForm.volunteerName} criada!`, "good");
      setSchModal(false);
      setTab("schedules");
      setSchForm((p) => ({ ...p, volunteerName: "", roleName: "" }));
      await load();
    } finally {
      setSaving(false);
    }
  };

  const updateScheduleStatus = async (id: number, status: "confirmado" | "pendente" | "substituicao") => {
    if (!user) await ensureDemoSession();
    const res = await fetch(`/api/schedules/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      toast("Status da escala atualizado!", "good");
      await load();
    }
  };

  const deleteSchedule = async (id: number) => {
    if (!user) await ensureDemoSession();
    const res = await fetch(`/api/schedules/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast("Item removido da escala.", "info");
      await load();
    }
  };

  const totalVolunteers = ministries.reduce((a, m) => a + m.volunteersCount, 0);
  const confirmedCount = schedules.filter((s) => s.status === "confirmado").length;
  const pendingCount = schedules.filter((s) => s.status === "pendente").length;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Comunidade · Voluntariado & Serviço"
        title="Ministérios & Escalas"
        description="Organize equipes, voluntários e confirmações de escala para cultos e eventos da RCS Church."
        actions={
          <>
            <button
              type="button"
              onClick={() => setSchModal(true)}
              className="rcs-btn-ghost h-9 px-3.5 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <CalendarClock className="w-3.5 h-3.5 text-[var(--sig)]" />
              <span>Nova Escala</span>
            </button>
            <button
              type="button"
              onClick={() => setMinModal(true)}
              className="rcs-btn-sig h-9 px-4 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Novo Ministério</span>
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiCard label="Ministérios Ativos" value={ministries.length} icon={<Sparkles className="w-4 h-4" />} />
        <KpiCard label="Voluntários Engajados" value={totalVolunteers} trend="Ativos" trendTone="sig" icon={<Users className="w-4 h-4" />} />
        <KpiCard label="Escalas Confirmadas" value={confirmedCount} trendTone="good" icon={<Check className="w-4 h-4" />} />
        <KpiCard label="Aguardando Resposta" value={pendingCount} trendTone="warn" icon={<Clock className="w-4 h-4" />} />
      </div>

      <div className="inline-flex p-1 rounded-full bg-[var(--well)] border border-[var(--line)]">
        <button
          type="button"
          onClick={() => setTab("ministries")}
          className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap ${
            tab === "ministries"
              ? "bg-[var(--accent)] text-[var(--accent-ink)]"
              : "text-[var(--muted)] hover:text-[var(--ink)]"
          }`}
        >
          Ministérios ({ministries.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("schedules")}
          className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap ${
            tab === "schedules"
              ? "bg-[var(--accent)] text-[var(--accent-ink)]"
              : "text-[var(--muted)] hover:text-[var(--ink)]"
          }`}
        >
          Escalas de Culto ({schedules.length})
        </button>
      </div>

      {loading ? (
        <GlassLoader />
      ) : tab === "ministries" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {ministries.map((m) => (
            <article key={m.id} className="rcs-card rcs-card-interactive p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: m.color }}
                    />
                    <h3 className="text-base font-bold text-[var(--ink)] truncate">{m.name}</h3>
                  </div>
                  <Badge tone="neutral">{m.category}</Badge>
                </div>
                <p className="text-xs text-[var(--muted)] leading-relaxed">{m.description}</p>
                <div className="text-xs space-y-1 pt-1">
                  <div className="text-[var(--ink-2)]">
                    Líder: <strong className="text-[var(--ink)]">{m.leaderName}</strong>
                  </div>
                  <div className="text-[var(--muted)] flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[var(--sig)]" />
                    <span>{m.meetingSchedule}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-[var(--line)] text-xs">
                <span className="font-mono-num font-semibold text-[var(--sig-text)]">
                  {m.volunteersCount} voluntários
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSchForm((p) => ({ ...p, ministryId: String(m.id) }));
                    setSchModal(true);
                  }}
                  className="text-xs font-semibold text-[var(--ink-2)] hover:text-[var(--sig-text)] cursor-pointer"
                >
                  + Escalar equipe
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="rcs-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--line)] text-[11px] uppercase tracking-wider text-[var(--muted)] bg-[var(--well)]/40">
                  <th className="py-3 px-4 font-semibold">Culto / Evento</th>
                  <th className="py-3 px-3 font-semibold">Ministério</th>
                  <th className="py-3 px-3 font-semibold">Voluntário & Função</th>
                  <th className="py-3 px-3 font-semibold">Status</th>
                  <th className="py-3 px-4 text-right font-semibold">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)] text-xs">
                {schedules.map((s) => (
                  <tr key={s.id} className="hover:bg-[var(--well)]/60">
                    <td className="density-row px-4">
                      <div className="font-semibold text-[var(--ink)]">{s.eventTitle}</div>
                      <div className="font-mono-num text-[11px] text-[var(--muted)]">
                        {formatDateBR(s.eventDate)} · {s.eventTime}
                      </div>
                    </td>
                    <td className="density-row px-3">
                      <span className="inline-flex items-center gap-1.5 text-[var(--ink-2)] font-medium whitespace-nowrap">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: s.ministryColor }}
                        />
                        {s.ministryName}
                      </span>
                    </td>
                    <td className="density-row px-3">
                      <div className="font-semibold text-[var(--ink)]">{s.volunteerName}</div>
                      <div className="text-[11px] text-[var(--muted)]">{s.roleName}</div>
                    </td>
                    <td className="density-row px-3">
                      <Badge
                        tone={
                          s.status === "confirmado"
                            ? "good"
                            : s.status === "pendente"
                            ? "warn"
                            : "bad"
                        }
                        dot
                      >
                        {s.status === "confirmado"
                          ? "Confirmado"
                          : s.status === "pendente"
                          ? "Pendente"
                          : "Troca"}
                      </Badge>
                    </td>
                    <td className="density-row px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {s.status !== "confirmado" && (
                          <button
                            type="button"
                            onClick={() => void updateScheduleStatus(s.id, "confirmado")}
                            className="px-2.5 py-1 rounded-full bg-[var(--good-soft)] text-[var(--good)] text-[11px] font-semibold cursor-pointer"
                          >
                            Confirmar
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void updateScheduleStatus(s.id, "substituicao")}
                          className="w-7 h-7 rounded-lg hover:bg-[var(--warn-soft)] text-[var(--muted)] hover:text-[var(--warn)] inline-flex items-center justify-center cursor-pointer"
                          title="Solicitar troca"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteSchedule(s.id)}
                          className="w-7 h-7 rounded-lg hover:bg-[var(--bad-soft)] text-[var(--muted)] hover:text-[var(--bad)] inline-flex items-center justify-center cursor-pointer"
                          title="Remover"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* New Ministry Modal */}
      <Modal open={minModal} onClose={() => setMinModal(false)} title="Novo Ministério">
        <form onSubmit={handleCreateMinistry} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Nome" required>
              <input
                type="text"
                required
                value={minForm.name}
                onChange={(e) => setMinForm({ ...minForm, name: e.target.value })}
                placeholder="Ex: Teatro & Artes"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Categoria">
              <select
                value={minForm.category}
                onChange={(e) => setMinForm({ ...minForm, category: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              >
                {["Louvor", "Infantil", "Mídia", "Acolhimento", "Intercessão", "Ação Social", "Ensino", "Jovens"].map(
                  (c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  )
                )}
              </select>
            </Field>
            <Field label="Líder responsável" required>
              <input
                type="text"
                required
                value={minForm.leaderName}
                onChange={(e) => setMinForm({ ...minForm, leaderName: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Voluntários">
              <input
                type="number"
                min={0}
                value={minForm.volunteersCount}
                onChange={(e) => setMinForm({ ...minForm, volunteersCount: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Agenda de ensaios / reuniões" required className="sm:col-span-2">
              <input
                type="text"
                required
                value={minForm.meetingSchedule}
                onChange={(e) => setMinForm({ ...minForm, meetingSchedule: e.target.value })}
                placeholder="Ex: Sábados · 17:00"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Descrição" required className="sm:col-span-2">
              <textarea
                rows={2}
                required
                value={minForm.description}
                onChange={(e) => setMinForm({ ...minForm, description: e.target.value })}
                className="rcs-input w-full p-3 text-sm"
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--line)]">
            <button type="button" onClick={() => setMinModal(false)} className="rcs-btn-ghost px-4 py-2 text-xs">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="rcs-btn-sig px-5 py-2 text-xs">
              {saving ? "Salvando..." : "Criar Ministério"}
            </button>
          </div>
        </form>
      </Modal>

      {/* New Schedule Modal */}
      <Modal open={schModal} onClose={() => setSchModal(false)} title="Nova Escala de Voluntário">
        <form onSubmit={handleCreateSchedule} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Ministério" required className="sm:col-span-2">
              <select
                required
                value={schForm.ministryId}
                onChange={(e) => setSchForm({ ...schForm, ministryId: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              >
                {ministries.map((m) => (
                  <option key={m.id} value={String(m.id)}>
                    {m.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Culto / Evento" required className="sm:col-span-2">
              <input
                type="text"
                required
                value={schForm.eventTitle}
                onChange={(e) => setSchForm({ ...schForm, eventTitle: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Data" required>
              <input
                type="date"
                required
                value={schForm.eventDate}
                onChange={(e) => setSchForm({ ...schForm, eventDate: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Horário" required>
              <input
                type="time"
                required
                value={schForm.eventTime}
                onChange={(e) => setSchForm({ ...schForm, eventTime: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Voluntário" required>
              <input
                type="text"
                required
                list="rcs-volunteers-list"
                value={schForm.volunteerName}
                onChange={(e) => setSchForm({ ...schForm, volunteerName: e.target.value })}
                placeholder="Nome do voluntário"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
              <datalist id="rcs-volunteers-list">
                {members.map((m) => (
                  <option key={m.id} value={m.fullName} />
                ))}
              </datalist>
            </Field>
            <Field label="Função na escala" required>
              <input
                type="text"
                required
                value={schForm.roleName}
                onChange={(e) => setSchForm({ ...schForm, roleName: e.target.value })}
                placeholder="Ex: Guitarra / Câmera 2"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--line)]">
            <button type="button" onClick={() => setSchModal(false)} className="rcs-btn-ghost px-4 py-2 text-xs">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="rcs-btn-sig px-5 py-2 text-xs">
              {saving ? "Salvando..." : "Salvar Escala"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
