/** Pilihan radius pencarian faskes (km), dari yang terdekat. */
export const RADAR_RADIUS_OPTIONS = [1, 3, 5, 10, 25, 50] as const;

export const RADAR_DEFAULT_RADIUS_KM = RADAR_RADIUS_OPTIONS[0];

/** Radius yang dicoba berurutan: dimulai dari pilihan pengguna, lalu naik ke yang lebih jauh. */
export function radiusLadderFrom(startKm: number): number[] {
  const larger = RADAR_RADIUS_OPTIONS.filter((radius) => radius > startKm);
  return [startKm, ...larger];
}
