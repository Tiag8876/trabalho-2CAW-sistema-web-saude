// Monta o link "Como chegar" (Google Maps) pelo ENDEREÇO ESCRITO da unidade, não pelo ponto do mapa:
// o endereço do CNES é mais confiável que a coordenada cadastrada, que em algumas unidades está errada.
export type EnderecoRota = { nome: string; logradouro: string | null; numero: string | null; bairro: string | null; municipio: string; lat: number | null; lon: number | null };

export function linkComoChegar(u: EnderecoRota): string | null {
  const base = 'https://www.google.com/maps/dir/?api=1&destination=';
  if (u.logradouro) {
    const numero = u.numero && /\d/.test(u.numero) ? u.numero : null;
    const partes = [[u.logradouro, numero].filter(Boolean).join(', '), u.bairro, u.municipio, 'RJ'].filter(Boolean);
    return base + encodeURIComponent(partes.join(' - '));
  }
  // Sem rua no cadastro: o nome da unidade e a cidade; em último caso, o ponto.
  if (u.nome) return base + encodeURIComponent(`${u.nome} - ${u.municipio} - RJ`);
  return u.lat != null && u.lon != null ? `${base}${u.lat},${u.lon}` : null;
}
