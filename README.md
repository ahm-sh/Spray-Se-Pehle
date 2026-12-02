<div align="center">

<img src="https://spray-se-pehle.vercel.app/icon" width="80" alt="Spray Se Pehle leaf logo" />

# Spray Se Pehle

**سپرے سے پہلے · Before you spray**

🥈 **2nd place · Capital Youth Expo 2026 Hackathon** · out of 86 teams · Team OMNIX

The independent pest advisor that can say *“don’t spray”*.<br/>
Snap a cotton or wheat leaf, get an answer in Urdu, decided by Punjab’s official thresholds.

[Live app](https://spray-se-pehle.vercel.app) &nbsp;·&nbsp; [Outbreak map](https://spray-se-pehle.vercel.app/map) &nbsp;·&nbsp; [Pitch video](https://drive.google.com/drive/folders/19_4dUgQfdKSQsZ-cHUuCLmJYIDYyi81e?usp=sharing) &nbsp;·&nbsp; [Pitch deck](docs/pitch-deck.pdf)

<br/>

<img src="docs/screenshots/03-dont-spray.jpg" width="230" alt="Don't spray verdict" />
&nbsp;&nbsp;
<img src="docs/screenshots/04-bottle-check.jpg" width="230" alt="Dealer bottle check" />
&nbsp;&nbsp;
<img src="docs/screenshots/07-map.jpg" width="230" alt="Outbreak map" />

<sub>Don’t spray yet &nbsp;·&nbsp; Check the dealer’s bottle &nbsp;·&nbsp; Outbreak map</sub>

<sub>Capital Youth Expo 2026 · Track 4: Smart Agriculture &amp; Climate</sub>

</div>

---

## 🏆 Hackathon result

| | |
|---|---|
| **Result** | 🥈 **2nd place** out of 86 teams (top 10 finalists pitched live) |
| **Event** | Capital Youth Expo 2026 Hackathon (04-HK) |
| **Track** | Track 4: Smart Agriculture & Climate |
| **Team** | **OMNIX**: Abdul Hannan (team lead) · Areeba Syed · Muhammad Dawood Ali Khan · Syeda Rida e Zainab |
| **Timeline** | Built Nov 2026 · submitted Nov 28 · top-10 final pitch Dec 2, 2026 |
| **Submitted** | Live app, this repo, a 2-minute pitch video and the pitch deck |

**The pitch in one line:** a pesticide dealer advising a farmer is like a stockbroker paid per trade. In finance that’s called *churning*. Spray Se Pehle is the farmer’s **fiduciary**: it sells nothing, so it can say *“don’t spray.”*

| Pitch number | Figure | Source |
|---|---|---|
| Cotton Pakistan had to import, FY2025-26 | **~$3 billion** | The Friday Times; The Express Tribune (2026) |
| 2025-26 cotton crop | **5.6 m bales** vs a 10.2 m target, a **40-year low** | Dawn (PCGA); Profit (2026) |
| Cotton pesticide spend in Punjab | **≈ PKR 46 bn a season** | PKR 13,307/acre (PACRA) × ~3.5 m acres (Business Recorder); our arithmetic |
| Value of cutting one unnecessary spray | **PKR 2–6 bn a season** across Punjab cotton | PKR 13,307 ÷ 8–20 sprays × ~3.5 m acres; our arithmetic |

## The problem: the person who diagnoses is the person who sells

Javed farms 8 acres of cotton and wheat in Vehari. When insects appear, he asks the pesticide dealer, who earns from the sale and often gives him the inputs on credit. He sprays on the dealer’s word, by the calendar, whatever the insect count or the weather.

| | | |
|---|---|---|
| **~$3 billion** | spent importing cotton in FY2025-26, as the crop hit a 40-year low | The Friday Times; Dawn |
| **~14%** | of Punjab farmers have direct access to agricultural extension | World Bank |
| **“Sales targets”** | farmers rely on advice from pesticide dealers *“motivated by sales targets”* | Competition Commission of Pakistan, 2025 |
| **PKR 13,307/acre** | spent on cotton pesticide, **up 44% in one year** | PACRA, 2025 |
| **8–20 sprays** | a season reported, where **5–6** are enough at official thresholds | Punjab cotton-belt field studies |
| **Fakes** | counterfeit and adulterated pesticides are widespread in Punjab and Sindh | Competition Commission of Pakistan, 2025 |
| **42–74%** | of women cotton pickers showed pesticide poisoning in studies | SDPI, BMC Public Health |

Diagnosing the pest isn’t the hard part. **The conflict of interest is.**

## The solution in 10 seconds

<table>
<tr>
<td width="50%">

1. 📷 **Photo** of the affected leaf, in any phone browser. No install, no sign-up.
2. 🔍 **AI names the pest or disease**, or says *“send a clearer photo”*. It never guesses.
3. 🔢 **One count** with tap buttons: *“How many whiteflies under one leaf?”*
4. ⚖️ **The official threshold decides.** Below it: **don’t spray**, plus the official non-chemical options (sticky traps, pheromone traps, Trichogramma cards). Above it: the **official products and per-acre doses**.
5. 🌦️ **Weather check** before spraying (rain washes spray off; wind makes it drift).
6. 🧴 **Check the dealer’s bottle**: photograph the label; *“wrong product: rust is a fungus, this is an insecticide”*.
7. 💬 **Share on WhatsApp** in one tap, to the dealer or the family.

</td>
<td width="50%" align="center">
<img src="docs/screenshots/06-virus-question.jpg" width="260" alt="Counting question with tap buttons"/>
</td>
</tr>
</table>

Everything is in **Urdu** (Nastaliq), with English underneath that can be switched off. It installs to the home screen like an app.

### Design rule: AI for the eyes, official rules for the numbers
The model only says **what it sees**. Every threshold, product and dose comes from [`src/lib/knowledge.ts`](src/lib/knowledge.ts), and each entry names its official source. Anything we couldn’t verify is left empty, and the app then says *“follow the current advisory / call the helpline 0800-15000”* instead of inventing a number.

## Why it’s different

| | Pesticide dealer | Crop-doctor apps | **Spray Se Pehle** |
|---|:---:|:---:|:---:|
| Sells pesticide? | Yes | Some are run by pesticide companies | **No** |
| Can say “don’t spray”? | Rarely | Diagnose, then suggest a product | **Yes: that’s the core** |
| Uses official Punjab thresholds | No | No | **Yes** |
| Checks the bottle you’re about to buy | n/a | No | **Yes** |
| Urdu, no install, works on a cheap phone | Talks Urdu | App + reading | **Yes** |
| Feeds a regional outbreak picture | No | No | **Yes** |

## Does it work?

| Check | Result |
|---|---|
| **Official thresholds** | Checked against the Punjab Pest Warning & Quality Control of Pesticides **Economic Threshold Levels** table (28 Nov 2026) |
| **Products and doses** | From the department’s **Cotton Pest Management Advisory** (weekly report, Oct 2026): whitefly (10 products), jassid (4), thrips (5), pink bollworm (10), mealybug (4) |
| **Rules** | **71 automated tests** (`npm test`): every pest × every answer, virus and fungus paths, weather, bottle check, usage cap, message limits, map data |
| **Map data** | 61 tehsils from the official scouting report; the spots-visited column sums to the report’s own total (4,407) |
| **Photo accuracy** | **7/7 correct** on the first labelled test set ([`evals/results.md`](evals/results.md)): leaf curl virus 3/3, whitefly 1/1, unrelated leaf problems 3/3 correctly refused. *Small sample; growing.* |
| **Safety** | Drawings and screenshots are rejected; low-confidence photos get “send a clearer photo”; every bottle reply says only a lab can test what’s inside |

## Impact and viability

- **For the farmer:** if the official threshold cuts even 40% of sprays, that’s **≈ PKR 5,000 saved per acre per season** *(our estimate from PACRA’s spend figure, not yet measured with farmers)*.
- **Cost to run:** each photo check runs on Google Gemini’s **free tier** (with an automatic fallback across models when one is busy), on free Vercel hosting. The paid tier would cost a fraction of a rupee per check.
- **Who pays at scale:** the Punjab Agriculture Department and the **Kissan Card** programme, which lends about a million farmers interest-free credit partly *for pesticide*: every wasted spray is wasted public credit. Never pesticide sales.
- **Bigger than one farmer:** every check is an anonymous, located pest report, a free early-warning feed for the Pest Warning directorate, which today publishes its scouting weekly as a PDF.
- **Scales beyond Pakistan:** 5 in 6 farms worldwide are under 2 hectares. Crops, thresholds and language are data, not code.

## Under the hood

<img src="docs/tech-stack.png" width="760" alt="Tech stack: Next.js and React frontend, Next.js API routes and a rules engine on the backend, Google Gemini vision AI with Claude as backup, Open-Meteo and Upstash Redis; flow: photo, Gemini sees, official rules decide, Urdu answer" />

```mermaid
flowchart LR
    F["👨‍🌾 Farmer's phone<br/>(web app, Urdu)"] -->|leaf or bottle photo| API["Next.js API<br/>on Vercel"]
    API --> V["vision.ts<br/>Gemini (free tier, fallback chain)<br/>or Claude"]
    V -->|"what it sees only"| D["decide.ts<br/>official thresholds"]
    K[("knowledge.ts<br/>Punjab ETLs, products, doses,<br/>each with its source")] --> D
    D --> M["messages.ts<br/>Urdu + English"]
    API --> W["weather.ts<br/>Open-Meteo: rain, wind"]
    API --> B["bottle.ts<br/>label vs official list"]
    K --> B
    S[("scouting.ts<br/>Pest Warning report,<br/>61 tehsils")] --> MAP["/map<br/>Leaflet + OSM"]
    M --> F
    WA["WhatsApp Cloud API<br/>(built, awaiting Meta verification)"] -.-> API
```

| Layer | Files |
|---|---|
| Web app (chat UI, camera, map) | [`src/app/page.tsx`](src/app/page.tsx), [`src/app/map/page.tsx`](src/app/map/page.tsx) |
| Decision rules | [`decide.ts`](src/lib/decide.ts), [`knowledge.ts`](src/lib/knowledge.ts), [`bottle.ts`](src/lib/bottle.ts) |
| AI vision (switchable provider) | [`vision.ts`](src/lib/vision.ts), [`vision-gemini.ts`](src/lib/vision-gemini.ts), [`vision-claude.ts`](src/lib/vision-claude.ts) |
| Weather, map data, usage cap | [`weather.ts`](src/lib/weather.ts), [`scouting.ts`](src/lib/scouting.ts), [`limits.ts`](src/lib/limits.ts) |
| WhatsApp channel | [`src/app/api/whatsapp/route.ts`](src/app/api/whatsapp/route.ts), [`whatsapp.ts`](src/lib/whatsapp.ts) |

## Roadmap

| Next | Status |
|---|---|
| **WhatsApp** | Integration built; our server already receives farmers’ messages. Replies switch on after Meta business verification (our new account was locked pending verification). |
| **Registered-dealer check** | Using Punjab’s official list of registered pesticide distributors (Nov 2026) |
| **More crops** | Official thresholds already exist for rice, sugarcane, maize and vegetables |
| **Weekly map updates** | Load each new Pest Warning scouting report automatically |
| **Voice** | Urdu voice replies for farmers who can’t read |
| **Partnership** | Punjab Agriculture Department / Kissan Card |

## Honest limits

- Photo identification can be wrong; the test set is still small. Unsure photos get “send a clearer photo”.
- Wheat rust fungicides are listed without doses (2023 advisory); wheat aphid has no official product list in our sources yet, so it gets “use a registered insecticide, confirm with your agriculture officer”.
- Some pests on the official table (mites, spotted/American bollworm, armyworm, dusky cotton bug) aren’t covered yet; they get “not on our list, call the helpline”.
- Weather rules (no rain within 12 h, wind ≤ 15 km/h) are general good spraying practice, not official values.
- The bottle check reads the **label**; it can’t detect a counterfeit with a correct label. Only a lab can.
- The free AI tier allows about 20 checks per model per day; the app spreads requests across models and caps public use.

## Run it

```bash
npm install
cp .env.example .env.local      # add GEMINI_API_KEY (free at aistudio.google.com)
npm test                        # 71 tests
npm run dev                     # http://localhost:3000
npm run try -- leaf.jpg below   # one photo from the command line
npm run eval                    # accuracy on evals/photos/<expected-answer>/*.jpg
```
WhatsApp setup (Meta Cloud API): [docs/WHATSAPP_SETUP.md](docs/WHATSAPP_SETUP.md).

## External APIs and libraries (disclosure)

| What | Used for |
|---|---|
| **Gemini API** (Google; `gemini-3.6-flash` first, automatic fallback to other Gemini models) via `@google/genai` | Reading leaf photos and pesticide labels (JSON-schema output); free tier |
| **Claude API** (Anthropic, `claude-opus-5-5`) via `@anthropic-ai/sdk` | Optional alternative/backup provider for the same photo tasks |
| **WhatsApp Cloud API** (Meta) | WhatsApp channel (built; replies pending Meta business verification) |
| **Open-Meteo Forecast API** (free, no key) | Rain and wind check before spraying |
| **Leaflet** + **OpenStreetMap** tiles | Outbreak map |
| **Upstash Redis** (optional, free tier) | Shared usage-cap counters and anonymised query counts |
| Next.js, React, Zod, `@vercel/functions`, `next/font` (Noto Nastaliq Urdu) | Web app, API routes, validation, Urdu typography |
| Vitest, tsx, TypeScript | Tests and scripts |
| Vercel | Hosting |

## Data sources

- **Economic threshold levels:** Directorate General Pest Warning & Quality Control of Pesticides, Punjab (agripunjab.gov.pk), checked 28 Nov 2026.
- **Cotton products, doses and non-chemical advice; tehsil scouting for the map:** the same directorate’s Weekly Pest Scouting Report of Cotton, 1st week Oct 2026.
- **Wheat rust fungicides:** Agriculture Department Punjab advisory (Feb 2023).
- **Helplines** 0800-15000 / 0800-29000: agripunjab.gov.pk.
- Problem statistics: World Bank, Competition Commission of Pakistan, PACRA, Phytopathology (2025), SDPI and BMC Public Health studies.
- Evaluation test images (sourced by Muhammad Dawood Ali Khan):
- Wheat (yellow rust, brown rust, healthy): "Wheat disease images (small dataset)",
  Long, Hartley, Morris & Brown, John Innes Centre, CC BY 4.0:
  https://zenodo.org/records/7573133
- Cotton (jassid, mealybug, healthy): COT-AD dataset on Kaggle:
  https://www.kaggle.com/datasets/aamaanakbar/cot-ad1
- Cotton mealybug: Roboflow Universe:
  https://universe.roboflow.com/myworkspace-bg7vm/cotton-mealy-bug
- Cotton jassid (152 images): Roboflow Universe:
  https://universe.roboflow.com/hc147/cotton-jassid
---

<div align="center">

🥈 **2nd place, Capital Youth Expo 2026 Hackathon** · 04-HK · Track 4: Smart Agriculture & Climate<br/>
Built during the official window (Nov 16–28, 2026) · final pitch Dec 2, 2026

**Team OMNIX**

Abdul Hannan (team lead) · Areeba Syed · Muhammad Dawood Ali Khan · Syeda Rida e Zainab

*Decision support, not a substitute for the Agriculture Department. We sell no pesticide and store no phone numbers or photos.*

</div>
