// Consulta de CEP (fontes de apoio, não governamentais, declaradas em "Sobre os dados"):
// 1º BrasilAPI; se falhar, 2º ViaCEP. Elas dizem a rua, o bairro e o município do CEP.
// O PONTO no mapa vem do Nominatim (OpenStreetMap): a BrasilAPI devolve o mesmo ponto (centro da cidade) para
// todos os CEPs de uma cidade grande, o que estragava o "mais perto". Sem ponto: centro do município (IBGE).
// O CEP é usado só para achar o ponto no mapa: não é gravado em lugar nenhum.

export type ResultadoCep = {
  cep: string;
  logradouro: string | null;
  bairro: string | null;
  municipio: string;
  municipio_id: number;
  uf: string;
  lat: number | null;
  lon: number | null;
  /** 'cep' = ponto do próprio CEP; 'rua' = ponto da rua do CEP; 'bairro' = centro do bairro; 'municipio' = centro do município (aproximado). */
  precisao: 'cep' | 'rua' | 'bairro' | 'municipio';
  fonte: 'BrasilAPI' | 'ViaCEP';
};

export class ErroCep extends Error {
  constructor(public status: number, mensagem: string) {
    super(mensagem);
  }
}

async function buscarJson(url: string): Promise<any> {
  const r = await fetch(url, { signal: AbortSignal.timeout(6000), headers: { accept: 'application/json' } });
  if (r.status === 404 || r.status === 400) return null; // CEP inexistente ou mal formado
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

// Dentro da caixa do estado do RJ (mesmos limites da carga do CNES)?
const noRj = (lat: number, lon: number) => lat > -23.5 && lat < -20.7 && lon > -44.95 && lon < -40.9;

async function nominatim(parametros: Record<string, string>): Promise<{ lat: number; lon: number } | null> {
  const url = `https://nominatim.openstreetmap.org/search?${new URLSearchParams({ format: 'jsonv2', limit: '1', countrycodes: 'br', ...parametros })}`;
  const r = await fetch(url, { signal: AbortSignal.timeout(5000), headers: { accept: 'application/json', 'user-agent': 'mapa-saude-academico/1.0' } });
  if (!r.ok) return null;
  const [a] = (await r.json()) as { lat: string; lon: string }[];
  const lat = Number(a?.lat);
  const lon = Number(a?.lon);
  return Number.isFinite(lat) && Number.isFinite(lon) && noRj(lat, lon) ? { lat, lon } : null;
}

/** Ponto do CEP no OpenStreetMap: 1º pelo próprio CEP; 2º pela rua; 3º pelo bairro. */
async function pontoDoCep(r: ResultadoCep): Promise<Pick<ResultadoCep, 'lat' | 'lon' | 'precisao'> | null> {
  try {
    const peloCep = await nominatim({ postalcode: `${r.cep.slice(0, 5)}-${r.cep.slice(5)}`, state: 'Rio de Janeiro' });
    if (peloCep) return { ...peloCep, precisao: 'cep' };
    const pelaRua = r.logradouro ? await nominatim({ q: [r.logradouro, r.bairro, r.municipio, 'RJ'].filter(Boolean).join(', ') }) : null;
    if (pelaRua) return { ...pelaRua, precisao: 'rua' };
    const peloBairro = r.bairro ? await nominatim({ q: `${r.bairro}, ${r.municipio}, RJ` }) : null;
    return peloBairro ? { ...peloBairro, precisao: 'bairro' } : null;
  } catch {
    return null; // Nominatim fora do ar: a rota cai no centro do município
  }
}

export async function consultarCep(cepBruto: string): Promise<ResultadoCep> {
  const cep = cepBruto.replace(/\D/g, '');
  if (cep.length !== 8) throw new ErroCep(400, 'CEP precisa ter 8 números.');

  let r: ResultadoCep | null = null;
  try {
    const d = await buscarJson(`https://brasilapi.com.br/api/cep/v2/${cep}`);
    if (d) {
      r = {
        cep, logradouro: d.street || null, bairro: d.neighborhood || null, municipio: d.city, municipio_id: Number(d.ibge?.city),
        uf: d.state, lat: null, lon: null, precisao: 'municipio', fonte: 'BrasilAPI',
      };
    }
  } catch {
    /* BrasilAPI fora do ar: tenta o ViaCEP */
  }
  if (!r) {
    let d: any = null;
    try {
      d = await buscarJson(`https://viacep.com.br/ws/${cep}/json/`);
    } catch {
      throw new ErroCep(502, 'Os serviços de CEP não responderam agora. Tente pelo nome do município.');
    }
    if (!d || d.erro) throw new ErroCep(404, 'Não encontramos esse CEP.');
    r = {
      cep, logradouro: d.logradouro || null, bairro: d.bairro || null, municipio: d.localidade, municipio_id: Number(d.ibge),
      uf: d.uf, lat: null, lon: null, precisao: 'municipio', fonte: 'ViaCEP',
    };
  }
  if (r.uf !== 'RJ') throw new ErroCep(422, `Esse CEP é de ${r.municipio} (${r.uf}). A Bússola SUS cobre só o estado do Rio de Janeiro.`);
  const ponto = await pontoDoCep(r);
  if (ponto) Object.assign(r, ponto);
  return r;
}
