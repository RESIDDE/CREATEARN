#!/bin/bash
# Turns on Createarn's emails. Run from the project folder: bash supabase/scripts/turn-on-email.sh
# Safe to run again. Needs .env.resend (not in git) with RESEND_API_KEY and EMAIL_FROM.
set -euo pipefail
cd "$(dirname "$0")/../.."
F=.env.resend
[ -f "$F" ] || { echo "Make $F first, with RESEND_API_KEY and EMAIL_FROM."; exit 1; }
val() { grep "^$1=" "$F" | head -1 | cut -d= -f2- | sed 's/^"//; s/"$//'; }

echo "1. Checking the Resend key with a test email to Resend's own test inbox"
OUT=$(curl -sS -w '\n%{http_code}' -K - https://api.resend.com/emails <<CURL
header = "Authorization: Bearer $(val RESEND_API_KEY)"
header = "Content-Type: application/json"
data = "{\"from\":\"$(val EMAIL_FROM)\",\"to\":[\"delivered@resend.dev\"],\"subject\":\"Createarn test\",\"text\":\"It works.\"}"
CURL
)
case "$OUT" in *$'\n'200) echo "   Resend accepted it." ;; *) echo "   Resend refused it: $OUT"; exit 1 ;; esac

echo "2. Putting the email functions and the key on Supabase (answer y; notifications start working)"
supabase functions deploy auth-email send-emails --remote --no-verify-jwt --use-api
grep -q '^SEND_EMAIL_HOOK_SECRET=' "$F" || echo "SEND_EMAIL_HOOK_SECRET=v1,whsec_$(openssl rand -base64 32)" >> "$F"
supabase secrets set --remote --env-file "$F" --yes >/dev/null
API=https://xnflmjovcxfdlfnbnfix.supabase.co/functions/v1
GOT=$(curl -sS -o /dev/null -w '%{http_code}' -X POST "$API/auth-email")
[ "$GOT" = 401 ] || { echo "   auth-email answered $GOT, expected 401 for an unsigned call. Stopping."; exit 1; }
GOT=$(curl -sS -o /dev/null -w '%{http_code}' -X POST "$API/send-emails")
[ "$GOT" = 200 ] || { echo "   send-emails answered $GOT, expected 200. Wait a minute and run this again."; exit 1; }
echo "   Done."

echo "3. Checking the live site has the code screen"
LIVE=https://www.createarn.com
FOUND=no
for js in $(curl -fsSL "$LIVE/" | grep -oE '/assets/[^"]+\.js' | sort -u); do
  curl -fsSL "$LIVE$js" | grep "one-time-code" >/dev/null && FOUND=yes
done
if [ "$FOUND" != yes ]; then
  echo "   Not yet. Deploy the latest code to $LIVE, then run this again to turn on sign-up codes."
  exit 0
fi

echo "4. Sending log-in emails through Resend (look over the change, then answer y)"
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
mkdir "$T/supabase"
cat > "$T/supabase/config.jsonc" <<'JSON'
{
  "project_id": "createarn",
  "auth": {
    "hook": {
      "send_email": {
        "enabled": true,
        "uri": "https://xnflmjovcxfdlfnbnfix.supabase.co/functions/v1/auth-email",
        "secrets": "env(SEND_EMAIL_HOOK_SECRET)"
      }
    }
  }
}
JSON
export SEND_EMAIL_HOOK_SECRET="$(val SEND_EMAIL_HOOK_SECRET)"
supabase config push --remote=xnflmjovcxfdlfnbnfix --workdir "$T"

echo "5. Turning on sign-up codes (look over the changes, then answer y)"
supabase config push --remote
echo "Done. Sign up on $LIVE with a real email to try it."
