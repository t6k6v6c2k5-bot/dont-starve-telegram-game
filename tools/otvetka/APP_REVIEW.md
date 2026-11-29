# Otvetka — тексты для Meta App Review (вставлять как есть, на английском)

## App description (если спросят)
Otvetka is a comment-to-DM automation tool for Instagram professional accounts. An account owner connects their own
Instagram account via Facebook Login for Business, sets a keyword (e.g. "GUIDE") and a reply text. When someone comments
the keyword under the owner's post or reel, Otvetka sends one private reply to that commenter and an optional short public
reply under the comment. Owners can turn automations on/off, see how many times each one fired, and disconnect at any time.
Website: https://otvetka-web-production.up.railway.app — Privacy: /privacy — Data deletion: /data-deletion

## instagram_basic
Otvetka uses instagram_basic to read the connected professional account's ID and username (to show which account is
connected in the dashboard and to route webhook events to the right account) and to list the account's own media
(caption and permalink) so the owner can choose which post or reel an automation applies to. We do not store media content.

## instagram_manage_comments
Otvetka receives the "comments" webhook for the owner's own posts and reels to detect comments that contain the keyword
the owner configured. For a matching comment it posts one short public reply under that comment on behalf of the owner
(e.g. "Sent you a DM 👌"). We only read comments on media of accounts that connected Otvetka and only act on comments
that match the owner's keywords; each comment is answered at most once.

## instagram_manage_messages
Otvetka uses instagram_manage_messages to send a single private reply (Private Replies API, recipient.comment_id) to a
person who commented the owner's keyword, with the text the owner wrote (usually a link to a free guide). It also replies
once when a person sends the keyword in Direct (within the 24-hour window). No promotional bulk messaging, no messages
to people who did not comment or message first.

## public_profile
Required by Facebook Login for Business to identify the person connecting their account.

## Screencast script (1–2 min, record on phone screen, English UI not required)
1. Open https://otvetka-web-production.up.railway.app → Log in (test account).
2. Dashboard → «+ Instagram» → Facebook Login for Business dialog → choose business portfolio and Instagram account →
   grant permissions → back in dashboard «Instagram подключён» (shows instagram_basic: username).
3. «+ Новая» → keyword «тест», scope «any post», DM text, public replies → Save.
4. Switch to a second Instagram account → open a post of the connected account → comment «тест».
5. Show the public reply appearing under the comment (instagram_manage_comments) and the private reply arriving in Direct
   of the second account (instagram_manage_messages).
6. Back in dashboard: counter «Сработала: 1»; show «Отключить» (disconnect) and the /data-deletion page.

## Test credentials for reviewers
Create a test login for reviewers in Otvetka (email + password) and paste them in the «Test credentials» field.
Reviewers need an Instagram professional test account — Meta may ask to add them as app testers.
