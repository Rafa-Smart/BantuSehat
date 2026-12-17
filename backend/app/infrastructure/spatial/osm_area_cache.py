from collections import OrderedDict
from dataclasses import dataclass
from time import monotonic

from app.domain.entities.facility import FacilityType, HealthcareFacility

AreaKey = tuple[float, float, FacilityType | None]


@dataclass(frozen=True)
class CachedArea:
    radius_meters: int
    expires_at: float
    facilities: tuple[HealthcareFacility, ...]


class OsmAreaCache:
    def __init__(self) -> None:
        self._areas: OrderedDict[AreaKey, CachedArea] = OrderedDict()

    def get(self, area: AreaKey) -> CachedArea | None:
        entry = self._areas.get(area)
        if entry is not None:
            if monotonic() >= entry.expires_at:
                del self._areas[area]
                return None
            self._areas.move_to_end(area)
        return entry

    def put(self, area: AreaKey, radius: int, facilities: list[HealthcareFacility]) -> None:
        current = self.get(area)
        if current is not None and current.radius_meters > radius:
            return
        self._areas[area] = CachedArea(radius, monotonic() + 180, tuple(facilities))
        self._areas.move_to_end(area)
        if len(self._areas) > 64:
            self._areas.popitem(last=False)
