from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Diplom Trading Terminal API"
    app_host: str = "0.0.0.0"
    app_port: int = 8000
    debug: bool = False

    cors_origins: str = "http://localhost:5173"

    bybit_api_key: str = ""
    bybit_api_secret: str = ""
    bybit_use_testnet: bool = True
    bybit_recv_window: int = 5000

    telegram_api_id: int = 0
    telegram_api_hash: str = ""
    telegram_phone: str = ""
    telegram_session_name: str = "telegram_session"
    telegram_channels: str = ""

    news_poll_interval_seconds: int = 300

    openrouter_api_key: str = ""
    openrouter_model: str = "stepfun/step-3.5-flash:free"

    database_url: str = "sqlite+aiosqlite:///./app.db"

    def cors_origin_list(self) -> list[str]:
        return [value.strip() for value in self.cors_origins.split(",") if value.strip()]

    def telegram_channel_list(self) -> list[str]:
        return [value.strip() for value in self.telegram_channels.split(",") if value.strip()]


settings = Settings()
