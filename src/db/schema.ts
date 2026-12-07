import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  real,
} from "drizzle-orm/pg-core";

export const churches = pgTable("churches", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  cnpj: text("cnpj"),
  pastorName: text("pastor_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  city: text("city").default("São Paulo"),
  state: text("state").default("SP"),
  plan: text("plan").notNull().default("pro"), // basico | pro | enterprise
  monthlyPriceCents: integer("monthly_price_cents").notNull().default(19900),
  status: text("status").notNull().default("ativo"), // ativo | teste | inadimplente | suspenso | cancelado
  billingDueDate: text("billing_due_date"),
  lastPaymentDate: text("last_payment_date"),
  suspendedReason: text("suspended_reason"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  churchId: integer("church_id").references(() => churches.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("membro"), // superadmin | admin | pastor | lider | tesoureiro | secretaria | membro
  roleLabel: text("role_label").notNull().default("Membro"),
  avatarInitials: text("avatar_initials").notNull().default("RC"),
  phone: text("phone"),
  memberId: integer("member_id"),
  cellGroupId: integer("cell_group_id"),
  isDemo: boolean("is_demo").notNull().default(false),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const churchSettings = pgTable("church_settings", {
  id: serial("id").primaryKey(),
  churchId: integer("church_id").references(() => churches.id, { onDelete: "cascade" }),
  name: text("name").notNull().default("RCS Church"),
  slogan: text("slogan").notNull().default("Uma igreja em células, vivendo o amor e multiplicando discípulos"),
  cnpj: text("cnpj").notNull().default("18.492.731/0001-54"),
  pastorName: text("pastor_name").notNull().default("Pr. Rafael Costa"),
  email: text("email").notNull().default("contato@rcschurch.com.br"),
  phone: text("phone").notNull().default("(11) 3842-9100"),
  whatsapp: text("whatsapp").notNull().default("(11) 99482-1700"),
  address: text("address").notNull().default("Av. das Palmeiras, 1240 — Jardins"),
  city: text("city").notNull().default("São Paulo"),
  state: text("state").notNull().default("SP"),
  pixKey: text("pix_key").notNull().default("18492731000154"),
  pixKeyType: text("pix_key_type").notNull().default("cnpj"), // cnpj | email | telefone | aleatoria
  pixBeneficiary: text("pix_beneficiary").notNull().default("RCS CHURCH SEDE"),
  defaultTheme: text("default_theme").notNull().default("dark"), // dark | light
  frostLevel: real("frost_level").notNull().default(0.55),
  density: text("density").notNull().default("comfy"), // comfy | compact
  cellTerm: text("cell_term").notNull().default("Célula"),
  aiAssistantName: text("ai_assistant_name").notNull().default("Ester · IA Pastoral"),
  aiSystemPrompt: text("ai_system_prompt")
    .notNull()
    .default(
      "Você é Ester, assistente virtual pastoral da RCS Church. Atenda membros e visitantes com acolhimento cristão, informe horários de cultos, ajude a encontrar a célula mais próxima, receba pedidos de oração e envie a chave PIX oficial quando solicitado."
    ),
  aiAutoReply: boolean("ai_auto_reply").notNull().default(true),
  whatsappConnected: boolean("whatsapp_connected").notNull().default(true),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const families = pgTable("families", {
  id: serial("id").primaryKey(),
  churchId: integer("church_id").references(() => churches.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  surname: text("surname").notNull(),
  headName: text("head_name").notNull(),
  address: text("address").notNull(),
  neighborhood: text("neighborhood").notNull(),
  city: text("city").notNull().default("São Paulo"),
  homePhone: text("home_phone"),
  weddingAnniversary: text("wedding_anniversary"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const cellGroups = pgTable("cell_groups", {
  id: serial("id").primaryKey(),
  churchId: integer("church_id").references(() => churches.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  network: text("network").notNull(), // Rede Jovem | Rede Casais | Rede Família | Rede Mulheres | Rede Homens | Rede Teens
  leaderName: text("leader_name").notNull(),
  coLeaderName: text("co_leader_name"),
  hostName: text("host_name"),
  supervisorName: text("supervisor_name"),
  dayOfWeek: text("day_of_week").notNull(), // Segunda | Terça | Quarta | Quinta | Sexta | Sábado
  meetingTime: text("meeting_time").notNull(), // 19:30, 20:00
  address: text("address").notNull(),
  neighborhood: text("neighborhood").notNull(),
  capacity: integer("capacity").notNull().default(18),
  status: text("status").notNull().default("ativa"), // ativa | multiplicando | em_pausa
  foundedAt: text("founded_at"),
  multiplicationGoalDate: text("multiplication_goal_date"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const members = pgTable("members", {
  id: serial("id").primaryKey(),
  churchId: integer("church_id").references(() => churches.id, { onDelete: "cascade" }),
  code: text("code").notNull().unique(),
  fullName: text("full_name").notNull(),
  email: text("email"),
  phone: text("phone").notNull(),
  whatsapp: text("whatsapp"),
  cpf: text("cpf"),
  birthDate: text("birth_date"),
  gender: text("gender").default("M"), // M | F
  maritalStatus: text("marital_status").default("casado"), // solteiro | casado | divorciado | viuvo
  status: text("status").notNull().default("ativo"), // ativo | visitante | novo_convertido | afastado | transferido
  role: text("role").notNull().default("membro"), // membro | lider_celula | co_lider | diacono | presbitero | pastor | obreiro
  baptismDate: text("baptism_date"),
  conversionDate: text("conversion_date"),
  joinedAt: text("joined_at"),
  address: text("address"),
  neighborhood: text("neighborhood"),
  city: text("city").default("São Paulo"),
  familyId: integer("family_id").references(() => families.id, { onDelete: "set null" }),
  familyRole: text("family_role"), // Responsável | Cônjuge | Filho(a) | Pai/Mãe | Outro
  cellGroupId: integer("cell_group_id").references(() => cellGroups.id, { onDelete: "set null" }),
  discipleshipTrack: text("discipleship_track").notNull().default("encontro"), // nao_iniciado | consolidacao | encontro | batismo | escola_lideres | concluido
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const cellReports = pgTable("cell_reports", {
  id: serial("id").primaryKey(),
  churchId: integer("church_id").references(() => churches.id, { onDelete: "cascade" }),
  cellGroupId: integer("cell_group_id")
    .notNull()
    .references(() => cellGroups.id, { onDelete: "cascade" }),
  meetingDate: text("meeting_date").notNull(),
  theme: text("theme").notNull(),
  membersPresent: integer("members_present").notNull().default(0),
  visitorsCount: integer("visitors_count").notNull().default(0),
  childrenCount: integer("children_count").notNull().default(0),
  decisionsCount: integer("decisions_count").notNull().default(0),
  offeringCents: integer("offering_cents").notNull().default(0),
  status: text("status").notNull().default("aprovado"), // aprovado | pendente | revisao
  submittedBy: text("submitted_by").notNull(),
  prayerRequests: text("prayer_requests"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const cellAttendance = pgTable("cell_attendance", {
  id: serial("id").primaryKey(),
  reportId: integer("report_id")
    .notNull()
    .references(() => cellReports.id, { onDelete: "cascade" }),
  memberId: integer("member_id")
    .notNull()
    .references(() => members.id, { onDelete: "cascade" }),
  present: boolean("present").notNull().default(true),
});

export const ministries = pgTable("ministries", {
  id: serial("id").primaryKey(),
  churchId: integer("church_id").references(() => churches.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  category: text("category").notNull(), // Louvor | Infantil | Mídia | Acolhimento | Intercessão | Ação Social | Ensino | Jovens
  leaderName: text("leader_name").notNull(),
  description: text("description").notNull(),
  meetingSchedule: text("meeting_schedule").notNull(),
  volunteersCount: integer("volunteers_count").notNull().default(0),
  color: text("color").notNull().default("#34c398"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const ministrySchedules = pgTable("ministry_schedules", {
  id: serial("id").primaryKey(),
  churchId: integer("church_id").references(() => churches.id, { onDelete: "cascade" }),
  ministryId: integer("ministry_id")
    .notNull()
    .references(() => ministries.id, { onDelete: "cascade" }),
  eventTitle: text("event_title").notNull(),
  eventDate: text("event_date").notNull(),
  eventTime: text("event_time").notNull(),
  volunteerName: text("volunteer_name").notNull(),
  memberId: integer("member_id").references(() => members.id, { onDelete: "set null" }),
  roleName: text("role_name").notNull(),
  status: text("status").notNull().default("confirmado"), // confirmado | pendente | substituicao
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const transactions = pgTable("transactions", {
  id: serial("id").primaryKey(),
  churchId: integer("church_id").references(() => churches.id, { onDelete: "cascade" }),
  code: text("code").notNull().unique(),
  type: text("type").notNull(), // entrada | saida
  category: text("category").notNull(), // dizimo | oferta | oferta_celula | missoes | primicias | evento | aluguel | energia_agua | folha | manutencao | acao_social | equipamentos | outros
  description: text("description").notNull(),
  amountCents: integer("amount_cents").notNull(),
  paymentMethod: text("payment_method").notNull().default("pix"), // pix | dinheiro | cartao_credito | cartao_debito | transferencia | boleto
  status: text("status").notNull().default("confirmado"), // confirmado | pendente | cancelado
  transactionDate: text("transaction_date").notNull(),
  memberId: integer("member_id").references(() => members.id, { onDelete: "set null" }),
  memberName: text("member_name"),
  cellGroupId: integer("cell_group_id").references(() => cellGroups.id, { onDelete: "set null" }),
  costCenter: text("cost_center").notNull().default("Sede Central"),
  pixTxid: text("pix_txid"),
  pixPayload: text("pix_payload"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const secretaryDocuments = pgTable("secretary_documents", {
  id: serial("id").primaryKey(),
  churchId: integer("church_id").references(() => churches.id, { onDelete: "cascade" }),
  protocol: text("protocol").notNull().unique(),
  type: text("type").notNull(), // certificado_batismo | carta_transferencia | apresentacao_crianca | ata_reuniao | oficio | pedido_oracao
  title: text("title").notNull(),
  memberId: integer("member_id").references(() => members.id, { onDelete: "set null" }),
  recipientName: text("recipient_name").notNull(),
  issueDate: text("issue_date").notNull(),
  status: text("status").notNull().default("emitido"), // emitido | assinado | rascunho | em_andamento | concluido
  content: text("content").notNull(),
  signedBy: text("signed_by").notNull().default("Pr. Rafael Costa"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const assets = pgTable("assets", {
  id: serial("id").primaryKey(),
  churchId: integer("church_id").references(() => churches.id, { onDelete: "cascade" }),
  tagCode: text("tag_code").notNull().unique(),
  name: text("name").notNull(),
  category: text("category").notNull(), // som_video | instrumentos | mobiliario | informatica | climatizacao | imovel | veiculo
  location: text("location").notNull(),
  condition: text("condition").notNull().default("bom"), // excelente | bom | manutencao | baixado
  acquisitionDate: text("acquisition_date").notNull(),
  valueCents: integer("value_cents").notNull(),
  responsibleName: text("responsible_name").notNull(),
  serialNumber: text("serial_number"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const events = pgTable("events", {
  id: serial("id").primaryKey(),
  churchId: integer("church_id").references(() => churches.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  category: text("category").notNull(), // culto | conferencia | batismo | treinamento | encontro | reuniao | celula_especial
  startDate: text("start_date").notNull(),
  startTime: text("start_time").notNull(),
  endTime: text("end_time"),
  location: text("location").notNull(),
  expectedAttendance: integer("expected_attendance").notNull().default(120),
  confirmedCount: integer("confirmed_count").notNull().default(0),
  leaderName: text("leader_name").notNull(),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const whatsappAutomations = pgTable("whatsapp_automations", {
  id: serial("id").primaryKey(),
  churchId: integer("church_id").references(() => churches.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  trigger: text("trigger").notNull(), // novo_visitante | aniversariante | relatorio_pendente | lembrete_escala | ausencia_celula | agradecimento_dizimo | pedido_oracao
  aiEnabled: boolean("ai_enabled").notNull().default(true),
  active: boolean("active").notNull().default(true),
  delayMinutes: integer("delay_minutes").notNull().default(15),
  templateText: text("template_text").notNull(),
  sentCount: integer("sent_count").notNull().default(0),
  replyRate: integer("reply_rate").notNull().default(74),
  lastRunAt: text("last_run_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const whatsappMessages = pgTable("whatsapp_messages", {
  id: serial("id").primaryKey(),
  churchId: integer("church_id").references(() => churches.id, { onDelete: "cascade" }),
  contactName: text("contact_name").notNull(),
  contactPhone: text("contact_phone").notNull(),
  memberId: integer("member_id").references(() => members.id, { onDelete: "set null" }),
  direction: text("direction").notNull(), // inbound | outbound
  senderType: text("sender_type").notNull(), // member | ai | staff
  status: text("status").notNull().default("lida"), // enviada | entregue | lida
  intent: text("intent"), // celula | dizimo_pix | oracao | culto | batismo | escala | geral
  body: text("body").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const cellPosts = pgTable("cell_posts", {
  id: serial("id").primaryKey(),
  churchId: integer("church_id").references(() => churches.id, { onDelete: "cascade" }),
  cellGroupId: integer("cell_group_id").references(() => cellGroups.id, {
    onDelete: "cascade",
  }),
  visibility: text("visibility").notNull().default("celula"), // celula | igreja
  category: text("category").notNull().default("aviso"), // licao | aviso | devocional | encontro | oracao | testemunho
  title: text("title").notNull(),
  content: text("content").notNull(),
  bibleReference: text("bible_reference"),
  meetingDate: text("meeting_date"),
  meetingTime: text("meeting_time"),
  pinned: boolean("pinned").notNull().default(false),
  authorUserId: integer("author_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  authorName: text("author_name").notNull(),
  authorRole: text("author_role").notNull().default("Líder de Célula"),
  amenCount: integer("amen_count").notNull().default(0),
  rsvpCount: integer("rsvp_count").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const cellPostComments = pgTable("cell_post_comments", {
  id: serial("id").primaryKey(),
  postId: integer("post_id")
    .notNull()
    .references(() => cellPosts.id, { onDelete: "cascade" }),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  authorName: text("author_name").notNull(),
  authorRole: text("author_role").notNull().default("Membro"),
  body: text("body").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const cellPostReactions = pgTable("cell_post_reactions", {
  id: serial("id").primaryKey(),
  postId: integer("post_id")
    .notNull()
    .references(() => cellPosts.id, { onDelete: "cascade" }),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(), // amen | rsvp
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
