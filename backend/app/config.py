from typing import List
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    ocr_provider: str = "easyocr"
    trocr_model: str = "microsoft/trocr-base-handwritten"
    allowed_origins: str = "http://localhost:3000,http://localhost:5173"
    max_upload_mb: int = 12

    database_host: str = ""
    database_port: int = 5432
    database_name: str = ""
    database_user: str = ""
    database_password: str = ""

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
