/**
 * Textos editáveis do deck.
 *
 * Todo texto de leitura (títulos, vereditos, recomendações) tem um id estável e
 * um texto padrão, que vem da extração ou do próprio slide. Clique com o botão
 * direito sobre o texto para abrir o editor.
 *
 * Onde a edição fica gravada:
 *   - com VITE_TEXTOS_PLANILHA definida (em .env.local), na aba "Textos" dessa
 *     planilha, pela API do Núcleo (VITE_TEXTOS_API). Uma linha por texto:
 *     ID | SLIDE | CAMPO | TEXTO PADRÃO | TEXTO EDITADO | ATUALIZADO EM.
 *     Editar a célula TEXTO EDITADO direto na planilha também vale: o deck lê
 *     de novo ao recarregar (tecla R);
 *   - sem planilha configurada, neste navegador (localStorage).
 *
 * A chave de edição nunca vai no build: é pedida no primeiro salvamento e fica
 * só neste navegador.
 *
 * Marcação: um trecho entre *asteriscos* sai na cor de destaque do slide.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { useModoEstatico } from '../deck/modoEstatico'

const API = (import.meta.env.VITE_TEXTOS_API as string | undefined)?.replace(/\/+$/, '') || 'https://nmbcoamazonia-api.vercel.app'
const PLANILHA = (import.meta.env.VITE_TEXTOS_PLANILHA as string | undefined)?.trim() || ''
const CHAVE_LOCAL = 'deck-midias-2026:textos'
const CHAVE_EDICAO = 'deck-midias-2026:chave-edicao'

export type Destino = 'planilha' | 'local'

interface AlvoEdicao {
  id: string
  padrao: string
  slide: string
  campo: string
}

interface ContextoValor {
  textos: Record<string, string>
  destino: Destino
  estado: 'carregando' | 'pronto' | 'erro'
  erro: string | null
  abrir: (alvo: AlvoEdicao) => void
}

const Contexto = createContext<ContextoValor>({
  textos: {},
  destino: 'local',
  estado: 'pronto',
  erro: null,
  abrir: () => {},
})

/** Nome do slide em tela, para a coluna SLIDE da planilha. */
export const ContextoSlide = createContext('')

const lerLocal = (): Record<string, string> => {
  try {
    const bruto = localStorage.getItem(CHAVE_LOCAL)
    const v = bruto ? JSON.parse(bruto) : {}
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
}

async function lerPlanilha(): Promise<Record<string, string>> {
  const r = await fetch(`${API}/textos/${encodeURIComponent(PLANILHA)}`)
  if (!r.ok) throw new Error(`a API respondeu ${r.status}`)
  const corpo = await r.json()
  return corpo?.data?.textos ?? {}
}

async function gravarPlanilha(alvo: AlvoEdicao, texto: string, chave: string): Promise<void> {
  const r = await fetch(`${API}/textos/${encodeURIComponent(PLANILHA)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${chave}` },
    body: JSON.stringify({ id: alvo.id, slide: alvo.slide, campo: alvo.campo, padrao: alvo.padrao, texto }),
  })
  if (r.status === 401 || r.status === 403) throw new ErroChave()
  if (!r.ok) {
    const corpo = await r.json().catch(() => null)
    throw new Error(corpo?.message ? String(corpo.message) : `a API respondeu ${r.status}`)
  }
}

class ErroChave extends Error {
  constructor() {
    super('chave de edição recusada')
  }
}

export function ProvedorTextos({ children }: { children: ReactNode }) {
  const destino: Destino = PLANILHA ? 'planilha' : 'local'
  const [textos, setTextos] = useState<Record<string, string>>(() => (destino === 'local' ? lerLocal() : {}))
  const [estado, setEstado] = useState<ContextoValor['estado']>(destino === 'local' ? 'pronto' : 'carregando')
  const [erro, setErro] = useState<string | null>(null)
  const [alvo, setAlvo] = useState<AlvoEdicao | null>(null)

  useEffect(() => {
    if (destino !== 'planilha') return
    let vivo = true
    lerPlanilha()
      .then((t) => {
        if (!vivo) return
        setTextos(t)
        setEstado('pronto')
      })
      .catch((e: Error) => {
        if (!vivo) return
        setErro(`Não deu para ler a aba Textos (${e.message}); os slides mostram o texto padrão`)
        setEstado('erro')
      })
    return () => {
      vivo = false
    }
  }, [destino])

  const salvar = useCallback(
    async (a: AlvoEdicao, texto: string, chave: string | null) => {
      const limpo = texto.trim() === a.padrao.trim() ? '' : texto.trim()
      if (destino === 'planilha') {
        if (!chave) throw new ErroChave()
        await gravarPlanilha(a, limpo, chave)
      }
      setTextos((atual) => {
        const novo = { ...atual }
        if (limpo) novo[a.id] = limpo
        else delete novo[a.id]
        if (destino === 'local') localStorage.setItem(CHAVE_LOCAL, JSON.stringify(novo))
        return novo
      })
    },
    [destino],
  )

  const valor = useMemo<ContextoValor>(() => ({ textos, destino, estado, erro, abrir: setAlvo }), [textos, destino, estado, erro])

  return (
    <Contexto.Provider value={valor}>
      {children}
      {alvo && (
        <ModalEdicao
          alvo={alvo}
          atual={textos[alvo.id] ?? alvo.padrao}
          editado={alvo.id in textos}
          destino={destino}
          aoSalvar={(t, chave) => salvar(alvo, t, chave)}
          aoFechar={() => setAlvo(null)}
        />
      )}
    </Contexto.Provider>
  )
}

export const useTextos = () => useContext(Contexto)

/** Texto corrente de um id (editado ou padrão), para quem precisa da string. */
export function useTexto(id: string, padrao: string): string {
  return useContext(Contexto).textos[idTexto(id)] ?? padrao
}

/** "a *b* c" → a <span cor>b</span> c */
export function comDestaque(texto: string, cor: string): ReactNode {
  const partes = texto.split(/\*([^*]+)\*/g)
  if (partes.length === 1) return texto
  return partes.map((p, i) => (i % 2 ? <span key={i} style={{ color: cor }}>{p}</span> : p))
}

interface EditavelProps {
  id: string
  padrao: string
  /** rótulo da coluna CAMPO na planilha */
  campo: string
  as?: 'span' | 'p' | 'div' | 'h1' | 'h2'
  style?: CSSProperties
  /** cor dos trechos entre *asteriscos* */
  destaque?: string
}

/** Id seguro para a planilha e para a API: sem acento e só com caracteres aceitos. */
export const idTexto = (id: string) =>
  id.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 _.:\-!&()+]/g, '_').slice(0, 200)

/** Texto que abre o editor no clique com o botão direito. */
export function Editavel({ id: idBruto, padrao, campo, as: Tag = 'span', style, destaque = 'var(--lima)' }: EditavelProps) {
  const id = idTexto(idBruto)
  const ctx = useContext(Contexto)
  const slide = useContext(ContextoSlide)
  const estatico = useModoEstatico()
  const texto = ctx.textos[id] ?? padrao
  const conteudo = comDestaque(texto, destaque)
  const estilo: CSSProperties = { whiteSpace: 'pre-line', ...style }
  if (estatico) return <Tag style={estilo}>{conteudo}</Tag>
  return (
    <Tag
      className={id in ctx.textos ? 'editavel editavel--editado' : 'editavel'}
      style={estilo}
      onContextMenu={(e) => {
        e.preventDefault()
        e.stopPropagation()
        ctx.abrir({ id, padrao, slide, campo })
      }}
    >
      {conteudo}
    </Tag>
  )
}

// ------------------------------------------------------------------ editor

function ModalEdicao({
  alvo,
  atual,
  editado,
  destino,
  aoSalvar,
  aoFechar,
}: {
  alvo: AlvoEdicao
  atual: string
  editado: boolean
  destino: Destino
  aoSalvar: (texto: string, chave: string | null) => Promise<void>
  aoFechar: () => void
}) {
  const [texto, setTexto] = useState(atual)
  const [chave, setChave] = useState(() => localStorage.getItem(CHAVE_EDICAO) ?? '')
  const [pedirChave, setPedirChave] = useState(destino === 'planilha' && !localStorage.getItem(CHAVE_EDICAO))
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const campoTexto = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const el = campoTexto.current
    if (!el) return
    el.focus()
    el.setSelectionRange(el.value.length, el.value.length)
  }, [])

  const enviar = async (valor: string) => {
    if (destino === 'planilha' && !chave.trim()) {
      setPedirChave(true)
      setErro('Informe a chave de edição para gravar na planilha.')
      return
    }
    setSalvando(true)
    setErro(null)
    try {
      await aoSalvar(valor, chave.trim() || null)
      if (destino === 'planilha') localStorage.setItem(CHAVE_EDICAO, chave.trim())
      aoFechar()
    } catch (e) {
      if (e instanceof ErroChave) {
        localStorage.removeItem(CHAVE_EDICAO)
        setPedirChave(true)
        setErro('A API recusou a chave de edição. Confira e tente de novo.')
      } else {
        setErro(`Não salvou: ${(e as Error).message}.`)
      }
    } finally {
      setSalvando(false)
    }
  }

  const botao = (primario: boolean): CSSProperties => ({
    height: 38,
    padding: '0 18px',
    borderRadius: 999,
    border: primario ? 'none' : '1px solid rgb(245 240 226 / 28%)',
    background: primario ? 'var(--lima)' : 'transparent',
    color: primario ? 'var(--verde-noite)' : 'var(--areia)',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: primario ? 700 : 500,
    cursor: salvando ? 'wait' : 'pointer',
  })

  return createPortal(
    <div
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !salvando) aoFechar()
      }}
      // a navegação do deck escuta a janela: nada daqui pode chegar lá
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Escape' && !salvando) aoFechar()
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void enviar(texto)
      }}
      onWheel={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.stopPropagation()}
      style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'grid', placeItems: 'center', background: 'rgb(0 10 6 / 62%)', fontFamily: 'var(--fonte)' }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-edicao"
        style={{
          width: 'min(680px, calc(100vw - 32px))',
          maxHeight: 'calc(100vh - 32px)',
          overflow: 'auto',
          background: 'var(--verde-noite)',
          border: '1px solid rgb(245 240 226 / 14%)',
          borderRadius: 16,
          padding: '22px 24px 20px',
          color: 'var(--areia)',
          boxShadow: '0 24px 80px rgb(0 0 0 / 50%)',
        }}
      >
        <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--verde-neon)' }} id="titulo-edicao">
          Editar texto
        </div>
        <div style={{ fontSize: 14, color: 'rgb(245 240 226 / 62%)', marginTop: 6 }}>
          {alvo.slide ? `${alvo.slide} · ` : ''}
          {alvo.campo}
        </div>

        <textarea
          ref={campoTexto}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          rows={Math.min(Math.max(Math.ceil(texto.length / 70) + 1, 3), 12)}
          spellCheck
          lang="pt-BR"
          style={{
            display: 'block',
            width: '100%',
            marginTop: 14,
            padding: '12px 14px',
            borderRadius: 10,
            border: '1px solid rgb(245 240 226 / 20%)',
            background: 'rgb(245 240 226 / 5%)',
            color: 'var(--areia)',
            fontFamily: 'inherit',
            fontSize: 16,
            lineHeight: 1.5,
            resize: 'vertical',
            outline: 'none',
          }}
        />
        <div style={{ fontSize: 12, color: 'rgb(245 240 226 / 45%)', marginTop: 6 }}>
          Trechos entre *asteriscos* saem em destaque. Ctrl+Enter salva, Esc cancela.
        </div>

        {editado && (
          <details style={{ marginTop: 12, fontSize: 13, color: 'rgb(245 240 226 / 60%)' }}>
            <summary style={{ cursor: 'pointer' }}>Ver o texto padrão</summary>
            <div style={{ marginTop: 6, whiteSpace: 'pre-line', lineHeight: 1.45 }}>{alvo.padrao}</div>
          </details>
        )}

        {pedirChave && (
          <label style={{ display: 'block', marginTop: 14, fontSize: 13, color: 'rgb(245 240 226 / 72%)' }}>
            Chave de edição da API
            <input
              type="password"
              value={chave}
              onChange={(e) => setChave(e.target.value)}
              autoComplete="off"
              style={{
                display: 'block',
                width: '100%',
                marginTop: 6,
                height: 38,
                padding: '0 12px',
                borderRadius: 8,
                border: '1px solid rgb(245 240 226 / 20%)',
                background: 'rgb(245 240 226 / 5%)',
                color: 'var(--areia)',
                fontFamily: 'inherit',
                fontSize: 14,
              }}
            />
            <span style={{ display: 'block', marginTop: 4, fontSize: 12, color: 'rgb(245 240 226 / 45%)' }}>
              Fica guardada só neste navegador.
            </span>
          </label>
        )}

        {erro && (
          <div role="alert" style={{ marginTop: 12, fontSize: 13.5, color: '#ffc4b4' }}>
            {erro}
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 18 }}>
          <span style={{ flex: 1, fontSize: 12, color: 'rgb(245 240 226 / 45%)' }}>
            {destino === 'planilha' ? 'Grava na aba Textos da planilha.' : 'Grava só neste navegador (planilha de textos não configurada).'}
          </span>
          {editado && (
            <button type="button" style={botao(false)} disabled={salvando} onClick={() => void enviar(alvo.padrao)}>
              Restaurar padrão
            </button>
          )}
          <button type="button" style={botao(false)} disabled={salvando} onClick={aoFechar}>
            Cancelar
          </button>
          <button type="button" style={botao(true)} disabled={salvando} onClick={() => void enviar(texto)}>
            {salvando ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
