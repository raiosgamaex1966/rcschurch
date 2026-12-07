"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Home,
  Network,
  Sparkles,
  Wallet,
  FileText,
  Package,
  MessageCircle,
  CalendarDays,
  Settings,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Plus,
  QrCode,
  UserPlus,
  ClipboardCheck,
  ShieldCheck,
  ChevronRight,
  Megaphone,
  Heart,
  UserCheck,
  Smartphone,
  Building2,
  AlertTriangle,
  Lock,
} from "lucide-react";
import { RcsLogo } from "./RcsLogo";
import { ToastProvider, useToast } from "./ui/GlassPrimitives";

export interface AuthUser {
  id: number;
  churchId?: number | null;
  churchStatus?: string | null;
  churchName?: string | null;
  churchSuspendedReason?: string | null;
  name: string;
  email: string;
  role: string;
  roleLabel: string;
  avatarInitials: string;
  memberId?: number | null;
  cellGroupId?: number | null;
  isDemo: boolean;
}

interface AuthContextValue {
  user: AuthUser | null;
  refreshUser: () => Promise<void>;
  ensureDemoSession: () => Promise<boolean>;
  switchDemoRole: (role: "admin" | "lider" | "tesoureiro" | "secretaria" | "membro") => Promise<boolean>;
  theme: "dark" | "light";
  toggleTheme: () => void;
  density: "comfy" | "compact";
  setDensity: (d: "comfy" | "compact") => void;
  frost: number;
  setFrost: (f: number) => void;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  refreshUser: async () => {},
  ensureDemoSession: async () => false,
  switchDemoRole: async () => false,
  theme: "dark",
  toggleTheme: () => {},
  density: "comfy",
  setDensity: () => {},
  frost: 0.52,
  setFrost: () => {},
});

export function useAppShell() {
  return useContext(AuthContext);
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

const STAFF_NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: "Principal",
    items: [
      { href: "/", label: "Visão Geral", icon: LayoutDashboard },
      { href: "/mural", label: "App do Membro", icon: Smartphone, badge: "Mural" },
      { href: "/agenda", label: "Agenda & Cultos", icon: CalendarDays },
    ],
  },
  {
    title: "Comunidade",
    items: [
      { href: "/membros", label: "Membros", icon: Users },
      { href: "/familias", label: "Famílias", icon: Home },
      { href: "/celulas", label: "Células", icon: Network },
      { href: "/ministerios", label: "Ministérios", icon: Sparkles },
    ],
  },
  {
    title: "Administração",
    items: [
      { href: "/financeiro", label: "Financeiro & PIX", icon: Wallet },
      { href: "/secretaria", label: "Secretaria", icon: FileText },
      { href: "/patrimonio", label: "Patrimônio", icon: Package },
    ],
  },
  {
    title: "Automação & IA",
    items: [
      { href: "/whatsapp", label: "WhatsApp IA", icon: MessageCircle, badge: "IA" },
      { href: "/configuracoes", label: "Configurações", icon: Settings },
    ],
  },
];

const MEMBER_NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: "Minha Igreja",
    items: [
      { href: "/mural", label: "Mural & Célula", icon: Megaphone, badge: "Novo" },
      { href: "/agenda", label: "Agenda & Cultos", icon: CalendarDays },
    ],
  },
  {
    title: "Minha Participação",
    items: [
      { href: "/mural?aba=escalas", label: "Minhas Escalas", icon: UserCheck },
      { href: "/mural?aba=pix", label: "Dízimos & PIX", icon: QrCode },
      { href: "/mural?aba=oracao", label: "Pedidos de Oração", icon: Heart },
    ],
  },
];

const SAAS_NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: "Administração SaaS",
    items: [
      { href: "/saas", label: "Igrejas & Assinaturas", icon: Building2, badge: "SaaS" },
    ],
  },
];

const MEMBER_ALLOWED_PATHS = new Set(["/mural", "/agenda"]);

const STAFF_MOBILE_TABS: NavItem[] = [
  { href: "/", label: "Início", icon: LayoutDashboard },
  { href: "/mural", label: "Mural", icon: Megaphone },
  { href: "/celulas", label: "Células", icon: Network },
  { href: "/financeiro", label: "Financeiro", icon: Wallet },
  { href: "/whatsapp", label: "WhatsApp", icon: MessageCircle },
];

const MEMBER_MOBILE_TABS: NavItem[] = [
  { href: "/mural", label: "Mural", icon: Megaphone },
  { href: "/agenda", label: "Agenda", icon: CalendarDays },
  { href: "/mural?aba=escalas", label: "Escalas", icon: UserCheck },
  { href: "/mural?aba=pix", label: "PIX", icon: QrCode },
  { href: "/mural?aba=oracao", label: "Oração", icon: Heart },
];

function AppShellInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();

  const [user, setUser] = useState<AuthUser | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [density, setDensityState] = useState<"comfy" | "compact">("comfy");
  const [frost, setFrostState] = useState<number>(0.52);

  useEffect(() => {
    try {
      const savedTheme = (localStorage.getItem("rcs-theme") as "dark" | "light") || "dark";
      const savedDensity =
        (localStorage.getItem("rcs-density") as "comfy" | "compact") || "comfy";
      const savedFrost = Number(localStorage.getItem("rcs-frost") || "0.52");
      setTheme(savedTheme);
      setDensityState(savedDensity);
      if (Number.isFinite(savedFrost) && savedFrost >= 0.1 && savedFrost <= 1) {
        setFrostState(savedFrost);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const applyTheme = (next: "dark" | "light") => {
    setTheme(next);
    const root = document.documentElement;
    root.setAttribute("data-theme", next);
    if (next === "dark") root.classList.add("dark");
    else root.classList.remove("dark");
    try {
      localStorage.setItem("rcs-theme", next);
    } catch {}
  };

  const toggleTheme = () => applyTheme(theme === "dark" ? "light" : "dark");

  const setDensity = (d: "comfy" | "compact") => {
    setDensityState(d);
    document.documentElement.setAttribute("data-density", d);
    try {
      localStorage.setItem("rcs-density", d);
    } catch {}
  };

  const setFrost = (f: number) => {
    setFrostState(f);
    document.documentElement.style.setProperty("--frost", String(f));
    try {
      localStorage.setItem("rcs-frost", String(f));
    } catch {}
  };

  const switchDemoRole = useCallback(
    async (
      role: "admin" | "lider" | "tesoureiro" | "secretaria" | "membro"
    ): Promise<boolean> => {
      try {
        const res = await fetch("/api/auth/demo", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role }),
        });
        if (res.ok) {
          const data = (await res.json()) as { user: AuthUser };
          setUser(data.user);
          return true;
        }
      } catch {}
      return false;
    },
    []
  );

  const ensureDemoSession = useCallback(async (): Promise<boolean> => {
    return false;
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { user: AuthUser | null; loggedOut?: boolean };
      if (data.user) {
        setUser(data.user);
      } else {
        setUser(null);
        router.replace("/login");
      }
    } catch {}
  }, [router]);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  // Keyboard shortcut Cmd/Ctrl + K for quick jump
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
      if (e.key === "Escape") {
        setSearchOpen(false);
        setQuickOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    toast("Sessão encerrada.", "info");
    router.push("/login");
  };

  const isMember = user?.role === "membro";
  const isSuperAdmin = user?.role === "superadmin";

  // Redirect members away from restricted administrative pages, and superadmin to /saas
  useEffect(() => {
    if (isSuperAdmin && pathname !== "/saas") {
      router.replace("/saas");
    } else if (isMember && !MEMBER_ALLOWED_PATHS.has(pathname)) {
      router.replace("/mural");
    }
  }, [isSuperAdmin, isMember, pathname, router]);

  const activeNavGroups = isSuperAdmin
    ? SAAS_NAV_GROUPS
    : isMember
    ? MEMBER_NAV_GROUPS
    : STAFF_NAV_GROUPS;
  const activeAllNav = activeNavGroups.flatMap((g) => g.items);
  const activeMobileTabs = isSuperAdmin
    ? SAAS_NAV_GROUPS[0].items
    : isMember
    ? MEMBER_MOBILE_TABS
    : STAFF_MOBILE_TABS;

  const currentNav =
    activeAllNav.find((n) => {
      const base = n.href.split("?")[0];
      return base === "/" ? pathname === "/" : pathname === base;
    }) || activeAllNav[0];

  const filteredJump = activeAllNav.filter((n) =>
    n.label.toLowerCase().includes(searchTerm.trim().toLowerCase())
  );

  const isActive = (href: string) => {
    if (href.includes("?")) return false;
    return href === "/" ? pathname === "/" : pathname.startsWith(href);
  };

  const sidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full min-h-0">
      {/* Brand header */}
      <div className="flex items-center justify-between gap-2 px-4 h-16 shrink-0 border-b border-[var(--line)]">
        <Link
          href={isMember ? "/mural" : "/"}
          onClick={() => isMobile && setMobileOpen(false)}
          className="min-w-0"
        >
          <RcsLogo
            compact={!isMobile && collapsed}
            subtitle={isMember ? "App do Membro" : "Igreja em Células"}
          />
        </Link>
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="w-8 h-8 rounded-full bg-[var(--well)] flex items-center justify-center text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
            aria-label="Fechar menu"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="w-7 h-7 rounded-lg hover:bg-[var(--well)] flex items-center justify-center text-[var(--muted)] hover:text-[var(--ink)] transition-colors cursor-pointer shrink-0"
            title={collapsed ? "Expandir menu" : "Recolher menu"}
            aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

      {/* Nav links */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {activeNavGroups.map((group) => (
          <div key={group.title} className="space-y-0.5">
            {(!collapsed || isMobile) && (
              <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
                {group.title}
              </div>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => isMobile && setMobileOpen(false)}
                  title={collapsed && !isMobile ? item.label : undefined}
                  className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13.5px] font-medium transition-all whitespace-nowrap ${
                    collapsed && !isMobile ? "justify-center px-0" : ""
                  } ${
                    active
                      ? "bg-[var(--sig-soft)] text-[var(--sig-text)] shadow-[inset_0_0_0_1px_rgba(52,195,152,0.28)] font-semibold"
                      : "text-[var(--ink-2)] hover:bg-[var(--well)] hover:text-[var(--ink)]"
                  }`}
                >
                  <Icon
                    className={`w-[18px] h-[18px] shrink-0 ${
                      active ? "text-[var(--sig)]" : "text-[var(--muted)]"
                    }`}
                  />
                  {(!collapsed || isMobile) && (
                    <>
                      <span className="flex-1 truncate">{item.label}</span>
                      {item.badge && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[var(--sig)] text-[#061814] leading-none">
                          {item.badge}
                        </span>
                      )}
                    </>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Bottom user card */}
      <div className="p-2.5 border-t border-[var(--line)] shrink-0">
        {user ? (
          <div
            className={`rounded-2xl bg-[var(--well)] border border-[var(--line)] p-2 flex items-center gap-2.5 ${
              collapsed && !isMobile ? "justify-center" : ""
            }`}
          >
            <div className="w-9 h-9 rounded-xl bg-[var(--sig-soft)] border border-[var(--sig)]/30 flex items-center justify-center text-xs font-bold text-[var(--sig-text)] shrink-0">
              {user.avatarInitials}
            </div>
            {(!collapsed || isMobile) && (
              <div className="min-w-0 flex-1 leading-tight">
                <div className="text-xs font-semibold text-[var(--ink)] truncate">
                  {user.name}
                </div>
                <div className="text-[11px] text-[var(--muted)] truncate">
                  {user.roleLabel}
                </div>
              </div>
            )}
            {(!collapsed || isMobile) && (
              <button
                type="button"
                onClick={handleLogout}
                className="w-7 h-7 rounded-lg hover:bg-[var(--bad-soft)] text-[var(--muted)] hover:text-[var(--bad)] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                title="Sair / Tela de Login"
                aria-label="Sair"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ) : (
          <Link
            href="/login"
            className="rcs-btn-sig w-full py-2 px-3 text-xs flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            {(!collapsed || isMobile) && <span>Entrar / Demo</span>}
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        refreshUser,
        ensureDemoSession,
        switchDemoRole,
        theme,
        toggleTheme,
        density,
        setDensity,
        frost,
        setFrost,
      }}
    >
      <div className="min-h-dvh w-full p-0 lg:p-3.5 xl:p-4 flex justify-center">
        <div className="rcs-glass-sheet w-full max-w-[1580px] min-h-dvh lg:min-h-[calc(100dvh-2rem)] lg:rounded-[28px] flex overflow-hidden">
          {/* Desktop Sidebar */}
          <aside
            className={`hidden lg:flex flex-col shrink-0 border-r border-[var(--line)] transition-[width] duration-200 no-print ${
              collapsed ? "w-[72px]" : "w-[252px]"
            }`}
          >
            {sidebarContent(false)}
          </aside>

          {/* Mobile Drawer */}
          {mobileOpen && (
            <div
              className="fixed inset-0 z-50 lg:hidden bg-black/55 backdrop-blur-xs flex"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) setMobileOpen(false);
              }}
            >
              <aside className="rcs-panel w-[272px] max-w-[85vw] h-full flex flex-col">
                {sidebarContent(true)}
              </aside>
            </div>
          )}

          {/* Main column */}
          <div className="flex-1 min-w-0 flex flex-col">
            {/* Top Bar */}
            <header className="h-16 px-4 sm:px-6 border-b border-[var(--line)] flex items-center justify-between gap-3 shrink-0 no-print">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileOpen(true)}
                  className="lg:hidden w-9 h-9 rounded-xl bg-[var(--well)] border border-[var(--line)] flex items-center justify-center text-[var(--ink)] cursor-pointer shrink-0"
                  aria-label="Abrir menu"
                >
                  <Menu className="w-4 h-4" />
                </button>
                <div className="lg:hidden">
                  <RcsLogo size="sm" subtitle="" />
                </div>
                <div className="hidden lg:flex items-center gap-2 text-sm min-w-0">
                  <span className="text-[var(--muted)] whitespace-nowrap">RCS Church</span>
                  <ChevronRight className="w-3.5 h-3.5 text-[var(--muted)] shrink-0" />
                  <span className="font-semibold text-[var(--ink)] truncate whitespace-nowrap">
                    {currentNav.label}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {/* Quick search trigger */}
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm("");
                    setSearchOpen(true);
                  }}
                  className="hidden sm:inline-flex items-center gap-2 h-9 px-3 rounded-full bg-[var(--well)] border border-[var(--line)] hover:border-[var(--line-2)] text-xs text-[var(--muted)] hover:text-[var(--ink)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Search className="w-3.5 h-3.5 shrink-0" />
                  <span>Ir para módulo...</span>
                  <kbd className="font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-[var(--card-2)] text-[var(--muted)]">
                    ⌘K
                  </kbd>
                </button>

                {/* Quick create dropdown */}
                {isSuperAdmin ? null : isMember ? (
                  <Link
                    href="/mural?aba=pix"
                    className="rcs-btn-sig h-9 px-3.5 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Contribuir PIX</span>
                  </Link>
                ) : (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setQuickOpen((o) => !o)}
                      className="rcs-btn-primary h-9 px-3.5 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Acesso rápido</span>
                    </button>
                    {quickOpen && (
                      <>
                        <div
                          className="fixed inset-0 z-30"
                          onClick={() => setQuickOpen(false)}
                        />
                        <div className="rcs-panel absolute right-0 mt-2 w-60 rounded-2xl p-1.5 z-40 space-y-0.5">
                          <Link
                            href="/mural?publicar=1"
                            onClick={() => setQuickOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[var(--ink)] hover:bg-[var(--well)] whitespace-nowrap"
                          >
                            <Megaphone className="w-3.5 h-3.5 text-[var(--sig)]" />
                            <span>Publicar no Mural da Célula</span>
                          </Link>
                          <Link
                            href="/membros?novo=1"
                            onClick={() => setQuickOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[var(--ink)] hover:bg-[var(--well)] whitespace-nowrap"
                          >
                            <UserPlus className="w-3.5 h-3.5 text-[var(--sig)]" />
                            <span>Novo Membro / Visitante</span>
                          </Link>
                          <Link
                            href="/celulas?relatorio=1"
                            onClick={() => setQuickOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[var(--ink)] hover:bg-[var(--well)] whitespace-nowrap"
                          >
                            <ClipboardCheck className="w-3.5 h-3.5 text-[var(--sig)]" />
                            <span>Enviar Relatório de Célula</span>
                          </Link>
                          <Link
                            href="/financeiro?pix=1"
                            onClick={() => setQuickOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[var(--ink)] hover:bg-[var(--well)] whitespace-nowrap"
                          >
                            <QrCode className="w-3.5 h-3.5 text-[var(--sig)]" />
                            <span>Gerar QR Code PIX</span>
                          </Link>
                          <Link
                            href="/secretaria?novo=1"
                            onClick={() => setQuickOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[var(--ink)] hover:bg-[var(--well)] whitespace-nowrap"
                          >
                            <FileText className="w-3.5 h-3.5 text-[var(--sig)]" />
                            <span>Emitir Certificado / Ata</span>
                          </Link>
                          <Link
                            href="/whatsapp"
                            onClick={() => setQuickOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[var(--ink)] hover:bg-[var(--well)] whitespace-nowrap"
                          >
                            <MessageCircle className="w-3.5 h-3.5 text-[var(--sig)]" />
                            <span>Testar WhatsApp IA (Ester)</span>
                          </Link>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* Theme toggle */}
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="w-9 h-9 rounded-full bg-[var(--well)] border border-[var(--line)] hover:border-[var(--line-2)] flex items-center justify-center text-[var(--ink)] transition-colors cursor-pointer shrink-0"
                  title={theme === "dark" ? "Mudar para tema claro" : "Mudar para tema escuro"}
                  aria-label="Alternar tema"
                >
                  {theme === "dark" ? (
                    <Sun className="w-4 h-4 text-[var(--warn)]" />
                  ) : (
                    <Moon className="w-4 h-4 text-[var(--accent)]" />
                  )}
                </button>
              </div>
            </header>

            {/* Page body */}
            <main className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-7 py-5 pb-24 lg:pb-7 min-w-0">
              {!isSuperAdmin &&
              (user?.churchStatus === "suspenso" || user?.churchStatus === "cancelado") ? (
                <div className="max-w-lg mx-auto my-12 rcs-card p-7 text-center space-y-4 border border-[var(--bad)]/35">
                  <div className="w-12 h-12 rounded-2xl bg-[var(--bad-soft)] text-[var(--bad)] flex items-center justify-center mx-auto">
                    <Lock className="w-6 h-6" />
                  </div>
                  <h2 className="text-xl font-bold text-[var(--ink)]">
                    Acesso Suspenso
                  </h2>
                  <p className="text-sm text-[var(--muted)] leading-relaxed">
                    {user.churchSuspendedReason ||
                      "O acesso desta igreja foi suspenso ou cancelado por pendência financeira. Entre em contato com a administração do sistema para regularizar."}
                  </p>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="rcs-btn-ghost px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sair da conta</span>
                  </button>
                </div>
              ) : (
                <>
                  {!isSuperAdmin &&
                    !isMember &&
                    user?.churchStatus === "inadimplente" && (
                      <div className="mb-4 rounded-2xl px-4 py-3 bg-[var(--warn-soft)] border border-[var(--warn)]/35 text-xs text-[var(--warn)] flex items-center gap-2.5">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>
                          <strong>Pendência financeira:</strong> há uma fatura em atraso para{" "}
                          {user.churchName || "sua igreja"}. Regularize para evitar a suspensão do acesso.
                        </span>
                      </div>
                    )}
                  {children}
                </>
              )}
            </main>
          </div>
        </div>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 rcs-glass-bar border-t border-[var(--line)] h-16 px-2 flex items-center justify-around no-print">
        {activeMobileTabs.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-0.5 px-2.5 py-1.5 rounded-xl text-[10px] font-semibold whitespace-nowrap ${
                active ? "text-[var(--sig-text)] bg-[var(--sig-soft)]" : "text-[var(--muted)]"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Command Palette Search Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-black/55 backdrop-blur-xs"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSearchOpen(false);
          }}
        >
          <div className="rcs-panel w-full max-w-md rounded-2xl overflow-hidden">
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--line)]">
              <Search className="w-4 h-4 text-[var(--muted)]" />
              <input
                autoFocus
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar módulo da RCS Church..."
                className="flex-1 bg-transparent text-sm text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="text-[11px] text-[var(--muted)] px-1.5 py-0.5 rounded bg-[var(--well)] cursor-pointer"
              >
                ESC
              </button>
            </div>
            <div className="p-2 max-h-72 overflow-y-auto space-y-0.5">
              {filteredJump.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      router.push(item.href);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-[var(--ink)] hover:bg-[var(--well)] transition-colors text-left cursor-pointer"
                  >
                    <Icon className="w-4 h-4 text-[var(--sig)]" />
                    <span className="flex-1 font-medium">{item.label}</span>
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--muted)]" />
                  </button>
                );
              })}
              {filteredJump.length === 0 && (
                <div className="p-6 text-center text-xs text-[var(--muted)]">
                  Nenhum módulo encontrado.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AuthContext.Provider>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <AppShellInner>{children}</AppShellInner>
    </ToastProvider>
  );
}
