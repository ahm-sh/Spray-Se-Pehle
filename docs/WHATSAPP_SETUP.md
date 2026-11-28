# WhatsApp setup (free: Meta WhatsApp Cloud API test number)

Cost: **free**. Meta gives every developer app a test WhatsApp number that can message **up to 5 phone numbers you verify**. Replies to a user who messaged you first are free, which is all this bot does. No business verification is needed for the hackathon.

Meta renames menus often; if a label differs slightly, look for the closest match.

## 0. Deploy first
The webhook check calls your live site, so deploy the code to Vercel before step 4. Your URL will look like `https://spray-se-pehle.vercel.app`. Use the **production** domain: Vercel's deployment protection can block Meta from reaching preview URLs.

## 1. Create the Meta app (5 min)
1. Go to **developers.facebook.com** and log in with Facebook.
2. **My Apps → Create app**.
3. Use case: **Connect with customers through WhatsApp** (app type: *Business*). Name it `Spray Se Pehle`.
4. If asked, create or select a **Business portfolio** (just your name is fine).

## 2. Get the test number and IDs
In the app: **WhatsApp → API Setup** (sometimes "Quickstart").
- **Temporary access token**: lasts 24 hours (step 6 makes a permanent one).
- **Phone number ID**: of the test "From" number. *(Not the phone number itself.)*
- Under **To**, choose **Manage phone number list**, add **your WhatsApp number** (+92…), and enter the code WhatsApp sends you. Add up to 4 more (teammates, a farmer relative, the demo phone).
- Optional: press **Send message** to receive the `hello_world` template and confirm it works. Save the test number in your contacts.

App secret: **App settings → Basic → App secret → Show**.

## 3. Add the keys to Vercel
Vercel → your project → **Settings → Environment Variables** (Production):

| Name | Value |
|---|---|
| `GEMINI_API_KEY` | free, from aistudio.google.com → Get API key |
| `VISION_PROVIDER` | `gemini` (free) or `claude` (paid) |
| `ANTHROPIC_API_KEY` | only if using Claude: console.anthropic.com → API keys |
| `WHATSAPP_TOKEN` | the access token (temporary for now) |
| `WHATSAPP_PHONE_NUMBER_ID` | Phone number ID from step 2 |
| `WHATSAPP_VERIFY_TOKEN` | **any secret phrase you make up**, e.g. `spray-se-pehle-7429` |
| `WHATSAPP_APP_SECRET` | App secret from step 2 |
| `GRAPH_API_VERSION` | `v23.0` |

Then **Deployments → ⋯ → Redeploy** (env changes only apply after a redeploy).

Check: open `https://<your-domain>/api/health`. Every item under `configured` should be `true` except `mapStorage`.

## 4. Connect the webhook
In the Meta app: **WhatsApp → Configuration → Webhook → Edit**
- **Callback URL:** `https://<your-domain>/api/whatsapp`
- **Verify token:** the same phrase as `WHATSAPP_VERIFY_TOKEN`
- Press **Verify and save**. (It fails if the site isn't deployed or the phrase doesn't match.)

Then under **Webhook fields → Manage**, **subscribe to `messages`**. Without this, nothing arrives.

## 5. Test
From your verified WhatsApp, send **"hi"** to the test number: you get the welcome message. Then send a **cotton or wheat leaf photo**.

## 6. Make the token permanent (do this before the finale)
The temporary token dies after 24 hours and the bot goes silent.
1. **business.facebook.com → Settings → Users → System users → Add**. Name: `spray-bot`, role **Admin**.
2. **Assign assets**: your app (full control) and your WhatsApp account (full control).
3. **Generate new token** → select the app → expiry **Never** → permissions `whatsapp_business_messaging` and `whatsapp_business_management`.
4. Put it in Vercel as `WHATSAPP_TOKEN` and **redeploy**.

## Troubleshooting
| Symptom | Likely cause |
|---|---|
| "Verify and save" fails | Site not deployed, wrong URL path (`/api/whatsapp`), or the verify token doesn't match Vercel's |
| Messages reach the number but no reply | `messages` field not subscribed; or check **Vercel → Logs** for the error |
| Log shows error `131030` | The sender's number isn't in the verified "To" list |
| Log shows error `190` / "expired" | Temporary token expired: do step 6 |
| Reply says "couldn't answer right now" | The AI key for the chosen `VISION_PROVIDER` is missing, out of credit, or (Gemini free tier) rate-limited; see `/api/health` and Vercel logs |
| Webhook returns 401 | `WHATSAPP_APP_SECRET` doesn't match the app's secret |
