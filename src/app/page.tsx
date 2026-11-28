"use client";

/**
 * Spray Se Pehle web app: a WhatsApp-style chat that works in any phone browser.
 * Photo -> diagnosis -> tap an answer -> spray / don't spray -> weather check -> share on WhatsApp.
 */
import { useEffect, useRef, useState } from "react";
import { DISTRICTS } from "@/lib/districts";
import { WELCOME, type Reply, type ReplyOption } from "@/lib/messages";

const SITE_URL = "https://spray-se-pehle.vercel.app";

/**
 * Phones open their camera straight from <input capture>. Computers ignore
 * `capture` and show a file picker, so there we open the webcam ourselves.
 */
function usesWebcamWindow(): boolean {
  if (typeof window === "undefined") return false;
  const touch = window.matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0;
  return !touch && Boolean(navigator.mediaDevices?.getUserMedia);
}

function CameraWindow(props: {
  title: { ur: string; en: string };
  onFile: (file: File) => void;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [state, setState] = useState<"starting" | "live" | "none">("starting");

  useEffect(() => {
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } }, audio: false })
      .then((stream) => {
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
        setState("live");
      })
      .catch(() => !cancelled && setState("none"));
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  function capture() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")!.drawImage(video, 0, 0);
    canvas.toBlob((blob) => blob && props.onFile(new File([blob], "camera.jpg", { type: "image/jpeg" })), "image/jpeg", 0.9);
  }

  return (
    <div className="sheet-backdrop" onClick={props.onClose}>
      <div className="sheet camera-sheet" role="dialog" aria-label={props.title.en} onClick={(e) => e.stopPropagation()}>
        <h2>
          <span className="urdu-inline">{props.title.ur}</span> · {props.title.en}
        </h2>
        {state !== "none" ? (
          <video ref={videoRef} className="camera-video" autoPlay playsInline muted />
        ) : (
          <p className="camera-none">
            <span className="urdu-inline">کیمرہ نہیں ملا۔</span> No camera found or permission was blocked. Choose a photo file
            instead.
          </p>
        )}
        <div className="camera-actions">
          {state === "live" && (
            <button className="camera-capture" onClick={capture}>
              📸 <span className="urdu-inline">تصویر لیں</span> · Capture
            </button>
          )}
          <label className="camera-file">
            <input
              className="visually-hidden"
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) props.onFile(f);
                e.target.value = "";
              }}
            />
            📁 Choose a file instead
          </label>
          <button className="camera-cancel" onClick={props.onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

type Kind = "question" | "verdict" | "weather" | "bottle" | "info" | "error";

interface Message {
  id: number;
  from: "bot" | "me";
  ur?: string;
  en?: string;
  image?: string;
  options?: ReplyOption[];
  districtPicker?: boolean;
  requestLocation?: boolean;
  kind?: Kind;
  evidence?: string;
  /** Coloured verdict strip at the top of a bot answer. */
  banner?: Banner;
  typing?: boolean;
  /** Shown under the typing dots. */
  typingLabel?: { ur: string; en: string };
  /** For verdicts: which problem and what we decided, so a bottle can be checked against it. */
  problemId?: string;
  action?: string;
  time: string;
}

interface Banner {
  tone: "ok" | "warn" | "bad" | "info";
  icon: string;
  ur: string;
  en: string;
}

const BANNERS = {
  dontSpray: { tone: "ok", icon: "✅", ur: "ابھی سپرے نہ کریں", en: "Don’t spray yet" },
  spray: { tone: "warn", icon: "⚠️", ur: "سپرے کی ضرورت ہے", en: "Spray needed" },
  healthy: { tone: "ok", icon: "🌿", ur: "فصل صحت مند", en: "Crop looks healthy" },
  virus: { tone: "bad", icon: "🦠", ur: "وائرس: سپرے سے علاج نہیں", en: "Virus: no spray cures it" },
  question: { tone: "info", icon: "🔢", ur: "ایک سوال", en: "One quick question" },
  rightProduct: { tone: "ok", icon: "✅", ur: "صحیح دوا", en: "Right product" },
  wrongProduct: { tone: "bad", icon: "❌", ur: "غلط دوا", en: "Wrong product" },
  dontBuy: { tone: "bad", icon: "⛔", ur: "ابھی کچھ نہ خریدیں", en: "Don’t buy anything yet" },
  checkFirst: { tone: "warn", icon: "🟡", ur: "خریدنے سے پہلے تصدیق کریں", en: "Check before buying" },
  goodWeather: { tone: "ok", icon: "☀️", ur: "سپرے کے لیے موسم ٹھیک", en: "Good weather to spray" },
  badWeather: { tone: "warn", icon: "🌧️", ur: "ابھی سپرے نہ کریں", en: "Wait: weather not right" },
} satisfies Record<string, Banner>;

function bannerForVerdict(action: string | undefined, problem?: string): Banner | undefined {
  if (problem === "healthy") return BANNERS.healthy;
  if (action === "dont_spray") return BANNERS.dontSpray;
  if (action === "spray") return BANNERS.spray;
  if (action === "virus_check_vector") return BANNERS.virus;
  if (action === "ask_count") return BANNERS.question;
  return undefined;
}

function bannerForBottle(status: string | undefined): Banner | undefined {
  switch (status) {
    case "match":
      return BANNERS.rightProduct;
    case "wrong_class":
    case "virus_no_cure":
      return BANNERS.wrongProduct;
    case "not_needed":
      return BANNERS.dontBuy;
    case "not_on_list":
    case "class_ok_unverified":
    case "virus_vector_chemical":
      return BANNERS.checkFirst;
    default:
      return undefined;
  }
}

const READING_PHOTO = { ur: "تصویر دیکھ رہے ہیں…", en: "Reading the photo…" };
const READING_LABEL = { ur: "لیبل پڑھ رہے ہیں…", en: "Reading the label…" };

interface VerdictInfo {
  action: string;
  problemId: string;
}

interface DiagnoseResponse {
  diagnosis?: { problem: string; confidence: string; visible_evidence: string };
  verdict?: VerdictInfo | null;
  reply?: Reply;
  error?: string;
}

const now = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/** Shrink a phone photo before upload: faster on slow networks and under the API size limit. */
async function toUploadDataUrl(file: File): Promise<string> {
  const MAX = 1280;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return canvas.toDataURL("image/jpeg", 0.82);
  } catch {
    // Browser couldn't decode it (e.g. HEIC); send the original and let the server decide.
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result));
      fr.onerror = () => reject(fr.error);
      fr.readAsDataURL(file);
    });
  }
}

function shareUrl(m: Message): string {
  const text = `${m.ur ?? ""}\n\n— سپرے سے پہلے: ${SITE_URL}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

function kindFromAction(action: string | undefined): Kind {
  if (action === "ask_count" || action === "virus_check_vector") return "question";
  if (action === "spray" || action === "dont_spray") return "verdict";
  return "info";
}

export default function SpraySePehle() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const [english, setEnglish] = useState(true);
  const [showInfo, setShowInfo] = useState(false);
  /** Which camera button opened the webcam window (computers only). */
  const [camera, setCamera] = useState<null | { target: "leaf" } | { target: "bottle"; m: Message }>(null);
  const nextId = useRef(1);
  const listRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setMessages([{ id: nextId.current++, from: "bot", ...WELCOME, kind: "info", time: now() }]);
    try {
      const saved = localStorage.getItem("sprayse:english");
      if (saved !== null) setEnglish(saved === "1");
    } catch {
      // storage unavailable: keep default
    }
  }, []);

  // Keep the newest message in view. Urdu text can grow after fonts load, so scroll again shortly after.
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const toBottom = () => el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    toBottom();
    const t = setTimeout(toBottom, 250);
    return () => clearTimeout(t);
  }, [messages]);

  function toggleEnglish() {
    setEnglish((v) => {
      try {
        localStorage.setItem("sprayse:english", v ? "0" : "1");
      } catch {
        // ignore
      }
      return !v;
    });
  }

  function push(m: Omit<Message, "id" | "time">): number {
    const id = nextId.current++;
    setMessages((list) => [...list, { ...m, id, time: now() }]);
    return id;
  }

  function replace(id: number, m: Partial<Message>) {
    setMessages((list) => list.map((x) => (x.id === id ? { ...x, ...m, typing: false } : x)));
  }

  /** Once answered, a message's buttons go away (like WhatsApp). */
  function closeActions(id: number) {
    setMessages((list) =>
      list.map((x) => (x.id === id ? { ...x, options: undefined, requestLocation: false, districtPicker: false } : x)),
    );
  }

  function botReply(
    typingId: number,
    reply: Reply,
    kind: Kind,
    evidence?: string,
    verdict?: VerdictInfo | null,
    banner?: Banner,
  ) {
    replace(typingId, {
      ur: reply.ur,
      en: reply.en,
      options: reply.options,
      requestLocation: reply.requestLocation,
      kind,
      evidence,
      problemId: verdict?.problemId,
      action: verdict?.action,
      banner: banner ?? (kind === "error" ? undefined : bannerForVerdict(verdict?.action)),
    });
  }

  async function onPhoto(file: File | undefined) {
    if (!file || busy) return;
    setBusy(true);
    push({ from: "me", image: URL.createObjectURL(file) });
    const typingId = push({ from: "bot", typing: true, typingLabel: READING_PHOTO });
    try {
      const image = await toUploadDataUrl(file);
      const res = await fetch("/api/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image }),
      });
      const json = (await res.json()) as DiagnoseResponse;
      if (!json.reply) throw new Error(json.error || `HTTP ${res.status}`);
      const d = json.diagnosis;
      const kind: Kind = !res.ok ? "error" : d?.problem === "healthy" ? "verdict" : kindFromAction(json.verdict?.action);
      const evidence = d ? `AI saw: ${d.visible_evidence} (confidence: ${d.confidence})` : undefined;
      botReply(typingId, json.reply, kind, evidence, json.verdict, res.ok ? bannerForVerdict(json.verdict?.action, d?.problem) : undefined);
    } catch {
      replace(typingId, {
        ur: "معذرت، ابھی جواب نہیں دے سکے۔ انٹرنیٹ چیک کر کے دوبارہ تصویر بھیجیں۔",
        en: "Sorry, we couldn't answer. Check your internet and send the photo again.",
        kind: "error",
      });
    } finally {
      setBusy(false);
    }
  }

  async function onOption(m: Message, option: ReplyOption) {
    if (busy) return;
    setBusy(true);
    closeActions(m.id);
    push({ from: "me", ur: option.titleUr, en: option.titleEn });
    const typingId = push({ from: "bot", typing: true });
    try {
      const res = await fetch("/api/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ optionId: option.id }),
      });
      const json = (await res.json()) as { reply?: Reply; verdict?: VerdictInfo; error?: string };
      if (!json.reply) throw new Error(json.error);
      botReply(typingId, json.reply, kindFromAction(json.verdict?.action), undefined, json.verdict);
    } catch {
      replace(typingId, { ur: "معذرت، دوبارہ کوشش کریں۔", en: "Sorry, please try again.", kind: "error" });
    } finally {
      setBusy(false);
    }
  }

  async function onBottle(m: Message, file: File | undefined) {
    if (!file || busy) return;
    setBusy(true);
    push({ from: "me", image: URL.createObjectURL(file), en: "🧴 Dealer's bottle" });
    const typingId = push({ from: "bot", typing: true, typingLabel: READING_LABEL });
    try {
      const image = await toUploadDataUrl(file);
      const res = await fetch("/api/bottle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image, problemId: m.problemId, sprayNeeded: m.action !== "dont_spray" }),
      });
      const json = (await res.json()) as {
        reply?: Reply;
        label?: { notes: string; confidence: string };
        check?: { status: string };
        error?: string;
      };
      if (!json.reply) throw new Error(json.error || `HTTP ${res.status}`);
      const evidence = json.label ? `Label read: ${json.label.notes} (confidence: ${json.label.confidence})` : undefined;
      botReply(typingId, json.reply, res.ok ? "bottle" : "error", evidence, null, res.ok ? bannerForBottle(json.check?.status) : undefined);
    } catch {
      replace(typingId, {
        ur: "معذرت، لیبل نہیں پڑھ سکے۔ دوبارہ تصویر بھیجیں۔",
        en: "Sorry, we couldn't read the label. Please send the photo again.",
        kind: "error",
      });
    } finally {
      setBusy(false);
    }
  }

  async function checkWeather(lat: number, lon: number, label: { ur: string; en: string }) {
    push({ from: "me", ur: `📍 ${label.ur}`, en: label.en });
    const typingId = push({ from: "bot", typing: true });
    try {
      const res = await fetch(`/api/weather?lat=${lat}&lon=${lon}`);
      const json = (await res.json()) as { reply?: Reply; window?: { ok: boolean }; error?: string };
      if (!json.reply) throw new Error(json.error);
      botReply(typingId, json.reply, "weather", undefined, null, json.window?.ok ? BANNERS.goodWeather : BANNERS.badWeather);
    } catch {
      replace(typingId, { ur: "موسم کی معلومات نہیں مل سکیں۔ دوبارہ کوشش کریں۔", en: "Couldn't get the weather. Try again.", kind: "error" });
    }
  }

  function onShareLocation(m: Message) {
    if (busy) return;
    closeActions(m.id);
    const askDistrict = () =>
      push({
        from: "bot",
        ur: "لوکیشن نہیں مل سکی۔ اپنا ضلع چنیں:",
        en: "Couldn't get your location. Choose your district:",
        districtPicker: true,
        kind: "question",
      });
    if (!("geolocation" in navigator)) return askDistrict();
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await checkWeather(pos.coords.latitude, pos.coords.longitude, { ur: "میری لوکیشن", en: "My location" });
        setBusy(false);
      },
      () => {
        setBusy(false);
        askDistrict();
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 10 * 60 * 1000 },
    );
  }

  async function onDistrict(m: Message, id: string) {
    const d = DISTRICTS.find((x) => x.id === id);
    if (!d || busy) return;
    setBusy(true);
    closeActions(m.id);
    await checkWeather(d.lat, d.lon, { ur: d.nameUr, en: d.nameEn });
    setBusy(false);
  }

  return (
    <div className="app">
      <header className="header">
        <div className="avatar" aria-hidden>
          🌱
        </div>
        <div className="title">
          <div className="ur">سپرے سے پہلے</div>
          <div className="sub">Spray Se Pehle · independent advice · we sell no pesticide</div>
        </div>
        <a href="/map" className="map-link" aria-label="Pest outbreak map">
          🗺️
        </a>
        <button onClick={toggleEnglish} aria-pressed={english} aria-label="Show English translations">
          EN
        </button>
        <button onClick={() => setShowInfo(true)} aria-label="About this app">
          ⓘ
        </button>
      </header>

      <main className="messages" aria-live="polite" ref={listRef}>
        <div className="day">آج · Today</div>
        <div className="system">
          <div className="ur">🔒 ہم نہ فون نمبر محفوظ کرتے ہیں نہ تصویریں۔ مشورہ محکمہ زراعت پنجاب کی سرکاری حدوں پر مبنی ہے۔</div>
          {english && <div>We store no phone numbers or photos. Advice follows official Punjab thresholds.</div>}
        </div>

        <div className="intro" aria-label="How it works">
          <div className="intro-step">
            <span className="intro-icon">📷</span>
            <span className="ur">پتے کی تصویر</span>
            {english && <small>Photo of the leaf</small>}
          </div>
          <div className="intro-step">
            <span className="intro-icon">🔢</span>
            <span className="ur">ایک سوال</span>
            {english && <small>One quick count</small>}
          </div>
          <div className="intro-step">
            <span className="intro-icon">✅</span>
            <span className="ur">سپرے یا نہیں</span>
            {english && <small>Spray or not</small>}
          </div>
        </div>

        {messages.map((m) => (
          <div key={m.id} className={`row ${m.from}`}>
            <div className="bubble">
              {m.typing ? (
                <div className="typing-wrap">
                  <div className="typing" aria-label="Checking">
                    <span />
                    <span />
                    <span />
                  </div>
                  {m.typingLabel && (
                    <div className="typing-label">
                      <span className="ur">{m.typingLabel.ur}</span>
                      {english && <small>{m.typingLabel.en}</small>}
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {m.banner && (
                    <div className={`banner ${m.banner.tone}`}>
                      <span aria-hidden>{m.banner.icon}</span>
                      <span className="ur">{m.banner.ur}</span>
                      {english && <span className="banner-en">{m.banner.en}</span>}
                    </div>
                  )}
                  {m.image && <img src={m.image} alt="Your leaf photo" />}
                  {m.ur && <div className="ur">{m.ur}</div>}
                  {m.en && english && <div className="en">{m.en}</div>}
                  {m.evidence && english && <div className="evidence">{m.evidence}</div>}
                </>
              )}
              <span className="time">{m.time}</span>
            </div>

            {m.options && m.options.length > 0 && (
              <div className="actions">
                {m.options.map((o) => (
                  <button key={o.id} className="action" disabled={busy} onClick={() => onOption(m, o)}>
                    {o.titleUr}
                    {english && <small>{o.titleEn}</small>}
                  </button>
                ))}
              </div>
            )}

            {m.requestLocation && (
              <div className="actions">
                <button className="action" disabled={busy} onClick={() => onShareLocation(m)}>
                  📍 موسم چیک کریں
                  {english && <small>Check the weather here</small>}
                </button>
              </div>
            )}

            {m.districtPicker && (
              <div className="actions grid">
                {DISTRICTS.map((d) => (
                  <button key={d.id} className="action" disabled={busy} onClick={() => onDistrict(m, d.id)}>
                    {d.nameUr}
                    {english && <small>{d.nameEn}</small>}
                  </button>
                ))}
              </div>
            )}

            {m.from === "bot" && !m.typing && m.kind === "verdict" && m.problemId && (
              <div className="actions">
                <label
                  className="action"
                  aria-disabled={busy}
                  onClick={(e) => {
                    if (usesWebcamWindow()) {
                      e.preventDefault();
                      setCamera({ target: "bottle", m });
                    }
                  }}
                >
                  <input
                    className="visually-hidden"
                    type="file"
                    accept="image/*"
                    capture="environment"
                    disabled={busy}
                    onChange={(e) => {
                      onBottle(m, e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  🧴 دکاندار کی بوتل چیک کریں
                  {english && <small>Check the dealer&rsquo;s bottle (photo of the label)</small>}
                </label>
              </div>
            )}

            {m.from === "bot" && !m.typing && (m.kind === "verdict" || m.kind === "weather" || m.kind === "bottle") && (
              <div className="actions">
                <a className="action share" href={shareUrl(m)} target="_blank" rel="noreferrer" style={{ textAlign: "center", textDecoration: "none" }}>
                  واٹس ایپ پر بھیجیں · Share on WhatsApp
                </a>
              </div>
            )}
          </div>
        ))}
      </main>

      <footer className="composer">
        <label
          className="primary"
          aria-disabled={busy}
          onClick={(e) => {
            if (usesWebcamWindow()) {
              e.preventDefault();
              setCamera({ target: "leaf" });
            }
          }}
        >
          <input
            className="visually-hidden"
            type="file"
            accept="image/*"
            capture="environment"
            disabled={busy}
            onChange={(e) => {
              onPhoto(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          📷 <span className="ur">تصویر کھینچیں</span>
        </label>
        <label className="secondary" aria-disabled={busy}>
          <input
            className="visually-hidden"
            type="file"
            accept="image/*"
            disabled={busy}
            onChange={(e) => {
              onPhoto(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          🖼️ <span className="ur">گیلری</span>
        </label>
      </footer>

      {camera && (
        <CameraWindow
          title={
            camera.target === "leaf"
              ? { ur: "پتے کی تصویر", en: "Photo of the leaf" }
              : { ur: "بوتل کا لیبل", en: "Photo of the bottle label" }
          }
          onClose={() => setCamera(null)}
          onFile={(file) => {
            const c = camera;
            setCamera(null);
            if (c.target === "leaf") onPhoto(file);
            else onBottle(c.m, file);
          }}
        />
      )}

      {showInfo && (
        <div className="sheet-backdrop" onClick={() => setShowInfo(false)}>
          <div className="sheet" role="dialog" aria-label="About Spray Se Pehle" onClick={(e) => e.stopPropagation()}>
            <h2>Spray Se Pehle · سپرے سے پہلے</h2>
            <p className="ur">
              کپاس یا گندم کے متاثرہ پتے کی تصویر بھیجیں۔ ہم بتائیں گے کہ سپرے کی ضرورت ہے یا نہیں۔ ہم کوئی زہر نہیں بیچتے۔
            </p>
            <p>
              An independent second opinion before you spend money on pesticide. Most farmers get spray advice from the
              dealer who sells the spray; this app is the only advisor that can say &ldquo;don&rsquo;t spray&rdquo;.
            </p>
            <h3>How it decides</h3>
            <ul>
              <li>AI (Google Gemini) only identifies what&rsquo;s in the photo.</li>
              <li>The spray decision uses the Punjab Agriculture Department&rsquo;s official economic thresholds.</li>
              <li>The weather check uses the free Open-Meteo forecast (rain and wind).</li>
              <li>If unsure, it asks for a clearer photo or gives the helpline 0800-15000 / 0800-29000.</li>
            </ul>
            <h3>Coming next: WhatsApp</h3>
            <p>
              Our WhatsApp integration (Meta Cloud API) is built and receives farmers&rsquo; messages. Sending replies
              needs Meta business verification, which is our first step after funding.
            </p>
            <button onClick={() => setShowInfo(false)}>ٹھیک ہے · OK</button>
          </div>
        </div>
      )}
    </div>
  );
}
