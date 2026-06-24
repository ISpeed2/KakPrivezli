import os

# === Заполни эти значения ===
# Токен бота от @BotFather
BOT_TOKEN = os.getenv("BOT_TOKEN", "8830296203:AAF5gvZwtJNK_D9lrn2-41xYx7MRG1wv_o8")

# Твой Telegram ID (узнать у @userinfobot) — сюда будут приходить заказы и отзывы
ADMIN_ID = int(os.getenv("ADMIN_ID", "1050877505"))

# Публичный HTTPS-адрес, где лежит мини-апка (папка webapp/).
# Для теста — ngrok, для боевого — GitHub Pages / Netlify / свой хостинг.
# Важно: адрес должен начинаться с https:// и отдавать index.html
WEBAPP_URL = os.getenv("WEBAPP_URL", "https://washhouse-flaccid-calculus.ngrok-free.dev/?v=3")
