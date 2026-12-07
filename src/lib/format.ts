export function formatBRL(cents: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format((cents || 0) / 100);
}

export function formatBRLCompact(cents: number): string {
  const val = (cents || 0) / 100;
  if (Math.abs(val) >= 1_000_000) {
    return `R$ ${(val / 1_000_000).toFixed(1).replace(".", ",")}M`;
  }
  if (Math.abs(val) >= 10_000) {
    return `R$ ${(val / 1_000).toFixed(1).replace(".", ",")}k`;
  }
  return formatBRL(cents);
}

export function formatDateBR(isoDate?: string | null): string {
  if (!isoDate) return "—";
  const clean = isoDate.slice(0, 10);
  const parts = clean.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatShortDateBR(isoDate?: string | null): string {
  if (!isoDate) return "—";
  const clean = isoDate.slice(0, 10);
  const parts = clean.split("-");
  if (parts.length !== 3) return isoDate;
  const months = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const m = parseInt(parts[1], 10) - 1;
  return `${parts[2]} ${months[m] ?? parts[1]}`;
}

export function parseCurrencyToCents(input: string | number): number {
  if (typeof input === "number") {
    return Math.round(input * 100);
  }
  const cleaned = input.replace(/[^\d,.-]/g, "").trim();
  if (!cleaned) return 0;
  // If Brazilian format "1.250,50"
  if (cleaned.includes(",")) {
    const normalized = cleaned.replace(/\./g, "").replace(",", ".");
    const num = Number.parseFloat(normalized);
    return Number.isFinite(num) ? Math.round(num * 100) : 0;
  }
  const num = Number.parseFloat(cleaned);
  return Number.isFinite(num) ? Math.round(num * 100) : 0;
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export const MEMBER_STATUS_LABELS: Record<string, string> = {
  ativo: "Ativo",
  visitante: "Visitante",
  novo_convertido: "Novo Convertido",
  afastado: "Afastado",
  transferido: "Transferido",
};

export const MEMBER_ROLE_LABELS: Record<string, string> = {
  membro: "Membro",
  lider_celula: "Líder de Célula",
  co_lider: "Co-líder",
  diacono: "Diácono",
  presbitero: "Presbítero",
  pastor: "Pastor",
  obreiro: "Obreiro",
};

export const DISCIPLESHIP_LABELS: Record<string, string> = {
  nao_iniciado: "Não iniciado",
  consolidacao: "Consolidação",
  encontro: "Encontro com Deus",
  batismo: "Curso de Batismo",
  escola_lideres: "Escola de Líderes",
  concluido: "Trilha Concluída",
};

export const CELL_STATUS_LABELS: Record<string, string> = {
  ativa: "Ativa",
  multiplicando: "Multiplicando",
  em_pausa: "Em pausa",
};

export const TX_CATEGORY_LABELS: Record<string, string> = {
  dizimo: "Dízimo",
  oferta: "Oferta Geral",
  oferta_celula: "Oferta de Célula",
  missoes: "Missões",
  primicias: "Primícias",
  evento: "Eventos & Inscrições",
  aluguel: "Aluguel / Templo",
  energia_agua: "Energia & Água",
  folha: "Sustento Pastoral",
  manutencao: "Manutenção Predial",
  acao_social: "Ação Social",
  equipamentos: "Equipamentos & Som",
  outros: "Outros",
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  pix: "PIX",
  dinheiro: "Dinheiro",
  cartao_credito: "Cartão Crédito",
  cartao_debito: "Cartão Débito",
  transferencia: "Transferência",
  boleto: "Boleto",
};

export const DOC_TYPE_LABELS: Record<string, string> = {
  certificado_batismo: "Certificado de Batismo",
  carta_transferencia: "Carta de Transferência",
  apresentacao_crianca: "Apresentação de Criança",
  ata_reuniao: "Ata de Reunião",
  oficio: "Ofício Pastoral",
  pedido_oracao: "Pedido de Oração",
};

export const ASSET_CATEGORY_LABELS: Record<string, string> = {
  som_video: "Som & Vídeo",
  instrumentos: "Instrumentos",
  mobiliario: "Mobiliário",
  informatica: "Informática",
  climatizacao: "Climatização",
  imovel: "Imóvel",
  veiculo: "Veículo",
};

export const ASSET_CONDITION_LABELS: Record<string, string> = {
  excelente: "Excelente",
  bom: "Bom estado",
  manutencao: "Em manutenção",
  baixado: "Baixado",
};

export const EVENT_CATEGORY_LABELS: Record<string, string> = {
  culto: "Culto",
  conferencia: "Conferência",
  batismo: "Batismo",
  treinamento: "Treinamento",
  encontro: "Encontro",
  reuniao: "Reunião",
  celula_especial: "Célula Especial",
};

export const TRIGGER_LABELS: Record<string, string> = {
  novo_visitante: "Novo Visitante",
  aniversariante: "Aniversariante do Dia",
  relatorio_pendente: "Relatório Pendente",
  lembrete_escala: "Lembrete de Escala",
  ausencia_celula: "Ausência em Célula",
  agradecimento_dizimo: "Agradecimento PIX / Dízimo",
  pedido_oracao: "Pedido de Oração",
};

export const POST_CATEGORY_LABELS: Record<string, string> = {
  licao: "Lição / Estudo",
  aviso: "Aviso da Célula",
  encontro: "Próximo Encontro",
  devocional: "Devocional",
  oracao: "Motivo de Oração",
  testemunho: "Testemunho",
};
