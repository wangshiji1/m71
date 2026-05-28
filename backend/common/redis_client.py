import redis.asyncio as redis
import json
from typing import Optional, Any

from .config import settings


class RedisManager:
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance.redis = redis.from_url(settings.REDIS_URL, encoding="utf-8", decode_responses=True)
        return cls._instance

    async def get(self, key: str) -> Optional[str]:
        return await self.redis.get(key)

    async def set(self, key: str, value: Any, expire: Optional[int] = None):
        if isinstance(value, dict):
            value = json.dumps(value)
        await self.redis.set(key, value, ex=expire)

    async def delete(self, key: str):
        await self.redis.delete(key)

    async def exists(self, key: str) -> bool:
        return await self.redis.exists(key) > 0

    async def publish(self, channel: str, message: Any):
        if isinstance(message, dict):
            message = json.dumps(message)
        await self.redis.publish(channel, message)

    async def close(self):
        await self.redis.close()


redis_manager = RedisManager()
