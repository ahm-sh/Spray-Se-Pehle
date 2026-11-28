import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

/** App icon: a white leaf on WhatsApp-style green. Drawn as SVG so no fonts are needed. */
export function leafIcon(px: number) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#075e54",
        borderRadius: px * 0.22,
      }}
    >
      <svg width={px * 0.62} height={px * 0.62} viewBox="0 0 512 512">
        <path d="M256 48 C120 150 96 330 256 464 C416 330 392 150 256 48 Z" fill="#d9fdd3" />
        <path d="M256 110 L256 430" stroke="#075e54" strokeWidth="22" strokeLinecap="round" />
        <path d="M256 220 L176 160 M256 300 L170 240 M256 220 L336 160 M256 300 L342 240" stroke="#075e54" strokeWidth="16" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export default function Icon() {
  return new ImageResponse(leafIcon(size.width), size);
}
