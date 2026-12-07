// Public address of the site, for metadata, robots.txt and sitemap.xml.
export const SITE_URL = new URL(
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
);

export const SITE_TITLE = "Ruby: atendimento e agendamento pelo WhatsApp";

export const SITE_DESCRIPTION =
  "O Ruby atende os clientes do seu negócio pelo WhatsApp com um menu, marca horários livres e avisa você no painel. Usa a API oficial da Meta.";
