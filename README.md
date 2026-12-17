# monty-studio
venta de renders y videos

## Avisos de Kapso a Telegram

`api/kapso-aviso.mjs` recibe el webhook `whatsapp.message.sent` de Kapso y manda un Telegram
cuando el bot escribe "Te comunico con un asesor" o "validamos tu pago".
Variables en Vercel: `TELEGRAM_BOT_TOKEN`, `KAPSO_WEBHOOK_SECRET` (y opcional `TELEGRAM_CHAT_ID`).
Si cambian esas frases en el prompt del bot, hay que cambiarlas también en la función.
