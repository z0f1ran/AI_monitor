import asyncio
import sys
import os

sys.path.insert(0, os.path.dirname(__file__))

from app.config import settings
from telethon import TelegramClient
from telethon.errors import SessionPasswordNeededError


async def main():
    if not settings.telegram_api_id or not settings.telegram_api_hash or not settings.telegram_phone:
        print("ERROR: Заполни TELEGRAM_API_ID, TELEGRAM_API_HASH, TELEGRAM_PHONE в .env")
        return

    print(f"Подключаемся к Telegram как {settings.telegram_phone}...")

    client = TelegramClient(settings.telegram_session_name, settings.telegram_api_id, settings.telegram_api_hash)
    await client.connect()

    if await client.is_user_authorized():
        me = await client.get_me()
        print(f"Сессия уже существует. Авторизован как: {me.first_name} (@{me.username})")
        await client.disconnect()
        return

    await client.send_code_request(settings.telegram_phone)
    code = input("Введи код из SMS / Telegram: ").strip()

    try:
        await client.sign_in(settings.telegram_phone, code)
    except SessionPasswordNeededError:
        password = input("Введи пароль двухфакторной аутентификации: ").strip()
        await client.sign_in(password=password)

    me = await client.get_me()
    print(f"Успешно авторизован как: {me.first_name} (@{me.username})")
    print(f"Сессия сохранена в файл: {settings.telegram_session_name}.session")
    await client.disconnect()


asyncio.run(main())
