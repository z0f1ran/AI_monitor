# Diplom Trading Terminal 2026

Fullstack trading terminal для спот-торговли на Bybit с live-графиком, техническими индикаторами, новостями из Telegram и AI-аналитикой.

---

## Технологический стек

| Слой | Технологии |
|------|-----------|
| Frontend | React 18 + TypeScript + Vite + Recharts + Axios |
| Backend | FastAPI + SQLAlchemy (async) + SQLite + HTTPX |
| Данные | Bybit V5 REST API, Telegram User API (Telethon) |
| AI | OpenRouter API (бесплатная модель stepfun/step-3.5-flash) |

---

## Что реализовано

- **График** — свечной график с выбором 700+ USDT-пар и таймфрейма (1m–1D)
- **Индикаторы** — 10 индикаторов: Last Price, SMA20/EMA50, RSI14, MACD, ATR14, Bollinger %B, Stochastic, CCI20, VWAP, OBV со сигналами buy/sell/neutral и мини-графиками
- **Заявки** — рыночные Buy/Sell через Bybit API с отображением эквивалента в USD
- **Активы** — баланс кошелька Bybit (Unified Account)
- **Новости** — сбор новостей из Telegram каналов каждые 5 минут, хэштеги / кэштеги
- **AI-аналитика** — анализ рынка и новостей через OpenRouter (GPT-совместимый API)
- **Drag & drop** интерфейс на react-grid-layout с изменением размеров панелей

---

## Требования

- **Python 3.11+**
- **Node.js 20+** и **npm**
- Аккаунт **Bybit** (testnet или mainnet)
- Аккаунт **Telegram** (для User API)
- (Опционально) **OpenRouter** API-ключ для AI-блока

---

## Быстрый старт

### 1. Backend

```bash
cd backend

# Создать виртуальное окружение
python -m venv .venv

# Активировать (Windows)
.venv\Scripts\activate

# Установить зависимости
pip install -r requirements.txt

# Скопировать и заполнить конфиг
copy .env.example .env
# — отредактируй .env (см. раздел «Переменные окружения» ниже)

# Создать сессию Telegram (нужно сделать один раз)
python create_telegram_session.py

# Запустить сервер
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 2. Frontend

```bash
cd frontend

# Скопировать конфиг
copy .env.example .env
# — при необходимости измени VITE_API_BASE_URL

npm install
npm run dev
```

Открыть: [http://localhost:5173](http://localhost:5173)

---

## Переменные окружения

### backend/.env

```env
# === Общее ===
APP_NAME=Diplom Trading Terminal API
APP_HOST=0.0.0.0
APP_PORT=8000
DEBUG=false

# Разрешённые origins для CORS (адрес фронтенда)
CORS_ORIGINS=http://localhost:5173

# === Bybit API ===
# Создать на https://www.bybit.com/app/user/api-management
# Нужны права: Read (обязательно), Trade (для заявок), Wallet (для баланса)
BYBIT_API_KEY=your_api_key_here
BYBIT_API_SECRET=your_api_secret_here

# true = testnet (https://testnet.bybit.com), false = mainnet
BYBIT_USE_TESTNET=true
BYBIT_RECV_WINDOW=5000

# === Telegram ===
# Получить на https://my.telegram.org/apps → создать приложение
TELEGRAM_API_ID=12345678
TELEGRAM_API_HASH=abcdef1234567890abcdef1234567890

# Номер телефона в формате +7XXXXXXXXXX
TELEGRAM_PHONE=+79001234567

# Имя файла сессии (без расширения .session)
TELEGRAM_SESSION_NAME=telegram_session

# Каналы через запятую — username (без @) или числовой id
# Примеры: crypto_channel,another_news,1234567890
TELEGRAM_CHANNELS=durov,telegram

# Интервал сбора новостей в секундах (300 = каждые 5 минут)
NEWS_POLL_INTERVAL_SECONDS=300

# === OpenRouter (AI-блок) ===
# Регистрация: https://openrouter.ai — есть бесплатные модели
# Оставь пустым — AI будет работать в режиме встроенного аналитика без LLM
OPENROUTER_API_KEY=sk-or-...
OPENROUTER_MODEL=stepfun/step-3.5-flash:free

# === База данных ===
DATABASE_URL=sqlite+aiosqlite:///./app.db
```

### frontend/.env

```env
# Базовый URL backend API
VITE_API_BASE_URL=http://localhost:8000
```

---

## Настройка Telegram

1. Перейти на [https://my.telegram.org/apps](https://my.telegram.org/apps)
2. Войти и создать новое приложение — получишь `api_id` и `api_hash`
3. Заполнить `TELEGRAM_API_ID`, `TELEGRAM_API_HASH`, `TELEGRAM_PHONE` в `backend/.env`
4. Указать каналы в `TELEGRAM_CHANNELS` (username без `@`, через запятую)
5. Запустить однократно:
   ```bash
   cd backend && .venv\Scripts\activate && python create_telegram_session.py
   ```
   Вводишь код из SMS/Telegram, при 2FA — ещё пароль. После этого файл `telegram_session.session` создаётся и переспрашивать не нужно.

---

## Настройка Bybit API

1. Войти на [bybit.com](https://www.bybit.com) (или [testnet.bybit.com](https://testnet.bybit.com) для теста)
2. Профиль → API Management → Create New Key
3. Выбрать «System-generated API Keys»
4. Права: **Read-Write** для Orders и Wallet; Read — для Market
5. IP-ограничение: можно оставить пустым или добавить свой IP
6. Скопировать ключ и секрет в `backend/.env`

> **Важно:** при `BYBIT_USE_TESTNET=true` ключи от testnet не работают на mainnet и наоборот.

---

## Структура проекта

```
Diplom_2026/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app + lifespan
│   │   ├── config.py            # Pydantic Settings
│   │   ├── db.py                # SQLAlchemy engine + session
│   │   ├── models.py            # ORM модели (NewsItem)
│   │   ├── schemas.py           # Pydantic схемы запросов/ответов
│   │   ├── tasks.py             # Фоновый опрос новостей
│   │   ├── routers/             # FastAPI роутеры (market, orders, news, ai, assets)
│   │   ├── services/            # Bybit, News, AI сервисы
│   │   └── repositories/        # Слой доступа к БД
│   ├── create_telegram_session.py
│   ├── requirements.txt
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── App.tsx              # Главный компонент, grid-layout
    │   ├── components/          # MarketChartPanel, IndicatorsPanel, OrdersPanel, …
    │   ├── api/client.ts        # Axios-обёртки всех API-вызовов
    │   └── types.ts             # TypeScript типы
    ├── package.json
    └── .env.example
```

---

## API endpoints (backend)

| Метод | Путь | Описание |
|-------|------|---------|
| GET | `/api/market/candles` | Свечи Bybit (параметры: symbol, interval, limit) |
| GET | `/api/market/ticker` | Тикер 24h (last_price, price_24h_pct, volume) |
| GET | `/api/market/symbols` | Список всех USDT спот-пар |
| POST | `/api/orders/create` | Создать рыночный ордер |
| GET | `/api/orders/list` | История ордеров |
| GET | `/api/assets/balances` | Баланс кошелька |
| GET | `/api/news/list` | Новости из Telegram |
| GET | `/api/news/tags` | Топ хэштеги |
| POST | `/api/ai/analyze` | AI-анализ рынка |

