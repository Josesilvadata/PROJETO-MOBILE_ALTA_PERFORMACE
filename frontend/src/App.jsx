import { useEffect, useState } from 'react'
import './App.css'
import MapaCalmo from './MapaCalmo'
import Favoritos from './Favoritos'
import { cadastrar, login, me, sair, getToken, listarLocais, listarFavoritos, favoritar, desfavoritar } from './api'
// logotipo
import logo from './assets/logo.png'

// remove acentos e deixa tudo minúsculo, para a busca ignorar os dois
const semAcento = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

// [API] Form com envio assíncrono, estado de carregando e mensagem de erro
function Form({ titulo, campos, botao, voltar, aoEnviar }) {
  const [msg, setMsg] = useState('')
  const [erro, setErro] = useState(false)
  const [carregando, setCarregando] = useState(false)

  const enviar = async (e) => {
    e.preventDefault()
    const form = e.currentTarget
    const dados = Object.fromEntries(new FormData(form))
    setMsg('')
    setErro(false)
    setCarregando(true)
    try {
      const texto = await aoEnviar(dados)
      if (texto) {
        setMsg(texto)
        form.reset()
      }
    } catch (err) {
      setErro(true)
      setMsg(err.message)
    } finally {
      setCarregando(false)
    }
  }

  return (
    <form className="card" onSubmit={enviar}>
      <h1>{titulo}</h1>
      {campos.map(([placeholder, tipo, chave]) => (
        <input key={chave} name={chave} type={tipo} placeholder={placeholder} required />
      ))}
      <button className="btn" disabled={carregando}>
        {carregando ? 'Aguarde...' : botao}
      </button>
      <p className="msg" style={erro ? { color: '#c0392b' } : undefined}>{msg}</p>
      <button type="button" className="link" onClick={voltar}>Voltar</button>
    </form>
  )
}

// tela de busca: procura nos mesmos locais que aparecem no mapa
function Busca({ aoEscolher }) {
  const [texto, setTexto] = useState('')
  const [aberto, setAberto] = useState(false)
  const [locais, setLocais] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState(false)

  useEffect(() => {
    listarLocais()
      .then(setLocais)
      .catch(() => setErro(true))
      .finally(() => setCarregando(false))
  }, [])

  const termo = semAcento(texto.trim())
  const sugestoes = locais
    .filter((l) => !termo || semAcento([l.nome, l.descricao, l.categoria, ...(l.tags || [])].filter(Boolean).join(' ')).includes(termo))
    .slice(0, 8)

  return (
    <div className="card">
      <h1>Buscar lugares</h1>
      <p>Digite o nome do local ou uma característica (ex.: baixo ruído).</p>
      <div className="busca-campo">
        <input
          type="search"
          placeholder="Ex.: biblioteca"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onFocus={() => setAberto(true)}
          onBlur={() => setAberto(false)}
        />
        {aberto && (
          // onMouseDown evita que o campo perca o foco antes do clique chegar na sugestão
          <ul className="sugestoes" onMouseDown={(e) => e.preventDefault()}>
            {carregando && <li className="vazio">Carregando locais...</li>}
            {!carregando && erro && <li className="vazio">Não consegui carregar os locais</li>}
            {!carregando && !erro && sugestoes.length === 0 && <li className="vazio">Nenhum lugar encontrado</li>}
            {sugestoes.map((l) => (
              <li key={l.id} onClick={() => aoEscolher(l)}>
                <strong>{l.nome}</strong>
                <small>{l.descricao || (l.tags || []).join(' · ')}</small>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

export default function App() {
  const [tela, setTela] = useState('menu')
  const [usuario, setUsuario] = useState(null)
  const voltar = () => setTela('inicio')

  // local escolhido na busca: o mapa abre já focado nele
  const [localFoco, setLocalFoco] = useState(null)
  const abrirMapa = () => {
    setLocalFoco(null)
    setTela('mapa')
  }

  // [FAVORITOS] lista de favoritos do usuário logado (guardada no back-end)
  const [favoritos, setFavoritos] = useState([])

  // [FAVORITOS] quando o usuário muda (login/logout), carrega a lista dele do back-end
  useEffect(() => {
    if (!usuario) {
      setFavoritos([])
      return
    }
    let ativo = true
    listarFavoritos()
      .then((lista) => ativo && setFavoritos(lista))
      .catch(() => ativo && setFavoritos([]))
    return () => {
      ativo = false
    }
  }, [usuario])

  // [FAVORITOS] marca ou desmarca um local: atualiza a tela na hora e confirma com o back-end
  const alternarFavorito = async (local) => {
    const jaEra = favoritos.some((f) => f.id === local.id)
    const anterior = favoritos
    setFavoritos(jaEra ? favoritos.filter((f) => f.id !== local.id) : [...favoritos, local])
    try {
      await (jaEra ? desfavoritar(local.id) : favoritar(local.id))
    } catch {
      setFavoritos(anterior) // não deu certo: volta ao estado anterior
    }
  }

  // [API] ao abrir o site, se já há token, confirma com o back-end quem é o usuário
  useEffect(() => {
    if (getToken()) {
      me().then((u) => setUsuario(u.nome)).catch(() => {})
    }
  }, [])

  // [API] se o token vencer em qualquer chamada, volta pro estado deslogado
  useEffect(() => {
    const aoExpirar = () => {
      setUsuario(null)
      setTela('login')
    }
    window.addEventListener('sessao-expirada', aoExpirar)
    return () => window.removeEventListener('sessao-expirada', aoExpirar)
  }, [])

  const fazerLogin = async (dados) => {
    const data = await login(dados)
    setUsuario(data.nome)
    setTela('menu') // redireciona depois do login
  }

  const fazerCadastro = async (dados) => {
    await cadastrar(dados)
    return 'Cadastro realizado! Agora faça o login.'
  }

  const fazerLogout = () => {
    sair()
    setUsuario(null)
    setTela('menu')
  }

  return (
    <>
      <header>
        <b>SensiCare</b>
        <div>
          {usuario && <span>Olá, {usuario} </span>}
          {usuario && <button className="btn ghost" onClick={fazerLogout}>Sair</button>}
          {tela !== 'menu' && <button className="btn ghost" onClick={() => setTela('menu')}>Menu</button>}
        </div>
      </header>
      <main>
        {tela === 'menu' && (
          // ORIGINAL: <div className="card">
          <div className="card sem-caixa">
            {/* logotipo no menu */}
            <img src={logo} alt="Logo do SensiCare" className="logo-menu" />
            <h1>Menu</h1>
            <p>{usuario ? `Bem-vindo, ${usuario}!` : 'Escolha uma opção para continuar.'}</p>
            {!usuario && <button className="btn" onClick={() => setTela('inicio')}>Início</button>}
            {/* só aparecem para quem está logado */}
            {usuario && <button className="btn ghost" onClick={abrirMapa}>Mapa Calmo</button>}
            {usuario && <button className="btn ghost" onClick={() => setTela('favoritos')}>Favoritos</button>}
            {/* acesso à tela de busca */}
            {usuario && <button className="btn ghost" onClick={() => setTela('busca')}>Buscar lugares</button>}
          </div>
        )}
        {tela === 'inicio' && (
          <div className="card">
            <h1>Início</h1>
            <p>Entre na sua conta ou crie uma nova.</p>
            <button className="btn" onClick={() => setTela('login')}>Login</button>
            <button className="btn ghost" onClick={() => setTela('cadastro')}>Cadastro</button>
          </div>
        )}
        {tela === 'login' && (
          <Form titulo="Login" botao="Entrar" voltar={voltar} aoEnviar={fazerLogin}
            campos={[['E-mail', 'email', 'email'], ['Senha', 'password', 'senha']]} />
        )}
        {tela === 'cadastro' && (
          <Form titulo="Cadastro" botao="Cadastrar" voltar={voltar} aoEnviar={fazerCadastro}
            campos={[['Nome', 'text', 'nome'], ['E-mail', 'email', 'email'], ['Senha', 'password', 'senha']]} />
        )}
        {/* ORIGINAL: {tela === 'mapa' && <MapaCalmo />} */}
        {tela === 'mapa' && (
          <MapaCalmo logado={!!usuario} favoritos={favoritos} alternarFavorito={alternarFavorito} focoInicial={localFoco} />
        )}
        {/* tela de favoritos */}
        {tela === 'favoritos' && (
          <Favoritos favoritos={favoritos} remover={alternarFavorito} irMapa={abrirMapa} />
        )}
        {/* tela de busca */}
        {tela === 'busca' && <Busca aoEscolher={(l) => { setLocalFoco(l); setTela('mapa') }} />}
      </main>
    </>
  )
}