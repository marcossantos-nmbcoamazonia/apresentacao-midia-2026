/**
 * Peças comuns dos slides de dados: formatação pt-BR, selo de status,
 * cabeçalho de seção, faixa de KPIs e tabela em grade.
 *
 * As tabelas são grades absolutas (não <table>) porque o canvas é fixo em
 * 1280×720: cada linha tem altura calculada para caber, e a coluna do veículo
 * corta com reticências em vez de empurrar o resto.
 */
import type { CSSProperties, ReactNode } from 'react'
import type { Kpi, Recomendacao, Status } from '../data/snapshot'
import { Eyebrow, MARGEM, TituloDisplay } from './editorial'

// ---------------------------------------------------------------- números

const nf = (min: number, max = min) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: min, maximumFractionDigits: max })

/** R$ 1,8 Mi · R$ 194 Mil · R$ 9.833 */
export function brl(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return '—'
  const a = Math.abs(v)
  if (a >= 1e6) return `R$\u00a0${nf(2).format(v / 1e6)}\u00a0Mi`
  if (a >= 1e4) return `R$\u00a0${nf(0).format(v / 1e3)}\u00a0Mil`
  return `R$\u00a0${nf(0).format(v)}`
}

/** Valor cheio: R$ 1.762.791 */
export function brlCheio(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return '—'
  return `R$\u00a0${nf(0).format(v)}`
}

/** Custo unitário: R$ 28,68 · R$ 1.044 */
export function brlUnit(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return '—'
  return Math.abs(v) >= 1000 ? `R$\u00a0${nf(0).format(v)}` : `R$\u00a0${nf(2).format(v)}`
}

/** 71,3 Mi · 867 Mil · 56.775 */
export function qtd(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return '—'
  const a = Math.abs(v)
  if (a >= 1e6) return `${nf(1).format(v / 1e6)} Mi`
  if (a >= 1e5) return `${nf(0).format(v / 1e3)} Mil`
  return nf(0).format(v)
}

/** Primeira letra em maiúscula, para frases montadas a partir dos dados. */
export const maiuscula = (t: string) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t)

export const inteiro = (v: number | null | undefined) => (v == null ? '—' : nf(0).format(v))

/** Fração → "73,5%". */
export function pct(v: number | null | undefined, casas = 1): string {
  if (v == null || !Number.isFinite(v)) return '—'
  return `${nf(casas).format(v * 100)}%`
}

/** Variação relativa entre dois valores, com seta: "▼ 24%". */
export function delta(v: number): string {
  const s = v > 0.005 ? '▲' : v < -0.005 ? '▼' : '◆'
  return `${s} ${nf(0).format(Math.abs(v * 100))}%`
}

export function dataCurta(iso: string | null | undefined): string {
  if (!iso) return '—'
  const [a, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${a}`
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
export function periodoCurto(p: { inicio: string; fim: string } | null | undefined): string {
  if (!p) return '—'
  const m = (iso: string) => MESES[Number(iso.slice(5, 7)) - 1]
  return m(p.inicio) === m(p.fim) ? m(p.inicio) : `${m(p.inicio)} a ${m(p.fim)}`
}

// ---------------------------------------------------------------- cores

export const COR_PIOR = '#ffb59e'
export const TEXTO_FRACO = 'rgb(245 240 226 / 50%)'
export const LINHA = '1px solid rgb(245 240 226 / 12%)'

const STATUS: Record<Status, { rotulo: string; cor: string; fundo: string; borda?: string }> = {
  destaque: { rotulo: 'Destaque', cor: 'var(--verde-noite)', fundo: 'var(--lima)' },
  regular: { rotulo: 'No esperado', cor: 'rgb(245 240 226 / 72%)', fundo: 'rgb(245 240 226 / 9%)' },
  atencao: { rotulo: 'Atenção', cor: '#3a0f05', fundo: COR_PIOR },
  'sem-medicao': { rotulo: 'Sem medição', cor: 'rgb(245 240 226 / 60%)', fundo: 'transparent', borda: '1px dashed rgb(245 240 226 / 35%)' },
  pendente: { rotulo: 'Pendente', cor: 'rgb(226 255 106 / 80%)', fundo: 'transparent', borda: '1px dashed rgb(226 255 106 / 45%)' },
  'em-veiculacao': { rotulo: 'Em veiculação', cor: 'var(--verde-neon)', fundo: 'transparent', borda: '1px solid rgb(0 224 45 / 50%)' },
  comprovado: { rotulo: 'Comprovado', cor: 'var(--lima)', fundo: 'transparent', borda: '1px solid rgb(226 255 106 / 55%)' },
}

/**
 * Selo de custo-benefício por veículo. É uma leitura de eficiência, não uma
 * indicação de compra: há veículos que entram pela presença regional.
 */
export const RECOMENDACAO: Record<Recomendacao, { rotulo: string; cor: string; fundo: string; borda?: string }> = {
  continuar: { rotulo: 'Bom custo-benefício', cor: 'var(--verde-noite)', fundo: 'var(--lima)' },
  avaliar: { rotulo: 'Custo-benefício médio', cor: 'var(--areia)', fundo: 'rgb(245 240 226 / 10%)', borda: '1px solid rgb(245 240 226 / 30%)' },
  'nao-recomendado': { rotulo: 'Baixo custo-benefício', cor: '#3a0f05', fundo: COR_PIOR },
  'solicitar-metricas': { rotulo: 'Necessário solicitar métricas', cor: 'rgb(245 240 226 / 85%)', fundo: 'transparent', borda: '1px dashed rgb(245 240 226 / 50%)' },
  'aguardando-dados': { rotulo: 'Aguardando dados do AdServer', cor: 'rgb(226 255 106 / 85%)', fundo: 'transparent', borda: '1px dashed rgb(226 255 106 / 50%)' },
  'em-veiculacao': { rotulo: 'Em veiculação', cor: 'var(--verde-neon)', fundo: 'transparent', borda: '1px solid rgb(0 224 45 / 55%)' },
  'entrega-comprovada': { rotulo: 'Entrega comprovada', cor: 'var(--lima)', fundo: 'transparent', borda: '1px solid rgb(226 255 106 / 60%)' },
}

/** Pílula do custo-benefício; o texto vem de fora porque é editável. */
export function SeloRecomendacao({ tipo, children }: { tipo: Recomendacao; children?: ReactNode }) {
  const r = RECOMENDACAO[tipo]
  return (
    <span
      style={{
        display: 'inline-block',
        padding: '7px 16px',
        borderRadius: 999,
        fontSize: 13,
        fontWeight: 700,
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        color: r.cor,
        background: r.fundo,
        border: r.borda,
        whiteSpace: 'nowrap',
      }}
    >
      {children ?? r.rotulo}
    </span>
  )
}

/** Valor de um KPI do snapshot no formato do tipo. */
export function formatarKpi(k: Kpi): string {
  if (k.valor == null) return '—'
  if (k.tipo === 'brl') return brlUnit(k.valor)
  if (k.tipo === 'pct') return pct(k.valor, 0)
  if (k.tipo === 'pct2') return pct(k.valor, 2)
  return qtd(k.valor)
}

export function Selo({ status, compacto = false }: { status: Status; compacto?: boolean }) {
  const s = STATUS[status]
  return (
    <span
      style={{
        display: 'inline-block',
        padding: compacto ? '2px 8px' : '3px 10px',
        borderRadius: 999,
        fontSize: compacto ? 10.5 : 11.5,
        fontWeight: 700,
        letterSpacing: '0.06em',
        textTransform: 'uppercase',
        color: s.cor,
        background: s.fundo,
        border: s.borda,
        whiteSpace: 'nowrap',
      }}
    >
      {s.rotulo}
    </span>
  )
}

/** Cor do texto de um valor conforme a leitura (melhor/pior/neutro). */
export const corLeitura = (s: 'melhor' | 'pior' | 'igual' | null | undefined) =>
  s === 'melhor' ? 'var(--lima)' : s === 'pior' ? COR_PIOR : 'var(--areia)'

// ---------------------------------------------------------------- cabeçalho

export function Cabecalho({
  secao,
  titulo,
  tamanho = 36,
  largura = 900,
}: {
  secao: string
  titulo: ReactNode
  tamanho?: number
  largura?: number
}) {
  return (
    <div style={{ position: 'absolute', left: MARGEM, top: 48, width: largura }}>
      <Eyebrow>{secao}</Eyebrow>
      <TituloDisplay tamanho={tamanho} style={{ marginTop: 12 }}>
        {titulo}
      </TituloDisplay>
    </div>
  )
}

/** Faixa de números-chave: rótulo pequeno em cima, número embaixo. */
export function FaixaKpis({
  itens,
  top,
  left = MARGEM,
  largura,
  tamanho = 26,
}: {
  itens: { rotulo: string; valor: string; detalhe?: string; cor?: string }[]
  top: number
  left?: number
  largura?: number
  tamanho?: number
}) {
  return (
    <div style={{ position: 'absolute', left, top, width: largura, display: 'flex' }}>
      {itens.map((k, i) => (
        <div
          key={k.rotulo}
          style={{
            flex: largura ? 1 : undefined,
            paddingLeft: i === 0 ? 0 : 26,
            paddingRight: 26,
            borderLeft: i === 0 ? undefined : '1px solid rgb(245 240 226 / 16%)',
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--verde-neon)' }}>
            {k.rotulo}
          </div>
          <div style={{ fontSize: tamanho, fontWeight: 600, letterSpacing: '-0.02em', color: k.cor ?? 'var(--areia)', marginTop: 6, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
            {k.valor}
          </div>
          {k.detalhe && <div style={{ fontSize: 12, color: TEXTO_FRACO, marginTop: 3, whiteSpace: 'nowrap' }}>{k.detalhe}</div>}
        </div>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------- tabela

export interface Coluna<T> {
  titulo: string
  largura: string
  alinhar?: 'left' | 'right' | 'center'
  render: (linha: T) => ReactNode
  destaque?: boolean
  /** texto que quebra em até duas linhas em vez de cortar com reticências */
  quebra?: boolean
}

export function Tabela<T>({
  colunas,
  linhas,
  top,
  alturaLinha,
  left = MARGEM,
  largura = 1280 - MARGEM * 2,
  fonte = 14,
  chave,
  estiloLinha,
  dica,
}: {
  colunas: Coluna<T>[]
  linhas: T[]
  top: number
  alturaLinha: number
  left?: number
  largura?: number
  fonte?: number
  chave: (l: T, i: number) => string
  estiloLinha?: (l: T) => CSSProperties | undefined
  /** tooltip da linha (motivos da leitura) */
  dica?: (l: T) => string | undefined
}) {
  const grade = colunas.map((c) => c.largura).join(' ')
  return (
    <div style={{ position: 'absolute', left, top, width: largura }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: grade,
          columnGap: 16,
          alignItems: 'end',
          paddingBottom: 7,
          fontSize: 10.5,
          fontWeight: 600,
          letterSpacing: '0.12em',
          textTransform: 'uppercase',
          color: TEXTO_FRACO,
        }}
      >
        {colunas.map((c) => (
          <span key={c.titulo} style={{ textAlign: c.alinhar ?? 'left', color: c.destaque ? 'var(--verde-neon)' : undefined, whiteSpace: 'nowrap' }}>
            {c.titulo}
          </span>
        ))}
      </div>
      {linhas.map((l, i) => (
        <div
          key={chave(l, i)}
          title={dica?.(l)}
          style={{
            display: 'grid',
            gridTemplateColumns: grade,
            columnGap: 16,
            alignItems: 'center',
            height: alturaLinha,
            borderTop: LINHA,
            fontSize: fonte,
            color: 'var(--areia)',
            ...estiloLinha?.(l),
          }}
        >
          {colunas.map((c) => (
            <div
              key={c.titulo}
              style={
                c.quebra
                  ? { textAlign: c.alinhar ?? 'left', minWidth: 0, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', lineHeight: 1.25 }
                  : { textAlign: c.alinhar ?? 'left', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }
              }
            >
              {c.render(l)}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

/** Barra de entrega (pacing) fina, com o número ao lado. */
export function Entrega({ pacing, rotulo }: { pacing: number | null; rotulo?: string }) {
  if (pacing == null) return <span style={{ color: TEXTO_FRACO }}>{rotulo ?? '—'}</span>
  const cor = pacing < 0.9 ? COR_PIOR : 'var(--verde-neon)'
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, justifyContent: 'flex-end', width: '100%' }}>
      <span style={{ width: 46, height: 5, background: 'rgb(245 240 226 / 12%)', borderRadius: 3, overflow: 'hidden' }} aria-hidden="true">
        <span style={{ display: 'block', height: '100%', width: `${Math.min(pacing, 1) * 100}%`, background: cor }} />
      </span>
      <span style={{ color: pacing < 0.9 ? COR_PIOR : 'var(--areia)', minWidth: 38 }}>{rotulo ?? pct(pacing, 0)}</span>
    </span>
  )
}

/** Valor comparado a uma referência: lima se melhor, salmão se pior. */
export function Comparado({
  valor,
  texto,
  referencia,
  menorMelhor = false,
  tolerancia = 0,
}: {
  valor: number | null
  texto: string
  referencia: number | null
  menorMelhor?: boolean
  tolerancia?: number
}) {
  let cor = 'var(--areia)'
  if (valor != null && referencia != null) {
    const melhor = menorMelhor ? valor <= referencia * (1 + tolerancia) : valor >= referencia * (1 - tolerancia)
    cor = melhor ? 'var(--lima)' : 'var(--areia)'
  }
  return <span style={{ color: cor }}>{texto}</span>
}

export function Legenda({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <div style={{ position: 'absolute', left: MARGEM, right: MARGEM, display: 'flex', gap: 22, alignItems: 'center', fontSize: 12, color: TEXTO_FRACO, ...style }}>
      {children}
    </div>
  )
}
