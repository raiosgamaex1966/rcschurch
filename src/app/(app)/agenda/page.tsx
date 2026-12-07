"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CalendarDays, Plus, MapPin, Clock, Users, Check, Trash2 } from "lucide-react";
import {
  Badge,
  Field,
  GlassLoader,
  Modal,
  PageHeader,
  useToast,
} from "@/components/ui/GlassPrimitives";
import { EVENT_CATEGORY_LABELS, formatShortDateBR, todayISO } from "@/lib/format";
import { useAppShell } from "@/components/AppShell";

interface EventRow {
  id: number;
  title: string;
  category: string;
  startDate: string;
  startTime: string;
  endTime: string | null;
  location: string;
  expectedAttendance: number;
  confirmedCount: number;
  leaderName: string;
  description: string | null;
}

export default function AgendaPage() {
  const { user, ensureDemoSession } = useAppShell();
  const { toast } = useToast();

  const [events, setEvents] = useState<EventRow[]>([]);
  const [catFilter, setCatFilter] = useState("todos");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: "",
    category: "culto",
    startDate: todayISO(),
    startTime: "19:30",
    endTime: "21:30",
    location: "Templo Sede · Jardins",
    expectedAttendance: "180",
    leaderName: "Pr. Rafael Costa",
    description: "",
  });

  const load = useCallback(async () => {
    const res = await fetch("/api/events", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setEvents(data.events || []);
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
      if (!user) await ensureDemoSession();
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          expectedAttendance: Number(form.expectedAttendance) || 100,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Erro ao criar evento.", "bad");
        return;
      }
      toast(`${form.title} adicionado à agenda!`, "good");
      setModalOpen(false);
      setForm((p) => ({ ...p, title: "", description: "" }));
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleRsvp = async (ev: EventRow) => {
    if (!user) await ensureDemoSession();
    const res = await fetch(`/api/events/${ev.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ incrementRsvp: true }),
    });
    if (res.ok) {
      toast(`Presença confirmada em ${ev.title}!`, "good");
      await load();
    }
  };

  const handleDelete = async (ev: EventRow) => {
    if (!window.confirm(`Remover "${ev.title}" da agenda?`)) return;
    if (!user) await ensureDemoSession();
    const res = await fetch(`/api/events/${ev.id}`, { method: "DELETE" });
    if (res.ok) {
      toast("Evento removido.", "info");
      await load();
    }
  };

  const isMember = user?.role === "membro";
  const visible =
    catFilter === "todos" ? events : events.filter((e) => e.category === catFilter);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={isMember ? "App do Membro · Calendário" : "Principal · Calendário Oficial"}
        title="Agenda & Cultos"
        description="Programação de cultos, batismos, conferências, treinamentos de líderes e ações sociais da RCS Church."
        actions={
          !isMember ? (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="rcs-btn-sig h-9 px-4 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Novo Evento</span>
            </button>
          ) : undefined
        }
      />

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {[{ k: "todos", l: "Todos" }, ...Object.entries(EVENT_CATEGORY_LABELS).map(([k, l]) => ({ k, l }))].map(
          (t) => (
            <button
              key={t.k}
              type="button"
              onClick={() => setCatFilter(t.k)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
                catFilter === t.k
                  ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                  : "bg-[var(--well)] text-[var(--muted)] hover:text-[var(--ink)]"
              }`}
            >
              {t.l}
            </button>
          )
        )}
      </div>

      {loading ? (
        <GlassLoader />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {visible.map((ev) => {
            const pct = Math.min(
              100,
              Math.round((ev.confirmedCount / Math.max(1, ev.expectedAttendance)) * 100)
            );
            const parts = formatShortDateBR(ev.startDate).split(" ");
            return (
              <article key={ev.id} className="rcs-card rcs-card-interactive p-5 flex gap-4">
                <div className="w-16 h-16 rounded-2xl bg-[var(--sig-soft)] border border-[var(--sig)]/30 text-[var(--sig-text)] flex flex-col items-center justify-center shrink-0 leading-none">
                  <span className="font-mono-num text-2xl font-bold">{parts[0]}</span>
                  <span className="text-[10px] font-bold uppercase tracking-wider mt-1">
                    {parts[1]}
                  </span>
                </div>
                <div className="flex-1 min-w-0 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Badge tone="sig" className="mb-1">
                        {EVENT_CATEGORY_LABELS[ev.category] || ev.category}
                      </Badge>
                      <h3 className="text-base font-bold text-[var(--ink)] leading-snug">
                        {ev.title}
                      </h3>
                    </div>
                    {!isMember && (
                      <button
                        type="button"
                        onClick={() => void handleDelete(ev)}
                        className="w-7 h-7 rounded-lg hover:bg-[var(--bad-soft)] text-[var(--muted)] hover:text-[var(--bad)] inline-flex items-center justify-center shrink-0 cursor-pointer"
                        title="Remover evento"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {ev.description && (
                    <p className="text-xs text-[var(--muted)] leading-relaxed">
                      {ev.description}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--ink-2)]">
                    <span className="inline-flex items-center gap-1 font-mono-num">
                      <Clock className="w-3.5 h-3.5 text-[var(--sig)]" />
                      {ev.startTime}
                      {ev.endTime ? ` – ${ev.endTime}` : ""}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[var(--sig)]" />
                      {ev.location}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[var(--muted)]">
                      <CalendarDays className="w-3.5 h-3.5" />
                      {ev.leaderName}
                    </span>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="inline-flex items-center gap-1 text-[var(--muted)]">
                        <Users className="w-3 h-3" /> Confirmados
                      </span>
                      <span className="font-mono-num font-semibold text-[var(--ink)]">
                        {ev.confirmedCount}/{ev.expectedAttendance} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--well)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--sig)] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => void handleRsvp(ev)}
                      className="rcs-btn-ghost px-3 py-1.5 text-xs font-semibold text-[var(--sig-text)] inline-flex items-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Confirmar presença (+1)</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Agendar Novo Evento / Culto">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Título" required className="sm:col-span-2">
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Ex: Culto Jovem · Noite de Adoração"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Categoria">
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              >
                {Object.entries(EVENT_CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Data" required>
              <input
                type="date"
                required
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Início" required>
              <input
                type="time"
                required
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Término">
              <input
                type="time"
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Local" required>
              <input
                type="text"
                required
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Público esperado">
              <input
                type="number"
                min={5}
                value={form.expectedAttendance}
                onChange={(e) => setForm({ ...form, expectedAttendance: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm font-mono-num"
              />
            </Field>
            <Field label="Responsável" required className="sm:col-span-2">
              <input
                type="text"
                required
                value={form.leaderName}
                onChange={(e) => setForm({ ...form, leaderName: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Descrição" className="sm:col-span-2">
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="rcs-input w-full p-3 text-sm"
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--line)]">
            <button type="button" onClick={() => setModalOpen(false)} className="rcs-btn-ghost px-4 py-2 text-xs">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="rcs-btn-sig px-5 py-2 text-xs">
              {saving ? "Salvando..." : "Criar Evento"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
