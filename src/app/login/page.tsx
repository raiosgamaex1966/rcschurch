"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Moon,
  Phone,
  Sparkles,
  Sun,
  User,
  Users,
  Network,
  QrCode,
  MessageCircle,
  CheckCircle2,
  ShieldCheck,
  Wallet,
  FileText,
  Smartphone,
} from "lucide-react";
import { RcsLogo } from "@/components/RcsLogo";

const DEMO_PROFILES = [
  {
    role: "admin",
    title: "Pastor Presidente",
    name: "Pr. Rafael Costa",
    email: "pastor@rcschurch.com.br",
    desc: "Acesso total a todos os módulos",
    icon: ShieldCheck,
  },
  {
    role: "lider",
    title: "Supervisor de Células",
    name: "Lucas Ferreira",
    email: "lider@rcschurch.com.br",
    desc: "Células, relatórios e membros",
    icon: Network,
  },
  {
    role: "tesoureiro",
    title: "Tesoureira Geral",
    name: "Camila Almeida",
    email: "tesouraria@rcschurch.com.br",
    desc: "Dízimos, ofertas, PIX e fluxo",
    icon: Wallet,
  },
  {
    role: "secretaria",
    title: "Secretária Executiva",
    name: "Juliana Nogueira",
    email: "secretaria@rcschurch.com.br",
    desc: "Certificados, atas e agenda",
    icon: FileText,
  },
  {
    role: "membro",
    title: "Membro (App)",
    name: "Felipe Rocha · Célula Videira",
    email: "membro@rcschurch.com.br",
    desc: "Mural da célula, lições, escalas e PIX",
    icon: Smartphone,
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [showPwd, setShowPwd] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<"membro" | "pastor" | "lider" | "tesoureiro" | "secretaria">("membro");
  const [cellGroupId, setCellGroupId] = useState("");
  const [cellsList, setCellsList] = useState<Array<{ id: number; name: string; neighborhood: string }>>([]);
  const [email, setEmail] = useState("pastor@rcschurch.com.br");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showProfiles, setShowProfiles] = useState(false);

  useEffect(() => {
    try {
      const saved = (localStorage.getItem("rcs-theme") as "dark" | "light") || "dark";
      setTheme(saved);
    } catch {}
    fetch("/api/portal")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.allCells?.length) {
          setCellsList(d.allCells);
          setCellGroupId(String(d.allCells[0].id));
        }
      })
      .catch(() => {});
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    if (next === "dark") document.documentElement.classList.add("dark");
    else document.documentElement.classList.remove("dark");
    try {
      localStorage.setItem("rcs-theme", next);
    } catch {}
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { email, password }
          : {
              name,
              email,
              password,
              phone,
              role,
              cellGroupId: cellGroupId ? Number(cellGroupId) : null,
            };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string; user?: { role?: string } };
      if (!res.ok) {
        setError(data.error || "Não foi possível autenticar.");
        setLoading(false);
        return;
      }
      router.push(data.user?.role === "membro" ? "/mural" : "/");
      router.refresh();
    } catch {
      setError("Erro de conexão com o servidor.");
      setLoading(false);
    }
  };

  const handleDemo = async (demoRole = "admin") => {
    setError(null);
    setDemoLoading(demoRole);
    try {
      const res = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: demoRole }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error || "Falha ao abrir demonstração.");
        setDemoLoading(null);
        return;
      }
      router.push(demoRole === "membro" ? "/mural" : "/");
      router.refresh();
    } catch {
      setError("Erro de conexão ao iniciar demonstração.");
      setDemoLoading(null);
    }
  };

  return (
    <div className="min-h-dvh flex items-center justify-center p-4 sm:p-6 lg:p-8 relative">
      {/* Top right theme & quick return */}
      <div className="fixed top-4 right-4 sm:top-6 sm:right-6 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={toggleTheme}
          className="rcs-glass-bar w-10 h-10 rounded-full flex items-center justify-center text-[var(--ink)] cursor-pointer hover:opacity-90 transition-opacity"
          title="Alternar tema claro/escuro"
          aria-label="Alternar tema"
        >
          {theme === "dark" ? (
            <Sun className="w-4 h-4 text-[var(--warn)]" />
          ) : (
            <Moon className="w-4 h-4 text-[var(--accent)]" />
          )}
        </button>
      </div>

      <div className="rcs-glass-sheet w-full max-w-5xl rounded-[28px] overflow-hidden grid grid-cols-1 lg:grid-cols-[1.08fr_1fr]">
        {/* Left Atmospheric Visual Showcase */}
        <div className="relative min-h-[300px] lg:min-h-[640px] flex flex-col justify-between p-7 sm:p-10 overflow-hidden border-b lg:border-b-0 lg:border-r border-[var(--line)]">
          <img
            src="/images/church-hero.jpg"
            alt="Santuário RCS Church"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(6,19,16,0.72) 0%, rgba(7,22,19,0.56) 45%, rgba(6,16,14,0.92) 100%)",
            }}
          />

          <div className="relative z-10 flex items-center justify-between">
            <div className="inline-flex items-center gap-2.5">
              <RcsLogo size="md" subtitle="CRM & Gestão de Igrejas" onDark />
            </div>
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#34c398]/20 text-[#6be0a9] border border-[#34c398]/30 whitespace-nowrap">
              v2.6 · Online
            </span>
          </div>

          <div className="relative z-10 my-8 lg:my-auto space-y-5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-sm border border-white/15 text-[11px] font-medium text-[#d8f5eb]">
              <Sparkles className="w-3.5 h-3.5 text-[#34c398]" />
              <span>Plataforma oficial da RCS Church</span>
            </div>
            <h1 className="text-3xl sm:text-[36px] font-bold tracking-tight text-[#f1f8f5] leading-[1.12]">
              Pastoreie pessoas e multiplique células com clareza.
            </h1>
            <p className="text-sm text-[#c7ddd5] leading-relaxed max-w-md">
              Membros, famílias, relatórios semanais de células, escalas ministeriais,
              dízimos e ofertas com PIX QR Code, secretaria, patrimônio e atendimento
              WhatsApp com IA.
            </p>

            <div className="grid grid-cols-2 gap-2.5 pt-2 max-w-md">
              {[
                { icon: Users, label: "Membros & Famílias" },
                { icon: Network, label: "Células & Relatórios" },
                { icon: QrCode, label: "Dízimos via PIX" },
                { icon: MessageCircle, label: "WhatsApp com IA" },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.label}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl bg-black/30 backdrop-blur-xs border border-white/10 text-xs font-medium text-[#e6f2ed]"
                  >
                    <Icon className="w-3.5 h-3.5 text-[#34c398] shrink-0" />
                    <span className="truncate">{feat.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="relative z-10 flex items-center justify-between pt-4 border-t border-white/15 text-xs text-[#b5cfc6]">
            <span>Sede Jardins · São Paulo/SP</span>
            <span className="font-mono-num text-[#6be0a9]">LGPD · Criptografado</span>
          </div>
        </div>

        {/* Right Interactive Login / Register / Demo Panel */}
        <div className="p-6 sm:p-10 flex flex-col justify-center">
          {/* Primary Instant Demo CTA */}
          <div className="rcs-card p-4 mb-6 border border-[var(--sig)]/35 bg-[var(--sig-soft)]/50">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-[var(--sig-text)] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Explore o sistema completo por dentro</span>
                </div>
                <p className="text-[11px] text-[var(--muted)] mt-0.5 leading-snug">
                  Entre com dados reais de demonstração da RCS Church sem precisar criar senha.
                </p>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                disabled={demoLoading !== null}
                onClick={() => void handleDemo("admin")}
                className="rcs-btn-sig py-2.5 px-3.5 text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                {demoLoading === "admin" ? (
                  <span className="w-3.5 h-3.5 rounded-full border-2 border-[#061814]/30 border-t-[#061814] animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>Demo Pastor (Gestão)</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={demoLoading !== null}
                onClick={() => void handleDemo("membro")}
                className="rcs-btn-primary py-2.5 px-3.5 text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                {demoLoading === "membro" ? (
                  <span className="w-3.5 h-3.5 rounded-full border-2 border-current/30 border-t-current animate-spin" />
                ) : (
                  <Smartphone className="w-3.5 h-3.5" />
                )}
                <span>Demo Membro (App)</span>
              </button>
            </div>
            <div className="mt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setShowProfiles((s) => !s)}
                className="text-[11px] font-semibold text-[var(--sig-text)] hover:underline cursor-pointer"
              >
                {showProfiles ? "Ocultar todos os perfis" : "Ver todos os 5 perfis (Líder, Tesouraria, Secretaria...)"}
              </button>
            </div>

            {showProfiles && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3 pt-3 border-t border-[var(--line)]">
                {DEMO_PROFILES.map((p) => {
                  const Icon = p.icon;
                  return (
                    <button
                      key={p.role}
                      type="button"
                      disabled={demoLoading !== null}
                      onClick={() => void handleDemo(p.role)}
                      className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[var(--well)] hover:bg-[var(--card-2)] border border-[var(--line)] text-left transition-colors cursor-pointer"
                    >
                      <Icon className="w-4 h-4 text-[var(--sig)] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[var(--ink)] truncate">
                          {p.title}
                        </div>
                        <div className="text-[10px] text-[var(--muted)] truncate">
                          {p.name}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 p-1 rounded-full bg-[var(--well)] border border-[var(--line)] mb-5">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                mode === "login"
                  ? "bg-[var(--accent)] text-[var(--accent-ink)] shadow-sm"
                  : "text-[var(--muted)] hover:text-[var(--ink)]"
              }`}
            >
              Entrar na conta
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError(null);
                setEmail("");
                setPassword("");
              }}
              className={`py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                mode === "register"
                  ? "bg-[var(--accent)] text-[var(--accent-ink)] shadow-sm"
                  : "text-[var(--muted)] hover:text-[var(--ink)]"
              }`}
            >
              Criar conta
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === "register" && (
              <>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--ink-2)]">
                    Nome completo
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ex: João Paulo Silva"
                      className="rcs-input w-full h-11 pl-10 pr-3 text-sm"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[var(--ink-2)]">
                      WhatsApp
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="(11) 99999-0000"
                        className="rcs-input w-full h-11 pl-10 pr-3 text-sm"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[var(--ink-2)]">
                      Perfil
                    </label>
                    <select
                      value={role}
                      onChange={(e) =>
                        setRole(
                          e.target.value as
                            | "membro"
                            | "pastor"
                            | "lider"
                            | "tesoureiro"
                            | "secretaria"
                        )
                      }
                      className="rcs-input w-full h-11 px-3 text-sm"
                    >
                      <option value="membro">Membro (App)</option>
                      <option value="lider">Líder de Célula</option>
                      <option value="pastor">Pastor</option>
                      <option value="tesoureiro">Tesouraria</option>
                      <option value="secretaria">Secretaria</option>
                    </select>
                  </div>
                </div>
                {(role === "membro" || role === "lider") && cellsList.length > 0 && (
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[var(--ink-2)]">
                      Sua Célula
                    </label>
                    <select
                      value={cellGroupId}
                      onChange={(e) => setCellGroupId(e.target.value)}
                      className="rcs-input w-full h-11 px-3 text-sm"
                    >
                      {cellsList.map((c) => (
                        <option key={c.id} value={String(c.id)}>
                          {c.name} — {c.neighborhood}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </>
            )}

            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--ink-2)]">E-mail</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seuemail@rcschurch.com.br"
                  className="rcs-input w-full h-11 pl-10 pr-3 text-sm"
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-[var(--ink-2)]">Senha</label>
                {mode === "login" && (
                  <button
                    type="button"
                    onClick={() => {
                      setEmail("pastor@rcschurch.com.br");
                      setPassword("rcs2026");
                    }}
                    className="text-[11px] text-[var(--sig-text)] hover:underline cursor-pointer"
                  >
                    Preencher credencial demo
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPwd ? "text" : "password"}
                  required
                  minLength={mode === "register" ? 6 : 4}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === "login" ? "••••••••" : "Mínimo 6 caracteres"}
                  className="rcs-input w-full h-11 pl-10 pr-10 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((p) => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                  aria-label="Mostrar senha"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-xl px-3.5 py-2.5 text-xs font-medium bg-[var(--bad-soft)] text-[var(--bad)]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="rcs-btn-primary w-full h-11 text-sm inline-flex items-center justify-center gap-2 mt-1"
            >
              {loading ? (
                <span className="w-4 h-4 rounded-full border-2 border-current/30 border-t-current animate-spin" />
              ) : null}
              <span>{mode === "login" ? "Entrar no painel" : "Criar minha conta"}</span>
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-[var(--line)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-[11px] text-[var(--muted)]">
            <span>Senha demo: <strong className="font-mono-num text-[var(--ink-2)]">rcs2026</strong> (pastor@ / membro@)</span>
            <Link href="/mural" className="text-[var(--sig-text)] hover:underline">
              Abrir Mural
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
