"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Package, Plus, Wrench, ShieldCheck, Wallet, Trash2, Search } from "lucide-react";
import {
  Field,
  GlassLoader,
  KpiCard,
  Modal,
  PageHeader,
  useToast,
} from "@/components/ui/GlassPrimitives";
import {
  ASSET_CATEGORY_LABELS,
  ASSET_CONDITION_LABELS,
  formatBRL,
  formatDateBR,
  parseCurrencyToCents,
  todayISO,
} from "@/lib/format";
import { useAppShell } from "@/components/AppShell";

interface AssetRow {
  id: number;
  tagCode: string;
  name: string;
  category: string;
  location: string;
  condition: string;
  acquisitionDate: string;
  valueCents: number;
  responsibleName: string;
  serialNumber: string | null;
  notes: string | null;
}

export default function PatrimonioPage() {
  const { user, ensureDemoSession } = useAppShell();
  const { toast } = useToast();

  const [items, setItems] = useState<AssetRow[]>([]);
  const [stats, setStats] = useState({
    totalItems: 0,
    totalValueCents: 0,
    excellentCount: 0,
    maintenanceCount: 0,
  });
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("todas");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: "",
    category: "som_video",
    location: "Auditório Principal",
    condition: "excelente",
    acquisitionDate: todayISO(),
    value: "",
    responsibleName: "Roberto Barbosa",
    serialNumber: "",
    notes: "",
  });

  const load = useCallback(async () => {
    const res = await fetch("/api/assets", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setItems(data.assets || []);
      setStats(data.stats);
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
      const res = await fetch("/api/assets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          category: form.category,
          location: form.location,
          condition: form.condition,
          acquisitionDate: form.acquisitionDate,
          valueCents: parseCurrencyToCents(form.value),
          responsibleName: form.responsibleName,
          serialNumber: form.serialNumber || undefined,
          notes: form.notes || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Erro ao cadastrar item.", "bad");
        return;
      }
      toast(`${form.name} tombado (${data.asset.tagCode})!`, "good");
      setModalOpen(false);
      setForm((p) => ({ ...p, name: "", value: "", serialNumber: "", notes: "" }));
      await load();
    } finally {
      setSaving(false);
    }
  };

  const changeCondition = async (item: AssetRow, condition: string) => {
    if (!user) await ensureDemoSession();
    const res = await fetch(`/api/assets/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ condition }),
    });
    if (res.ok) {
      toast(`Condição de ${item.tagCode} atualizada.`, "good");
      await load();
    }
  };

  const deleteItem = async (item: AssetRow) => {
    if (!window.confirm(`Remover ${item.tagCode} — ${item.name}?`)) return;
    if (!user) await ensureDemoSession();
    const res = await fetch(`/api/assets/${item.id}`, { method: "DELETE" });
    if (res.ok) {
      toast("Item removido do inventário.", "info");
      await load();
    }
  };

  const filtered = items.filter((a) => {
    if (catFilter !== "todas" && a.category !== catFilter) return false;
    if (search.trim()) {
      const hay = `${a.tagCode} ${a.name} ${a.location} ${a.responsibleName} ${a.serialNumber || ""}`.toLowerCase();
      return hay.includes(search.trim().toLowerCase());
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Administração · Tombamento & Inventário"
        title="Patrimônio"
        description="Controle completo de equipamentos de som, vídeo, instrumentos, mobiliário e manutenções preventivas."
        actions={
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="rcs-btn-sig h-9 px-4 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tombar Bem</span>
          </button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiCard label="Valor Patrimonial" value={formatBRL(stats.totalValueCents)} icon={<Wallet className="w-4 h-4" />} accent />
        <KpiCard label="Itens Tombados" value={stats.totalItems} icon={<Package className="w-4 h-4" />} />
        <KpiCard label="Estado Excelente" value={stats.excellentCount} trendTone="sig" icon={<ShieldCheck className="w-4 h-4" />} />
        <KpiCard label="Em Manutenção" value={stats.maintenanceCount} trend={stats.maintenanceCount > 0 ? "Atenção" : "OK"} trendTone={stats.maintenanceCount > 0 ? "warn" : "good"} icon={<Wrench className="w-4 h-4" />} />
      </div>

      <div className="rcs-card p-3.5 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por etiqueta PAT, equipamento, local ou responsável..."
            className="rcs-input w-full h-10 pl-10 pr-3 text-sm"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="rcs-input h-10 px-3 text-xs min-w-[170px]"
        >
          <option value="todas">Todas as categorias</option>
          {Object.entries(ASSET_CATEGORY_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <GlassLoader />
      ) : (
        <div className="rcs-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--line)] text-[11px] uppercase tracking-wider text-[var(--muted)] bg-[var(--well)]/40">
                  <th className="py-3 px-4 font-semibold">Etiqueta / Bem</th>
                  <th className="py-3 px-3 font-semibold hidden md:table-cell">Categoria</th>
                  <th className="py-3 px-3 font-semibold hidden sm:table-cell">Local & Responsável</th>
                  <th className="py-3 px-3 font-semibold">Condição</th>
                  <th className="py-3 px-3 text-right font-semibold">Valor</th>
                  <th className="py-3 px-4 text-right font-semibold">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)] text-xs">
                {filtered.map((a) => (
                  <tr key={a.id} className="hover:bg-[var(--well)]/60">
                    <td className="density-row px-4">
                      <div className="font-semibold text-[var(--ink)]">{a.name}</div>
                      <div className="text-[11px] text-[var(--muted)] font-mono-num">
                        {a.tagCode}
                        {a.serialNumber ? ` · SN: ${a.serialNumber}` : ""} · Aq:{" "}
                        {formatDateBR(a.acquisitionDate)}
                      </div>
                    </td>
                    <td className="density-row px-3 hidden md:table-cell text-[var(--ink-2)] whitespace-nowrap">
                      {ASSET_CATEGORY_LABELS[a.category] || a.category}
                    </td>
                    <td className="density-row px-3 hidden sm:table-cell">
                      <div className="text-[var(--ink-2)]">{a.location}</div>
                      <div className="text-[11px] text-[var(--muted)]">{a.responsibleName}</div>
                    </td>
                    <td className="density-row px-3">
                      <select
                        value={a.condition}
                        onChange={(e) => void changeCondition(a, e.target.value)}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold cursor-pointer focus:outline-none border border-transparent ${
                          a.condition === "excelente"
                            ? "bg-[var(--sig-soft)] text-[var(--sig-text)]"
                            : a.condition === "bom"
                            ? "bg-[var(--good-soft)] text-[var(--good)]"
                            : a.condition === "manutencao"
                            ? "bg-[var(--warn-soft)] text-[var(--warn)]"
                            : "bg-[var(--bad-soft)] text-[var(--bad)]"
                        }`}
                        aria-label={`Condição de ${a.name}`}
                      >
                        {Object.entries(ASSET_CONDITION_LABELS).map(([k, v]) => (
                          <option key={k} value={k} className="bg-[#10201d] text-[#edf5f2]">
                            {v}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="density-row px-3 text-right font-mono-num font-semibold text-[var(--ink)] whitespace-nowrap">
                      {formatBRL(a.valueCents)}
                    </td>
                    <td className="density-row px-4 text-right">
                      <button
                        type="button"
                        onClick={() => void deleteItem(a)}
                        className="w-7 h-7 rounded-lg hover:bg-[var(--bad-soft)] text-[var(--muted)] hover:text-[var(--bad)] inline-flex items-center justify-center cursor-pointer"
                        title="Remover bem"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Tombar Novo Bem Patrimonial">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Nome / Descrição do bem" required className="sm:col-span-2">
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Ex: Projetor Laser Epson 5000 Lumens"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Categoria">
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              >
                {Object.entries(ASSET_CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Estado de conservação">
              <select
                value={form.condition}
                onChange={(e) => setForm({ ...form, condition: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              >
                {Object.entries(ASSET_CONDITION_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Valor estimado (R$)" required>
              <input
                type="text"
                required
                value={form.value}
                onChange={(e) => setForm({ ...form, value: e.target.value })}
                placeholder="4500,00"
                className="rcs-input w-full h-10 px-3 text-sm font-mono-num"
              />
            </Field>
            <Field label="Data de aquisição">
              <input
                type="date"
                value={form.acquisitionDate}
                onChange={(e) => setForm({ ...form, acquisitionDate: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Localização" required>
              <input
                type="text"
                required
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Responsável" required>
              <input
                type="text"
                required
                value={form.responsibleName}
                onChange={(e) => setForm({ ...form, responsibleName: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Nº de Série" className="sm:col-span-2">
              <input
                type="text"
                value={form.serialNumber}
                onChange={(e) => setForm({ ...form, serialNumber: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm font-mono-num"
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--line)]">
            <button type="button" onClick={() => setModalOpen(false)} className="rcs-btn-ghost px-4 py-2 text-xs">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="rcs-btn-sig px-5 py-2 text-xs">
              {saving ? "Salvando..." : "Salvar Tombamento"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
