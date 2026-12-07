// Content of the public landing page (spec 6.8). It follows the project:
// the last task of every phase moves what it shipped to "available"
// (roadmap, "Regra da landing"). Nothing here may be invented: no customers,
// quotes or figures. Prices and limits come from PLANS, never from this file.

export type FeatureStatus = "available" | "soon";

export type LandingFeature = {
  id: string;
  title: string;
  description: string;
  status: FeatureStatus;
  /** Roadmap phase that ships it. */
  phase: number;
};

export const LANDING_FEATURES: LandingFeature[] = [
  {
    id: "cadastro",
    title: "Cadastro sem ajuda",
    description:
      "Crie a conta, informe o nome do negócio e o fuso horário. Leva poucos minutos.",
    status: "available",
    phase: 1,
  },
  {
    id: "horarios-servicos",
    title: "Horários e serviços",
    description:
      "Dias de funcionamento com intervalos, e serviços com duração, preço e modalidade.",
    status: "available",
    phase: 1,
  },
  {
    id: "whatsapp",
    title: "Conexão com o WhatsApp",
    description:
      "Pelo cadastro oficial da Meta, mantendo o app WhatsApp Business no seu celular.",
    status: "soon",
    phase: 2,
  },
  {
    id: "conversas",
    title: "Conversas no painel",
    description:
      "O histórico de cada cliente, com resposta pelo painel dentro da janela de 24 horas.",
    status: "soon",
    phase: 2,
  },
  {
    id: "menu",
    title: "Menu de atendimento",
    description:
      "Agendar, remarcar, falar com atendente e respostas fixas, como endereço e preços.",
    status: "soon",
    phase: 3,
  },
  {
    id: "agenda",
    title: "Agenda pelo WhatsApp",
    description:
      "O cliente escolhe serviço, dia e horário livre. Horário ocupado não é oferecido.",
    status: "soon",
    phase: 4,
  },
  {
    id: "lembretes",
    title: "Confirmações e lembretes",
    description:
      "Mensagem ao agendar, lembrete antes do horário e resumo do dia para você.",
    status: "soon",
    phase: 5,
  },
  {
    id: "google",
    title: "Google Agenda e Planilhas",
    description:
      "Opcional: os horários aparecem na sua agenda, com link do Meet quando é online.",
    status: "soon",
    phase: 6,
  },
];

export type LandingStep = { title: string; description: string };

export const LANDING_STEPS: LandingStep[] = [
  {
    title: "Cadastre o negócio",
    description: "Nome, fuso horário, dias de funcionamento e serviços.",
  },
  {
    title: "Conecte o WhatsApp",
    description: "Use o número que você já tem, pelo cadastro oficial da Meta.",
  },
  {
    title: "O Ruby atende",
    description:
      "Responde com o menu, marca o horário livre e avisa você no painel.",
  },
];

export type LandingSegment = {
  id: string;
  label: string;
  business: string;
  services: string[];
  /** Free slots offered in the sample conversation. */
  slots: [string, string, string];
};

// Sample businesses for the conversation preview. Names are made up for the
// mock; they are not customers.
export const LANDING_SEGMENTS: LandingSegment[] = [
  {
    id: "barbearia",
    label: "Barbearia",
    business: "Barbearia do Zé",
    services: ["Corte", "Barba", "Corte e barba"],
    slots: ["09:00", "10:30", "14:00"],
  },
  {
    id: "clinica",
    label: "Clínica",
    business: "Clínica Bem Viver",
    services: ["Consulta", "Retorno", "Avaliação online"],
    slots: ["08:30", "11:00", "15:30"],
  },
  {
    id: "estetica",
    label: "Estética",
    business: "Estúdio Lírio",
    services: ["Limpeza de pele", "Design de sobrancelha", "Massagem"],
    slots: ["10:00", "13:30", "17:00"],
  },
  {
    id: "cafeteria",
    label: "Cafeteria",
    business: "Café da Praça",
    services: ["Encomenda de bolo", "Reserva de mesa", "Café para eventos"],
    slots: ["09:30", "12:00", "16:00"],
  },
  {
    id: "consultorio",
    label: "Consultório",
    business: "Consultório Dra. Marina",
    services: ["Sessão de terapia", "Primeira conversa", "Sessão online"],
    slots: ["08:00", "14:00", "18:30"],
  },
];

export type LandingQuestion = { question: string; answer: string };

export const LANDING_FAQ: LandingQuestion[] = [
  {
    question: "O Ruby usa a API oficial do WhatsApp?",
    answer:
      "Sim. O Ruby usa a API oficial da Meta (Cloud API). Não usamos conexão por QR code, que arrisca o bloqueio do número.",
  },
  {
    question: "Posso continuar usando o WhatsApp Business no celular?",
    answer:
      "Sim. Com a coexistência, o mesmo número fica no app do celular e no Ruby. Você pode responder por qualquer um dos dois.",
  },
  {
    question: "Quem paga as mensagens cobradas pela Meta?",
    answer:
      "A Meta cobra alguns tipos de mensagem, como lembretes, direto na forma de pagamento da sua conta do WhatsApp Business. O Ruby não revende mensagens.",
  },
  {
    question: "O que conta como um atendimento?",
    answer:
      "Uma conversa com um cliente dentro de 24 horas, com qualquer número de mensagens. A contagem recomeça a cada mês.",
  },
  {
    question: "Preciso ter Google Agenda?",
    answer:
      "Não. O Ruby tem agenda própria. A conexão com o Google Agenda e o Planilhas será opcional.",
  },
  {
    question: "Os dados dos meus clientes ficam com quem?",
    answer:
      "Com você. Os dados de cada negócio ficam separados dos demais e não são usados para nenhum outro fim.",
  },
];
