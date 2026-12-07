"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Wallet,
  QrCode,
  Plus,
  Copy,
  Check,
  TrendingUp,
  ArrowDownLeft,
  Download,
  Trash2,
  Clock,
  Sparkles,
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
import {
  PAYMENT_METHOD_LABELS,
  TX_CATEGORY_LABELS,
  formatBRL,
  formatBRLCompact,
  formatDateBR,
  parseCurrencyToCents,
  todayISO,
} from "@/lib/format";
import { useAppShell } from "@/components/AppShell";

interface TxRow {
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
  costCenter: string;
  pixTxid: string | null;
  pixPayload: string | null;
}

const INCOME_CATEGORIES = ["dizimo", "oferta", "oferta_celula", "missoes", "primicias", "evento", "outros"];
const EXPENSE_CATEGORIES = ["aluguel", "folha", "energia_agua", "acao_social", "manutencao", "equipamentos", "outros"];

function FinanceiroContent() {
  const searchParams = useSearchParams();
  const { user, ensureDemoSession } = useAppShell();
  const { toast } = useToast();

  const [rows, setRows] = useState<TxRow[]>([]);
  const [members, setMembers] = useState<Array<{ id: number; fullName: string }>>([]);
  const [pixConfig, setPixConfig] = useState({
    pixKey: "18492731000154",
    pixKeyType: "cnpj",
    pixBeneficiary: "RCS CHURCH SEDE",
    city: "São Paulo",
  });
  const [summary, setSummary] = useState({
    monthEntradas: 0,
    monthSaidas: 0,
    monthSaldo: 0,
    monthPix: 0,
    pixSharePercent: 0,
    pendingEntradas: 0,
    totalSaldo: 0,
  });
  const [incomeByCategory, setIncomeByCategory] = useState<
    Array<{ category: string; cents: number }>
  >([]);
  const [loading, setLoading] = useState(true);

  const [typeFilter, setTypeFilter] = useState("todos");
  const [methodFilter, setMethodFilter] = useState("todos");
  const [statusFilter, setStatusFilter] = useState("todos");

  const [txModal, setTxModal] = useState(false);
  const [pixModal, setPixModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const [txForm, setTxForm] = useState({
    type: "entrada" as "entrada" | "saida",
    category: "dizimo",
    description: "",
    amount: "",
    paymentMethod: "pix",
    status: "confirmado",
    transactionDate: todayISO(),
    memberName: "",
    costCenter: "Sede Central",
  });

  const [pixForm, setPixForm] = useState({
    amount: "150,00",
    category: "dizimo",
    memberName: "",
    description: "Dízimo · RCS Church",
    saveAsPending: true,
  });
  const [pixResult, setPixResult] = useState<{
    qrDataUrl: string;
    payload: string;
    txid?: string;
    amountLabel?: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    const qs = new URLSearchParams();
    if (typeFilter !== "todos") qs.set("type", typeFilter);
    if (methodFilter !== "todos") qs.set("method", methodFilter);
    if (statusFilter !== "todos") qs.set("status", statusFilter);

    const res = await fetch(`/api/transactions?${qs.toString()}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setRows(data.transactions || []);
      setMembers(data.members || []);
      setPixConfig(data.pixConfig);
      setSummary(data.summary);
      setIncomeByCategory(data.incomeByCategory || []);
    }
    setLoading(false);
  }, [typeFilter, methodFilter, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (searchParams.get("pix") === "1") {
      setPixModal(true);
    }
  }, [searchParams]);

  const handleCreateTx = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountCents = parseCurrencyToCents(txForm.amount);
    if (amountCents <= 0) {
      toast("Informe um valor maior que zero.", "bad");
      return;
    }
    setSaving(true);
    try {
      if (!user) await ensureDemoSession();
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: txForm.type,
          category: txForm.category,
          description: txForm.description,
          amountCents,
          paymentMethod: txForm.paymentMethod,
          status: txForm.status,
          transactionDate: txForm.transactionDate,
          memberName: txForm.memberName || undefined,
          costCenter: txForm.costCenter,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Erro ao salvar lançamento.", "bad");
        return;
      }
      toast("Lançamento registrado no caixa da RCS Church!", "good");
      setTxModal(false);
      setTxForm((p) => ({ ...p, description: "", amount: "", memberName: "" }));
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleGeneratePix = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const amountCents = parseCurrencyToCents(pixForm.amount);
      if (pixForm.saveAsPending && amountCents > 0 && !user) {
        await ensureDemoSession();
      }
      const res = await fetch("/api/pix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountCents,
          category: pixForm.category,
          memberName: pixForm.memberName,
          description: pixForm.description,
          saveAsPending: pixForm.saveAsPending && amountCents > 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Erro ao gerar QR Code PIX.", "bad");
        return;
      }
      setPixResult({
        qrDataUrl: data.qrDataUrl,
        payload: data.payload,
        txid: data.txid,
        amountLabel: amountCents > 0 ? formatBRL(amountCents) : "Valor livre",
      });
      if (data.transaction) {
        toast("QR Code PIX gerado e salvo como pendente!", "good");
        await load();
      } else {
        toast("QR Code PIX gerado!", "good");
      }
    } finally {
      setSaving(false);
    }
  };

  const openExistingPix = async (tx: TxRow) => {
    if (!tx.pixPayload) return;
    const res = await fetch("/api/pix", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ existingPayload: tx.pixPayload }),
    });
    if (res.ok) {
      const data = await res.json();
      setPixResult({
        qrDataUrl: data.qrDataUrl,
        payload: tx.pixPayload,
        txid: tx.pixTxid || tx.code,
        amountLabel: formatBRL(tx.amountCents),
      });
      setPixModal(true);
    }
  };

  const copyPayload = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast("Código PIX Copia e Cola copiado!", "good");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast("Copie o código manualmente.", "info");
    }
  };

  const confirmTx = async (tx: TxRow) => {
    if (!user) await ensureDemoSession();
    const res = await fetch(`/api/transactions/${tx.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "confirmado" }),
    });
    if (res.ok) {
      toast(`${tx.code} confirmado no caixa!`, "good");
      await load();
    }
  };

  const deleteTx = async (tx: TxRow) => {
    if (!window.confirm(`Excluir lançamento ${tx.code}?`)) return;
    if (!user) await ensureDemoSession();
    const res = await fetch(`/api/transactions/${tx.id}`, { method: "DELETE" });
    if (res.ok) {
      toast("Lançamento removido.", "info");
      await load();
    }
  };

  const exportCsv = () => {
    const header = ["Codigo", "Data", "Tipo", "Categoria", "Descricao", "Contribuinte", "Forma", "Status", "ValorBRL"];
    const lines = rows.map((t) => [
      t.code,
      formatDateBR(t.transactionDate),
      t.type,
      TX_CATEGORY_LABELS[t.category] || t.category,
      t.description,
      t.memberName || "",
      PAYMENT_METHOD_LABELS[t.paymentMethod] || t.paymentMethod,
      t.status,
      (t.amountCents / 100).toFixed(2).replace(".", ","),
    ]);
    const csv = [header, ...lines].map((r) => r.map((v) => `"${v}"`).join(";")).join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "rcs-church-financeiro.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast("Extrato CSV exportado!", "info");
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Administração · Tesouraria & Transparência"
        title="Financeiro & PIX"
        description="Controle de dízimos, ofertas, geração de QR Code PIX oficial (EMVCo BR Code) e prestação de contas."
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
              onClick={() => {
                setPixResult(null);
                setPixModal(true);
              }}
              className="rcs-btn-sig h-9 px-4 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>Gerar PIX QR Code</span>
            </button>
            <button
              type="button"
              onClick={() => setTxModal(true)}
              className="rcs-btn-primary h-9 px-4 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Novo Lançamento</span>
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <KpiCard
          label="Saldo em Caixa"
          value={formatBRL(summary.totalSaldo)}
          trend={`Mês: ${formatBRLCompact(summary.monthSaldo)}`}
          trendTone={summary.monthSaldo >= 0 ? "good" : "bad"}
          icon={<Wallet className="w-4 h-4" />}
          accent
        />
        <KpiCard
          label="Entradas do Mês"
          value={formatBRL(summary.monthEntradas)}
          trend="Confirmado"
          trendTone="good"
          hint={summary.pendingEntradas > 0 ? `+ ${formatBRLCompact(summary.pendingEntradas)} pendente` : undefined}
          icon={<TrendingUp className="w-4 h-4" />}
        />
        <KpiCard
          label="Saídas do Mês"
          value={formatBRL(summary.monthSaidas)}
          trend="Operacional"
          trendTone="neutral"
          icon={<ArrowDownLeft className="w-4 h-4" />}
        />
        <KpiCard
          label="Arrecadado via PIX"
          value={formatBRL(summary.monthPix)}
          trend={`${summary.pixSharePercent}% das entradas`}
          trendTone="sig"
          hint={`Chave: ${pixConfig.pixKey}`}
          icon={<QrCode className="w-4 h-4" />}
        />
      </div>

      {/* Category breakdown chips + Official PIX key bar */}
      <div className="rcs-card p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mr-1">
            Entradas no mês:
          </span>
          {incomeByCategory.map((item) => (
            <span
              key={item.category}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--well)] border border-[var(--line)] text-xs"
            >
              <span className="text-[var(--ink-2)]">
                {TX_CATEGORY_LABELS[item.category] || item.category}
              </span>
              <strong className="font-mono-num text-[var(--sig-text)]">
                {formatBRLCompact(item.cents)}
              </strong>
            </span>
          ))}
        </div>
        <button
          type="button"
          onClick={() => void copyPayload(pixConfig.pixKey)}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--sig-soft)] text-[var(--sig-text)] text-xs font-semibold shrink-0 cursor-pointer hover:opacity-90"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span className="font-mono-num">PIX {pixConfig.pixKeyType.toUpperCase()}: {pixConfig.pixKey}</span>
          <Copy className="w-3 h-3" />
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { k: "todos", l: "Todos" },
          { k: "entrada", l: "Entradas" },
          { k: "saida", l: "Saídas" },
        ].map((t) => (
          <button
            key={t.k}
            type="button"
            onClick={() => setTypeFilter(t.k)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
              typeFilter === t.k
                ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                : "bg-[var(--well)] text-[var(--muted)] hover:text-[var(--ink)]"
            }`}
          >
            {t.l}
          </button>
        ))}
        <select
          value={methodFilter}
          onChange={(e) => setMethodFilter(e.target.value)}
          className="rcs-input h-8 px-3 text-xs rounded-full"
        >
          <option value="todos">Todas as formas</option>
          {Object.entries(PAYMENT_METHOD_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rcs-input h-8 px-3 text-xs rounded-full"
        >
          <option value="todos">Todos os status</option>
          <option value="confirmado">Confirmados</option>
          <option value="pendente">Pendentes</option>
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
                  <th className="py-3 px-4 font-semibold">Descrição / Código</th>
                  <th className="py-3 px-3 font-semibold hidden md:table-cell">Categoria</th>
                  <th className="py-3 px-3 font-semibold">Data</th>
                  <th className="py-3 px-3 font-semibold">Forma</th>
                  <th className="py-3 px-3 font-semibold">Status</th>
                  <th className="py-3 px-3 text-right font-semibold">Valor</th>
                  <th className="py-3 px-4 text-right font-semibold">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)] text-xs">
                {rows.map((tx) => {
                  const isIn = tx.type === "entrada";
                  return (
                    <tr key={tx.id} className="hover:bg-[var(--well)]/60">
                      <td className="density-row px-4">
                        <div className="font-semibold text-[var(--ink)]">{tx.description}</div>
                        <div className="text-[11px] text-[var(--muted)]">
                          <span className="font-mono-num">{tx.code}</span>
                          {tx.memberName ? ` · ${tx.memberName}` : ""}
                          {` · ${tx.costCenter}`}
                        </div>
                      </td>
                      <td className="density-row px-3 hidden md:table-cell text-[var(--ink-2)] whitespace-nowrap">
                        {TX_CATEGORY_LABELS[tx.category] || tx.category}
                      </td>
                      <td className="density-row px-3 font-mono-num whitespace-nowrap text-[var(--ink-2)]">
                        {formatDateBR(tx.transactionDate)}
                      </td>
                      <td className="density-row px-3">
                        <Badge tone={tx.paymentMethod === "pix" ? "sig" : "neutral"}>
                          {PAYMENT_METHOD_LABELS[tx.paymentMethod] || tx.paymentMethod}
                        </Badge>
                      </td>
                      <td className="density-row px-3">
                        <Badge
                          tone={
                            tx.status === "confirmado"
                              ? "good"
                              : tx.status === "pendente"
                              ? "warn"
                              : "bad"
                          }
                          dot
                        >
                          {tx.status === "confirmado"
                            ? "Confirmado"
                            : tx.status === "pendente"
                            ? "Pendente"
                            : "Cancelado"}
                        </Badge>
                      </td>
                      <td
                        className={`density-row px-3 text-right font-mono-num font-semibold whitespace-nowrap ${
                          isIn ? "text-[var(--good)]" : "text-[var(--bad)]"
                        }`}
                      >
                        {isIn ? "+" : "-"} {formatBRL(tx.amountCents)}
                      </td>
                      <td className="density-row px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {tx.pixPayload && (
                            <button
                              type="button"
                              onClick={() => void openExistingPix(tx)}
                              className="w-7 h-7 rounded-lg hover:bg-[var(--sig-soft)] text-[var(--sig-text)] inline-flex items-center justify-center cursor-pointer"
                              title="Ver QR Code PIX"
                            >
                              <QrCode className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {tx.status === "pendente" && (
                            <button
                              type="button"
                              onClick={() => void confirmTx(tx)}
                              className="px-2 py-1 rounded-full bg-[var(--good-soft)] text-[var(--good)] text-[10.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                              title="Confirmar pagamento"
                            >
                              <Check className="w-3 h-3" />
                              Baixar
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void deleteTx(tx)}
                            className="w-7 h-7 rounded-lg hover:bg-[var(--bad-soft)] text-[var(--muted)] hover:text-[var(--bad)] inline-flex items-center justify-center cursor-pointer"
                            title="Excluir"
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

      {/* PIX QR Code Generator Modal */}
      <Modal
        open={pixModal}
        onClose={() => setPixModal(false)}
        title="Dízimos & Ofertas via PIX"
        subtitle={`Beneficiário: ${pixConfig.pixBeneficiary} · Padrão EMVCo BR Code (BCB)`}
        maxWidth="max-w-lg"
      >
        {pixResult ? (
          <div className="space-y-4 text-center">
            <div className="inline-flex flex-col items-center p-4 rounded-3xl bg-[#f6faf8] shadow-md mx-auto">
              <img
                src={pixResult.qrDataUrl}
                alt="QR Code PIX RCS Church"
                className="w-56 h-56 rounded-xl"
              />
              <span className="mt-2 font-mono-num text-sm font-bold text-[#0e201c]">
                {pixResult.amountLabel}
              </span>
              {pixResult.txid && (
                <span className="font-mono-num text-[10px] text-[#4b655e]">
                  TXID: {pixResult.txid}
                </span>
              )}
            </div>

            <div className="text-left space-y-1.5">
              <div className="text-xs font-semibold text-[var(--ink-2)]">
                PIX Copia e Cola (BR Code com CRC16):
              </div>
              <div className="p-3 rounded-xl bg-[var(--well)] border border-[var(--line)] font-mono-num text-[11px] break-all text-[var(--ink-2)] max-h-24 overflow-y-auto">
                {pixResult.payload}
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => void copyPayload(pixResult.payload)}
                className="rcs-btn-sig flex-1 py-2.5 text-xs inline-flex items-center justify-center gap-1.5"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? "Copiado!" : "Copiar código PIX"}</span>
              </button>
              <button
                type="button"
                onClick={() => setPixResult(null)}
                className="rcs-btn-ghost px-4 py-2.5 text-xs"
              >
                Gerar outro
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleGeneratePix} className="space-y-3.5">
            <div className="flex flex-wrap gap-1.5">
              {["50,00", "100,00", "250,00", "500,00", "1000,00", ""].map((preset) => (
                <button
                  key={preset || "livre"}
                  type="button"
                  onClick={() => setPixForm({ ...pixForm, amount: preset })}
                  className={`px-3 py-1 rounded-full text-xs font-mono-num font-semibold cursor-pointer ${
                    pixForm.amount === preset
                      ? "bg-[var(--sig)] text-[#061814]"
                      : "bg-[var(--well)] text-[var(--ink-2)] hover:bg-[var(--card-2)]"
                  }`}
                >
                  {preset ? `R$ ${preset}` : "Livre"}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Valor (R$)">
                <input
                  type="text"
                  value={pixForm.amount}
                  onChange={(e) => setPixForm({ ...pixForm, amount: e.target.value })}
                  placeholder="0,00 (valor livre)"
                  className="rcs-input w-full h-10 px-3 text-sm font-mono-num"
                />
              </Field>
              <Field label="Finalidade">
                <select
                  value={pixForm.category}
                  onChange={(e) => setPixForm({ ...pixForm, category: e.target.value })}
                  className="rcs-input w-full h-10 px-3 text-sm"
                >
                  <option value="dizimo">Dízimo</option>
                  <option value="oferta">Oferta Geral</option>
                  <option value="oferta_celula">Oferta de Célula</option>
                  <option value="missoes">Missões</option>
                  <option value="primicias">Primícias</option>
                  <option value="evento">Inscrição Evento</option>
                </select>
              </Field>
              <Field label="Contribuinte / Membro" className="sm:col-span-2">
                <input
                  type="text"
                  list="rcs-pix-members"
                  value={pixForm.memberName}
                  onChange={(e) => setPixForm({ ...pixForm, memberName: e.target.value })}
                  placeholder="Opcional (para recibo nominal)"
                  className="rcs-input w-full h-10 px-3 text-sm"
                />
                <datalist id="rcs-pix-members">
                  {members.map((m) => (
                    <option key={m.id} value={m.fullName} />
                  ))}
                </datalist>
              </Field>
              <Field label="Identificação na fatura" className="sm:col-span-2">
                <input
                  type="text"
                  value={pixForm.description}
                  onChange={(e) => setPixForm({ ...pixForm, description: e.target.value })}
                  className="rcs-input w-full h-10 px-3 text-sm"
                />
              </Field>
            </div>
            <label className="flex items-center gap-2.5 text-xs text-[var(--ink-2)] p-3 rounded-xl bg-[var(--well)] border border-[var(--line)] cursor-pointer">
              <input
                type="checkbox"
                checked={pixForm.saveAsPending}
                onChange={(e) => setPixForm({ ...pixForm, saveAsPending: e.target.checked })}
                className="accent-[var(--sig)] w-4 h-4"
              />
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[var(--warn)]" />
                Registrar cobrança pendente no extrato para conciliação
              </span>
            </label>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--line)]">
              <button type="button" onClick={() => setPixModal(false)} className="rcs-btn-ghost px-4 py-2 text-xs">
                Cancelar
              </button>
              <button type="submit" disabled={saving} className="rcs-btn-sig px-5 py-2 text-xs">
                {saving ? "Gerando..." : "Gerar QR Code PIX"}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* New Transaction Modal */}
      <Modal
        open={txModal}
        onClose={() => setTxModal(false)}
        title="Novo Lançamento Financeiro"
        subtitle="Entradas via PIX geram automaticamente o BR Code de conciliação."
      >
        <form onSubmit={handleCreateTx} className="space-y-3.5">
          <div className="grid grid-cols-2 p-1 rounded-full bg-[var(--well)] border border-[var(--line)]">
            <button
              type="button"
              onClick={() => setTxForm({ ...txForm, type: "entrada", category: "dizimo" })}
              className={`py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                txForm.type === "entrada"
                  ? "bg-[var(--good)] text-[#061814]"
                  : "text-[var(--muted)]"
              }`}
            >
              Entrada (Receita)
            </button>
            <button
              type="button"
              onClick={() => setTxForm({ ...txForm, type: "saida", category: "aluguel" })}
              className={`py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                txForm.type === "saida"
                  ? "bg-[var(--bad)] text-[#061814]"
                  : "text-[var(--muted)]"
              }`}
            >
              Saída (Despesa)
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Descrição" required className="sm:col-span-2">
              <input
                type="text"
                required
                value={txForm.description}
                onChange={(e) => setTxForm({ ...txForm, description: e.target.value })}
                placeholder="Ex: Dízimo mensal ou Conta de energia"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Valor (R$)" required>
              <input
                type="text"
                required
                value={txForm.amount}
                onChange={(e) => setTxForm({ ...txForm, amount: e.target.value })}
                placeholder="350,00"
                className="rcs-input w-full h-10 px-3 text-sm font-mono-num"
              />
            </Field>
            <Field label="Data" required>
              <input
                type="date"
                required
                value={txForm.transactionDate}
                onChange={(e) => setTxForm({ ...txForm, transactionDate: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Categoria">
              <select
                value={txForm.category}
                onChange={(e) => setTxForm({ ...txForm, category: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              >
                {(txForm.type === "entrada" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
                  <option key={c} value={c}>
                    {TX_CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Forma de pagamento">
              <select
                value={txForm.paymentMethod}
                onChange={(e) => setTxForm({ ...txForm, paymentMethod: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              >
                {Object.entries(PAYMENT_METHOD_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={txForm.type === "entrada" ? "Membro / Origem" : "Fornecedor"}>
              <input
                type="text"
                list="rcs-pix-members"
                value={txForm.memberName}
                onChange={(e) => setTxForm({ ...txForm, memberName: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Centro de custo">
              <select
                value={txForm.costCenter}
                onChange={(e) => setTxForm({ ...txForm, costCenter: e.target.value })}
                className="rcs-input w-full h-10 px-3 text-sm"
              >
                <option value="Sede Central">Sede Central</option>
                <option value="Rede de Células">Rede de Células</option>
                <option value="Missões">Missões</option>
                <option value="Ação Social">Ação Social</option>
                <option value="Mídia">Mídia & Louvor</option>
                <option value="Eventos">Eventos</option>
                <option value="Administração">Administração</option>
              </select>
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--line)]">
            <button type="button" onClick={() => setTxModal(false)} className="rcs-btn-ghost px-4 py-2 text-xs">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="rcs-btn-sig px-5 py-2 text-xs">
              {saving ? "Salvando..." : "Salvar Lançamento"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function FinanceiroPage() {
  return (
    <Suspense fallback={<GlassLoader />}>
      <FinanceiroContent />
    </Suspense>
  );
}
