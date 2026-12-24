import { ImageResponse } from "next/og";

export const alt = "Skills Gallery — Curated AI Skills & Prompts";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px",
          background:
            "radial-gradient(circle at 80% 20%, rgba(59, 70, 242, 0.35), transparent 48%), linear-gradient(135deg, #050A03 0%, #0F172A 55%, #1B2452 100%)",
          color: "#FFFFFF",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "14px",
            fontSize: 28,
            fontWeight: 600,
            letterSpacing: "-0.02em",
          }}
        >
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: "#3B46F2",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 20,
            }}
          >
            S
          </div>
          <span>Skills Gallery</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              fontSize: 64,
              fontWeight: 700,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
              maxWidth: "900px",
            }}
          >
            Curated AI skills for every coding agent.
          </div>
          <div
            style={{
              fontSize: 26,
              color: "rgba(255,255,255,0.72)",
              maxWidth: "820px",
            }}
          >
            Browse compatibility, licenses, audits, and reusable SKILL.md workflows.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: 20,
            color: "rgba(255,255,255,0.58)",
          }}
        >
          <span>Claude Code · Codex · Copilot · Cursor · Gemini CLI · OpenCode · Windsurf</span>
          <span>skillsgallery.vercel.app</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
