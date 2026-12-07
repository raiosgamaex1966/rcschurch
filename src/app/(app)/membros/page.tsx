"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Users,
  UserPlus,
  Search,
  Download,
  Phone,
  Pencil,
  Trash2,
  Droplets,
  HeartHandshake,
  Sparkles,
  Home,
  Network,
  Mail,
  MapPin,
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
  type BadgeTone,
} from "@/components/ui/GlassPrimitives";
import {
  DISCIPLESHIP_LABELS,
  MEMBER_ROLE_LABELS,
  MEMBER_STATUS_LABELS,
  formatDateBR,
} from "@/lib/format";
import { useAppShell } from "@/components/AppShell";

interface MemberRow {
  id: number;
  code: string;
  fullName: string;
  email: string | null;
  phone: string;
  cpf: string | null;
  birthDate: string | null;
  gender: string | null;
  maritalStatus: string | null;
  status: string;
  role: string;
  baptismDate: string | null;
  joinedAt: string | null;
  address: string | null;
  neighborhood: string | null;
  familyId: number | null;
  familyName: string | null;
  familyRole: string | null;
  cellGroupId: number | null;
  cellName: string | null;
  discipleshipTrack: string;
  notes: string | null;
}

interface RefItem {
  id: number;
  name: string;
}

const STATUS_TONE: Record<string, BadgeTone> = {
  ativo: "good",
  novo_convertido: "info",
  visitante: "warn",
  afastado: "bad",
  transferido: "neutral",
};

const EMPTY_FORM = {
  fullName: "",
  email: "",
  phone: "",
  cpf: "",
  birthDate: "",
  gender: "M",
  maritalStatus: "solteiro",
  status: "ativo",
  role: "membro",
  baptismDate: "",
  address: "",
  neighborhood: "",
  familyId: "",
  familyRole: "",
  cellGroupId: "",
  discipleshipTrack: "consolidacao",
  notes: "",
};

function MembrosContent() {
  const searchParams = useSearchParams();
  const { user, ensureDemoSession } = useAppShell();
  const { toast } = useToast();

  const [rows, setRows] = useState<MemberRow[]>([]);
  const [families, setFamilies] = useState<RefItem[]>([]);
  const [cells, setCells] = useState<RefItem[]>([]);
  const [stats, setStats] = useState({
    total: 0,
    ativos: 0,
    visitantes: 0,
    novosConvertidos: 0,
    afastados: 0,
    batizados: 0,
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("todos");
  const [cellFilter, setCellFilter] = useState("todas");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MemberRow | null>(null);
  const [viewing, setViewing] = useState<MemberRow | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [accessTarget, setAccessTarget] = useState<MemberRow | null>(null);
  const [accessEmail, setAccessEmail] = useState("");
  const [accessPassword, setAccessPassword] = useState("");
  const [accessRole, setAccessRole] = useState<"membro" | "lider" | "pastor" | "tesoureiro" | "secretaria">("membro");
  const [savingAccess, setSavingAccess] = useState(false);

  const load = useCallback(async () => {
    const qs = new URLSearchParams();
    if (search.trim()) qs.set("search", search.trim());
    if (statusFilter !== "todos") qs.set("status", statusFilter);
    if (cellFilter !== "todas") qs.set("cellId", cellFilter);

    const res = await fetch(`/api/members?${qs.toString()}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setRows(data.members || []);
      setFamilies(data.families || []);
      setCells(data.cells || []);
      setStats(data.stats);
    }
    setLoading(false);
  }, [search, statusFilter, cellFilter]);

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 150);
    return () => clearTimeout(t);
  }, [load]);

  useEffect(() => {
    if (searchParams.get("novo") === "1") {
      setEditing(null);
      setForm(EMPTY_FORM);
      setModalOpen(true);
    }
  }, [searchParams]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (m: MemberRow) => {
    setEditing(m);
    setForm({
      fullName: m.fullName,
      email: m.email || "",
      phone: m.phone,
      cpf: m.cpf || "",
      birthDate: m.birthDate || "",
      gender: m.gender || "M",
      maritalStatus: m.maritalStatus || "solteiro",
      status: m.status,
      role: m.role,
      baptismDate: m.baptismDate || "",
      address: m.address || "",
      neighborhood: m.neighborhood || "",
      familyId: m.familyId ? String(m.familyId) : "",
      familyRole: m.familyRole || "",
      cellGroupId: m.cellGroupId ? String(m.cellGroupId) : "",
      discipleshipTrack: m.discipleshipTrack || "nao_iniciado",
      notes: m.notes || "",
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (!user) await ensureDemoSession();
      const payload = {
        fullName: form.fullName,
        email: form.email || "",
        phone: form.phone,
        cpf: form.cpf || undefined,
        birthDate: form.birthDate || undefined,
        gender: form.gender,
        maritalStatus: form.maritalStatus,
        status: form.status,
        role: form.role,
        baptismDate: form.baptismDate || undefined,
        address: form.address || undefined,
        neighborhood: form.neighborhood || undefined,
        familyId: form.familyId ? Number(form.familyId) : null,
        familyRole: form.familyRole || undefined,
        cellGroupId: form.cellGroupId ? Number(form.cellGroupId) : null,
        discipleshipTrack: form.discipleshipTrack,
        notes: form.notes || undefined,
      };
      const res = await fetch(editing ? `/api/members/${editing.id}` : "/api/members", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Erro ao salvar membro.", "bad");
        return;
      }
      toast(
        editing ? `${form.fullName} atualizado com sucesso.` : `${form.fullName} cadastrado na RCS Church!`,
        "good"
      );
      setModalOpen(false);
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (m: MemberRow) => {
    if (!window.confirm(`Deseja remover ${m.fullName} do rol de membros?`)) return;
    if (!user) await ensureDemoSession();
    const res = await fetch(`/api/members/${m.id}`, { method: "DELETE" });
    if (res.ok) {
      toast(`${m.fullName} removido.`, "info");
      setViewing(null);
      await load();
    } else {
      toast("Erro ao remover membro.", "bad");
    }
  };

  const exportCsv = () => {
    const header = ["Codigo", "Nome", "Status", "Funcao", "Telefone", "Email", "Celula", "Familia", "Bairro", "Trilha"];
    const lines = rows.map((m) => [
      m.code,
      m.fullName,
      MEMBER_STATUS_LABELS[m.status] || m.status,
      MEMBER_ROLE_LABELS[m.role] || m.role,
      m.phone,
      m.email || "",
      m.cellName || "",
      m.familyName || "",
      m.neighborhood || "",
      DISCIPLESHIP_LABELS[m.discipleshipTrack] || m.discipleshipTrack,
    ]);
    const csv = [header, ...lines]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";"))
      .join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "rcs-church-membros.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast("Planilha CSV de membros exportada!", "info");
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Comunidade · CRM Eclesiástico"
        title="Membros & Visitantes"
        description="Gerencie o rol completo da RCS Church, histórico de batismo, consolidação, vínculos familiares e células."
        actions={
          <>
            <button
              type="button"
              onClick={exportCsv}
              className="rcs-btn-ghost h-9 px-3.5 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar CSV</span>
            </button>
            <button
              type="button"
              onClick={openCreate}
              className="rcs-btn-sig h-9 px-4 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Novo Membro</span>
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiCard label="Total no Rol" value={stats.total} hint={`${stats.ativos} ativos`} icon={<Users className="w-4 h-4" />} />
        <KpiCard label="Batizados" value={stats.batizados} trend={`${stats.total ? Math.round((stats.batizados / stats.total) * 100) : 0}%`} trendTone="good" icon={<Droplets className="w-4 h-4" />} />
        <KpiCard label="Novos Convertidos" value={stats.novosConvertidos} trend="Consolidação" trendTone="info" icon={<Sparkles className="w-4 h-4" />} />
        <KpiCard label="Visitantes" value={stats.visitantes} hint={`${stats.afastados} afastado(s)`} icon={<HeartHandshake className="w-4 h-4" />} />
      </div>

      {/* Filters bar */}
      <div className="rcs-card p-3.5 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, código, telefone, bairro ou célula..."
            className="rcs-input w-full h-10 pl-10 pr-3 text-sm"
          />
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {[
            { key: "todos", label: "Todos" },
            { key: "ativo", label: "Ativos" },
            { key: "novo_convertido", label: "Convertidos" },
            { key: "visitante", label: "Visitantes" },
            { key: "afastado", label: "Afastados" },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === tab.key
                  ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                  : "bg-[var(--well)] text-[var(--muted)] hover:text-[var(--ink)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <select
          value={cellFilter}
          onChange={(e) => setCellFilter(e.target.value)}
          className="rcs-input h-10 px-3 text-xs min-w-[160px]"
        >
          <option value="todas">Todas as células</option>
          {cells.map((c) => (
            <option key={c.id} value={String(c.id)}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      {loading ? (
        <GlassLoader />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<Users className="w-5 h-5" />}
          title="Nenhum membro encontrado"
          description="Tente ajustar os filtros ou cadastre uma nova pessoa na RCS Church."
          action={
            <button type="button" onClick={openCreate} className="rcs-btn-primary px-4 py-2 text-xs">
              + Cadastrar Membro
            </button>
          }
        />
      ) : (
        <div className="rcs-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--line)] text-[11px] uppercase tracking-wider text-[var(--muted)] bg-[var(--well)]/40">
                  <th className="py-3 px-4 font-semibold">Pessoa</th>
                  <th className="py-3 px-3 font-semibold">Status</th>
                  <th className="py-3 px-3 font-semibold hidden md:table-cell">Célula / Família</th>
                  <th className="py-3 px-3 font-semibold hidden lg:table-cell">Trilha</th>
                  <th className="py-3 px-3 font-semibold hidden sm:table-cell">Contato</th>
                  <th className="py-3 px-4 text-right font-semibold">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)] text-xs">
                {rows.map((m) => {
                  const initials = m.fullName
                    .split(" ")
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((p) => p[0])
                    .join("")
                    .toUpperCase();
                  return (
                    <tr
                      key={m.id}
                      onClick={() => setViewing(m)}
                      className="hover:bg-[var(--well)]/70 transition-colors cursor-pointer"
                    >
                      <td className="density-row px-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-[var(--sig-soft)] text-[var(--sig-text)] font-bold text-xs flex items-center justify-center shrink-0">
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-[var(--ink)] text-[13px] truncate">
                              {m.fullName}
                            </div>
                            <div className="text-[11px] text-[var(--muted)] flex items-center gap-1.5">
                              <span className="font-mono-num">{m.code}</span>
                              <span>·</span>
                              <span>{MEMBER_ROLE_LABELS[m.role] || m.role}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="density-row px-3">
                        <Badge tone={STATUS_TONE[m.status] || "neutral"} dot>
                          {MEMBER_STATUS_LABELS[m.status] || m.status}
                        </Badge>
                      </td>
                      <td className="density-row px-3 hidden md:table-cell">
                        <div className="space-y-0.5">
                          <div className="text-[var(--ink-2)] font-medium">
                            {m.cellName || <span className="text-[var(--muted)]">Sem célula</span>}
                          </div>
                          {m.familyName && (
                            <div className="text-[11px] text-[var(--muted)]">{m.familyName}</div>
                          )}
                        </div>
                      </td>
                      <td className="density-row px-3 hidden lg:table-cell">
                        <Badge tone={m.discipleshipTrack === "concluido" ? "sig" : "neutral"}>
                          {DISCIPLESHIP_LABELS[m.discipleshipTrack] || m.discipleshipTrack}
                        </Badge>
                      </td>
                      <td className="density-row px-3 hidden sm:table-cell">
                        <div className="font-mono-num text-[var(--ink-2)]">{m.phone}</div>
                        <div className="text-[11px] text-[var(--muted)] truncate max-w-[160px]">
                          {m.neighborhood || m.email || "—"}
                        </div>
                      </td>
                      <td
                        className="density-row px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(m)}
                            className="w-7 h-7 rounded-lg hover:bg-[var(--card-3)] text-[var(--muted)] hover:text-[var(--ink)] inline-flex items-center justify-center cursor-pointer"
                            title="Editar ficha"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(m)}
                            className="w-7 h-7 rounded-lg hover:bg-[var(--bad-soft)] text-[var(--muted)] hover:text-[var(--bad)] inline-flex items-center justify-center cursor-pointer"
                            title="Remover"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Member Detail Modal */}
      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing?.fullName || ""}
        subtitle={
          viewing
            ? `${viewing.code} · ${MEMBER_ROLE_LABELS[viewing.role] || viewing.role}`
            : ""
        }
      >
        {viewing && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge tone={STATUS_TONE[viewing.status] || "neutral"} dot>
                {MEMBER_STATUS_LABELS[viewing.status] || viewing.status}
              </Badge>
              <Badge tone="sig">
                {DISCIPLESHIP_LABELS[viewing.discipleshipTrack] || viewing.discipleshipTrack}
              </Badge>
              {viewing.baptismDate && (
                <Badge tone="info">Batizado em {formatDateBR(viewing.baptismDate)}</Badge>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-[var(--well)] border border-[var(--line)] space-y-1.5">
                <div className="text-[var(--muted)] font-semibold uppercase tracking-wider text-[10px]">
                  Contato
                </div>
                <div className="flex items-center gap-2 text-[var(--ink)] font-mono-num">
                  <Phone className="w-3.5 h-3.5 text-[var(--sig)]" />
                  {viewing.phone}
                </div>
                <div className="flex items-center gap-2 text-[var(--ink-2)] truncate">
                  <Mail className="w-3.5 h-3.5 text-[var(--sig)] shrink-0" />
                  <span className="truncate">{viewing.email || "Não informado"}</span>
                </div>
                <div className="flex items-center gap-2 text-[var(--ink-2)]">
                  <MapPin className="w-3.5 h-3.5 text-[var(--sig)] shrink-0" />
                  <span>
                    {viewing.address || "Endereço não informado"}
                    {viewing.neighborhood ? ` — ${viewing.neighborhood}` : ""}
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-[var(--well)] border border-[var(--line)] space-y-1.5">
                <div className="text-[var(--muted)] font-semibold uppercase tracking-wider text-[10px]">
                  Vínculos Eclesiásticos
                </div>
                <div className="flex items-center gap-2 text-[var(--ink)]">
                  <Network className="w-3.5 h-3.5 text-[var(--sig)]" />
                  <span>{viewing.cellName || "Sem célula vinculada"}</span>
                </div>
                <div className="flex items-center gap-2 text-[var(--ink-2)]">
                  <Home className="w-3.5 h-3.5 text-[var(--sig)]" />
                  <span>
                    {viewing.familyName
                      ? `${viewing.familyName} (${viewing.familyRole || "Membro"})`
                      : "Sem família vinculada"}
                  </span>
                </div>
                <div className="text-[var(--muted)] pt-0.5">
                  Nascimento: <strong className="text-[var(--ink)]">{formatDateBR(viewing.birthDate)}</strong> · Ingresso:{" "}
                  <strong className="text-[var(--ink)]">{formatDateBR(viewing.joinedAt)}</strong>
                </div>
              </div>
            </div>

            {viewing.notes && (
              <div className="p-3.5 rounded-2xl bg-[var(--well)] border border-[var(--line)] text-xs text-[var(--ink-2)]">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-1">
                  Observações Pastorais
                </div>
                {viewing.notes}
              </div>
            )}

            <div className="flex items-center justify-between flex-wrap gap-2 pt-2 border-t border-[var(--line)]">
              <button
                type="button"
                onClick={() => {
                  const target = viewing;
                  setViewing(null);
                  setAccessTarget(target);
                  setAccessEmail(target.email || "");
                  setAccessPassword("");
                  setAccessRole(
                    target.role === "lider_celula" || target.role === "co_lider"
                      ? "lider"
                      : target.role === "pastor"
                      ? "pastor"
                      : "membro"
                  );
                }}
                className="rcs-btn-sig px-4 py-2 text-xs font-semibold"
              >
                Liberar Acesso ao App
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleDelete(viewing)}
                  className="rcs-btn-ghost px-4 py-2 text-xs text-[var(--bad)]"
                >
                  Excluir
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = viewing;
                    setViewing(null);
                    openEdit(target);
                  }}
                  className="rcs-btn-primary px-5 py-2 text-xs"
                >
                  Editar ficha
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Create Access Modal (only church staff can create member logins) */}
      <Modal
        open={Boolean(accessTarget)}
        onClose={() => setAccessTarget(null)}
        title={`Liberar Acesso · ${accessTarget?.fullName || ""}`}
        subtitle="Crie o login para o membro acessar o Mural da Célula, Escalas e PIX."
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!accessTarget) return;
            setSavingAccess(true);
            try {
              const res = await fetch("/api/auth/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  name: accessTarget.fullName,
                  email: accessEmail,
                  password: accessPassword,
                  phone: accessTarget.phone,
                  role: accessRole,
                  memberId: accessTarget.id,
                  cellGroupId: accessTarget.cellGroupId,
                }),
              });
              const data = await res.json();
              if (!res.ok) {
                toast(data.error || "Não foi possível criar o acesso.", "bad");
                return;
              }
              toast(`Acesso criado para ${accessTarget.fullName}!`, "good");
              setAccessTarget(null);
            } finally {
              setSavingAccess(false);
            }
          }}
          className="space-y-3.5"
        >
          <Field label="E-mail de login" required>
            <input
              type="email"
              required
              value={accessEmail}
              onChange={(e) => setAccessEmail(e.target.value)}
              placeholder="membro@email.com"
              className="rcs-input w-full h-10 px-3 text-sm"
            />
          </Field>
          <Field label="Senha inicial (mín. 6 caracteres)" required>
            <input
              type="password"
              required
              minLength={6}
              value={accessPassword}
              onChange={(e) => setAccessPassword(e.target.value)}
              placeholder="••••••"
              className="rcs-input w-full h-10 px-3 text-sm"
            />
          </Field>
          <Field label="Nível de acesso">
            <select
              value={accessRole}
              onChange={(e) =>
                setAccessRole(
                  e.target.value as "membro" | "lider" | "pastor" | "tesoureiro" | "secretaria"
                )
              }
              className="rcs-input w-full h-10 px-3 text-sm"
            >
              <option value="membro">Membro (Mural, Célula, Escalas e PIX)</option>
              <option value="lider">Líder de Célula</option>
              <option value="secretaria">Secretaria</option>
              <option value="tesoureiro">Tesouraria</option>
              <option value="pastor">Pastor</option>
            </select>
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAccessTarget(null)}
              className="rcs-btn-ghost px-4 py-2 text-xs"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingAccess}
              className="rcs-btn-sig px-5 py-2 text-xs"
            >
              {savingAccess ? "Criando..." : "Criar acesso"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Editar Ficha do Membro" : "Novo Membro / Visitante"}
        subtitle="Os dados ficam sincronizados com Células, Famílias, Financeiro e WhatsApp IA."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Field label="Nome completo" required className="sm:col-span-2">
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="Ex: Ana Beatriz Ferreira"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Telefone / WhatsApp" required>
              <input
                type="text"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="(11) 99999-0000"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="E-mail">
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="email@exemplo.com"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Status">
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              >
                {Object.entries(MEMBER_STATUS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Cargo / Função">
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              >
                {Object.entries(MEMBER_ROLE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Célula">
              <select
                value={form.cellGroupId}
                onChange={(e) => setForm({ ...form, cellGroupId: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              >
                <option value="">Sem célula</option>
                {cells.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Família">
              <select
                value={form.familyId}
                onChange={(e) => setForm({ ...form, familyId: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              >
                <option value="">Sem família</option>
                {families.map((f) => (
                  <option key={f.id} value={String(f.id)}>
                    {f.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Data de Nascimento">
              <input
                type="date"
                value={form.birthDate}
                onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Data de Batismo">
              <input
                type="date"
                value={form.baptismDate}
                onChange={(e) => setForm({ ...form, baptismDate: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Trilha de Discipulado">
              <select
                value={form.discipleshipTrack}
                onChange={(e) => setForm({ ...form, discipleshipTrack: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              >
                {Object.entries(DISCIPLESHIP_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Bairro">
              <input
                type="text"
                value={form.neighborhood}
                onChange={(e) => setForm({ ...form, neighborhood: e.target.value })}
                placeholder="Ex: Vila Mariana"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Endereço" className="sm:col-span-2">
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Rua, número e complemento"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Observações pastorais" className="sm:col-span-2">
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Notas de acompanhamento, ministério de interesse, orações..."
                className="rcs-input w-full p-3 text-sm"
              />
            </Field>
          </div>
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--line)]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rcs-btn-ghost px-4 py-2 text-xs"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rcs-btn-sig px-5 py-2 text-xs"
            >
              {saving ? "Salvando..." : editing ? "Salvar alterações" : "Cadastrar Membro"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function MembrosPage() {
  return (
    <Suspense fallback={<GlassLoader />}>
      <MembrosContent />
    </Suspense>
  );
}
