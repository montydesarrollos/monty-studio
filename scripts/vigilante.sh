#!/usr/bin/env bash
# Revisa que la web esté arriba y que los datos de pago no hayan cambiado.
# Si algo falla, manda alerta a Telegram (TELEGRAM_BOT_TOKEN y TELEGRAM_CHAT_ID).
set -u
URL="${URL:-https://www.montystudio3d.com/}"
CLABE="722969010411717841"
TARJETA="5428 7808 2247 3088"
WHATSAPP="526681941106"
LINKS_OK="1QrsGjW 1VxQ1rA 1ik3v7b 1r6k3Cf 22ae3XQ 279EXkx 2gBkxeB 2punS2K 2wuzqQB"

problemas=()
html="$(curl -sS -L --max-time 30 -w '\n__HTTP__%{http_code}' "$URL" 2>&1)"
code="${html##*__HTTP__}"
html="${html%__HTTP__*}"

if [ "$code" != "200" ]; then
  problemas+=("La web no responde bien (código HTTP: $code)")
else
  grep -q "$CLABE" <<<"$html" || problemas+=("No aparece la CLABE correcta")
  grep -q "$TARJETA" <<<"$html" || problemas+=("No aparece la tarjeta OXXO correcta")
  grep -q "wa.me/$WHATSAPP" <<<"$html" || problemas+=("No aparece el WhatsApp correcto")
  otras_clabes="$(grep -oE '\b[0-9]{18}\b' <<<"$html" | sort -u | grep -v "^$CLABE$" || true)"
  [ -n "$otras_clabes" ] && problemas+=("Aparece una CLABE desconocida: $otras_clabes")
  otras_tarjetas="$(grep -oE '\b[0-9]{4} [0-9]{4} [0-9]{4} [0-9]{4}\b' <<<"$html" | sort -u | grep -v "^$TARJETA$" || true)"
  [ -n "$otras_tarjetas" ] && problemas+=("Aparece una tarjeta desconocida: $otras_tarjetas")
  otros_wa="$(grep -oE 'wa\.me/[0-9]+' <<<"$html" | sort -u | grep -v "wa.me/$WHATSAPP$" || true)"
  [ -n "$otros_wa" ] && problemas+=("Aparece un WhatsApp desconocido: $otros_wa")
  links="$(grep -oE 'mpago\.li/[A-Za-z0-9]+' <<<"$html" | sed 's#mpago.li/##' | sort -u | tr '\n' ' ' | sed 's/ $//')"
  [ "$links" != "$LINKS_OK" ] && problemas+=("Los links de Mercado Pago cambiaron: $links")
fi

if [ ${#problemas[@]} -eq 0 ]; then
  echo "Todo bien en $URL"
  exit 0
fi

msg="🚨 ALERTA web Monty Studio"$'\n'"$URL"
for p in "${problemas[@]}"; do msg+=$'\n'"• $p"; done
msg+=$'\n\n'"Revisa la web y GitHub de inmediato."
echo "$msg"
if [ -n "${TELEGRAM_BOT_TOKEN:-}" ]; then
  curl -sS --max-time 20 "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \
    --data-urlencode "chat_id=${TELEGRAM_CHAT_ID:-8941023248}" \
    --data-urlencode "text=$msg" > /dev/null
fi
exit 1
