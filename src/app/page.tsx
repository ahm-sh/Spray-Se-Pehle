"use client";

/**
 * Temporary test page for the engine (the real UI comes later).
 * Upload a leaf photo -> see the reply -> tap a count option -> check weather.
 */
import { useState } from "react";

interface ReplyOption {
  id: string;
  titleUr: string;
  titleEn: string;
}
interface Reply {
  ur: string;
  en: string;
  options?: ReplyOption[];
  requestLocation?: boolean;
}

export default function TestPage() {
  const [log, setLog] = useState<{ who: "you" | "bot"; text: string }[]>([]);
  const [reply, setReply] = useState<Reply | null>(null);
  const [busy, setBusy] = useState(false);

  const show = (r: Reply) => {
    setReply(r);
    setLog((l) => [...l, { who: "bot", text: `${r.ur}\n\n${r.en}` }]);
  };

  async function onFile(file: File) {
    setBusy(true);
    setLog((l) => [...l, { who: "you", text: `📷 ${file.name}` }]);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const fr = new FileReader();
        fr.onload = () => resolve(String(fr.result));
        fr.onerror = () => reject(fr.error);
        fr.readAsDataURL(file);
      });
      const res = await fetch("/api/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: dataUrl }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setLog((l) => [...l, { who: "bot", text: `[model] ${JSON.stringify(json.diagnosis)}` }]);
      show(json.reply);
    } catch (e) {
      setLog((l) => [...l, { who: "bot", text: `Error: ${(e as Error).message}` }]);
    } finally {
      setBusy(false);
    }
  }

  async function onOption(o: ReplyOption) {
    setLog((l) => [...l, { who: "you", text: o.titleUr }]);
    const res = await fetch("/api/answer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ optionId: o.id }),
    });
    const json = await res.json();
    show(json.reply);
  }

  function onLocation() {
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const res = await fetch(`/api/weather?lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`);
        const json = await res.json();
        if (json.reply) show(json.reply);
      },
      // Fallback: Multan
      async () => {
        const res = await fetch(`/api/weather?lat=30.1575&lon=71.5249`);
        const json = await res.json();
        if (json.reply) show(json.reply);
      },
    );
  }

  return (
    <main style={{ maxWidth: 520, margin: "0 auto", padding: 16 }}>
      <h1>Spray Se Pehle · engine test</h1>
      <input type="file" accept="image/*" disabled={busy} onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
      {busy && <p>Reading the photo…</p>}
      <div>
        {log.map((m, i) => (
          <pre key={i} style={{ whiteSpace: "pre-wrap", background: m.who === "bot" ? "#eef7ee" : "#eef", padding: 8, direction: "auto" as never }}>
            {m.text}
          </pre>
        ))}
      </div>
      {reply?.options?.map((o) => (
        <button key={o.id} onClick={() => onOption(o)} style={{ marginRight: 8 }}>
          {o.titleUr} / {o.titleEn}
        </button>
      ))}
      {reply?.requestLocation && <button onClick={onLocation}>📍 Check weather</button>}
    </main>
  );
}
