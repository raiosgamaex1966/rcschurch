"use client";

import React, { useEffect, useState } from "react";
import { Save, Sun, Moon, Sliders, Building2, QrCode, Bot } from "lucide-react";
import {
  Field,
  GlassLoader,
  PageHeader,
  useToast,
} from "@/components/ui/GlassPrimitives";
import { useAppShell } from "@/components/AppShell";

export default function ConfiguracoesPage() {
  const { user, ensureDemoSession, theme, toggleTheme, density, setDensity, frost, setFrost } =
    useAppShell();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "RCS Church",
    slogan: "",
    cnpj: "",
    pastorName: "",
    email: "",
    phone: "",
    whatsapp: "",
    address: "",
    city: "",
    state: "SP",
    pixKey: "",
    pixKeyType: "cnpj",
    pixBeneficiary: "",
    cellTerm: "Célula",
    aiAssistantName: "Ester · IA Pastoral",
    aiSystemPrompt: "",
    aiAutoReply: true,
  });

  useEffect(() => {
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (data.settings) {
          setForm({
            name: data.settings.name || "RCS Church",
            slogan: data.settings.slogan || "",
            cnpj: data.settings.cnpj || "",
            pastorName: data.settings.pastorName || "",
            email: data.settings.email || "",
            phone: data.settings.phone || "",
            whatsapp: data.settings.whatsapp || "",
            address: data.settings.address || "",
            city: data.settings.city || "",
            state: data.settings.state || "SP",
            pixKey: data.settings.pixKey || "",
            pixKeyType: data.settings.pixKeyType || "cnpj",
            pixBeneficiary: data.settings.pixBeneficiary || "",
            cellTerm: data.settings.cellTerm || "Célula",
            aiAssistantName: data.settings.aiAssistantName || "Ester · IA Pastoral",
            aiSystemPrompt: data.settings.aiSystemPrompt || "",
            aiAutoReply: Boolean(data.settings.aiAutoReply),
          });
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (!user) await ensureDemoSession();
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          defaultTheme: theme,
          density,
          frostLevel: frost,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Erro ao salvar configurações.", "bad");
        return;
      }
      toast("Configurações da RCS Church salvas no PostgreSQL!", "good");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <GlassLoader />;

  return (
    <form onSubmit={handleSave} className="space-y-5 max-w-5xl">
      <PageHeader
        eyebrow="Sistema · Preferências & Identidade"
        title="Configurações"
        description="Personalize os dados institucionais da RCS Church, chave PIX oficial, aparência de vidro e assistente IA."
        actions={
          <button
            type="submit"
            disabled={saving}
            className="rcs-btn-sig h-9 px-5 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? "Salvando..." : "Salvar Alterações"}</span>
          </button>
        }
      />

      {/* Appearance glass control card */}
      <section className="rcs-card p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-[var(--ink)]">
          <Sliders className="w-4 h-4 text-[var(--sig)]" />
          <span>Aparência e Efeito de Vidro</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-3.5 rounded-2xl bg-[var(--well)] border border-[var(--line)] space-y-2">
            <div className="text-xs font-semibold text-[var(--ink-2)]">Tema visual</div>
            <button
              type="button"
              onClick={toggleTheme}
              className="rcs-btn-ghost w-full h-9 text-xs font-semibold inline-flex items-center justify-center gap-2"
            >
              {theme === "dark" ? (
                <>
                  <Moon className="w-3.5 h-3.5 text-[var(--sig)]" />
                  <span>Escuro · Noite no Santuário</span>
                </>
              ) : (
                <>
                  <Sun className="w-3.5 h-3.5 text-[var(--warn)]" />
                  <span>Claro · Manhã no Santuário</span>
                </>
              )}
            </button>
          </div>

          <div className="p-3.5 rounded-2xl bg-[var(--well)] border border-[var(--line)] space-y-2">
            <div className="text-xs font-semibold text-[var(--ink-2)]">Densidade das tabelas</div>
            <div className="grid grid-cols-2 p-0.5 rounded-full bg-[var(--card-2)] border border-[var(--line)]">
              {(["comfy", "compact"] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDensity(d)}
                  className={`py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                    density === d
                      ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                      : "text-[var(--muted)]"
                  }`}
                >
                  {d === "comfy" ? "Confortável" : "Compacto"}
                </button>
              ))}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[var(--well)] border border-[var(--line)] space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-[var(--ink-2)]">
              <span>Opacidade do vidro</span>
              <span className="font-mono-num text-[var(--sig-text)]">
                {Math.round(frost * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.15}
              max={0.95}
              step={0.05}
              value={frost}
              onChange={(e) => setFrost(Number(e.target.value))}
              className="w-full accent-[var(--sig)] cursor-pointer mt-1"
            />
          </div>
        </div>
      </section>

      {/* Institutional Identity */}
      <section className="rcs-card p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-[var(--ink)]">
          <Building2 className="w-4 h-4 text-[var(--sig)]" />
          <span>Dados da Igreja</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <Field label="Nome da igreja" required>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="rcs-input w-full h-10 px-3 text-sm"
            />
          </Field>
          <Field label="CNPJ">
            <input
              type="text"
              value={form.cnpj}
              onChange={(e) => setForm({ ...form, cnpj: e.target.value })}
              className="rcs-input w-full h-10 px-3 text-sm font-mono-num"
            />
          </Field>
          <Field label="Pastor Presidente">
            <input
              type="text"
              value={form.pastorName}
              onChange={(e) => setForm({ ...form, pastorName: e.target.value })}
              className="rcs-input w-full h-10 px-3 text-sm"
            />
          </Field>
          <Field label="E-mail oficial">
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="rcs-input w-full h-10 px-3 text-sm"
            />
          </Field>
          <Field label="Telefone">
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="rcs-input w-full h-10 px-3 text-sm font-mono-num"
            />
          </Field>
          <Field label="WhatsApp Oficial">
            <input
              type="text"
              value={form.whatsapp}
              onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
              className="rcs-input w-full h-10 px-3 text-sm font-mono-num"
            />
          </Field>
          <Field label="Endereço da sede" className="sm:col-span-2">
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="rcs-input w-full h-10 px-3 text-sm"
            />
          </Field>
          <Field label="Cidade / UF">
            <div className="flex gap-2">
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="rcs-input flex-1 h-10 px-3 text-sm"
              />
              <input
                type="text"
                maxLength={2}
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value.toUpperCase() })}
                className="rcs-input w-16 h-10 px-2 text-center text-sm font-mono-num"
              />
            </div>
          </Field>
        </div>
      </section>

      {/* PIX Config */}
      <section className="rcs-card p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-[var(--ink)]">
          <QrCode className="w-4 h-4 text-[var(--sig)]" />
          <span>Recebimento PIX (Dízimos & Ofertas)</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <Field label="Tipo de chave">
            <select
              value={form.pixKeyType}
              onChange={(e) => setForm({ ...form, pixKeyType: e.target.value })}
              className="rcs-input w-full h-10 px-3 text-sm"
            >
              <option value="cnpj">CNPJ</option>
              <option value="email">E-mail</option>
              <option value="telefone">Telefone</option>
              <option value="aleatoria">Chave aleatória</option>
            </select>
          </Field>
          <Field label="Chave PIX">
            <input
              type="text"
              value={form.pixKey}
              onChange={(e) => setForm({ ...form, pixKey: e.target.value })}
              className="rcs-input w-full h-10 px-3 text-sm font-mono-num"
            />
          </Field>
          <Field label="Nome do favorecido (BR Code)">
            <input
              type="text"
              value={form.pixBeneficiary}
              onChange={(e) => setForm({ ...form, pixBeneficiary: e.target.value })}
              className="rcs-input w-full h-10 px-3 text-sm"
            />
          </Field>
        </div>
      </section>

      {/* AI Pastoral Config */}
      <section className="rcs-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--ink)]">
            <Bot className="w-4 h-4 text-[var(--sig)]" />
            <span>Assistente Pastoral WhatsApp IA</span>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-[var(--ink-2)] cursor-pointer">
            <input
              type="checkbox"
              checked={form.aiAutoReply}
              onChange={(e) => setForm({ ...form, aiAutoReply: e.target.checked })}
              className="accent-[var(--sig)] w-4 h-4"
            />
            <span>Resposta automática ativa</span>
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Field label="Nome da assistente">
            <input
              type="text"
              value={form.aiAssistantName}
              onChange={(e) => setForm({ ...form, aiAssistantName: e.target.value })}
              className="rcs-input w-full h-10 px-3 text-sm"
            />
          </Field>
          <Field label="Termo usado para pequenos grupos">
            <input
              type="text"
              value={form.cellTerm}
              onChange={(e) => setForm({ ...form, cellTerm: e.target.value })}
              placeholder="Célula, GC, PG..."
              className="rcs-input w-full h-10 px-3 text-sm"
            />
          </Field>
          <Field label="Instruções pastorais da assistente" className="sm:col-span-2">
            <textarea
              rows={3}
              value={form.aiSystemPrompt}
              onChange={(e) => setForm({ ...form, aiSystemPrompt: e.target.value })}
              className="rcs-input w-full p-3 text-sm"
            />
          </Field>
        </div>
      </section>
    </form>
  );
}
