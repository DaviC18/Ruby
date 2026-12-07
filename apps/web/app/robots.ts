import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// The painel is private: search engines only see the landing and the login pages.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/entrar", "/cadastro"],
      disallow: [
        "/inicio",
        "/configuracoes",
        "/onboarding",
        "/conversas",
        "/integracoes",
      ],
    },
    sitemap: new URL("/sitemap.xml", SITE_URL).toString(),
  };
}
