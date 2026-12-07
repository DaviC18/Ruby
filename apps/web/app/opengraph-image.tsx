import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { SITE_TITLE } from "@/lib/site";

// Share image for links to the landing, generated at build time.
export const alt = SITE_TITLE;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// sRGB stand-ins for the DESIGN.md tokens (the renderer does not read oklch).
const GROUND = "#0c0908";
const INK = "#f1eceb";
const MUTED = "#b3a9a7";
const RUBY = "#c0263f";

// Cached so the image is prerendered at build time (Cache Components treats
// uncached file reads as request-time work).
async function loadMark() {
  "use cache";
  const mark = await readFile(join(process.cwd(), "public/ruby-mark.png"));
  return `data:image/png;base64,${mark.toString("base64")}`;
}

export default async function Image() {
  const markSrc = await loadMark();

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 80,
        background: GROUND,
        color: INK,
        borderTop: `12px solid ${RUBY}`,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        {/* biome-ignore lint/performance/noImgElement: ImageResponse renders plain <img>. */}
        <img src={markSrc} width={42} height={72} alt="" />
        <span style={{ fontSize: 44, fontWeight: 600 }}>Ruby</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <span style={{ fontSize: 68, fontWeight: 600, lineHeight: 1.1 }}>
          Atendimento e agendamento pelo WhatsApp
        </span>
        <span style={{ fontSize: 32, color: MUTED }}>
          Para negócios locais e clínicas. API oficial da Meta.
        </span>
      </div>
    </div>,
    size,
  );
}
