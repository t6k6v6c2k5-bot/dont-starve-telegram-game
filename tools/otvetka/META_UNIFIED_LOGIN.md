# Instagram API with Unified Login: notes for Otvetka

Researched 2026-11-29 against the official Meta docs (current version in the docs: **v27.0**).
Each fact links to the page it comes from. Items marked **UNCONFIRMED** are not stated in the docs and are my inference.

Main pages:
- Overview: https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login
- Get started: https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/get-started
- Auth and tokens: https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/authentication
- Permissions: https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/permissions
- Troubleshooting: https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/eligibility-and-troubleshooting
- Migration: https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/migration
- Facebook Login for Business (FLB): https://developers.facebook.com/documentation/facebook-login/facebook-login-for-business
- Webhooks setup: https://developers.facebook.com/documentation/instagram-platform/webhooks/setup
- Webhook fields: https://developers.facebook.com/documentation/instagram-platform/webhooks/fields
- Webhook payloads: https://developers.facebook.com/documentation/instagram-platform/webhooks/examples
- Private replies: https://developers.facebook.com/documentation/instagram-platform/private-replies
- Comment moderation: https://developers.facebook.com/documentation/instagram-platform/comment-moderation

(Every page also has a `.md` version: add `.md` to the URL.)

## 0. What changes compared with "Instagram Login"

| | Unified Login (new apps) | Instagram Login (what the code does now) |
|---|---|---|
| Login dialog | `https://www.facebook.com/dialog/oauth` + `config_id` | `https://www.instagram.com/oauth/authorize` + `scope` |
| Code exchange | `GET https://graph.facebook.com/v27.0/oauth/access_token` | `POST https://api.instagram.com/oauth/access_token` |
| Token | Business Integration System User (BISU) token, shown as "System-user access token (SUAT)" | Instagram User token (short-lived, then 60-day long-lived) |
| API host | `graph.facebook.com` | `graph.instagram.com` |
| `/me` | the business integration system user, **not** the IG account | the IG account |
| Permissions | `instagram_*` | `instagram_business_*` |
| Facebook Page | not required | not required |
| Business portfolio | **required** (client picks one in the dialog) | not required |

Source: overview, migration, and https://developers.facebook.com/documentation/instagram-platform/overview#which-api-is-right-for-my-app.
"Instagram User access tokens and `graph.instagram.com` don't work with the Instagram API with Unified Login." (webhooks/setup#unified-login)

App requirements: use case "Manage messaging & content on Instagram", app owned by a business portfolio, uses Facebook Login for Business (new apps do so automatically). Test users are not supported; test with a real professional account invited as "Instagram Tester" (get-started).

## (a) OAuth flow and tokens

### Configuration
Create it in **Use cases > Manage messaging & content on Instagram > Customize > API setup with Unified login > Configure your app > Create new configuration**. Its ID is `config_id` (not a secret). The default configuration requests an Instagram account (required), an ad account (the client can skip it), `instagram_basic` and `instagram_manage_messages` (required), plus `instagram_manage_comments`, `instagram_content_publish`, `ads_management` and `ads_read`. Use **Edit permissions** to remove the ones you don't need. The configuration must have the **Instagram Login Compatible** label, or clients won't see the Instagram login option. Save the HTTPS **Redirect URL** in the same panel. (get-started#configuration, eligibility-and-troubleshooting)

**Token type for a SaaS: keep "System-user access token (SUAT)", expiration "Never".**
- Unified Login always issues a BISU token: "Your app receives a Business Integration System User Access Token. The App Dashboard shows this as System-user access token (SUAT)." (authentication)
- FLB: BISU tokens are "for programmatic, automated actions on your business clients' assets without having to rely on input from an app user", for example "Sending automated responses". User access tokens are for real-time actions a user triggers, are short-lived, and inherit the user's access. (FLB, "Supported access tokens" and "Comparison")
- A community report says that in a User-access-token configuration no permissions can be selected (https://github.com/gitroomhq/postiz-app/issues/2350, not official).

### Login URL
```
https://www.facebook.com/dialog/oauth?client_id=<META_APP_ID>
  &config_id=<CONFIG_ID>
  &redirect_uri=<REDIRECT_URI>            # must equal the one saved in the configuration
  &response_type=code                     # required: BISU tokens use the authorization-code grant only
  &state=<CSRF>                           # standard manual-flow parameter
  &display=popup                          # optional
  &prompt=login                           # optional: always show both the Facebook and Instagram options
```
Do **not** send `scope`. FLB says: "`config_id` has replaced `scope` (which should not be used)". The JS SDK also needs `override_default_response_type: true`, but a hand-built URL does not. (get-started#login-button; FLB "Business integration system user access token configurations"; `state`: https://developers.facebook.com/documentation/facebook-login/guides/advanced/manual-flow)

### Code exchange (server-to-server)
```
GET https://graph.facebook.com/v27.0/oauth/access_token
    ?client_id=<META_APP_ID>&client_secret=<META_APP_SECRET>
    &redirect_uri=<REDIRECT_URI>&code=<CODE>
```
- Use the **Meta app ID and secret** (App settings > Basic), not the Instagram app ID and secret. (get-started#exchange-code)
- The Unified Login page leaves `redirect_uri` out, but the manual-flow page says it "is required and must be the same" as the one in the dialog. Send it. (manual-flow#exchangecode)
- Response: `{"access_token": ..., "token_type": ..., "expires_in": ...}`. There is no short-to-long-lived exchange step.

### Getting the client's IDs (after the exchange)
```
GET https://graph.facebook.com/v27.0/me?fields=client_business_id&access_token=<TOKEN>
  -> {"client_business_id": "...", "id": "<APP_SCOPED_ID>"}
GET https://graph.facebook.com/v27.0/me/assigned_instagram_accounts?fields=id,username&access_token=<TOKEN>
  -> {"data":[{"id":"<INSTAGRAM_ACCOUNT_ID>","username":"..."}], "paging":{...}}
```
- A client can share several IG accounts, and one token covers all of them. Store the token with `client_business_id`, every IG account ID and the `config_id`. Store the token in a variable-length column. (get-started#instagram-account-ids, authentication "Store the access token")
- Use that `id` in every path. It is the same ID that arrives as `entry.id` in webhooks (see c).
- **Known risk (community, unresolved, Nov 2026):** for an app that has not passed App Review, the dialog reports success but `/me/assigned_instagram_accounts` comes back empty (`debug_token` shows no `target_ids`). https://developers.facebook.com/community/threads/2079402412776946/ . Handle an empty list: show "reconnect" and log the response of `debug_token`.

### Lifetime and refresh
- Expiration is set in the configuration (BISU tokens default to never expiring). The token belongs to the client's business portfolio, not to the person who logged in. (authentication "Expiration"; FLB "Comparison")
- The token stops working if the client removes the app from their portfolio (Business Settings > Integrations > Connected apps) or moves the IG account to another portfolio. In that case, stop retrying and ask the client to reconnect. (authentication; troubleshooting)
- Management and refresh: `POST https://graph.facebook.com/v27.0/<CLIENT_BUSINESS_ID>/system_user_access_tokens` with `appsecret_proof`, plus `fetch_only=true` or `set_token_expires_in_60_days`, `asset`, `scope`. This needs `business_management`. (FLB #bisu-token-api) With an expiration of "Never" you don't need it, so you can leave `business_management` out.

## (b) Facebook Page? Host?

- **No Page is needed** for the API: "Your clients don't need a Facebook Page." (overview)
- **Exception for messaging webhooks (temporary limitation):** if the client shares the IG account but **not its linked Page**, `messages` webhooks (and other `instagram_manage_messages` fields) may not arrive, even if the subscription returns success and the Dashboard test works. Meta's workaround is a **second configuration** that requests the linked Page asset and `pages_show_list` (Advanced Access needed). That configuration forces Facebook login. Keep the Instagram-compatible configuration for other clients. Accounts that have no Page don't need one. To recover missed DMs: `GET /{ig-user-id}/conversations?fields=messages{id,created_time,from,to,message}`. (webhooks/setup#unified-login; troubleshooting) The docs don't say whether `comments` webhooks are affected; they list only the messaging fields.
- **Host for everything: `graph.facebook.com`** with the BISU token and an explicit IG account ID (never `/me`). (authentication "Make API requests"; private-replies; comment-moderation)

```
# Private reply to a comment (once per comment, within 7 days; needs instagram_manage_messages + instagram_manage_comments + instagram_basic)
POST https://graph.facebook.com/v27.0/<IG_ID>/messages
Authorization: Bearer <TOKEN>
{"recipient":{"comment_id":"<COMMENT_ID>"},"message":{"text":"..."}}
 -> {"recipient_id":"<IGSID>","message_id":"..."}

# DM reply to a user who wrote (24h window)
POST https://graph.facebook.com/v27.0/<IG_ID>/messages
{"recipient":{"id":"<IGSID>"},"message":{"text":"..."}}

# Public reply to a comment (instagram_manage_comments)
POST https://graph.facebook.com/v27.0/<COMMENT_ID>/replies   message=<text>
 -> {"id":"..."}

# List media (instagram_basic)
GET https://graph.facebook.com/v27.0/<IG_ID>/media?fields=id,caption,permalink,timestamp&limit=25
```
Private replies: only one message per comment, within 7 days (for Live, only during the broadcast). Follow-ups are allowed only after the user replies, within 24 h. (private-replies "Limitations") The DM send with `recipient.id` on graph.facebook.com is **UNCONFIRMED** by a Unified-specific page, but the private-replies page documents `/<IG_ID>/messages` on `graph.facebook.com` for Unified Login, and the overview lists Messaging as "Supported".

## (c) Webhooks

- Callback URL, verify token and fields are set in **API setup with Unified login > Configure webhooks**. The verification GET uses `hub.mode=subscribe`, `hub.verify_token` and `hub.challenge` (echo the challenge). The app must be **Live** to receive notifications for app users. (webhooks/setup)
- **Object: `instagram`**, not `page`. Unified Login apps receive the "Facebook Login for Business objects". `entry.id` = **the client's Instagram professional account ID**. (webhooks/examples)
- **Subscribe each shared account** after it connects, on the IG account, **not** on a Page:
  ```
  POST https://graph.facebook.com/v27.0/<IG_ID>/subscribed_apps
       subscribed_fields=comments,messages&access_token=<BISU_TOKEN>
   -> {"success": true}
  ```
  (webhooks/setup#unified-login). Fields can't be selected per account; every account receives every field selected for the app.
- Fields and their permissions under Unified Login: `comments`, `live_comments`, `mentions` need `instagram_manage_comments`; `messages`, `messaging_postbacks`, `messaging_seen`, `messaging_referral`, `message_reactions` need `instagram_manage_messages`. (webhooks/fields#unified-login) `comments` needs **Advanced Access**, and comment notifications arrive only for **public** accounts. (webhooks/setup "Limitations")
- **Signature:** header `X-Hub-Signature-256: sha256=<hex>`, an HMAC-SHA256 of the raw body keyed with the **Meta App Secret** (App settings > Basic). (webhooks/setup#validate-payloads) That is the same secret as `client_secret` in the code exchange, not the old "Instagram app secret". Return 200 quickly. Retries last for up to 36 h, so deduplicate.
- Comment payload (Unified/FLB example):
  ```json
  {"object":"instagram","entry":[{"id":"<IG_ID>","time":0,"changes":[{"field":"comments","value":{
     "from":{"id":"<IGSID>","username":"..."},"comment_id":"<COMMENT_ID>","parent_id":"<if reply>",
     "text":"...","media":{"id":"<MEDIA_ID>","media_product_type":"..."}}}]}]}
  ```
  Note that the Unified example names the field `comment_id`, while the Instagram Login example uses `id`. **UNCONFIRMED** which one live traffic uses, so read `value.get('comment_id') or value.get('id')`.
- Messages payload: `entry[].messaging[]` with `sender.id`, `recipient.id`, `message.mid`, `message.text`, `is_echo`. This is documented for Business Login for Instagram. The docs give no separate Unified example for `messages`, so **UNCONFIRMED**, but it is the same format as the Messenger-platform IG messaging. Keep parsing `entry.messaging`.

## (d) Permissions, App Review, Tech Provider

Request these in the **configuration** (not in `scope`):
- `instagram_basic` (required; needed for `/me/assigned_instagram_accounts` and `/media`)
- `instagram_manage_comments` (comments webhook, `/replies`)
- `instagram_manage_messages` (DMs and private replies; private replies need it together with manage_comments)
- Remove `instagram_content_publish`, `ads_management` and `ads_read` unless you need them. They add App Review work, and the ad account step can be skipped anyway.
- `pages_show_list`: only for the second "linked Page" configuration (the messaging webhook workaround).
- `business_management`: only if you use the BISU token-management API (not needed with "Never" expiration).
- `pages_manage_metadata` / `pages_read_engagement`: **not needed** under Unified Login. They are required only for the old Facebook-Login/Page setup (webhooks/fields "Other Instagram API setups").

Mapping from the current code: `instagram_business_basic` becomes `instagram_basic`, `instagram_business_manage_messages` becomes `instagram_manage_messages`, and `instagram_business_manage_comments` becomes `instagram_manage_comments`. (permissions)

Access levels:
- Saving the configuration gives **Standard Access**, which only works for people with a role on the app (and Instagram Testers).
- Connecting other customers needs **Advanced Access to every permission in the configuration (App Review)**, **Live mode** and **Business Verification**. (permissions "Access levels and App Review"; overview "Access levels"; webhooks/setup requirements)
- FLB also requires **Advanced Access to `public_profile`** before going live. (FLB FAQ)
- "Human Agent" (7-day human-agent message tag) is a separately reviewable feature. (app-review: https://developers.facebook.com/documentation/instagram-platform/app-review)
- **Tech Provider:** FLB describes BISU tokens as "Tech Providers only", and App Review lists the "Tech Provider, app serves multiple businesses" scenario as needing Advanced Access and App Review. The app must belong to **your own** business portfolio, separate from the clients' portfolios. (FLB "Requirements", "Comparison"; app-review) I could not confirm a separate "Tech Provider" registration step beyond Business Verification and App Review for Instagram (**UNCONFIRMED**).

## Minimal Flask flow (sketch)
```python
GRAPH = f"https://graph.facebook.com/{GRAPH_VER}"          # v27.0
url = 'https://www.facebook.com/dialog/oauth?' + urlencode({'client_id': META_APP_ID, 'config_id': IG_CONFIG_ID,
      'redirect_uri': REDIRECT, 'response_type': 'code', 'state': state, 'prompt': 'login'})
tok = requests.get(f'{GRAPH}/oauth/access_token', params={'client_id': META_APP_ID, 'client_secret': META_APP_SECRET,
      'redirect_uri': REDIRECT, 'code': code}).json()['access_token']
biz = requests.get(f'{GRAPH}/me', params={'fields': 'client_business_id', 'access_token': tok}).json()
accs = requests.get(f'{GRAPH}/me/assigned_instagram_accounts', params={'fields': 'id,username', 'access_token': tok}).json()['data']
for a in accs:   # one channel row per IG account, same token
    requests.post(f"{GRAPH}/{a['id']}/subscribed_apps", data={'subscribed_fields': 'comments,messages', 'access_token': tok})
```
