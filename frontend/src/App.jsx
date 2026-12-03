import { useEffect, useState } from 'react'
import './App.css'
import MapaCalmo from './MapaCalmo'
import Favoritos from './Favoritos'
import { cadastrar, login, me, sair, getToken } from './api'
// logotipo
import logo from './assets/logo.png'

// abas para quem está logado. Para criar uma aba nova: adicione [id, 'Nome'] aqui
// e renderize a tela correspondente mais abaixo.
const ABAS = [
  ['mapa', 'Mapa Calmo'],
  ['favoritos', 'Favoritos'],
  ['busca', 'Buscar lugares'],
]

// lugares fictícios usados na busca (Av. Caxangá, Recife)
const lugares = [
  { id: 1, nome: 'Restaurante Derby', categoria: 'Restaurante' },
  { id: 2, nome: 'Loja Estilo Caxangá', categoria: 'Loja de roupas' },
  { id: 3, nome: 'Farmácia Drogasil', categoria: 'Farmácia' },
]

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
        <input key={chave} name={chave} type={tipo} placeholder={placeholder} aria-label={placeholder} required />
      ))}
      <button className="btn" disabled={carregando}>
        {carregando ? 'Aguarde...' : botao}
      </button>
      <p className={'msg' + (erro ? ' erro' : '')} role="status">{msg}</p>
      <button type="button" className="link" onClick={voltar}>Voltar</button>
    </form>
  )
}

// tela de busca com sugestões
function Busca() {
  const [texto, setTexto] = useState('')
  const [aberto, setAberto] = useState(false)
  const termo = semAcento(texto.trim())
  const sugestoes = lugares.filter((l) => semAcento(l.nome + ' ' + l.categoria).includes(termo))

  return (
    <div className="card">
      <h1>Buscar lugares</h1>
      <p>Digite o nome ou o tipo de lugar.</p>
      <div className="busca-campo">
        <input
          type="search"
          placeholder="Ex.: restaurante"
          aria-label="Buscar lugares"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onFocus={() => setAberto(true)}
          onBlur={() => setAberto(false)}
        />
        {aberto && (
          <ul className="sugestoes">
            {sugestoes.length === 0 && <li className="vazio">Nenhum lugar encontrado</li>}
            {sugestoes.map((l) => (
              <li key={l.id}>
                <strong>{l.nome}</strong>
                <small>{l.categoria}</small>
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

  // [FAVORITOS] lista de favoritos do usuário logado (guardada no navegador por enquanto)
  const [favoritos, setFavoritos] = useState([])

  // [FAVORITOS] quando o usuário muda (login/logout), carrega a lista dele
  useEffect(() => {
    if (!usuario) {
      setFavoritos([])
      return
    }
    try {
      setFavoritos(JSON.parse(localStorage.getItem('favoritos:' + usuario)) || [])
    } catch {
      setFavoritos([])
    }
  }, [usuario])

  // [FAVORITOS] marca ou desmarca um local e salva a lista
  const alternarFavorito = ({ id, nome, descricao, endereco, pos, tags }) => {
    const local = { id, nome, descricao, endereco, pos, tags }
    const novo = favoritos.some((f) => f.id === id)
      ? favoritos.filter((f) => f.id !== id)
      : [...favoritos, local]
    setFavoritos(novo)
    try {
      localStorage.setItem('favoritos:' + usuario, JSON.stringify(novo))
    } catch {
      // se o navegador bloquear o armazenamento, a lista vale só até recarregar
    }
  }

  // [API] ao abrir o site, se já há token, confirma com o back-end quem é o usuário
  // e leva direto para o Mapa Calmo
  useEffect(() => {
    if (getToken()) {
      me()
        .then((u) => {
          setUsuario(u.nome)
          setTela((t) => (t === 'menu' ? 'mapa' : t))
        })
        .catch(() => {})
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
    setTela('mapa') // depois do login, cai direto no Mapa Calmo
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

  // o cabeçalho só aparece quando há algo útil nele
  const mostrarHeader = usuario || tela !== 'menu'

  return (
    <>
      {mostrarHeader && (
        <header>
          <div className="topo-esq">
            {usuario && <img src={logo} alt="SensiCare" className="logo-topo" />}
          </div>

          {usuario && (
            <nav className="abas" aria-label="Navegação principal">
              {ABAS.map(([id, nome]) => (
                <button
                  key={id}
                  className={'aba' + (tela === id ? ' ativa' : '')}
                  aria-current={tela === id ? 'page' : undefined}
                  onClick={() => setTela(id)}
                >
                  {nome}
                </button>
              ))}
            </nav>
          )}

          <div className="topo-dir">
            {usuario && <span>Olá, {usuario}</span>}
            {usuario && <button className="btn ghost" onClick={fazerLogout}>Sair</button>}
            {!usuario && tela !== 'menu' && (
              <button className="btn ghost" onClick={() => setTela('menu')}>Menu</button>
            )}
          </div>
        </header>
      )}

      <main>
        {/* entrada do site: só para quem não está logado */}
        {tela === 'menu' && !usuario && (
          <div className="card sem-caixa">
            <img src={logo} alt="Logo do SensiCare" className="logo-menu" />
            <h1 className="marca">SensiCare</h1>
            <p>Escolha uma opção para continuar.</p>
            <button className="btn" onClick={() => setTela('inicio')}>Início</button>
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
        {tela === 'mapa' && (
          <MapaCalmo logado={!!usuario} favoritos={favoritos} alternarFavorito={alternarFavorito} />
        )}
        {tela === 'favoritos' && (
          <Favoritos favoritos={favoritos} remover={alternarFavorito} irMapa={() => setTela('mapa')} />
        )}
        {tela === 'busca' && <Busca />}
      </main>
    </>
  )
}