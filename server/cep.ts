// Consulta de CEP (fontes de apoio, não governamentais, declaradas em "Sobre os dados"):
// 1º BrasilAPI (traz coordenadas); se falhar, 2º ViaCEP (sem coordenadas: usamos o centro do município, do IBGE).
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
  /** 'cep' = coordenada do próprio CEP; 'municipio' = centro do município (aproximado). */
  precisao: 'cep' | 'municipio';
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

export async function consultarCep(cepBruto: string): Promise<ResultadoCep> {
  const cep = cepBruto.replace(/\D/g, '');
  if (cep.length !== 8) throw new ErroCep(400, 'CEP precisa ter 8 números.');

  let r: ResultadoCep | null = null;
  try {
    const d = await buscarJson(`https://brasilapi.com.br/api/cep/v2/${cep}`);
    if (d) {
      const lat = Number(d.location?.coordinates?.latitude);
      const lon = Number(d.location?.coordinates?.longitude);
      const temPonto = Number.isFinite(lat) && Number.isFinite(lon) && lat !== 0;
      r = {
        cep, logradouro: d.street || null, bairro: d.neighborhood || null, municipio: d.city, municipio_id: Number(d.ibge?.city),
        uf: d.state, lat: temPonto ? lat : null, lon: temPonto ? lon : null, precisao: temPonto ? 'cep' : 'municipio', fonte: 'BrasilAPI',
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
  return r;
}
