"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Eye,
  EyeOff,
  Lock,
  Mail,
  Moon,
  Sparkles,
  Sun,
  Users,
  Network,
  QrCode,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import { RcsLogo } from "@/components/RcsLogo";

export default function LoginPage() {
  const router = useRouter();
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [showPwd, setShowPwd] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = (localStorage.getItem("rcs-theme") as "dark" | "light") || "dark";
      setTheme(saved);
    } catch {}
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
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as {
        error?: string;
        user?: { role: string };
      };
      if (!res.ok) {
        setError(data.error || "Não foi possível autenticar.");
        setLoading(false);
        return;
      }
      const role = data.user?.role;
      if (role === "superadmin") {
        router.push("/saas");
      } else if (role === "membro") {
        router.push("/mural");
      } else {
        router.push("/");
      }
      router.refresh();
    } catch {
      setError("Erro de conexão com o servidor.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh flex items-center justify-center p-4 sm:p-6 lg:p-8 relative">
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
        <div className="relative min-h-[300px] lg:min-h-[600px] flex flex-col justify-between p-7 sm:p-10 overflow-hidden border-b lg:border-b-0 lg:border-r border-[var(--line)]">
          <div
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(circle at 20% 20%, rgba(52,195,152,0.22), transparent 55%), linear-gradient(160deg, #061814 0%, #09241e 55%, #04100d 100%)",
            }}
          />

          <div className="relative z-10 flex items-center justify-between">
            <div className="inline-flex items-center gap-2.5">
              <RcsLogo size="md" subtitle="Plataforma SaaS · Igrejas" onDark />
            </div>
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#34c398]/20 text-[#6be0a9] border border-[#34c398]/30 whitespace-nowrap">
              Produção · Online
            </span>
          </div>

          <div className="relative z-10 my-8 lg:my-auto space-y-5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-sm border border-white/15 text-[11px] font-medium text-[#d8f5eb]">
              <Sparkles className="w-3.5 h-3.5 text-[#34c398]" />
              <span>Gestão Pastoral & Portal do Membro</span>
            </div>
            <h1 className="text-3xl sm:text-[36px] font-bold tracking-tight text-[#f1f8f5] leading-[1.12]">
              Pastoreie pessoas e multiplique células com clareza.
            </h1>
            <p className="text-sm text-[#c7ddd5] leading-relaxed max-w-md">
              Membros, famílias, relatórios semanais de células, mural da comunidade,
              escalas ministeriais, dízimos e ofertas com PIX, secretaria e patrimônio.
            </p>

            <div className="grid grid-cols-2 gap-2.5 pt-2 max-w-md">
              {[
                { icon: Users, label: "Membros & Famílias" },
                { icon: Network, label: "Células & Mural" },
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
            <span>RCS Church Platform</span>
            <span className="font-mono-num text-[#6be0a9]">LGPD · Criptografado</span>
          </div>
        </div>

        {/* Right Login Form */}
        <div className="p-6 sm:p-10 flex flex-col justify-center">
          <div className="mb-6">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--sig-text)] mb-1.5">
              <ShieldCheck className="w-4 h-4" />
              <span>Acesso Restrito</span>
            </div>
            <h2 className="text-2xl font-bold text-[var(--ink)] tracking-tight">
              Entrar na plataforma
            </h2>
            <p className="text-xs text-[var(--muted)] mt-1 leading-relaxed">
              Use o e-mail e senha fornecidos pelo responsável da sua igreja ou pela administração do sistema.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--ink-2)]">E-mail</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seuemail@igreja.com.br"
                  className="rcs-input w-full h-11 pl-10 pr-3 text-sm"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--ink-2)]">Senha</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPwd ? "text" : "password"}
                  required
                  minLength={4}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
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
              className="rcs-btn-sig w-full h-11 text-sm inline-flex items-center justify-center gap-2 mt-1"
            >
              {loading ? (
                <span className="w-4 h-4 rounded-full border-2 border-[#061814]/30 border-t-[#061814] animate-spin" />
              ) : null}
              <span>Entrar no painel</span>
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-[var(--line)] text-[11px] text-[var(--muted)] leading-relaxed">
            Membros não realizam auto-cadastro. Caso ainda não tenha acesso, solicite ao líder da sua célula ou à secretaria da igreja.
          </div>
        </div>
      </div>
    </div>
  );
}
