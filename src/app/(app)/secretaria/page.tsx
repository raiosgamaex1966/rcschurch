"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  FileText,
  Plus,
  Printer,
  CheckCircle2,
  Award,
  Heart,
  BookOpen,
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
  type BadgeTone,
} from "@/components/ui/GlassPrimitives";
import { RcsLogo } from "@/components/RcsLogo";
import { DOC_TYPE_LABELS, formatDateBR, todayISO } from "@/lib/format";
import { useAppShell } from "@/components/AppShell";

interface DocRow {
  id: number;
  protocol: string;
  type: string;
  title: string;
  recipientName: string;
  issueDate: string;
  status: string;
  content: string;
  signedBy: string;
}

const TEMPLATES: Record<string, string> = {
  certificado_batismo:
    "Certificamos que [NOME], em pública profissão de fé em nosso Senhor Jesus Cristo, foi batizado(a) nas águas pela RCS Church — Sede Jardins, São Paulo/SP, em obediência ao mandamento de Mateus 28:19.",
  apresentacao_crianca:
    "Certificamos que [NOME] foi apresentado(a) ao Senhor diante da congregação da RCS Church, declarando bênçãos de graça, sabedoria e proteção segundo Provérbios 22:6.",
  carta_transferencia:
    "Declaramos para os devidos fins que [NOME] é membro em plena comunhão nesta igreja evangélica RCS Church, nada constando que desabone sua conduta cristã, sendo recomendado(a) com alegria no Senhor.",
  ata_reuniao:
    "Reunião ordinária da liderança da RCS Church. Pautas deliberadas: 1) Acompanhamento das células; 2) Prestação de contas financeira; 3) Próximos eventos e ações sociais. Aprovado por unanimidade.",
  oficio:
    "Prezado(a), vimos por meio deste ofício oficial da RCS Church solicitar apoio e parceria institucional para nossas ações comunitárias.",
  pedido_oracao:
    "Pedido de oração encaminhado à Torre de Intercessão e equipe pastoral da RCS Church.",
};

const STATUS_TONE: Record<string, BadgeTone> = {
  emitido: "good",
  assinado: "sig",
  concluido: "good",
  em_andamento: "info",
  rascunho: "warn",
};

function SecretariaContent() {
  const searchParams = useSearchParams();
  const { user, ensureDemoSession } = useAppShell();
  const { toast } = useToast();

  const [docs, setDocs] = useState<DocRow[]>([]);
  const [members, setMembers] = useState<Array<{ id: number; fullName: string }>>([]);
  const [stats, setStats] = useState({
    total: 0,
    certificados: 0,
    atas: 0,
    oracoesAbertas: 0,
  });
  const [filter, setFilter] = useState("todos");
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<DocRow | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    type: "certificado_batismo",
    title: "",
    recipientName: "",
    issueDate: todayISO(),
    signedBy: "Pr. Rafael Costa",
    content: TEMPLATES.certificado_batismo,
  });

  const load = useCallback(async () => {
    const res = await fetch(`/api/documents?type=${filter}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setDocs(data.documents || []);
      setMembers(data.members || []);
      setStats(data.stats);
    }
    setLoading(false);
  }, [filter]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (searchParams.get("novo") === "1") setCreateOpen(true);
  }, [searchParams]);

  const handleTypeChange = (type: string) => {
    setForm((p) => ({
      ...p,
      type,
      content: (TEMPLATES[type] || "").replace("[NOME]", p.recipientName || "[NOME]"),
    }));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (!user) await ensureDemoSession();
      const res = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          status: form.type === "pedido_oracao" ? "em_andamento" : "emitido",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Erro ao emitir documento.", "bad");
        return;
      }
      toast(`Documento ${data.document.protocol} criado!`, "good");
      setCreateOpen(false);
      setPreviewDoc(data.document);
      await load();
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (doc: DocRow, status: string) => {
    if (!user) await ensureDemoSession();
    const res = await fetch(`/api/documents/${doc.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      const data = await res.json();
      toast("Status atualizado!", "good");
      setPreviewDoc(data.document);
      await load();
    }
  };

  const deleteDoc = async (doc: DocRow) => {
    if (!window.confirm(`Excluir ${doc.protocol}?`)) return;
    if (!user) await ensureDemoSession();
    const res = await fetch(`/api/documents/${doc.id}`, { method: "DELETE" });
    if (res.ok) {
      toast("Documento removido.", "info");
      setPreviewDoc(null);
      await load();
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Administração · Documentos Oficiais"
        title="Secretaria & Intercessão"
        description="Emissão de certificados de batismo, apresentações, cartas de transferência, atas e pedidos de oração."
        actions={
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="rcs-btn-sig h-9 px-4 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Novo Documento</span>
          </button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiCard label="Total Protocolos" value={stats.total} icon={<FileText className="w-4 h-4" />} />
        <KpiCard label="Certificados" value={stats.certificados} icon={<Award className="w-4 h-4" />} />
        <KpiCard label="Atas Registradas" value={stats.atas} icon={<BookOpen className="w-4 h-4" />} />
        <KpiCard label="Orações em Aberto" value={stats.oracoesAbertas} trend="Intercessão" trendTone="info" icon={<Heart className="w-4 h-4" />} />
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {[{ k: "todos", l: "Todos" }, ...Object.entries(DOC_TYPE_LABELS).map(([k, l]) => ({ k, l }))].map(
          (item) => (
            <button
              key={item.k}
              type="button"
              onClick={() => setFilter(item.k)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
                filter === item.k
                  ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                  : "bg-[var(--well)] text-[var(--muted)] hover:text-[var(--ink)]"
              }`}
            >
              {item.l}
            </button>
          )
        )}
      </div>

      {loading ? (
        <GlassLoader />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {docs.map((doc) => (
            <article
              key={doc.id}
              onClick={() => setPreviewDoc(doc)}
              className="rcs-card rcs-card-interactive p-5 flex flex-col justify-between gap-3 cursor-pointer"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num text-[11px] text-[var(--sig-text)] font-semibold">
                    {doc.protocol}
                  </span>
                  <Badge tone={STATUS_TONE[doc.status] || "neutral"} dot>
                    {doc.status.replace("_", " ")}
                  </Badge>
                </div>
                <h3 className="text-sm font-bold text-[var(--ink)] leading-snug">
                  {doc.title}
                </h3>
                <div className="text-[11px] text-[var(--muted)]">
                  {DOC_TYPE_LABELS[doc.type] || doc.type} · {doc.recipientName}
                </div>
                <p className="text-xs text-[var(--ink-2)] line-clamp-2 leading-relaxed pt-1">
                  {doc.content}
                </p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-[var(--line)] text-[11px] text-[var(--muted)]">
                <span>{formatDateBR(doc.issueDate)}</span>
                <span className="text-[var(--sig-text)] font-semibold">Visualizar / Imprimir</span>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Printable Document Preview Modal */}
      <Modal
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.protocol || "Documento"}
        subtitle={previewDoc ? DOC_TYPE_LABELS[previewDoc.type] : ""}
        maxWidth="max-w-2xl"
      >
        {previewDoc && (
          <div className="space-y-5">
            <div className="p-6 sm:p-8 rounded-2xl border border-[var(--sig)]/35 bg-[var(--well)] space-y-6 text-center">
              <div className="flex justify-center">
                <RcsLogo size="lg" subtitle="Sede Jardins · São Paulo/SP" />
              </div>
              <div className="space-y-1">
                <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--sig-text)]">
                  {DOC_TYPE_LABELS[previewDoc.type]}
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-[var(--ink)]">
                  {previewDoc.title}
                </h3>
              </div>
              <p className="text-sm text-[var(--ink-2)] leading-relaxed max-w-lg mx-auto whitespace-pre-line">
                {previewDoc.content}
              </p>
              <div className="pt-6 flex flex-col sm:flex-row items-center justify-around gap-6 text-xs">
                <div className="space-y-1">
                  <div className="w-44 border-t border-[var(--line-2)] pt-1.5 font-semibold text-[var(--ink)]">
                    {previewDoc.signedBy}
                  </div>
                  <div className="text-[11px] text-[var(--muted)]">RCS Church · Assinatura</div>
                </div>
                <div className="space-y-1">
                  <div className="font-mono-num font-semibold text-[var(--ink)]">
                    {formatDateBR(previewDoc.issueDate)}
                  </div>
                  <div className="text-[11px] text-[var(--muted)]">
                    Protocolo {previewDoc.protocol}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between flex-wrap gap-2 no-print">
              <button
                type="button"
                onClick={() => void deleteDoc(previewDoc)}
                className="inline-flex items-center gap-1 text-xs text-[var(--bad)] hover:underline cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Excluir
              </button>
              <div className="flex items-center gap-2">
                {previewDoc.status !== "assinado" && previewDoc.status !== "concluido" && (
                  <button
                    type="button"
                    onClick={() =>
                      void updateStatus(
                        previewDoc,
                        previewDoc.type === "pedido_oracao" ? "concluido" : "assinado"
                      )
                    }
                    className="rcs-btn-ghost px-3.5 py-2 text-xs inline-flex items-center gap-1.5 text-[var(--good)]"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {previewDoc.type === "pedido_oracao" ? "Marcar como orado" : "Assinar digitalmente"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rcs-btn-sig px-4 py-2 text-xs inline-flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimir / PDF</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* New Document Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Emitir Documento / Registro" maxWidth="max-w-xl">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Tipo de documento" required>
              <select
                value={form.type}
                onChange={(e) => handleTypeChange(e.target.value)}
                className="rcs-input w-full h-10 px-3 text-sm"
              >
                {Object.entries(DOC_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Data de emissão" required>
              <input
                type="date"
                required
                value={form.issueDate}
                onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Membro / Destinatário" required>
              <input
                type="text"
                required
                list="rcs-doc-members"
                value={form.recipientName}
                onChange={(e) => setForm({ ...form, recipientName: e.target.value })}
                placeholder="Nome da pessoa ou órgão"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
              <datalist id="rcs-doc-members">
                {members.map((m) => (
                  <option key={m.id} value={m.fullName} />
                ))}
              </datalist>
            </Field>
            <Field label="Assinado por">
              <input
                type="text"
                value={form.signedBy}
                onChange={(e) => setForm({ ...form, signedBy: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Título" required className="sm:col-span-2">
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Ex: Certificado de Batismo — Carolina Teixeira"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Texto oficial" required className="sm:col-span-2">
              <textarea
                rows={4}
                required
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                className="rcs-input w-full p-3 text-sm"
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--line)]">
            <button type="button" onClick={() => setCreateOpen(false)} className="rcs-btn-ghost px-4 py-2 text-xs">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="rcs-btn-sig px-5 py-2 text-xs">
              {saving ? "Emitindo..." : "Emitir Documento"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function SecretariaPage() {
  return (
    <Suspense fallback={<GlassLoader />}>
      <SecretariaContent />
    </Suspense>
  );
}
