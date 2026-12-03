"""Interchangeable private local/S3-compatible object storage boundary."""
from pathlib import Path
from typing import BinaryIO, Protocol

from backend.app.core.config import get_settings
import boto3


class Storage(Protocol):
    def put(self, key: str, data: BinaryIO, content_type: str) -> str: ...
    def delete(self, key: str) -> None: ...


class LocalStorage:
    def __init__(self, root: Path) -> None:
        self.root = root.resolve()

    def put(self, key: str, data: BinaryIO, content_type: str) -> str:
        target = (self.root / key).resolve()
        target.relative_to(self.root)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data.read())
        return str(target)

    def delete(self, key: str) -> None:
        target = (self.root / key).resolve()
        target.relative_to(self.root)
        if target.exists():
            target.unlink()

class S3Storage:
    def __init__(self, settings):
        if not settings.OBJECT_STORAGE_BUCKET or not settings.S3_ACCESS_KEY_ID or not settings.S3_SECRET_ACCESS_KEY:
            raise ValueError("S3 storage requires bucket and credentials from the secret manager")
        self.bucket = settings.OBJECT_STORAGE_BUCKET
        self.client = boto3.client("s3", endpoint_url=settings.S3_ENDPOINT_URL or None,
            region_name=settings.OBJECT_STORAGE_REGION or None,
            aws_access_key_id=settings.S3_ACCESS_KEY_ID, aws_secret_access_key=settings.S3_SECRET_ACCESS_KEY)
    def put(self, key: str, data: BinaryIO, content_type: str) -> str:
        self.client.upload_fileobj(data, self.bucket, key, ExtraArgs={"ContentType": content_type, "ServerSideEncryption": "AES256"})
        return f"s3://{self.bucket}/{key}"
    def delete(self, key: str) -> None:
        self.client.delete_object(Bucket=self.bucket, Key=key)


def get_storage() -> Storage:
    settings = get_settings()
    if settings.OBJECT_STORAGE_PROVIDER.lower() == "s3":
        return S3Storage(settings)
    return LocalStorage(settings.storage_path)
