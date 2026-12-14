/**
 * Controles da apresentação. Ficam fora do canvas escalado, então continuam
 * legíveis em qualquer tamanho de tela, e somem sozinhos durante a fala.
 */
import type { FonteSlide } from './types'

export type EstadoPlanilha = FonteSlide['estado']

/** "14/12 18:48": quando o snapshot foi extraído das fontes. */
function extraidoEm(ts: number | null): string {
  if (ts == null) return ''
  const d = new Date(ts)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`
}

/**
 * O deck desenha um snapshot (src/data/snapshot.json), não lê planilha ao vivo:
 * a pílula mostra até quando vão os dados e quando foram extraídos. Estado
 * "erro" aqui quer dizer que alguma fonte não respondeu na extração.
 */
export function StatusPlanilha({ estado, mes, buscadoEm, aba }: FonteSlide) {
  const texto = estado === 'carregando' ? 'Carregando…' : `Dados até ${mes ?? '—'}`

  return (
    <span
      className="status"
      data-estado={estado}
      title={`Extraído de ${aba ?? 'fontes do dashboard'} em ${extraidoEm(buscadoEm)}. Para atualizar, rode "npm run dados" e recarregue.`}
    >
      <span className="status__ponto" aria-hidden="true" />
      {texto}
      {buscadoEm && <span style={{ opacity: 0.55 }}>· extraído {extraidoEm(buscadoEm)}</span>}
    </span>
  )
}

interface ChromeProps {
  indice: number
  total: number
  oculto: boolean
  status: FonteSlide
  aoAbrirOverview: () => void
  aoAlternarTelaCheia: () => void
  telaCheia: boolean
  aoExportarPdf: () => void
  /** true enquanto as imagens da exportação carregam */
  preparandoPdf: boolean
}

export function Chrome({
  indice,
  total,
  oculto,
  status,
  aoAbrirOverview,
  aoAlternarTelaCheia,
  telaCheia,
  aoExportarPdf,
  preparandoPdf,
}: ChromeProps) {
  return (
    <div className="chrome" data-oculto={oculto}>
      <StatusPlanilha {...status} />

      <div className="chrome__barra" role="progressbar" aria-valuenow={indice + 1} aria-valuemin={1} aria-valuemax={total}>
        <div className="chrome__preenchido" style={{ width: `${((indice + 1) / total) * 100}%` }} />
      </div>

      <span className="chrome__contador">
        {indice + 1} / {total}
      </span>

      <button className="chrome__botao" onClick={aoAbrirOverview} title="Grade de slides (O)">
        Slides
      </button>
      <button
        className="chrome__botao"
        onClick={aoExportarPdf}
        disabled={preparandoPdf}
        title={`Exportar os ${total} slides em PDF (P)`}
      >
        {preparandoPdf ? 'Gerando…' : 'PDF'}
      </button>
      <button
        className="chrome__botao"
        onClick={aoAlternarTelaCheia}
        title="Tela cheia (F)"
      >
        {telaCheia ? 'Sair' : 'Tela cheia'}
      </button>
    </div>
  )
}
