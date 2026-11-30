import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import { MapContainer, TileLayer, Marker, Popup, CircleMarker, Circle, Polyline, useMap, useMapEvents } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'

// endereço do back-end
const API = 'http://localhost:8080'

const FILTROS = ['Baixo ruído', 'Luz suave', 'Sem multidão', 'Espaço aberto']
const CENTRO_RECIFE = [-8.0476, -34.877]

// ícone 📍 único, reaproveitado por todos os locais
const ICONE_PIN = L.divIcon({
  className: 'pin-emoji',
  html: '📍',
  iconSize: [24, 24],
  iconAnchor: [12, 24],
  popupAnchor: [0, -24],
})

// remove acentos e deixa minúsculo: "Café" e "cafe" passam a ser iguais na busca
const semAcento = (t = '') => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

// Distância em km entre dois pontos [lat, lon] (fórmula de Haversine)
function distanciaKm([lat1, lon1], [lat2, lon2]) {
  const r = (g) => (g * Math.PI) / 180
  const a =
    Math.sin(r(lat2 - lat1) / 2) ** 2 +
    Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lon2 - lon1) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(a))
}

const formatar = (km) =>
  km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1).replace('.', ',')} km`

const formatarTempo = (seg) => {
  const min = Math.max(1, Math.round(seg / 60))
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`
}

// Move o mapa até o lugar escolhido
function Foco({ alvo }) {
  const mapa = useMap()
  useEffect(() => {
    if (alvo) mapa.flyTo(alvo.pos, 16)
  }, [alvo, mapa])
  return null
}

// Plano B quando o aparelho não consegue localizar: a pessoa clica no mapa para dizer onde está
function ClicarPosicao({ ativo, aoClicar }) {
  useMapEvents({
    click: (e) => {
      if (ativo) aoClicar([e.latlng.lat, e.latlng.lng])
    },
  })
  return null
}

// Enquadra a rota inteira na tela, só quando uma rota nova aparece
// (não mexe no mapa a cada recálculo, para não atrapalhar quem está andando)
function AjustarRota({ pontos, chave }) {
  const mapa = useMap()
  const pontosRef = useRef(pontos)
  pontosRef.current = pontos
  useEffect(() => {
    const p = pontosRef.current
    if (chave && p && p.length > 1) mapa.fitBounds(p, { padding: [40, 40] })
  }, [chave, mapa])
  return null
}

// recebe do App: se há usuário logado, a lista de favoritos, a função de marcar/desmarcar
// e, opcionalmente, um local para o mapa já abrir focado (vindo da tela de busca)
export default function MapaCalmo({ logado = false, favoritos = [], alternarFavorito, focoInicial = null }) {
  const [busca, setBusca] = useState('')
  const [ativos, setAtivos] = useState([])
  const [alvo, setAlvo] = useState(focoInicial ? { pos: focoInicial.pos } : null)

  // locais vindos do back-end
  const [locais, setLocais] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState(false)

  // localização da pessoa (atualiza sozinha enquanto ela se move)
  const [minhaPos, setMinhaPos] = useState(CENTRO_RECIFE)
  const [temGps, setTemGps] = useState(false)
  const [precisao, setPrecisao] = useState(null)
  const [erroGps, setErroGps] = useState('')
  const [buscandoGps, setBuscandoGps] = useState(true)
  const [tentativa, setTentativa] = useState(0)
  const [modoManual, setModoManual] = useState(false)
  const posManual = useRef(false)

  // rota até um local
  const [destino, setDestino] = useState(null)
  const [rota, setRota] = useState(null) // { pontos, metros, seg }
  const [rotaMsg, setRotaMsg] = useState('')
  const origemRota = useRef(null)
  const reqId = useRef(0)

  useEffect(() => {
    fetch(API + '/api/locais')
      .then((r) => {
        if (!r.ok) throw new Error('erro')
        return r.json()
      })
      .then((dados) => setLocais(dados))
      .catch(() => setErro(true))
      .finally(() => setCarregando(false))
  }, [])

  // acompanha a localização em tempo real
  // 1) uma busca rápida (por rede/Wi-Fi), que funciona em PC sem GPS
  // 2) um acompanhamento contínuo, que melhora a posição quando o aparelho tem GPS
  useEffect(() => {
    if (!navigator.geolocation) {
      setErroGps('Este navegador não oferece localização.')
      setBuscandoGps(false)
      return
    }
    let achou = false
    setBuscandoGps(true)
    setErroGps('')

    const aoReceber = (p) => {
      achou = true
      setMinhaPos([p.coords.latitude, p.coords.longitude])
      setPrecisao(p.coords.accuracy)
      setTemGps(true)
      setBuscandoGps(false)
      setErroGps('')
    }
    const aoFalhar = (e) => {
      if (achou || posManual.current) return // já temos uma posição: erros do acompanhamento não derrubam o mapa
      setBuscandoGps(false)
      setErroGps(
        e.code === 1
          ? 'Localização bloqueada para este site. Clique no cadeado ao lado do endereço e permita a localização.'
          : e.code === 2
            ? 'O computador não conseguiu descobrir a localização. Confira se a localização do Windows está ligada (Configurações > Privacidade e segurança > Localização).'
            : 'A localização demorou demais. Confira se a localização do Windows está ligada e se não há VPN ativa, ou use "Definir posição no mapa".'
      )
    }

    navigator.geolocation.getCurrentPosition(aoReceber, aoFalhar, {
      enableHighAccuracy: false,
      timeout: 10000,
      maximumAge: 60000,
    })
    const id = navigator.geolocation.watchPosition(aoReceber, aoFalhar, {
      enableHighAccuracy: true,
      maximumAge: 5000,
      timeout: 30000,
    })
    return () => navigator.geolocation.clearWatch(id)
  }, [tentativa])

  // posição escolhida clicando no mapa
  const definirPosicao = (pos) => {
    posManual.current = true
    setMinhaPos(pos)
    setPrecisao(null)
    setTemGps(true)
    setBuscandoGps(false)
    setErroGps('')
    setModoManual(false)
  }

  // pede a rota a pé ao serviço de rotas do OpenStreetMap
  async function calcularRota(origem, local) {
    const id = ++reqId.current
    origemRota.current = origem
    const url =
      'https://routing.openstreetmap.de/routed-foot/route/v1/foot/' +
      `${origem[1]},${origem[0]};${local.pos[1]},${local.pos[0]}` +
      '?overview=full&geometries=geojson'
    try {
      const r = await fetch(url)
      if (!r.ok) throw new Error('erro')
      const dados = await r.json()
      const rt = dados.routes && dados.routes[0]
      if (!rt) throw new Error('sem rota')
      if (id !== reqId.current) return // chegou uma resposta antiga, ignora
      setRota({
        pontos: rt.geometry.coordinates.map(([lon, lat]) => [lat, lon]),
        metros: rt.distance,
        seg: rt.duration,
      })
      setRotaMsg('')
    } catch {
      if (id === reqId.current) setRotaMsg('Não consegui traçar a rota agora. Tente de novo em instantes.')
    }
  }

  const tracarRota = (local) => {
    if (!temGps) {
      setRotaMsg(buscandoGps ? 'Ainda estou obtendo sua localização. Tente de novo em alguns segundos.' : 'Não tenho a sua localização. Veja o aviso acima e use "Tentar de novo".')
      return
    }
    setDestino(local)
    setRota(null)
    setRotaMsg('Calculando rota...')
    calcularRota(minhaPos, local)
  }

  const pararRota = () => {
    reqId.current++
    origemRota.current = null
    setDestino(null)
    setRota(null)
    setRotaMsg('')
  }

  // acompanhamento: se a pessoa andou mais de 50 m desde o último cálculo, refaz a rota
  useEffect(() => {
    if (!destino || !temGps || !origemRota.current) return
    if (distanciaKm(minhaPos, origemRota.current) * 1000 > 50) calcularRota(minhaPos, destino)
  }, [minhaPos, destino, temGps])

  const chegou = destino && temGps && distanciaKm(minhaPos, destino.pos) * 1000 < 30

  const alternar = (f) =>
    setAtivos((a) => (a.includes(f) ? a.filter((x) => x !== f) : [...a, f]))

  // busca por nome, descrição ou tag, ignorando acento e maiúscula
  const visiveis = useMemo(() => {
    const termo = semAcento(busca.trim())
    return locais
      .filter((l) => {
        const texto = semAcento([l.nome, l.endereco, l.descricao, ...(l.tags || [])].filter(Boolean).join(' '))
        return (!termo || texto.includes(termo)) && ativos.every((f) => (l.tags || []).includes(f))
      })
      .map((l) => ({ ...l, km: distanciaKm(minhaPos, l.pos) }))
      .sort((a, b) => a.km - b.km)
  }, [locais, busca, ativos, minhaPos])

  return (
    <section className="mapa-page">
      <h1>Mapa Calmo</h1>

      <div className="busca-wrap">
        <svg className="busca-icone" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" />
        </svg>
        <input
          className="busca"
          type="search"
          placeholder="Buscar local calmo..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          aria-label="Buscar local calmo"
        />
      </div>

      <div className="chips" role="group" aria-label="Filtros">
        {FILTROS.map((f) => (
          <button
            key={f}
            type="button"
            className={'chip' + (ativos.includes(f) ? ' ativo' : '')}
            aria-pressed={ativos.includes(f)}
            onClick={() => alternar(f)}
          >
            {f}
          </button>
        ))}
        <button
          type="button"
          className="chip"
          disabled={!temGps}
          onClick={() => setAlvo({ pos: minhaPos })}
        >
          📍 Minha localização
        </button>
        <button
          type="button"
          className={'chip' + (modoManual ? ' ativo' : '')}
          onClick={() => setModoManual((m) => !m)}
        >
          📌 {modoManual ? 'Clique no mapa onde você está' : 'Definir posição no mapa'}
        </button>
      </div>

      {buscandoGps && !temGps && !erroGps && <p className="aviso-gps">Obtendo sua localização...</p>}
      {erroGps && (
        <p className="aviso-gps">
          {erroGps}{' '}
          <button type="button" className="link" onClick={() => setTentativa((t) => t + 1)}>
            Tentar de novo
          </button>
        </p>
      )}
      {!destino && rotaMsg && <p className="aviso-gps">{rotaMsg}</p>}

      {destino && (
        <div className="rota-painel" role="status">
          <div>
            <strong>Rota até {destino.nome}</strong>
            <span>
              {chegou
                ? 'Você chegou! 🎉'
                : rota
                  ? `${formatar(rota.metros / 1000)} · ${formatarTempo(rota.seg)} a pé`
                  : rotaMsg}
            </span>
          </div>
          <button type="button" className="btn ghost" onClick={pararRota}>
            Parar rota
          </button>
        </div>
      )}

      <div className="mapa-conteudo">
        <div className="mapa-box">
          <MapContainer center={focoInicial ? focoInicial.pos : CENTRO_RECIFE} zoom={13} scrollWheelZoom className={'mapa' + (modoManual ? ' mapa-clicar' : '')}>
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <Foco alvo={alvo} />
            <ClicarPosicao ativo={modoManual} aoClicar={definirPosicao} />
            <AjustarRota pontos={rota ? rota.pontos : null} chave={rota && destino ? destino.id : null} />
            {rota && <Polyline positions={rota.pontos} pathOptions={{ color: '#1b6ca8', weight: 5, opacity: 0.85 }} />}
            {temGps && precisao && precisao < 1500 && (
              <Circle center={minhaPos} radius={precisao} pathOptions={{ color: '#1b6ca8', weight: 1, fillOpacity: 0.1 }} />
            )}
            {temGps && (
              <CircleMarker center={minhaPos} radius={8} pathOptions={{ color: '#1b6ca8', fillColor: '#1b6ca8', fillOpacity: 1 }}>
                <Popup>Você está aqui</Popup>
              </CircleMarker>
            )}
            {visiveis.map((l) => (
              <Marker key={l.id} position={l.pos} icon={ICONE_PIN}>
                <Popup>
                  <strong>{l.nome}</strong>
                  <br />
                  {l.endereco || l.descricao}
                  <br />
                  {(l.tags || []).join(' · ')}
                  <br />
                  <button type="button" className="btn" onClick={() => tracarRota(l)}>
                    Traçar rota
                  </button>
                </Popup>
              </Marker>
            ))}
          </MapContainer>

          {carregando && <p className="mapa-vazio">Carregando locais...</p>}
          {!carregando && erro && <p className="mapa-vazio">Não consegui carregar os locais.</p>}
          {!carregando && !erro && visiveis.length === 0 && (
            <p className="mapa-vazio">Nenhum local encontrado. Tente outra busca ou tire algum filtro.</p>
          )}
        </div>

        <aside className="lista" aria-label="Lugares">
          <p className="lista-info">
            {temGps ? 'Distância a partir da sua localização' : 'Distância a partir do centro do Recife'}
          </p>
          {visiveis.map((l) => (
            <article className="lugar-card" key={l.id}>
              <div className="lugar-topo">
                <h2>{l.nome}</h2>
                <span className="lugar-dist">{formatar(l.km)}</span>
              </div>
              <p>{l.endereco || l.descricao}</p>
              <div className="lugar-tags">
                {(l.tags || []).map((t) => <span key={t}>{t}</span>)}
              </div>
              <button className="btn ghost" onClick={() => setAlvo({ pos: l.pos })}>
                Ver no mapa
              </button>
              <button className="btn" onClick={() => tracarRota(l)}>
                Traçar rota
              </button>
              {logado && (
                <button
                  className={'btn' + (favoritos.some((f) => f.id === l.id) ? '' : ' ghost')}
                  onClick={() => alternarFavorito(l)}
                >
                  {favoritos.some((f) => f.id === l.id) ? '♥ Favoritado' : '♡ Favoritar'}
                </button>
              )}
            </article>
          ))}
        </aside>
      </div>
    </section>
  )
}