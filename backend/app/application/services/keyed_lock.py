"""Per-key asyncio locks that disappear once nobody holds or awaits them."""

import asyncio
from weakref import WeakValueDictionary


class KeyedLock:
    """Serialize coroutines that work on the same key, e.g. one PIN-guessing target."""

    def __init__(self) -> None:
        self._locks: WeakValueDictionary[str, asyncio.Lock] = WeakValueDictionary()

    def for_key(self, key: str) -> asyncio.Lock:
        lock = self._locks.get(key)
        if lock is None:
            lock = asyncio.Lock()
            self._locks[key] = lock
        return lock
