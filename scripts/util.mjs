/** Utilitários de parsing compartilhados pela extração. */

/** Número no formato pt-BR das planilhas ("R$ 1.234,56", "14.692", "0,59", "12%"). */
export function num(v) {
  if (v == null) return 0
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0
  let s = String(v).replace(/R\$|\s| |%/g, '')
  if (s === '' || s === '-' || /^#/.test(s)) return 0
  const neg = s.startsWith('-') || s.startsWith('(')
  s = s.replace(/[()-]/g, '')
  s = s.replace(/\./g, '').replace(',', '.')
  const n = parseFloat(s)
  return Number.isFinite(n) ? (neg ? -n : n) : 0
}

/** Inteiro vindo do AdServer (string "123" ou número). */
export const int = (v) => {
  const n = parseInt(String(v ?? ''), 10)
  return Number.isNaN(n) ? 0 : n
}

/** "dd/mm/aaaa" ou "aaaa-mm-dd..." → "aaaa-mm-dd". */
export function iso(d) {
  if (!d) return ''
  const s = String(d).trim()
  if (s.includes('/')) {
    const [a, b, c] = s.split('/')
    if (!a || !b || !c) return ''
    return `${c.slice(0, 4)}-${b.padStart(2, '0')}-${a.padStart(2, '0')}`
  }
  return s.slice(0, 10)
}

export const semAcento = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '')
export const chaveTexto = (s) => semAcento(s).toUpperCase().replace(/\s+/g, ' ').trim()

/** Índice de coluna por nome (sem acento, sem caixa). */
export function colunas(cabecalho) {
  const mapa = new Map()
  cabecalho.forEach((h, i) => {
    const k = chaveTexto(h)
    if (k && !mapa.has(k)) mapa.set(k, i)
  })
  return (nome) => {
    const i = mapa.get(chaveTexto(nome))
    if (i === undefined) throw new Error(`coluna "${nome}" não encontrada`)
    return i
  }
}

/**
 * Chave canônica de veículo. Cópia fiel de `normKey` da página Portais 2026 do
 * dashboard, para que template, contrato e planilha de projetos colidam do mesmo
 * jeito que colidem lá. Acrescentei só os apelidos que aparecem nas UTMs do GA4.
 */
export function chaveVeiculo(raw) {
  let s = semAcento(raw).toUpperCase().trim()
  s = s.replace(/\.COM(\.BR)?/g, '').replace(/\s+/g, ' ').trim()

  if (s.startsWith('SPOT')) return 'SPOTIFY'
  if (s.startsWith('DEEZER')) return 'DEEZER'
  if (s.startsWith('ALRIGHT')) return 'ALRIGHT'
  if (s.startsWith('ZAP')) return 'ZAP MEDIA'

  if (s.includes('DOL')) return 'DOL'
  if (s.includes('DIARIO DO PARA')) return 'DOL'
  if (s.includes('PEGN')) return 'PEGN'
  if (s.startsWith('O GLOBO')) return 'O GLOBO'
  if (s.startsWith('GLOBO')) return 'GLOBO'
  if (s.startsWith('ESTAD')) return 'ESTADAO'
  if (s.startsWith('FOLHA DE S')) return 'FOLHA DE SAO PAULO'
  if (s.startsWith('CONEX')) return 'CONEXAO TOCANTINS'
  if (s.includes('IMPARCIAL')) return 'O IMPARCIAL'
  if (s.startsWith('DIARIO DA AMAZ')) return 'DIARIO DA AMAZONIA'
  return s
}

/** Apelidos extras (GA4 / AdServer 2025 / GraphQL) que não passam pelo normKey do dashboard. */
const APELIDOS = {
  'GO ON MIDIA E TECNOLOGIA': 'GO ON',
  GOON: 'GO ON',
  'PORTAL JR VALOR ECONOMICO': 'VALOR ECONOMICO',
  VALOR: 'VALOR ECONOMICO',
  'GAETA DO CERRADO': 'GAZETA DO CERRADO',
  ROMANEWS: 'ROMA NEWS',
  'FOLHA DE SP': 'FOLHA DE SAO PAULO',
  'FOLHA SP': 'FOLHA DE SAO PAULO',
  'PORTAL FOLHA BV': 'PORTAL FOLHA DA BOA VISTA',
  'PORTAL FOLHA BV (DE BOA VISTA)': 'PORTAL FOLHA DA BOA VISTA',
  'FOLHA BV': 'PORTAL FOLHA DA BOA VISTA',
  D24AM: 'D24 AM',
  'MIDIA NEWS': 'MIDIANEWS',
  'IDEAL PROGRAMATICA': 'IDEAL',
  'ZOOX WI-FI': 'ZOOX',
  'ZOOX MIDIA': 'ZOOX',
  'CONTILNET NOTICIAS': 'CONTILNET NOTICIAS',
  'BRASIL NA PONTA¹': 'BRASIL NA PONTA',
  METROPOLES: 'METROPOLES',
  'A CRITICA': 'A CRITICA',
  'PORTAL AMAPA DIGITAL': 'AMAPA DIGITAL',
  'GLOBO. COM': 'GLOBO',
  'REVISTA PEGN': 'PEGN',
  'TUDO RONDONIA': 'TUDO RONDONIA',
}

export function chave(raw) {
  const base = chaveVeiculo(String(raw ?? '').replace(/_/g, ' '))
  return APELIDOS[base] ?? base
}

export const soma = (arr, f = (x) => x) => arr.reduce((a, x) => a + (f(x) || 0), 0)
export const div = (a, b) => (b > 0 ? a / b : null)
export const arred = (v, casas = 2) => (v == null || !Number.isFinite(v) ? null : Math.round(v * 10 ** casas) / 10 ** casas)

export function mediana(valores) {
  const v = valores.filter((x) => x != null && Number.isFinite(x)).sort((a, b) => a - b)
  if (!v.length) return null
  const m = Math.floor(v.length / 2)
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2
}

export function agrupar(linhas, chaveDe) {
  const m = new Map()
  for (const l of linhas) {
    const k = chaveDe(l)
    if (!m.has(k)) m.set(k, [])
    m.get(k).push(l)
  }
  return m
}

/** Título de exibição: "RONDONIA AO VIVO" → "Rondonia Ao Vivo" (com exceções curtas). */
export function titulo(s) {
  const pequenas = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'a', 'o', 'na', 'no'])
  const siglas = new Set(['CNN', 'UOL', 'R7', 'DOL', 'PEGN', 'BNC', 'MT', 'AM', 'TV', 'FM', 'SBT', 'RBA', 'BSB', 'DF', 'PA', 'SP', 'D24', 'GO', 'ON', 'MUB', 'OOH', 'DOOH', 'NEOOH', 'MA', 'RO', 'AC', 'AP', 'RR', 'TO', 'CCBA', 'GA4'])
  return String(s ?? '')
    .toLowerCase()
    .split(/(\s+|-|\/)/)
    .map((p, i) => {
      if (siglas.has(p.toUpperCase())) return p.toUpperCase()
      if (i > 0 && pequenas.has(p)) return p
      return p.charAt(0).toUpperCase() + p.slice(1)
    })
    .join('')
}
