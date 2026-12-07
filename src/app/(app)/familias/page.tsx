"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Home,
  Plus,
  MapPin,
  Heart,
  Phone,
  UserPlus,
  X,
  Trash2,
  Users,
  Search,
} from "lucide-react";
import {
  Badge,
  EmptyState,
  Field,
  GlassLoader,
  KpiCard,
  Modal,
  PageHeader,
  useToast,
} from "@/components/ui/GlassPrimitives";
import { formatDateBR } from "@/lib/format";
import { useAppShell } from "@/components/AppShell";

interface FamilyMember {
  id: number;
  fullName: string;
  familyRole: string;
  status: string;
  phone: string;
}

interface FamilyRow {
  id: number;
  name: string;
  surname: string;
  headName: string;
  address: string;
  neighborhood: string;
  city: string;
  homePhone: string | null;
  weddingAnniversary: string | null;
  notes: string | null;
  members: FamilyMember[];
  memberCount: number;
}

export default function FamiliasPage() {
  const { user, ensureDemoSession } = useAppShell();
  const { toast } = useToast();

  const [families, setFamilies] = useState<FamilyRow[]>([]);
  const [unassigned, setUnassigned] = useState<Array<{ id: number; fullName: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [linkTarget, setLinkTarget] = useState<FamilyRow | null>(null);
  const [linkMemberId, setLinkMemberId] = useState("");
  const [linkRole, setLinkRole] = useState("Filho(a)");
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: "",
    surname: "",
    headName: "",
    address: "",
    neighborhood: "",
    city: "São Paulo",
    homePhone: "",
    weddingAnniversary: "",
    notes: "",
  });

  const load = useCallback(async () => {
    const res = await fetch("/api/families", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setFamilies(data.families || []);
      setUnassigned(data.unassignedMembers || []);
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
      const res = await fetch("/api/families", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Erro ao criar família.", "bad");
        return;
      }
      toast(`${form.name} cadastrada!`, "good");
      setCreateOpen(false);
      setForm({
        name: "",
        surname: "",
        headName: "",
        address: "",
        neighborhood: "",
        city: "São Paulo",
        homePhone: "",
        weddingAnniversary: "",
        notes: "",
      });
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleLinkMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkTarget || !linkMemberId) return;
    if (!user) await ensureDemoSession();
    const res = await fetch(`/api/families/${linkTarget.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        linkMemberId: Number(linkMemberId),
        linkMemberRole: linkRole,
      }),
    });
    if (res.ok) {
      toast("Membro vinculado à família!", "good");
      setLinkTarget(null);
      setLinkMemberId("");
      await load();
    }
  };

  const handleUnlink = async (familyId: number, memberId: number) => {
    if (!user) await ensureDemoSession();
    const res = await fetch(`/api/families/${familyId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ unlinkMemberId: memberId }),
    });
    if (res.ok) {
      toast("Vínculo removido.", "info");
      await load();
    }
  };

  const handleDelete = async (fam: FamilyRow) => {
    if (!window.confirm(`Excluir ${fam.name}? Os membros continuarão no rol.`)) return;
    if (!user) await ensureDemoSession();
    const res = await fetch(`/api/families/${fam.id}`, { method: "DELETE" });
    if (res.ok) {
      toast(`${fam.name} excluída.`, "info");
      await load();
    }
  };

  const filtered = families.filter((f) =>
    `${f.name} ${f.headName} ${f.neighborhood} ${f.members.map((m) => m.fullName).join(" ")}`
      .toLowerCase()
      .includes(search.trim().toLowerCase())
  );

  const totalLinked = families.reduce((a, f) => a + f.memberCount, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Comunidade · Núcleos Familiares"
        title="Famílias"
        description="Acompanhamento pastoral por lar, aniversários de casamento, endereços e composição familiar."
        actions={
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="rcs-btn-sig h-9 px-4 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nova Família</span>
          </button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <KpiCard label="Famílias Cadastradas" value={families.length} icon={<Home className="w-4 h-4" />} />
        <KpiCard label="Pessoas Vinculadas" value={totalLinked} trend={`Média ${families.length ? (totalLinked / families.length).toFixed(1) : 0}/lar`} trendTone="sig" icon={<Users className="w-4 h-4" />} />
        <KpiCard label="Sem Núcleo Vinculado" value={unassigned.length} hint="Podem ser agrupados" icon={<UserPlus className="w-4 h-4" />} />
      </div>

      <div className="rcs-card p-3.5">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar família por sobrenome, casal responsável, bairro ou integrante..."
            className="rcs-input w-full h-10 pl-10 pr-3 text-sm"
          />
        </div>
      </div>

      {loading ? (
        <GlassLoader />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Home className="w-5 h-5" />}
          title="Nenhuma família encontrada"
          description="Cadastre o primeiro núcleo familiar da RCS Church."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((fam) => (
            <article key={fam.id} className="rcs-card rcs-card-interactive p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-[var(--ink)] truncate">{fam.name}</h3>
                    <p className="text-xs text-[var(--sig-text)] font-medium truncate">
                      {fam.headName}
                    </p>
                  </div>
                  <Badge tone="sig">{fam.memberCount} membro(s)</Badge>
                </div>

                <div className="space-y-1.5 text-xs text-[var(--muted)]">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-[var(--sig)] shrink-0" />
                    <span className="truncate">
                      {fam.address} · {fam.neighborhood}
                    </span>
                  </div>
                  {fam.weddingAnniversary && (
                    <div className="flex items-center gap-2">
                      <Heart className="w-3.5 h-3.5 text-[var(--warn)] shrink-0" />
                      <span>Casamento: {formatDateBR(fam.weddingAnniversary)}</span>
                    </div>
                  )}
                  {fam.homePhone && (
                    <div className="flex items-center gap-2 font-mono-num">
                      <Phone className="w-3.5 h-3.5 shrink-0" />
                      <span>{fam.homePhone}</span>
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-[var(--line)] space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                    Integrantes
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {fam.members.map((m) => (
                      <span
                        key={m.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--well)] border border-[var(--line)] text-[11px] text-[var(--ink-2)]"
                      >
                        <strong className="font-semibold text-[var(--ink)]">{m.fullName.split(" ")[0]}</strong>
                        <span className="text-[var(--muted)]">({m.familyRole})</span>
                        <button
                          type="button"
                          onClick={() => void handleUnlink(fam.id, m.id)}
                          className="text-[var(--muted)] hover:text-[var(--bad)] cursor-pointer"
                          title="Desvincular"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                    {fam.members.length === 0 && (
                      <span className="text-[11px] text-[var(--muted)]">Nenhum membro vinculado.</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[var(--line)]">
                <button
                  type="button"
                  onClick={() => setLinkTarget(fam)}
                  disabled={unassigned.length === 0}
                  className="text-xs font-semibold text-[var(--sig-text)] hover:underline inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Vincular membro</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(fam)}
                  className="w-7 h-7 rounded-lg hover:bg-[var(--bad-soft)] text-[var(--muted)] hover:text-[var(--bad)] inline-flex items-center justify-center cursor-pointer"
                  title="Excluir família"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Create Family Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Nova Família"
        subtitle="Agrupe membros que moram no mesmo lar para cuidado pastoral."
      >
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Nome da família" required>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Ex: Família Pereira"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Sobrenome" required>
              <input
                type="text"
                required
                value={form.surname}
                onChange={(e) => setForm({ ...form, surname: e.target.value })}
                placeholder="Ex: Pereira"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Casal / Responsável" required className="sm:col-span-2">
              <input
                type="text"
                required
                value={form.headName}
                onChange={(e) => setForm({ ...form, headName: e.target.value })}
                placeholder="Ex: Carlos & Helena Pereira"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Endereço" required>
              <input
                type="text"
                required
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Rua das Flores, 210"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Bairro" required>
              <input
                type="text"
                required
                value={form.neighborhood}
                onChange={(e) => setForm({ ...form, neighborhood: e.target.value })}
                placeholder="Pinheiros"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Telefone da residência">
              <input
                type="text"
                value={form.homePhone}
                onChange={(e) => setForm({ ...form, homePhone: e.target.value })}
                placeholder="(11) 3344-5566"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Aniversário de casamento">
              <input
                type="date"
                value={form.weddingAnniversary}
                onChange={(e) => setForm({ ...form, weddingAnniversary: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--line)]">
            <button type="button" onClick={() => setCreateOpen(false)} className="rcs-btn-ghost px-4 py-2 text-xs">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="rcs-btn-sig px-5 py-2 text-xs">
              {saving ? "Salvando..." : "Criar Família"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Link Member Modal */}
      <Modal
        open={Boolean(linkTarget)}
        onClose={() => setLinkTarget(null)}
        title={`Vincular membro · ${linkTarget?.name || ""}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleLinkMember} className="space-y-3.5">
          <Field label="Selecionar membro sem família" required>
            <select
              required
              value={linkMemberId}
              onChange={(e) => setLinkMemberId(e.target.value)}
              className="rcs-input w-full h-10 px-3 text-sm"
            >
              <option value="">Escolha um membro...</option>
              {unassigned.map((m) => (
                <option key={m.id} value={String(m.id)}>
                  {m.fullName}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Parentesco / Papel no lar">
            <select
              value={linkRole}
              onChange={(e) => setLinkRole(e.target.value)}
              className="rcs-input w-full h-10 px-3 text-sm"
            >
              <option value="Responsável">Responsável</option>
              <option value="Cônjuge">Cônjuge</option>
              <option value="Filho(a)">Filho(a)</option>
              <option value="Pai/Mãe">Pai/Mãe</option>
              <option value="Outro">Outro</option>
            </select>
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setLinkTarget(null)} className="rcs-btn-ghost px-4 py-2 text-xs">
              Cancelar
            </button>
            <button type="submit" className="rcs-btn-sig px-5 py-2 text-xs">
              Confirmar vínculo
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
