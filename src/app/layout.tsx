import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Spray Se Pehle",
  description: "Before you spray: an independent advisor for cotton and wheat farmers.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ur">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 0 }}>{children}</body>
    </html>
  );
}
