export interface GpsCoords {
  latitude?: number;
  longitude?: number;
  accuracy_meters?: number;
}

/** Membaca GPS sekali (batas 4 dtk); gagal atau tidak tersedia menghasilkan objek kosong. */
export function readGps(): Promise<GpsCoords> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve({});
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy_meters: pos.coords.accuracy,
        }),
      () => resolve({}),
      { enableHighAccuracy: true, timeout: 4000, maximumAge: 15000 },
    );
  });
}
