import { after } from "next/server";
import { handleCount, handleLocation, handlePhoto } from "@/lib/flow";
import { ERROR_REPLY, WELCOME, decodeCountOption, type Reply } from "@/lib/messages";
import { recordQuery } from "@/lib/store";
import {
  MediaTooLargeError,
  UnsupportedMediaError,
  downloadImage,
  extractMessages,
  markReadWithTyping,
  sendReply,
  verifySignature,
  type IncomingMessage,
} from "@/lib/whatsapp";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Meta's one-time webhook verification handshake. */
export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const mode = params.get("hub.mode");
  const verifyToken = params.get("hub.verify_token");
  const challenge = params.get("hub.challenge");
  if (mode === "subscribe" && verifyToken && verifyToken === process.env.WHATSAPP_VERIFY_TOKEN) {
    return new Response(challenge ?? "", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

// Best-effort duplicate filter (Meta can deliver the same message twice).
const seen = new Set<string>();
function firstTime(id: string): boolean {
  if (seen.has(id)) return false;
  seen.add(id);
  if (seen.size > 500) seen.delete(seen.values().next().value as string);
  return true;
}

const TOO_LARGE: Reply = {
  ur: "تصویر بہت بڑی ہے۔ براہ کرم عام (کم سائز) تصویر بھیجیں۔",
  en: "The photo is too large. Please send a normal (smaller) photo.",
};

const VOICE_NOT_YET: Reply = {
  ur: "آواز کا پیغام ابھی سمجھ نہیں سکتے۔ براہ کرم متاثرہ پتے کی تصویر بھیجیں۔",
  en: "We can't understand voice notes yet. Please send a photo of the affected leaf.",
};

async function processMessage(msg: IncomingMessage): Promise<void> {
  const to = msg.from;
  try {
    await markReadWithTyping(msg.id);

    if (msg.type === "image" && msg.image?.id) {
      const { base64, mediaType } = await downloadImage(msg.image.id);
      const { reply } = await handlePhoto(base64, mediaType, "whatsapp");
      await sendReply(to, reply);
      return;
    }

    const buttonId = msg.interactive?.button_reply?.id;
    if (msg.type === "interactive" && buttonId) {
      const decoded = decodeCountOption(buttonId);
      if (decoded) {
        const { reply } = await handleCount(decoded.problemId, decoded.band, "whatsapp");
        await sendReply(to, reply);
        return;
      }
    }

    if (msg.type === "location" && msg.location) {
      const { latitude, longitude } = msg.location;
      const { reply, window } = await handleLocation(latitude, longitude);
      await recordQuery({
        ts: new Date().toISOString(),
        channel: "whatsapp",
        crop: "unknown",
        problem: "weather_check",
        action: window.ok ? "weather_ok" : "weather_wait",
        lat: latitude,
        lon: longitude,
      });
      await sendReply(to, reply);
      return;
    }

    if (msg.type === "audio") {
      await sendReply(to, VOICE_NOT_YET);
      return;
    }

    await sendReply(to, WELCOME);
  } catch (error) {
    console.error("[whatsapp] failed to handle message", msg.id, error);
    const reply = error instanceof MediaTooLargeError || error instanceof UnsupportedMediaError ? TOO_LARGE : ERROR_REPLY;
    try {
      await sendReply(to, reply);
    } catch (sendError) {
      console.error("[whatsapp] failed to send error reply", sendError);
    }
  }
}

export async function POST(request: Request): Promise<Response> {
  const raw = await request.text();
  if (!verifySignature(raw, request.headers.get("x-hub-signature-256"))) {
    return new Response("Invalid signature", { status: 401 });
  }
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response("Bad JSON", { status: 400 });
  }
  const messages = extractMessages(body).filter((m) => firstTime(m.id));
  // Acknowledge immediately; Meta retries slow webhooks. Do the work after responding.
  after(async () => {
    for (const msg of messages) await processMessage(msg);
  });
  return new Response("OK", { status: 200 });
}
