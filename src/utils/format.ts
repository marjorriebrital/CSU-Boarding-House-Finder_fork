import type { BoardingHouse } from '../types';

export const CSU_CAMPUS = {
  name: 'Caraga State University (Main Campus)',
  address: 'KM 7, National Highway, Brgy. Ampayon, Butuan City',
  lat: 8.9565,
  lng: 125.5964,
};

export function formatPeso(amount: number): string {
  return `₱${Number(amount || 0).toLocaleString('en-PH')}`;
}

export function formatDistance(meters: number): string {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(1)} km`;
  }
  return `${meters} m`;
}

export function getGoogleMapsDirectionsUrl(house: Pick<BoardingHouse, 'lat' | 'lng'>): string {
  return `https://www.google.com/maps/dir/?api=1&origin=${CSU_CAMPUS.lat},${CSU_CAMPUS.lng}&destination=${house.lat},${house.lng}&travelmode=walking`;
}

export function getGoogleMapsPlaceUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

export function getHouseIconAsset(variant: number): string {
  const safe = ((Number(variant) - 1) % 4 + 4) % 4 + 1;
  return `/assets/figma/house-${safe}.svg`;
}

export function computeHaversineMeters(
  lat1: number,
  lng1: number,
  lat2 = CSU_CAMPUS.lat,
  lng2 = CSU_CAMPUS.lng
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.max(50, Math.round(R * c));
}
