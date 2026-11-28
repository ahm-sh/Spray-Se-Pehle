import type { Metadata, Viewport } from "next";
import { Noto_Nastaliq_Urdu } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const urdu = Noto_Nastaliq_Urdu({
  subsets: ["arabic"],
  weight: ["400", "700"],
  variable: "--font-urdu",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Spray Se Pehle",
  description:
    "Before you spray: an independent advisor for cotton and wheat farmers. Send a leaf photo, get an answer in Urdu based on official thresholds and the weather.",
  applicationName: "Spray Se Pehle",
  appleWebApp: { capable: true, title: "Spray Se Pehle", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#075e54",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ur" className={urdu.variable}>
      <body>{children}</body>
    </html>
  );
}
