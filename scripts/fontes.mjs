/**
 * Leitura das fontes do dashboard do Banco da Amazônia.
 *
 * Cada fonte é buscada na rede; se a rede falhar, o último arquivo salvo em
 * `scripts/.cache` é usado e a fonte sai marcada como "cache" no snapshot. Nada
 * é inventado: uma fonte sem rede e sem cache fica como "erro" e os slides que
 * dependem dela mostram o aviso.
 *
 * `--cache` usa só o cache local (útil para iterar no layout sem esperar os
 * ~130 MB dos templates do AdServer).
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const AQUI = path.dirname(fileURLToPath(import.meta.url))
const CACHE = path.join(AQUI, '.cache')
fs.mkdirSync(CACHE, { recursive: true })

const SO_CACHE = process.argv.includes('--cache')

export const API = 'https://nmbcoamazonia-api.vercel.app'

/** Planilhas usadas pelas páginas do dashboard (IDs copiados do código-fonte). */
export const PLANILHAS = {
  base: '1R1ehp35FAxdP1vhI1rT-mIYw3h9fuatHMiS__5V6Yok', // Consolidado, Plano, AdServer 2025
  ga4: '1RSgz287Kdd5fl01fSaylU02cEyBn1i8N9AASZKkqO9E', // Tráfego e Engajamento
  controle: '1-aLCEJBF9_nn8Xl_tq_dC6X6u1ZG__7eSkyUXGgfd2o', // CONTROLE DOS INVESTIMENTOS - 2026
  capitalGiro: '1ZPKSZQTwylGl3MQHVA-Ee_htmjAPO0QEEYep1Rk_J1o',
  capitalGiroE2: '1ZxEMl8wed6ChnUJA08Xwy7eqZUCPsHxJT5483lZ-NDs',
  custeio: '1zxvpiES5XndqmRm36Ix2Nck1YR5WD6cJcttoimJzgas',
  custeioOffline: '1gyIm-B64gY7nEuJ_VGchcEzAvINEHgFSmoAbL5RYMLo',
  cirio: '1xNvDBFUoPsS0g9h68vljLJ-XkBi-LTDX0dNwFy-_UQQ',
}

/** Templates REST do AdServer (os mesmos da página Portais 2026). */
export const TEMPLATES = [
  { id: 274, token: 'VxSzRmqc2M', nota: 'Capital de Giro' },
  { id: 279, token: 'QY9jKtmfzD', nota: 'Projetos digitais — Capital de Giro' },
  { id: 310, token: 'NOP2VowjgW', nota: 'Custeio — Alright, Spotify, Zap' },
  { id: 315, token: 'EJb3iiYWom', nota: 'Custeio — áudio (VAST)' },
  { id: 342, token: 'sw2qFEMv17', nota: 'Projetos especiais 2026 (portais nacionais)' },
  { id: 343, token: 'wBNTzINzMq', nota: 'Custeio — portais regionais' },
]

/** GraphQL 00px: Capital de Giro Etapa 2 (7240 GO ON, 7239 regionais) e Círio (7268). */
export const GRAPHQL = [
  { id: 7240, filtro: 'eyJmaWx0ZXIiOiAie1wiY2FtcGFpZ25faWRcIjogNzI0MH0iLCAibGltaXQiOiAtMX0=', nota: 'Capital de Giro Etapa 2 — GO ON' },
  { id: 7239, filtro: 'eyJmaWx0ZXIiOiAie1wiY2FtcGFpZ25faWRcIjogNzIzOX0iLCAibGltaXQiOiAtMX0=', nota: 'Capital de Giro Etapa 2 — portais regionais' },
  { id: 7268, filtro: 'eyJmaWx0ZXIiOiAie1wiY2FtcGFpZ25faWRcIjogNzI2OH0iLCAibGltaXQiOiAtMX0=', nota: 'Círio 2026 — IDEAL e Zoox' },
]

/** Query e assinatura do GraphQL vêm do próprio dashboard, para não duplicar segredo. */
function credenciaisGraphql() {
  const arquivo = path.resolve(AQUI, '../../dashboard/src/pages/Campanhas/adserverGraphql.ts')
  try {
    const src = fs.readFileSync(arquivo, 'utf8')
    const query = /const QUERY_B64 =\s*"([^"]+)"/.exec(src)?.[1]
    const assinatura = /SIGNATURE = "([^"]+)"/.exec(src)?.[1]
    if (query && assinatura) return { query, assinatura }
  } catch {
    /* dashboard fora do lugar esperado */
  }
  return null
}

/** Registro do que foi lido, vai para o snapshot e para o terminal. */
export const registro = []

function anotar(id, nome, estado, detalhe) {
  registro.push({ id, nome, estado, detalhe })
  const marca = estado === 'ok' ? '✓' : estado === 'cache' ? '≈' : '✗'
  console.log(`  ${marca} ${nome.padEnd(58)} ${detalhe}`)
}

const arquivoCache = (chave) => path.join(CACHE, chave.replace(/[^\w.-]+/g, '_') + '.json')

async function obter(chave, nome, buscar) {
  const arq = arquivoCache(chave)
  if (!SO_CACHE) {
    try {
      const dados = await buscar()
      fs.writeFileSync(arq, JSON.stringify(dados))
      anotar(chave, nome, 'ok', tamanho(dados))
      return dados
    } catch (e) {
      if (fs.existsSync(arq)) {
        const dados = JSON.parse(fs.readFileSync(arq, 'utf8'))
        anotar(chave, nome, 'cache', `rede falhou (${e.message}); usando cache de ${dataArquivo(arq)}`)
        return dados
      }
      anotar(chave, nome, 'erro', e.message)
      return null
    }
  }
  if (fs.existsSync(arq)) {
    const dados = JSON.parse(fs.readFileSync(arq, 'utf8'))
    anotar(chave, nome, 'cache', `cache de ${dataArquivo(arq)}`)
    return dados
  }
  anotar(chave, nome, 'erro', 'sem cache local')
  return null
}

const dataArquivo = (arq) => fs.statSync(arq).mtime.toISOString().slice(0, 16).replace('T', ' ')
const tamanho = (d) => (Array.isArray(d) ? `${d.length} linhas` : 'ok')

async function json(url, opts = {}) {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), opts.timeout ?? 240_000)
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: opts.headers })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return await r.json()
  } finally {
    clearTimeout(t)
  }
}

/** Uma aba de planilha: devolve a matriz `values` (string[][]). */
export function aba(planilha, range, nome) {
  return obter(`${planilha}__${range}`, nome ?? range, async () => {
    const j = await json(`${API}/google/sheets/${planilha}/data?range=${encodeURIComponent(range)}`)
    if (!j.success || !Array.isArray(j.data?.values)) throw new Error(j.error ?? 'resposta sem values')
    return j.data.values
  })
}

export function template(t) {
  return obter(`tpl_${t.id}`, `AdServer template ${t.id} · ${t.nota}`, async () => {
    const j = await json(`https://dashbrasiladserver.com.br/api/templates/${t.id}/bi?token=${t.token}`)
    if (!Array.isArray(j)) throw new Error('resposta não é lista')
    return j
  })
}

export function graphql(g) {
  const cred = credenciaisGraphql()
  return obter(`gql_${g.id}`, `AdServer GraphQL ${g.id} · ${g.nota}`, async () => {
    if (!cred) throw new Error('credenciais do GraphQL não encontradas no dashboard')
    const url = `https://graphql.00px.com.br/bi/${cred.query}/${g.filtro}?s=${cred.assinatura}&`
    const j = await json(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; NMB-Dashboard/1.0)' },
    })
    const camp = Array.isArray(j?.campaigns) ? j.campaigns[0] : j?.campaign
    if (!camp) throw new Error('resposta sem campaigns')
    return camp
  })
}

export function rd(url, nome) {
  return obter(`rd_${url}`, nome, async () => {
    const q = url ? `?url=${encodeURIComponent(url)}` : ''
    const j = await json(`${API}/rdstation/lp-summary${q}`)
    if (!j.success || !j.data) throw new Error('resposta sem data')
    return j.data
  })
}
