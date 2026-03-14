# Diplom Trading Terminal

MVP fullstack приложение для спот-торговли на Bybit, просмотра свечей и индикаторов, новостей из Telegram каналов и AI-подсказок.

## Технологии

- Frontend: React + TypeScript + Vite + Recharts + Axios
- Backend: FastAPI + SQLAlchemy + SQLite + HTTPX + Telethon
- Интеграции: Bybit V5 REST API, Telegram User API

## Что уже реализовано

- Дэшборд в темной минималистичной теме
- Панель графика с выбором символа и таймфрейма
- Индикаторы на графике: SMA и EMA
- Панель рыночных заявок Buy/Sell
- Панель истории ордеров
- Панель новостей из Telegram каналов
- Периодический сбор новостей каждые 5 минут
- Хранение новостей в SQLite
- Панель активов из Bybit кошелька
- Панель AI-аналитики с прогнозным резюме
- Разделение frontend-бандла на чанки для лучшей загрузки

## Структура

- frontend: React приложение
- backend: FastAPI приложение

## Bybit V5, на что опирается интеграция

- GET /v5/market/kline
- GET /v5/market/tickers
- POST /v5/order/create
- GET /v5/order/realtime
- GET /v5/account/wallet-balance

## Быстрый старт

### 1) Backend

1. Перейти в папку backend
2. Создать виртуальное окружение
3. Установить зависимости из requirements.txt
4. Скопировать .env.example в .env и заполнить ключи
5. Запустить:

uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

### 2) Frontend

1. Перейти в папку frontend
2. Скопировать .env.example в .env
3. Убедиться, что VITE_API_BASE_URL указывает на backend
4. Запустить:

npm install
npm run dev

## Переменные окружения

### Backend

См. backend/.env.example

Критичные поля:
- BYBIT_API_KEY
- BYBIT_API_SECRET
- BYBIT_USE_TESTNET
- TELEGRAM_API_ID
- TELEGRAM_API_HASH
- TELEGRAM_SESSION_NAME
- TELEGRAM_CHANNELS

### Frontend

См. frontend/.env.example

## Важные замечания

- Для работы ордеров и активов нужны валидные ключи Bybit
- Для сбора новостей нужен Telegram User API доступ и каналы
- AI блок работает в режиме встроенного аналитического движка

## Следующие улучшения

- WebSocket поток котировок Bybit V5 для настоящего real-time
- Расширение индикаторов: RSI, MACD, Bollinger Bands
- Авторизация пользователей и роли
- Поддержка переключения testnet/mainnet в UI
- Локальный торговый журнал и продвинутый терминал режим
