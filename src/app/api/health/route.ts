import { redisConfigured } from "@/lib/store";
import { activeProvider, fallbackProvider, visionInfo } from "@/lib/vision";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Which pieces are configured (never returns secret values). */
export async function GET(): Promise<Response> {
  const set = (name: string) => Boolean(process.env[name]);
  return Response.json({
    ok: true,
    vision: { ...visionInfo(), backupProvider: fallbackProvider(activeProvider()) },
    configured: {
      anthropic: set("ANTHROPIC_API_KEY"),
      gemini: set("GEMINI_API_KEY"),
      whatsappToken: set("WHATSAPP_TOKEN"),
      whatsappPhoneNumberId: set("WHATSAPP_PHONE_NUMBER_ID"),
      whatsappVerifyToken: set("WHATSAPP_VERIFY_TOKEN"),
      whatsappAppSecret: set("WHATSAPP_APP_SECRET"),
      redis: redisConfigured(),
    },
  });
}
