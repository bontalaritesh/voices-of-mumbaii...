from dataclasses import dataclass, field
from pathlib import Path
import os

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[3]

def env_bool(name: str, default: bool = False) -> bool:
    return os.environ.get(name, str(default)).lower() in ("true", "1", "yes")

@dataclass(frozen=True)
class Settings:
    app_name: str
    database_path: Path
    sarvam_api_key: str = field(default="", repr=False)
    mock_mode: bool = False
    max_clip_seconds: int = 12
    requests_per_minute: int = 30
    usage_dashboard_enabled: bool = True
    chat_input_rate: float = 10.0
    chat_output_rate: float = 25.0

def get_settings() -> Settings:
    load_dotenv(ROOT / ".env", override=False)
    default_database = "/tmp/mumbai-game.sqlite3" if os.environ.get("VERCEL") else "backend/data/game.sqlite3"
    path = Path(os.environ.get("DATABASE_PATH", default_database))
    if not path.is_absolute():
        path = ROOT / path
    return Settings(
        os.environ.get("APP_NAME", "Mumbai: Little Voices"), path,
        os.environ.get("SARVAM_API_KEY", ""),
        env_bool("MOCK_MODE"),
        max(1, min(30, int(os.environ.get("MAX_CLIP_SECONDS", "12")))),
        max(1, int(os.environ.get("SARVAM_REQUESTS_PER_MINUTE", "30"))),
        env_bool("USAGE_DASHBOARD_ENABLED", True),
        max(0, float(os.environ.get("SARVAM_CHAT_INPUT_RATE", "10"))),
        max(0, float(os.environ.get("SARVAM_CHAT_OUTPUT_RATE", "25"))),
    )
