/**
 * WhatsApp Cloud API (Meta, free test number) helpers: signature check,
 * media download, and sending text / reply buttons / location requests.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { LOCATION_REQUEST, type Reply } from "./messages";
import { MAX_IMAGE_BYTES, SUPPORTED_MEDIA_TYPES, type ImageMediaType } from "./vision";

const INTERACTIVE_BODY_MAX = 1024;
const TEXT_BODY_MAX = 4096;

function graphBase(): string {
  return `https://graph.facebook.com/${process.env.GRAPH_API_VERSION || "v23.0"}`;
}

function token(): string {
  const t = process.env.WHATSAPP_TOKEN;
  if (!t) throw new Error("WHATSAPP_TOKEN is not set");
  return t;
}

function phoneNumberId(): string {
  const id = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!id) throw new Error("WHATSAPP_PHONE_NUMBER_ID is not set");
  return id;
}

// ---- Incoming ----------------------------------------------------------------

export interface IncomingMessage {
  id: string;
  from: string;
  type: string;
  text?: { body: string };
  image?: { id: string; mime_type?: string };
  interactive?: { type: string; button_reply?: { id: string; title: string }; list_reply?: { id: string } };
  location?: { latitude: number; longitude: number };
}

interface WebhookBody {
  object?: string;
  entry?: { changes?: { field?: string; value?: { messages?: IncomingMessage[] } }[] }[];
}

export function extractMessages(body: unknown): IncomingMessage[] {
  const b = body as WebhookBody;
  if (b?.object !== "whatsapp_business_account") return [];
  return (b.entry ?? []).flatMap((e) => (e.changes ?? []).flatMap((c) => c.value?.messages ?? []));
}

/** Verifies Meta's X-Hub-Signature-256 header. Skipped (returns true) when no app secret is configured. */
export function verifySignature(rawBody: string, header: string | null): boolean {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret) return true;
  if (!header?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  const given = header.slice("sha256=".length);
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(given, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export class MediaTooLargeError extends Error {}
export class UnsupportedMediaError extends Error {}

export async function downloadImage(mediaId: string): Promise<{ base64: string; mediaType: ImageMediaType }> {
  const metaRes = await fetch(`${graphBase()}/${encodeURIComponent(mediaId)}`, {
    headers: { Authorization: `Bearer ${token()}` },
    signal: AbortSignal.timeout(10000),
  });
  if (!metaRes.ok) throw new Error(`Media lookup failed: ${metaRes.status} ${await metaRes.text()}`);
  const meta = (await metaRes.json()) as { url: string; mime_type: string; file_size?: number };

  const mediaType = (meta.mime_type || "").split(";")[0].trim() as ImageMediaType;
  if (!SUPPORTED_MEDIA_TYPES.includes(mediaType)) throw new UnsupportedMediaError(meta.mime_type);
  if (meta.file_size && meta.file_size > MAX_IMAGE_BYTES) throw new MediaTooLargeError(String(meta.file_size));

  const fileRes = await fetch(meta.url, {
    headers: { Authorization: `Bearer ${token()}` },
    signal: AbortSignal.timeout(15000),
  });
  if (!fileRes.ok) throw new Error(`Media download failed: ${fileRes.status}`);
  const bytes = Buffer.from(await fileRes.arrayBuffer());
  if (bytes.length > MAX_IMAGE_BYTES) throw new MediaTooLargeError(String(bytes.length));
  return { base64: bytes.toString("base64"), mediaType };
}

// ---- Outgoing ----------------------------------------------------------------

async function post(payload: Record<string, unknown>): Promise<void> {
  const res = await fetch(`${graphBase()}/${phoneNumberId()}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", ...payload }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`WhatsApp send failed: ${res.status} ${await res.text()}`);
}

/** Urdu first; English underneath (for judges) when it fits and isn't switched off. */
function bodyText(reply: Pick<Reply, "ur" | "en">, max: number): string {
  if (process.env.WHATSAPP_INCLUDE_ENGLISH === "false") return reply.ur.slice(0, max);
  const both = `${reply.ur}\n\n— English —\n${reply.en}`;
  return both.length <= max ? both : reply.ur.slice(0, max);
}

export async function sendReply(to: string, reply: Reply): Promise<void> {
  if (reply.options?.length) {
    await post({
      recipient_type: "individual",
      to,
      type: "interactive",
      interactive: {
        type: "button",
        body: { text: bodyText(reply, INTERACTIVE_BODY_MAX) },
        action: {
          buttons: reply.options.slice(0, 3).map((o) => ({ type: "reply", reply: { id: o.id, title: o.titleUr } })),
        },
      },
    });
  } else {
    await post({ recipient_type: "individual", to, type: "text", text: { body: bodyText(reply, TEXT_BODY_MAX) } });
  }

  if (reply.requestLocation) {
    await post({
      recipient_type: "individual",
      to,
      type: "interactive",
      interactive: {
        type: "location_request_message",
        body: { text: bodyText(LOCATION_REQUEST, INTERACTIVE_BODY_MAX) },
        action: { name: "send_location" },
      },
    });
  }
}

/** Blue ticks + "typing…" while we work. Best effort only. */
export async function markReadWithTyping(messageId: string): Promise<void> {
  try {
    await post({ status: "read", message_id: messageId, typing_indicator: { type: "text" } });
  } catch (error) {
    console.warn("[whatsapp] typing indicator failed", error);
  }
}
