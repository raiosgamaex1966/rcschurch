"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Globe,
  Heart,
  MapPin,
  Megaphone,
  MessageSquare,
  Network,
  Pin,
  Plus,
  QrCode,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import {
  Badge,
  EmptyState,
  Field,
  GlassLoader,
  Modal,
  PageHeader,
  useToast,
  type BadgeTone,
} from "@/components/ui/GlassPrimitives";
import {
  DISCIPLESHIP_LABELS,
  MEMBER_ROLE_LABELS,
  POST_CATEGORY_LABELS,
  formatBRL,
  formatDateBR,
  formatShortDateBR,
  parseCurrencyToCents,
  todayISO,
} from "@/lib/format";
import { useAppShell } from "@/components/AppShell";

interface CommentRow {
  id: number;
  postId: number;
  authorName: string;
  authorRole: string;
  body: string;
  createdAt: string;
}

interface PostRow {
  id: number;
  cellGroupId: number | null;
  cellName: string;
  cellNetwork: string;
  visibility: string;
  category: string;
  title: string;
  content: string;
  bibleReference: string | null;
  meetingDate: string | null;
  meetingTime: string | null;
  pinned: boolean;
  authorUserId: number | null;
  authorName: string;
  authorRole: string;
  amenCount: number;
  rsvpCount: number;
  createdAt: string;
  comments: CommentRow[];
  userAmened: boolean;
  userRsvped: boolean;
}

interface PortalData {
  church: {
    name: string;
    slogan: string;
    pastorName: string;
    address: string;
    whatsapp: string;
    pixKey: string;
    pixKeyType: string;
    pixBeneficiary: string;
  };
  myProfile: {
    id: number;
    code: string;
    fullName: string;
    status: string;
    role: string;
    baptismDate: string | null;
    discipleshipTrack: string;
    joinedAt: string | null;
  } | null;
  myCell: {
    id: number;
    name: string;
    network: string;
    leaderName: string;
    coLeaderName: string | null;
    hostName: string | null;
    dayOfWeek: string;
    meetingTime: string;
    address: string;
    neighborhood: string;
    status: string;
  } | null;
  cellMembers: Array<{
    id: number;
    fullName: string;
    role: string;
    status: string;
  }>;
  mySchedules: Array<{
    id: number;
    ministryName: string;
    ministryColor: string;
    eventTitle: string;
    eventDate: string;
    eventTime: string;
    volunteerName: string;
    roleName: string;
    status: string;
  }>;
  upcomingEvents: Array<{
    id: number;
    title: string;
    category: string;
    startDate: string;
    startTime: string;
    location: string;
    confirmedCount: number;
    expectedAttendance: number;
  }>;
  myPrayers: Array<{
    id: number;
    protocol: string;
    title: string;
    recipientName: string;
    issueDate: string;
    status: string;
    content: string;
  }>;
  allCells: Array<{
    id: number;
    name: string;
    network: string;
    neighborhood: string;
    dayOfWeek: string;
    meetingTime: string;
  }>;
}

const CAT_TONE: Record<string, BadgeTone> = {
  licao: "info",
  aviso: "warn",
  encontro: "sig",
  devocional: "good",
  oracao: "bad",
  testemunho: "good",
};

const TRACK_STEPS = [
  "consolidacao",
  "encontro",
  "batismo",
  "escola_lideres",
  "concluido",
];

function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
}

function MuralContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, switchDemoRole, ensureDemoSession } = useAppShell();
  const { toast } = useToast();

  const initialTab =
    (searchParams.get("aba") as "feed" | "escalas" | "pix" | "oracao") || "feed";
  const [tab, setTab] = useState<"feed" | "escalas" | "pix" | "oracao">(initialTab);
  const [catFilter, setCatFilter] = useState("todas");
  const [cellFilter, setCellFilter] = useState("todas");

  const [portal, setPortal] = useState<PortalData | null>(null);
  const [posts, setPosts] = useState<PostRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [switchingRole, setSwitchingRole] = useState(false);

  const [expandedComments, setExpandedComments] = useState<Record<number, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<number, string>>({});
  const [busyPostId, setBusyPostId] = useState<number | null>(null);

  // Composer modal
  const [composeOpen, setComposeOpen] = useState(false);
  const [savingPost, setSavingPost] = useState(false);
  const [postForm, setPostForm] = useState({
    visibility: "celula" as "celula" | "igreja",
    cellGroupId: "",
    category: "aviso",
    title: "",
    content: "",
    bibleReference: "",
    meetingDate: "",
    meetingTime: "20:00",
    pinned: false,
  });

  // Member PIX generator state
  const [pixAmount, setPixAmount] = useState("100,00");
  const [pixCategory, setPixCategory] = useState("dizimo");
  const [pixResult, setPixResult] = useState<{
    qrDataUrl: string;
    payload: string;
    txid?: string;
    amountLabel: string;
  } | null>(null);
  const [pixLoading, setPixLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  // Member prayer request state
  const [prayerTitle, setPrayerTitle] = useState("");
  const [prayerContent, setPrayerContent] = useState("");
  const [savingPrayer, setSavingPrayer] = useState(false);

  const isMember = user?.role === "membro";
  const canPostChurchWide =
    user?.role === "admin" || user?.role === "pastor" || user?.role === "secretaria";

  useEffect(() => {
    const aba = searchParams.get("aba");
    if (aba === "feed" || aba === "escalas" || aba === "pix" || aba === "oracao") {
      setTab(aba);
    }
    if (searchParams.get("publicar") === "1") {
      setComposeOpen(true);
    }
  }, [searchParams]);

  const load = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (!isMember && cellFilter !== "todas") qs.set("cellId", cellFilter);
      if (catFilter !== "todas") qs.set("category", catFilter);

      const portalQs =
        !isMember && cellFilter !== "todas" && cellFilter !== "igreja"
          ? `?cellId=${cellFilter}`
          : "";

      const [portalRes, postsRes] = await Promise.all([
        fetch(`/api/portal${portalQs}`, { cache: "no-store" }),
        fetch(`/api/cell-posts?${qs.toString()}`, { cache: "no-store" }),
      ]);

      if (portalRes.ok) {
        const pData = (await portalRes.json()) as PortalData;
        setPortal(pData);
        setPostForm((prev) => ({
          ...prev,
          cellGroupId:
            prev.cellGroupId ||
            (user?.cellGroupId ? String(user.cellGroupId) : "") ||
            (pData.myCell?.id ? String(pData.myCell.id) : ""),
        }));
      }
      if (postsRes.ok) {
        const data = await postsRes.json();
        setPosts(data.posts || []);
      }
    } finally {
      setLoading(false);
    }
  }, [cellFilter, catFilter, isMember, user?.cellGroupId]);

  useEffect(() => {
    void load();
  }, [load, user?.id, user?.role]);

  const openComposer = () => {
    setPostForm({
      visibility: "celula",
      cellGroupId:
        (user?.cellGroupId ? String(user.cellGroupId) : "") ||
        (portal?.myCell?.id ? String(portal.myCell.id) : ""),
      category: isMember ? "testemunho" : "aviso",
      title: "",
      content: "",
      bibleReference: "",
      meetingDate: todayISO(),
      meetingTime: portal?.myCell?.meetingTime || "20:00",
      pinned: false,
    });
    setComposeOpen(true);
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPost(true);
    try {
      if (!user) await ensureDemoSession();
      const res = await fetch("/api/cell-posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          visibility: isMember ? "celula" : postForm.visibility,
          cellGroupId:
            !isMember && postForm.visibility === "igreja"
              ? null
              : postForm.cellGroupId
              ? Number(postForm.cellGroupId)
              : null,
          category: postForm.category,
          title: postForm.title,
          content: postForm.content,
          bibleReference: postForm.bibleReference || undefined,
          meetingDate: postForm.category === "encontro" ? postForm.meetingDate : undefined,
          meetingTime: postForm.category === "encontro" ? postForm.meetingTime : undefined,
          pinned: !isMember && postForm.pinned,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Não foi possível publicar.", "bad");
        return;
      }
      toast(
        isMember
          ? "Compartilhado com sua célula!"
          : "Publicação enviada! Os membros já podem visualizar no app.",
        "good"
      );
      setComposeOpen(false);
      await load();
    } finally {
      setSavingPost(false);
    }
  };

  const handleToggleReaction = async (postId: number, kind: "amen" | "rsvp") => {
    setBusyPostId(postId);
    try {
      if (!user) await ensureDemoSession();
      const res = await fetch(`/api/cell-posts/${postId}/interact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_reaction", kind }),
      });
      if (res.ok) {
        const data = await res.json();
        setPosts((prev) =>
          prev.map((p) =>
            p.id === postId
              ? {
                  ...p,
                  amenCount: data.post.amenCount,
                  rsvpCount: data.post.rsvpCount,
                  userAmened: kind === "amen" ? data.active : p.userAmened,
                  userRsvped: kind === "rsvp" ? data.active : p.userRsvped,
                }
              : p
          )
        );
        if (kind === "rsvp") {
          toast(
            data.active ? "Presença confirmada na célula! 🙌" : "Confirmação removida.",
            data.active ? "good" : "info"
          );
        }
      }
    } finally {
      setBusyPostId(null);
    }
  };

  const handleAddComment = async (postId: number) => {
    const body = (commentDrafts[postId] || "").trim();
    if (!body) return;
    setBusyPostId(postId);
    try {
      if (!user) await ensureDemoSession();
      const res = await fetch(`/api/cell-posts/${postId}/interact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "comment", body }),
      });
      if (res.ok) {
        const data = await res.json();
        setPosts((prev) =>
          prev.map((p) =>
            p.id === postId ? { ...p, comments: [...p.comments, data.comment] } : p
          )
        );
        setCommentDrafts((prev) => ({ ...prev, [postId]: "" }));
        setExpandedComments((prev) => ({ ...prev, [postId]: true }));
        toast("Comentário publicado!", "good");
      }
    } finally {
      setBusyPostId(null);
    }
  };

  const handleTogglePin = async (post: PostRow) => {
    const res = await fetch(`/api/cell-posts/${post.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pinned: !post.pinned }),
    });
    if (res.ok) {
      toast(post.pinned ? "Publicação desafixada." : "Fixada no topo do mural!", "info");
      await load();
    }
  };

  const handleDeletePost = async (post: PostRow) => {
    if (!window.confirm(`Excluir publicação "${post.title}"?`)) return;
    const res = await fetch(`/api/cell-posts/${post.id}`, { method: "DELETE" });
    if (res.ok) {
      toast("Publicação removida.", "info");
      await load();
    }
  };

  const handleScheduleStatus = async (
    id: number,
    status: "confirmado" | "substituicao"
  ) => {
    if (!user) await ensureDemoSession();
    const res = await fetch(`/api/schedules/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      toast(
        status === "confirmado"
          ? "Escala confirmada! Obrigado por servir."
          : "Solicitação de troca enviada ao líder.",
        status === "confirmado" ? "good" : "info"
      );
      await load();
    }
  };

  const handleGeneratePix = async (e: React.FormEvent) => {
    e.preventDefault();
    setPixLoading(true);
    try {
      const amountCents = parseCurrencyToCents(pixAmount);
      const res = await fetch("/api/pix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountCents,
          category: pixCategory,
          memberName: user?.name || "Membro RCS",
          description: `${pixCategory.toUpperCase()} · ${user?.name || "RCS CHURCH"}`,
          saveAsPending: false,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setPixResult({
          qrDataUrl: data.qrDataUrl,
          payload: data.payload,
          txid: data.txid,
          amountLabel: amountCents > 0 ? formatBRL(amountCents) : "Valor livre",
        });
        toast("QR Code PIX pronto para contribuir!", "good");
      }
    } finally {
      setPixLoading(false);
    }
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast(`${label} copiado!`, "good");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast("Selecione e copie o código acima.", "info");
    }
  };

  const handleSendPrayer = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrayer(true);
    try {
      if (!user) await ensureDemoSession();
      const res = await fetch("/api/portal/prayer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: prayerTitle, content: prayerContent }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Erro ao enviar pedido.", "bad");
        return;
      }
      toast(
        `Pedido enviado à Torre de Intercessão (${data.prayer.protocol})! 💚`,
        "good"
      );
      setPrayerTitle("");
      setPrayerContent("");
      await load();
    } finally {
      setSavingPrayer(false);
    }
  };

  const handleQuickSwitch = async (role: "membro" | "lider" | "admin") => {
    setSwitchingRole(true);
    try {
      const ok = await switchDemoRole(role);
      if (ok) {
        toast(
          role === "membro"
            ? "Você agora está vendo o app como Membro (Felipe Rocha · Célula Videira)."
            : role === "lider"
            ? "Alternado para Líder de Célula (Lucas Ferreira · Célula Videira)."
            : "Alternado para Pastor Presidente (Pr. Rafael Costa).",
          "info"
        );
        if (role === "membro") {
          setCellFilter("todas");
        }
        router.refresh();
      }
    } finally {
      setSwitchingRole(false);
    }
  };

  if (loading || !portal) {
    return <GlassLoader label="Abrindo App do Membro & Mural da Célula..." />;
  }

  const currentTrackIndex = portal.myProfile
    ? TRACK_STEPS.indexOf(portal.myProfile.discipleshipTrack)
    : 2;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={
          isMember
            ? `App do Membro · ${portal.myCell?.name || "RCS Church"}`
            : "Comunidade · App do Membro & Mural"
        }
        title={
          isMember
            ? `Olá, ${user?.name.split(" ")[0]}! Bem-vindo à sua célula`
            : "Mural da Célula & App do Membro"
        }
        description={
          isMember
            ? "Acompanhe tudo o que seu líder e os pastores publicam: lições, avisos, próximos encontros, escalas, pedidos de oração e PIX."
            : "Publique lições, avisos e convites. Os membros têm login próprio e veem apenas os avisos da igreja e da sua própria célula."
        }
        actions={
          <>
            {user?.isDemo && (
              <div className="inline-flex p-0.5 rounded-full bg-[var(--well)] border border-[var(--line)] text-[11px]">
                <button
                  type="button"
                  disabled={switchingRole}
                  onClick={() => void handleQuickSwitch("membro")}
                  className={`px-2.5 py-1.5 rounded-full font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    user.role === "membro"
                      ? "bg-[var(--sig)] text-[#061814]"
                      : "text-[var(--muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  Visão Membro
                </button>
                <button
                  type="button"
                  disabled={switchingRole}
                  onClick={() => void handleQuickSwitch("lider")}
                  className={`px-2.5 py-1.5 rounded-full font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    user.role === "lider"
                      ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                      : "text-[var(--muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  Visão Líder
                </button>
                <button
                  type="button"
                  disabled={switchingRole}
                  onClick={() => void handleQuickSwitch("admin")}
                  className={`px-2.5 py-1.5 rounded-full font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    user.role === "admin"
                      ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                      : "text-[var(--muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  Visão Pastor
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={openComposer}
              className="rcs-btn-sig h-9 px-4 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                {isMember ? "Compartilhar Testemunho" : "Nova Publicação"}
              </span>
            </button>
          </>
        }
      />

      {/* Role Privacy & Cell Banner */}
      <div className="rcs-card relative overflow-hidden p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <img
          src="/images/cell-gathering.jpg"
          alt="Comunhão da célula RCS Church"
          className="absolute inset-0 w-full h-full object-cover opacity-20 pointer-events-none"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "linear-gradient(90deg, rgba(8,22,19,0.93) 0%, rgba(8,22,19,0.78) 60%, rgba(8,22,19,0.5) 100%)",
          }}
        />
        <div className="relative z-10 space-y-1.5 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge tone="sig" dot>
              {portal.myCell ? `${portal.myCell.name} · ${portal.myCell.network}` : "RCS Church"}
            </Badge>
            <span className="inline-flex items-center gap-1 text-[11px] text-[#bfe3d6]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#56d7ae]" />
              {isMember
                ? "Acesso seguro de Membro (dados administrativos e financeiros ocultos)"
                : "Privacidade ativa: cada membro vê apenas sua célula + avisos gerais"}
            </span>
          </div>
          {portal.myCell && (
            <div className="text-sm font-semibold text-[#f1f8f5] flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5">
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#56d7ae]" />
                Líder: {portal.myCell.leaderName}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#d4eae2]">
                <Clock className="w-3.5 h-3.5 text-[#56d7ae]" />
                {portal.myCell.dayOfWeek}-feira · {portal.myCell.meetingTime}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#d4eae2]">
                <MapPin className="w-3.5 h-3.5 text-[#56d7ae]" />
                {portal.myCell.address} — {portal.myCell.neighborhood}
              </span>
            </div>
          )}
        </div>
        {!isMember && (
          <div className="relative z-10 shrink-0">
            <select
              value={cellFilter}
              onChange={(e) => setCellFilter(e.target.value)}
              className="h-9 px-3 rounded-full bg-black/45 border border-white/20 text-xs font-medium text-[#f1f8f5] focus:outline-none cursor-pointer"
              aria-label="Filtrar mural por célula"
            >
              <option value="todas" className="bg-[#0e1f1c]">
                Todas as células (Supervisão)
              </option>
              <option value="igreja" className="bg-[#0e1f1c]">
                Somente Avisos Gerais
              </option>
              {portal.allCells.map((c) => (
                <option key={c.id} value={String(c.id)} className="bg-[#0e1f1c]">
                  Simular: {c.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Member App Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {[
          { k: "feed", l: "Mural & Lições", icon: Megaphone, count: posts.length },
          { k: "escalas", l: "Minhas Escalas", icon: UserCheck, count: portal.mySchedules.length },
          { k: "pix", l: "Dízimos & PIX", icon: QrCode },
          { k: "oracao", l: "Pedidos de Oração", icon: Heart, count: portal.myPrayers.length },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.k;
          return (
            <button
              key={item.k}
              type="button"
              onClick={() => setTab(item.k as typeof tab)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                active
                  ? "bg-[var(--accent)] text-[var(--accent-ink)] shadow-sm"
                  : "bg-[var(--well)] border border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.l}</span>
              {typeof item.count === "number" && (
                <span
                  className={`font-mono-num text-[10px] px-1.5 py-0.5 rounded-full leading-none ${
                    active ? "bg-black/15" : "bg-[var(--card-2)]"
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: FEED / MURAL */}
      {tab === "feed" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Feed column */}
          <div className="lg:col-span-8 space-y-4">
            {/* Category filter chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {[
                { k: "todas", l: "Todas" },
                ...Object.entries(POST_CATEGORY_LABELS).map(([k, l]) => ({ k, l })),
              ].map((c) => (
                <button
                  key={c.k}
                  type="button"
                  onClick={() => setCatFilter(c.k)}
                  className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap cursor-pointer ${
                    catFilter === c.k
                      ? "bg-[var(--sig-soft)] text-[var(--sig-text)] font-semibold"
                      : "bg-[var(--well)] text-[var(--muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  {c.l}
                </button>
              ))}
            </div>

            {posts.length === 0 ? (
              <EmptyState
                icon={<Megaphone className="w-5 h-5" />}
                title="Nenhuma publicação neste filtro"
                description="Quando o líder da célula ou os pastores publicarem avisos e lições, eles aparecerão aqui."
                action={
                  <button
                    type="button"
                    onClick={openComposer}
                    className="rcs-btn-sig px-4 py-2 text-xs"
                  >
                    + Criar publicação
                  </button>
                }
              />
            ) : (
              posts.map((post) => {
                const isChurch = post.visibility === "igreja" || post.cellGroupId === null;
                const canDelete = !isMember || post.authorUserId === user?.id;
                const showComments =
                  expandedComments[post.id] ?? post.comments.length > 0;
                const showRsvp =
                  post.category === "encontro" ||
                  (isChurch && post.rsvpCount > 0);

                return (
                  <article
                    key={post.id}
                    className={`rcs-card p-5 space-y-3.5 ${
                      post.pinned ? "ring-1 ring-[var(--sig)]/40" : ""
                    }`}
                  >
                    {/* Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[var(--sig-soft)] text-[var(--sig-text)] font-bold text-xs flex items-center justify-center shrink-0">
                          {getInitials(post.authorName)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-bold text-[var(--ink)]">
                              {post.authorName}
                            </span>
                            {post.pinned && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[var(--sig-text)] uppercase">
                                <Pin className="w-2.5 h-2.5" /> Fixado
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[var(--muted)] flex items-center gap-1.5 flex-wrap">
                            <span>{post.authorRole}</span>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1 text-[var(--ink-2)]">
                              {isChurch ? (
                                <Globe className="w-3 h-3 text-[var(--sig)]" />
                              ) : (
                                <Network className="w-3 h-3 text-[var(--sig)]" />
                              )}
                              {post.cellName}
                            </span>
                            <span>·</span>
                            <span>{formatShortDateBR(post.createdAt)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <Badge tone={CAT_TONE[post.category] || "neutral"}>
                          {POST_CATEGORY_LABELS[post.category] || post.category}
                        </Badge>
                        {!isMember && (
                          <button
                            type="button"
                            onClick={() => void handleTogglePin(post)}
                            className={`w-7 h-7 rounded-lg hover:bg-[var(--well)] inline-flex items-center justify-center cursor-pointer ${
                              post.pinned ? "text-[var(--sig)]" : "text-[var(--muted)]"
                            }`}
                            title={post.pinned ? "Desafixar" : "Fixar no topo"}
                          >
                            <Pin className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => void handleDeletePost(post)}
                            className="w-7 h-7 rounded-lg hover:bg-[var(--bad-soft)] text-[var(--muted)] hover:text-[var(--bad)] inline-flex items-center justify-center cursor-pointer"
                            title="Excluir publicação"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Body */}
                    <div className="space-y-2.5">
                      <h3 className="text-base sm:text-[17px] font-bold text-[var(--ink)] leading-snug">
                        {post.title}
                      </h3>
                      <p className="text-[13.5px] text-[var(--ink-2)] leading-relaxed whitespace-pre-line">
                        {post.content}
                      </p>

                      {(post.bibleReference || post.meetingDate) && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {post.bibleReference && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[var(--info-soft)] text-[var(--info)] text-xs font-semibold">
                              <BookOpen className="w-3.5 h-3.5" />
                              {post.bibleReference}
                            </span>
                          )}
                          {post.meetingDate && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[var(--sig-soft)] text-[var(--sig-text)] text-xs font-semibold font-mono-num">
                              <CalendarDays className="w-3.5 h-3.5" />
                              {formatDateBR(post.meetingDate)}
                              {post.meetingTime ? ` às ${post.meetingTime}` : ""}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Reaction Bar */}
                    <div className="flex items-center flex-wrap gap-2 pt-3 border-t border-[var(--line)]">
                      <button
                        type="button"
                        disabled={busyPostId === post.id}
                        onClick={() => void handleToggleReaction(post.id, "amen")}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                          post.userAmened
                            ? "bg-[var(--sig)] text-[#061814]"
                            : "bg-[var(--well)] text-[var(--ink-2)] hover:bg-[var(--sig-soft)] hover:text-[var(--sig-text)]"
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Amém</span>
                        <span className="font-mono-num">{post.amenCount}</span>
                      </button>

                      {showRsvp && (
                        <button
                          type="button"
                          disabled={busyPostId === post.id}
                          onClick={() => void handleToggleReaction(post.id, "rsvp")}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                            post.userRsvped
                              ? "bg-[var(--good)] text-[#061814]"
                              : "bg-[var(--good-soft)] text-[var(--good)] hover:opacity-90"
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{post.userRsvped ? "Presença confirmada" : "Eu vou!"}</span>
                          <span className="font-mono-num">{post.rsvpCount}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedComments((prev) => ({
                            ...prev,
                            [post.id]: !showComments,
                          }))
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-[var(--well)] text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer ml-auto"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{post.comments.length} comentário(s)</span>
                      </button>
                    </div>

                    {/* Comments Thread */}
                    {showComments && (
                      <div className="space-y-2.5 pt-2">
                        {post.comments.map((c) => (
                          <div
                            key={c.id}
                            className="flex items-start gap-2.5 p-2.5 rounded-2xl bg-[var(--well)] border border-[var(--line)] text-xs"
                          >
                            <div className="w-7 h-7 rounded-lg bg-[var(--card-2)] text-[var(--sig-text)] font-bold text-[10px] flex items-center justify-center shrink-0">
                              {getInitials(c.authorName)}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-[var(--ink)]">
                                  {c.authorName}
                                </span>
                                <span className="text-[10px] text-[var(--muted)]">
                                  {c.authorRole}
                                </span>
                              </div>
                              <p className="text-[var(--ink-2)] mt-0.5 leading-snug">
                                {c.body}
                              </p>
                            </div>
                          </div>
                        ))}

                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void handleAddComment(post.id);
                          }}
                          className="flex items-center gap-2 pt-1"
                        >
                          <input
                            type="text"
                            value={commentDrafts[post.id] || ""}
                            onChange={(e) =>
                              setCommentDrafts((prev) => ({
                                ...prev,
                                [post.id]: e.target.value,
                              }))
                            }
                            placeholder="Escreva um comentário para sua célula..."
                            className="rcs-input flex-1 h-9 px-3 text-xs"
                          />
                          <button
                            type="submit"
                            disabled={
                              busyPostId === post.id ||
                              !(commentDrafts[post.id] || "").trim()
                            }
                            className="rcs-btn-primary h-9 px-3 text-xs inline-flex items-center gap-1 shrink-0"
                          >
                            <Send className="w-3 h-3" />
                            <span>Enviar</span>
                          </button>
                        </form>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>

          {/* Right sidebar: Cell card, discipleship track, upcoming events */}
          <aside className="lg:col-span-4 space-y-4">
            {portal.myCell && (
              <section className="rcs-card p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--sig-text)]">
                      {isMember ? "Minha Célula" : "Célula em destaque"}
                    </div>
                    <h3 className="text-base font-bold text-[var(--ink)]">
                      {portal.myCell.name}
                    </h3>
                  </div>
                  <Badge tone="good" dot>
                    {portal.cellMembers.length} pessoas
                  </Badge>
                </div>

                <div className="text-xs space-y-1.5 text-[var(--ink-2)] p-3 rounded-2xl bg-[var(--well)] border border-[var(--line)]">
                  <div>
                    <span className="text-[var(--muted)]">Líder: </span>
                    <strong>{portal.myCell.leaderName}</strong>
                  </div>
                  {portal.myCell.coLeaderName && (
                    <div>
                      <span className="text-[var(--muted)]">Co-líder: </span>
                      <span>{portal.myCell.coLeaderName}</span>
                    </div>
                  )}
                  {portal.myCell.hostName && (
                    <div>
                      <span className="text-[var(--muted)]">Anfitrião: </span>
                      <span>{portal.myCell.hostName}</span>
                    </div>
                  )}
                  <div>
                    <span className="text-[var(--muted)]">Encontro: </span>
                    <span>
                      {portal.myCell.dayOfWeek}-feira às {portal.myCell.meetingTime}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                    Participantes da célula
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {portal.cellMembers.map((m) => (
                      <span
                        key={m.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--well)] border border-[var(--line)] text-[11px] text-[var(--ink-2)]"
                      >
                        <span className="w-4 h-4 rounded-full bg-[var(--sig-soft)] text-[var(--sig-text)] font-bold text-[9px] flex items-center justify-center">
                          {m.fullName[0]}
                        </span>
                        <span className="font-medium text-[var(--ink)]">
                          {m.fullName.split(" ")[0]}
                        </span>
                        {m.role !== "membro" && (
                          <span className="text-[9.5px] text-[var(--sig-text)] font-semibold">
                            · {MEMBER_ROLE_LABELS[m.role]?.split(" ")[0]}
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* Discipleship Track */}
            <section className="rcs-card p-5 space-y-3">
              <div>
                <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--sig-text)]">
                  Jornada Espiritual
                </div>
                <h3 className="text-sm font-bold text-[var(--ink)]">
                  Trilha de Discipulado
                </h3>
              </div>
              <div className="space-y-2">
                {TRACK_STEPS.map((step, idx) => {
                  const done = idx <= currentTrackIndex;
                  const current = idx === currentTrackIndex;
                  return (
                    <div
                      key={step}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs border ${
                        current
                          ? "bg-[var(--sig-soft)] border-[var(--sig)]/40 text-[var(--ink)] font-semibold"
                          : done
                          ? "bg-[var(--well)] border-[var(--line)] text-[var(--ink-2)]"
                          : "bg-transparent border-[var(--line)] text-[var(--muted)] opacity-70"
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                          done
                            ? "bg-[var(--sig)] text-[#061814]"
                            : "bg-[var(--well)] text-[var(--muted)]"
                        }`}
                      >
                        {done ? <Check className="w-3 h-3" /> : idx + 1}
                      </span>
                      <span className="flex-1">{DISCIPLESHIP_LABELS[step]}</span>
                      {current && <Badge tone="sig">Atual</Badge>}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Mini upcoming church events */}
            <section className="rcs-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[var(--ink)]">
                  Próximos Cultos & Eventos
                </h3>
                <Link
                  href="/agenda"
                  className="text-xs font-semibold text-[var(--sig-text)] hover:underline"
                >
                  Ver todos
                </Link>
              </div>
              <div className="space-y-2">
                {portal.upcomingEvents.slice(0, 3).map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[var(--well)] border border-[var(--line)] text-xs"
                  >
                    <div className="w-10 h-10 rounded-lg bg-[var(--sig-soft)] text-[var(--sig-text)] font-mono-num font-bold flex flex-col items-center justify-center leading-none shrink-0">
                      <span>{ev.startDate.slice(8, 10)}</span>
                      <span className="text-[9px] uppercase mt-0.5">
                        {formatShortDateBR(ev.startDate).split(" ")[1]}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-[var(--ink)] truncate">
                        {ev.title}
                      </div>
                      <div className="text-[11px] text-[var(--muted)] truncate">
                        {ev.startTime} · {ev.location}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </aside>
        </div>
      )}

      {/* TAB 2: MINHAS ESCALAS */}
      {tab === "escalas" && (
        <div className="space-y-3">
          {portal.mySchedules.length === 0 ? (
            <EmptyState
              icon={<UserCheck className="w-5 h-5" />}
              title="Você ainda não está escalado nesta semana"
              description="Quando você servir em um ministério (Louvor, Mídia, RCS Kids, Acolhimento), suas escalas aparecerão aqui para confirmação em 1 clique."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {portal.mySchedules.map((s) => (
                <div key={s.id} className="rcs-card p-5 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--ink)]">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: s.ministryColor }}
                        />
                        {s.ministryName}
                      </span>
                      <Badge
                        tone={
                          s.status === "confirmado"
                            ? "good"
                            : s.status === "pendente"
                            ? "warn"
                            : "bad"
                        }
                        dot
                      >
                        {s.status === "confirmado"
                          ? "Confirmado"
                          : s.status === "pendente"
                          ? "Aguardando"
                          : "Troca solicitada"}
                      </Badge>
                    </div>
                    <h3 className="text-base font-bold text-[var(--ink)]">{s.eventTitle}</h3>
                    <div className="text-xs text-[var(--muted)]">
                      {formatDateBR(s.eventDate)} às {s.eventTime} · Função:{" "}
                      <strong className="text-[var(--ink-2)]">{s.roleName}</strong>
                      {!isMember ? ` · ${s.volunteerName}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-2 border-t border-[var(--line)]">
                    {s.status !== "confirmado" && (
                      <button
                        type="button"
                        onClick={() => void handleScheduleStatus(s.id, "confirmado")}
                        className="rcs-btn-sig px-3.5 py-1.5 text-xs inline-flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Confirmar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleScheduleStatus(s.id, "substituicao")}
                      className="rcs-btn-ghost px-3 py-1.5 text-xs inline-flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Pedir troca
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: DÍZIMOS & PIX (MEMBRO) */}
      {tab === "pix" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 max-w-4xl">
          <form onSubmit={handleGeneratePix} className="rcs-card p-6 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-[var(--ink)]">
                Contribuir via PIX · {portal.church.name}
              </h2>
              <p className="text-xs text-[var(--muted)] mt-0.5">
                &ldquo;Cada um contribua segundo propôs no seu coração&rdquo; (2 Co 9:7)
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[var(--sig-soft)] border border-[var(--sig)]/30 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--sig-text)]">
                  Chave PIX Oficial ({portal.church.pixKeyType.toUpperCase()})
                </div>
                <div className="font-mono-num text-sm font-bold text-[var(--ink)] truncate">
                  {portal.church.pixKey}
                </div>
                <div className="text-[11px] text-[var(--muted)]">
                  {portal.church.pixBeneficiary}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void copyText(portal.church.pixKey, "Chave PIX")}
                className="rcs-btn-ghost px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1 shrink-0"
              >
                <Copy className="w-3.5 h-3.5" />
                Copiar
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {["50,00", "100,00", "250,00", "500,00", ""].map((preset) => (
                <button
                  key={preset || "livre"}
                  type="button"
                  onClick={() => setPixAmount(preset)}
                  className={`px-3 py-1.5 rounded-full text-xs font-mono-num font-semibold cursor-pointer ${
                    pixAmount === preset
                      ? "bg-[var(--sig)] text-[#061814]"
                      : "bg-[var(--well)] text-[var(--ink-2)]"
                  }`}
                >
                  {preset ? `R$ ${preset}` : "Valor livre"}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Valor (R$)">
                <input
                  type="text"
                  value={pixAmount}
                  onChange={(e) => setPixAmount(e.target.value)}
                  placeholder="0,00"
                  className="rcs-input w-full h-10 px-3 text-sm font-mono-num"
                />
              </Field>
              <Field label="Finalidade">
                <select
                  value={pixCategory}
                  onChange={(e) => setPixCategory(e.target.value)}
                  className="rcs-input w-full h-10 px-3 text-sm"
                >
                  <option value="dizimo">Dízimo</option>
                  <option value="oferta">Oferta Geral</option>
                  <option value="oferta_celula">Oferta da Célula</option>
                  <option value="missoes">Missões</option>
                  <option value="primicias">Primícias</option>
                </select>
              </Field>
            </div>

            <button
              type="submit"
              disabled={pixLoading}
              className="rcs-btn-sig w-full h-10 text-xs inline-flex items-center justify-center gap-2"
            >
              <QrCode className="w-4 h-4" />
              <span>{pixLoading ? "Gerando QR Code..." : "Gerar QR Code PIX"}</span>
            </button>
          </form>

          <div className="rcs-card p-6 flex flex-col items-center justify-center text-center gap-4">
            {pixResult ? (
              <>
                <div className="p-4 rounded-3xl bg-[#f6faf8] shadow-md">
                  <img
                    src={pixResult.qrDataUrl}
                    alt="QR Code PIX RCS Church"
                    className="w-52 h-52 rounded-xl"
                  />
                  <div className="font-mono-num text-sm font-bold text-[#0e201c] mt-2">
                    {pixResult.amountLabel}
                  </div>
                </div>
                <div className="w-full p-2.5 rounded-xl bg-[var(--well)] border border-[var(--line)] font-mono-num text-[10.5px] break-all text-[var(--ink-2)] max-h-20 overflow-y-auto text-left">
                  {pixResult.payload}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void copyText(pixResult.payload, "Código PIX Copia e Cola")
                  }
                  className="rcs-btn-primary px-5 py-2 text-xs inline-flex items-center gap-1.5"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? "Copiado!" : "Copiar PIX Copia e Cola"}</span>
                </button>
              </>
            ) : (
              <div className="space-y-2 max-w-xs">
                <div className="w-14 h-14 rounded-2xl bg-[var(--sig-soft)] text-[var(--sig)] flex items-center justify-center mx-auto">
                  <QrCode className="w-7 h-7" />
                </div>
                <h3 className="text-sm font-bold text-[var(--ink)]">
                  Pronto para gerar seu QR Code
                </h3>
                <p className="text-xs text-[var(--muted)]">
                  Escolha o valor e a finalidade ao lado para gerar o código PIX oficial (EMVCo BR Code) da RCS Church.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: PEDIDOS DE ORAÇÃO */}
      {tab === "oracao" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form onSubmit={handleSendPrayer} className="rcs-card p-6 lg:col-span-5 space-y-4">
            <div>
              <h2 className="text-base font-bold text-[var(--ink)]">
                Enviar Pedido de Oração
              </h2>
              <p className="text-xs text-[var(--muted)] mt-0.5">
                Recebido com sigilo pela Torre de Intercessão e pelo {portal.church.pastorName}.
              </p>
            </div>
            <Field label="Assunto / Motivo" required>
              <input
                type="text"
                required
                value={prayerTitle}
                onChange={(e) => setPrayerTitle(e.target.value)}
                placeholder="Ex: Saúde da família, trabalho, paz no lar..."
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
            <Field label="Seu pedido" required>
              <textarea
                rows={4}
                required
                value={prayerContent}
                onChange={(e) => setPrayerContent(e.target.value)}
                placeholder="Compartilhe como podemos orar por você esta semana..."
                className="rcs-input w-full p-3 text-sm"
              />
            </Field>
            <button
              type="submit"
              disabled={savingPrayer}
              className="rcs-btn-sig w-full h-10 text-xs inline-flex items-center justify-center gap-1.5"
            >
              <Heart className="w-3.5 h-3.5" />
              <span>{savingPrayer ? "Enviando..." : "Enviar para Intercessão"}</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            <h3 className="text-sm font-bold text-[var(--ink)]">
              {isMember ? "Meus pedidos enviados" : "Pedidos recentes na Torre de Intercessão"}
            </h3>
            {portal.myPrayers.length === 0 ? (
              <EmptyState
                icon={<Heart className="w-5 h-5" />}
                title="Nenhum pedido enviado ainda"
                description="Use o formulário ao lado sempre que quiser que a equipe pastoral ore com você."
              />
            ) : (
              portal.myPrayers.map((p) => (
                <div key={p.id} className="rcs-card p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-[11px] text-[var(--sig-text)] font-semibold">
                      {p.protocol} · {formatDateBR(p.issueDate)}
                    </span>
                    <Badge tone={p.status === "concluido" ? "good" : "info"} dot>
                      {p.status === "concluido" ? "Orado" : "Em oração"}
                    </Badge>
                  </div>
                  <div className="text-sm font-bold text-[var(--ink)]">{p.title}</div>
                  <p className="text-xs text-[var(--ink-2)] leading-relaxed whitespace-pre-line">
                    {p.content}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Composer Modal */}
      <Modal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        title={
          isMember
            ? "Compartilhar com sua Célula"
            : "Publicar no Mural para os Membros"
        }
        subtitle={
          isMember
            ? "Como membro, você pode compartilhar testemunhos e motivos de oração com os irmãos da sua célula."
            : "Os membros vinculados verão esta publicação imediatamente no App do Membro."
        }
      >
        <form onSubmit={handleCreatePost} className="space-y-3.5">
          {!isMember && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Quem pode ver?">
                <select
                  value={postForm.visibility}
                  onChange={(e) =>
                    setPostForm({
                      ...postForm,
                      visibility: e.target.value as "celula" | "igreja",
                    })
                  }
                  className="rcs-input w-full h-10 px-3 text-sm"
                >
                  <option value="celula">Somente uma Célula</option>
                  {canPostChurchWide && (
                    <option value="igreja">Toda a Igreja (todas as células)</option>
                  )}
                </select>
              </Field>
              {postForm.visibility === "celula" && (
                <Field label="Célula destino" required>
                  <select
                    required
                    value={postForm.cellGroupId}
                    onChange={(e) =>
                      setPostForm({ ...postForm, cellGroupId: e.target.value })
                    }
                    className="rcs-input w-full h-10 px-3 text-sm"
                  >
                    {portal.allCells.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.name} ({c.neighborhood})
                      </option>
                    ))}
                  </select>
                </Field>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Tipo de publicação" required>
              <select
                value={postForm.category}
                onChange={(e) =>
                  setPostForm({ ...postForm, category: e.target.value })
                }
                className="rcs-input w-full h-10 px-3 text-sm"
              >
                {isMember ? (
                  <>
                    <option value="testemunho">Testemunho</option>
                    <option value="oracao">Motivo de Oração</option>
                  </>
                ) : (
                  Object.entries(POST_CATEGORY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))
                )}
              </select>
            </Field>
            <Field label="Referência bíblica (opcional)">
              <input
                type="text"
                value={postForm.bibleReference}
                onChange={(e) =>
                  setPostForm({ ...postForm, bibleReference: e.target.value })
                }
                placeholder="Ex: Salmos 23:1-6"
                className="rcs-input w-full h-10 px-3 text-sm"
              />
            </Field>
          </div>

          {!isMember && postForm.category === "encontro" && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Data do encontro">
                <input
                  type="date"
                  value={postForm.meetingDate}
                  onChange={(e) =>
                    setPostForm({ ...postForm, meetingDate: e.target.value })
                  }
                  className="rcs-input w-full h-10 px-3 text-sm"
                />
              </Field>
              <Field label="Horário">
                <input
                  type="time"
                  value={postForm.meetingTime}
                  onChange={(e) =>
                    setPostForm({ ...postForm, meetingTime: e.target.value })
                  }
                  className="rcs-input w-full h-10 px-3 text-sm"
                />
              </Field>
            </div>
          )}

          <Field label="Título" required>
            <input
              type="text"
              required
              value={postForm.title}
              onChange={(e) => setPostForm({ ...postForm, title: e.target.value })}
              placeholder={
                isMember
                  ? "Ex: Agradecimento pela resposta de oração!"
                  : "Ex: Lição desta semana ou Aviso sobre a reunião"
              }
              className="rcs-input w-full h-10 px-3 text-sm"
            />
          </Field>

          <Field label="Mensagem / Conteúdo" required>
            <textarea
              rows={4}
              required
              value={postForm.content}
              onChange={(e) => setPostForm({ ...postForm, content: e.target.value })}
              placeholder="Escreva a mensagem, perguntas da lição ou detalhes do encontro..."
              className="rcs-input w-full p-3 text-sm"
            />
          </Field>

          {!isMember && (
            <label className="flex items-center gap-2 text-xs text-[var(--ink-2)] cursor-pointer">
              <input
                type="checkbox"
                checked={postForm.pinned}
                onChange={(e) =>
                  setPostForm({ ...postForm, pinned: e.target.checked })
                }
                className="accent-[var(--sig)] w-4 h-4"
              />
              <span>Fixar no topo do mural da célula</span>
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--line)]">
            <button
              type="button"
              onClick={() => setComposeOpen(false)}
              className="rcs-btn-ghost px-4 py-2 text-xs"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingPost}
              className="rcs-btn-sig px-5 py-2 text-xs"
            >
              {savingPost ? "Publicando..." : "Publicar agora"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function MuralPage() {
  return (
    <Suspense fallback={<GlassLoader />}>
      <MuralContent />
    </Suspense>
  );
}
