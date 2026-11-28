# Spray Se Pehle (سپرے سے پہلے) · "Before you spray"

**An independent advisor that tells Pakistani cotton and wheat farmers whether they actually need to spray, using the Punjab Agriculture Department's official thresholds and the weather forecast. It sells nothing, so it's the only advisor in the village that can say "don't spray".**

**Live app:** https://spray-se-pehle.vercel.app (open on a phone: no install, no sign-up)

Capital Youth Expo 2026 · Hackathon 04-HK · **Track 4: Smart Agriculture & Climate**. Built during the official window (Nov 16–28, 2026).

## The problem
Most smallholders get pest advice from the pesticide dealer who sells them the spray (often on credit). Only ~14% of Punjab farmers have direct access to extension (World Bank). Cotton farmers report 8–20 sprays a season where 5–6 are enough at official thresholds, and pesticide spend on cotton rose 44% in one year to PKR 13,307 per acre (PACRA, 2025). Counterfeit pesticides are widespread (Competition Commission of Pakistan, 2025).

## What it does
1. A farmer opens the **WhatsApp-style web app** on any phone browser and takes a **photo** of an affected leaf (the app shrinks it first for slow networks).
2. An AI vision model (**Google Gemini or Anthropic Claude**, switchable) identifies the crop and problem (whitefly, jassid, thrips, pink bollworm, mealybug, cotton leaf curl virus, wheat yellow/brown rust, wheat aphid), or asks for a clearer photo when unsure.
3. For insects, it asks **one counting question** with tap-to-answer buttons, then compares the answer with the **official economic threshold**:
   - below the threshold: **"Don't spray yet, recheck in 3 days"**
   - at or above it: **spray**, with officially recommended active ingredients
4. For the **leaf curl virus**, it explains no spray cures a virus and checks the whitefly that spreads it. For **wheat rust** (a fungus), it says to use a fungicide, not an insecticide.
5. Before spraying, the farmer shares a **location** (or picks a district) and gets a weather check (rain or wind would waste the spray).
6. **Share on WhatsApp:** one tap forwards the verdict to the dealer or family through WhatsApp's free share link. No business API is needed.
7. **Check the dealer's bottle:** photograph the pesticide on offer; the app reads the label and says whether it's the right product for the diagnosed problem (e.g. "wrong product: rust is a fungus, this is an insecticide"), and warns when no registration number is visible.
8. **Outbreak map** ([/map](https://spray-se-pehle.vercel.app/map)): the Punjab Pest Warning department's weekly cotton scouting (hot-spot % for 61 tehsils, 1st week Oct 2026) on a map, per pest, plus counts of checks farmers make in the app. Today that data is published weekly as a PDF table.

Replies are in **Urdu** (with English underneath, which can be switched off). The app can be added to the home screen like a normal app.

### Channels: today and next
- **Today:** the web app above. It works on any smartphone browser in Pakistan, needs no install, and has a usage cap so the public link can't drain the AI quota.
- **Next: WhatsApp.** The WhatsApp Cloud API integration is built (`/api/whatsapp`) and receives farmers' messages. Sending replies requires Meta business verification for our account, which is our first step after funding. Free alternatives were checked: Twilio's free tier and Telegram aren't available to us in Pakistan.

### Design rule: AI for the eyes, rules for the numbers
The model only says *what it sees*. Every threshold, chemical and dose comes from [`src/lib/knowledge.ts`](src/lib/knowledge.ts), each entry with its source. Values we could not verify from a Pakistani official source are left empty, and the bot then refers the farmer to the official advisory or helpline instead of guessing.

## Does it work?
- **Decision rules:** 45 unit tests (`npm test`) cover every pest × answer, the virus and fungus paths, weather rain/wind cases, WhatsApp message limits and the usage cap.
- **Not fooled by drawings:** the photo step is told to accept only real camera photos; a drawn "rusty leaf" is answered with "send a clearer photo".
- **Photo accuracy:** `npm run eval -- --provider=both` runs the same labelled photos through Gemini and Claude and writes a side-by-side table to [`evals/results.md`](evals/results.md). We deploy whichever is more accurate. *(Filled in once the test photo set is collected.)*

### Honest limits
- The photo step can be wrong. Low-confidence photos get "send a clearer photo" instead of a guess.
- All thresholds were checked against the Punjab Agriculture Department's live threshold table (28 Nov 2026). Cotton chemical lists and per-acre doses (whitefly, jassid, thrips, pink bollworm, mealybug) come from the Punjab Pest Warning weekly report's Cotton Pest Management Advisory (1st week Oct 2026), along with its non-chemical advice (sticky traps, pheromone traps, Trichogramma/Chrysoperla cards). Wheat rust fungicides come from a 2023 Punjab advisory without doses; wheat aphid has no verified product list yet, so it gets "use a registered insecticide per the current advisory".
- Other pests on the official table (mites, spotted/American bollworm, armyworm, dusky cotton bug) aren't covered yet; they get "not on our list, call the helpline" instead of a guess.
- Weather rules (no rain in 12 h, wind ≤ 15 km/h) are general good spraying practice, not official values.
- Voice notes aren't understood yet: Punjabi and Saraiki speech recognition is unreliable, so input is photo + buttons.

## Architecture
```
WhatsApp (Meta Cloud API) ──webhook──▶ /api/whatsapp (Vercel, replies 200 at once, works in background)
                                         │
Web app (chat UI) ──▶ /api/diagnose (usage-capped), /api/answer, /api/weather
                                         │
                                 src/lib/flow.ts
             ┌──────────────┬────────────┴───────────┬───────────────┐
        vision.ts       decide.ts              weather.ts         messages.ts
   Gemini or Claude:    official ETL rules     Open-Meteo:        Urdu/English
   what's in the photo  (knowledge.ts)         rain + wind        templates
```

## Run it
```bash
npm install
cp .env.example .env.local      # add GEMINI_API_KEY and/or ANTHROPIC_API_KEY (+ WhatsApp keys)
npm test                        # decision-rule tests
npm run try -- leaf.jpg below   # one photo from the command line
npm run dev                     # http://localhost:3000 (the web app)
npm run eval -- --provider=both # accuracy on evals/photos/<expected-answer>/*.jpg, both models
```
WhatsApp setup: [docs/WHATSAPP_SETUP.md](docs/WHATSAPP_SETUP.md).

## External APIs and libraries (disclosure)
| What | Used for |
|---|---|
| **Gemini API** (Google, default model `gemini-3.6-flash`, with automatic fallback to other Gemini models when busy) via `@google/genai` | Reading leaf photos (JSON-schema output); free tier |
| **Claude API** (Anthropic, model `claude-opus-5-5`) via `@anthropic-ai/sdk` | Reading leaf photos (structured output); alternative provider |
| **WhatsApp Cloud API** (Meta, free test number) | Receiving photos, sending replies and buttons |
| **Open-Meteo Forecast API** (free, no key) | Rain and wind check before spraying |
| **Leaflet** + **OpenStreetMap** tiles | Outbreak map |
| **Upstash Redis** (optional) | Anonymised query log for the outbreak map |
| Next.js, React, Zod, `@vercel/functions` | Web app, API routes, schema validation |
| Vitest, tsx, TypeScript | Tests and scripts |
| Vercel | Hosting |

## Data sources
- Economic thresholds: Agriculture Department Punjab, Pest Warning & Quality Control of Pesticides.
- Whitefly chemicals: Cotton Research Institute Multan (AARI) FAQs; CCRI Multan (APP, Aug 2026).
- Wheat rust fungicides: Agriculture Department Punjab advisory (Feb 2023).
- Helplines 0800-15000 / 0800-29000: agripunjab.gov.pk.

Advice is decision support, not a substitute for the Agriculture Department. We sell no pesticide and store no phone numbers or photos.
