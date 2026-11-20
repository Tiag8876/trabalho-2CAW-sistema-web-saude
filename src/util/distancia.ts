// Distância em linha reta entre dois pontos da Terra (fórmula de haversine), em quilômetros.
// É calculada no navegador: a localização da pessoa nunca é enviada ao servidor.
const RAIO_TERRA_KM = 6371;

export function distanciaKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * RAIO_TERRA_KM * Math.asin(Math.sqrt(a));
}

/** "850 m", "1,2 km", "23 km". */
export function formatarDistancia(km: number): string {
  if (km < 1) return `${Math.max(10, Math.round((km * 1000) / 10) * 10)} m`;
  if (km < 10) return `${km.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} km`;
  return `${Math.round(km)} km`;
}
