/**
 * Extração dos dados de 2026 → src/data/snapshot.json
 *
 *   npm run dados           busca tudo na rede (cai no cache se uma fonte falhar)
 *   npm run dados -- --cache  usa só o cache local
 *
 * Toda regra de cálculo está aqui, comentada; os slides só desenham o snapshot.
 * As regras seguem as páginas do dashboard (Portais 2026, Capital de Giro, Etapa 2,
 * Custeio, Círio, Centro Cultural, Tráfego e Engajamento) e, onde a apresentação
 * precisa de um juízo que o dashboard não faz (destaque / atenção), a regra está
 * escrita junto do cálculo e repetida no slide "Como avaliamos".
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PLANILHAS, TEMPLATES, GRAPHQL, aba, template, graphql, rd, registro } from './fontes.mjs'
import { num, int, iso, chave, chaveTexto, semAcento, colunas, soma, div, arred, mediana, agrupar, titulo } from './util.mjs'
import { lerBaseConsolidada, nomeVeiculo, acentuar, chaveExterior, chaveTvPlano, ARQUIVO_BASE } from './base-consolidada.mjs'
import { lerPlanosFimDeAno } from './planos-fim-de-ano.mjs'
import { RELATORIO, relatorioDe, comNumeros } from './relatorio-veiculos.mjs'

/** "a, b e c": lista em português corrido. */
const juntarTxt = (l) => (l.length <= 1 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}`)

const AQUI = path.dirname(fileURLToPath(import.meta.url))
const SAIDA = path.resolve(AQUI, '../src/data/snapshot.json')
const ANO = '2026'
const de2026 = (d) => iso(d).startsWith(ANO)

console.log('\nFontes')

// ─── Leitura ────────────────────────────────────────────────────────────────
const [
  resumo, acoes, projNet, projReg,
  consolidado, plano, adserver2025,
  ga4, ga4Consol, ga4Event,
  cgConsol, cgOffline,
  e2Consol, e2PlanoV, e2Ga4,
  cuConsol, cuGa4, cuOffline,
  ciConsol, ciPlano, ciGa4,
  rdCg, rdCu,
] = await Promise.all([
  aba(PLANILHAS.controle, 'RESUMO', 'Controle de investimentos · RESUMO'),
  aba(PLANILHAS.controle, 'AÇÕES MÍDIA', 'Controle de investimentos · AÇÕES MÍDIA'),
  aba(PLANILHAS.controle, 'PROJETOS - PORTAIS NET', 'Controle de investimentos · PROJETOS - PORTAIS NET'),
  aba(PLANILHAS.controle, 'PROJETOS - PORTAIS', 'Controle de investimentos · PROJETOS - PORTAIS'),
  aba(PLANILHAS.base, 'Consolidado', 'Base · Consolidado (redes)'),
  aba(PLANILHAS.base, 'Plano', 'Base · Plano'),
  aba(PLANILHAS.base, 'AdServer', 'Base · AdServer 2025 (benchmark portais)'),
  aba(PLANILHAS.ga4, 'GA4', 'GA4 · origem/mídia'),
  aba(PLANILHAS.ga4, 'GA4 - Consolidado', 'GA4 · consolidado diário'),
  aba(PLANILHAS.ga4, 'GA4 - Event', 'GA4 · eventos'),
  aba(PLANILHAS.capitalGiro, 'Consolidado', 'Capital de Giro · Consolidado'),
  aba(PLANILHAS.capitalGiro, 'Offline', 'Capital de Giro · Offline'),
  aba(PLANILHAS.capitalGiroE2, 'consolidado', 'Etapa 2 · consolidado'),
  aba(PLANILHAS.capitalGiroE2, 'Plano de Midia', 'Etapa 2 · Plano de Mídia'),
  aba(PLANILHAS.capitalGiroE2, 'GA4', 'Etapa 2 · GA4'),
  aba(PLANILHAS.custeio, 'consolidado', 'Custeio · consolidado'),
  aba(PLANILHAS.custeio, 'GA4', 'Custeio · GA4'),
  aba(PLANILHAS.custeioOffline, 'Offline - Consolidado', 'Custeio · Offline'),
  aba(PLANILHAS.cirio, 'consolidado', 'Círio · consolidado'),
  aba(PLANILHAS.cirio, 'Plano de Midia', 'Círio · Plano de Mídia'),
  aba(PLANILHAS.cirio, 'GA4', 'Círio · GA4'),
  rd('', 'RD Station · LP Capital de Giro'),
  rd('http://basablog.rds.land/custeio', 'RD Station · LP Custeio'),
])

// Templates são grandes (até 55 MB): um por vez para não estourar memória/timeout.
const templates = {}
for (const t of TEMPLATES) templates[t.id] = (await template(t)) ?? null
const gql = {}
for (const g of GRAPHQL) gql[g.id] = (await graphql(g)) ?? null

const contratosDashboard = lerContratosDashboard()

// Base consolidada Cálix + Escala (xlsx no repositório): a fonte de investimento por veículo.
const base = await lerBaseConsolidada(Number(ANO))
{
  const nome = `Base consolidada Cálix + Escala · ${path.basename(ARQUIVO_BASE)}`
  const detalhe = base.erro ?? `${base.linhas.length} PIs de ${ANO} (${base.duplicadas} linhas repetidas descartadas)`
  registro.push({ id: 'base-consolidada', nome, estado: base.erro ? 'erro' : 'ok', detalhe })
  console.log(`  ${base.erro ? '✗' : '✓'} ${nome.slice(0, 58).padEnd(58)} ${detalhe}`)
}

// Planos de mídia do Fim de Ano (xlsx da Escala e da Cálix na raiz): o que cada veículo ainda vai veicular.
const planosFda = await lerPlanosFimDeAno()
for (const a of planosFda.arquivos) {
  const nome = `Plano de mídia Fim de Ano · ${a.agencia}`
  const detalhe = `${a.itens} linhas · ${brl(a.valor)} (sem TV aberta e rádio)`
  registro.push({ id: `plano-fda-${a.agencia}`, nome, estado: 'ok', detalhe })
  console.log(`  ✓ ${nome.padEnd(58)} ${detalhe}`)
}
if (planosFda.erro) {
  registro.push({ id: 'plano-fda', nome: 'Planos de mídia do Fim de Ano', estado: 'erro', detalhe: planosFda.erro })
  console.log(`  ✗ ${'Planos de mídia do Fim de Ano'.padEnd(58)} ${planosFda.erro}`)
}
{
  const nome = 'Relatório de entrega dos veículos'
  const detalhe = `${RELATORIO.itens.filter(comNumeros).length} de ${RELATORIO.itens.length} veículos com números · recebido em ${RELATORIO.data.split('-').reverse().join('/')}`
  registro.push({ id: 'relatorio-veiculos', nome, estado: 'ok', detalhe })
  console.log(`  ✓ ${nome.padEnd(58)} ${detalhe}`)
}
/** Linhas dos planos do Fim de Ano de um veículo que ainda estão no ar depois de `depois` (data ISO). */
const previstoItens = (meio, k, depois = '') => planosFda.itens.filter((i) => i.meio === meio && i.chave === k && i.periodo.fim > depois)

const avisos = []
const lacunas = []

// ═══════════════════════════════════════════════════════════════════════════
// 1. INVESTIMENTO APROVADO (Controle dos investimentos 2026)
// ═══════════════════════════════════════════════════════════════════════════
function lerInvestimento() {
  const v = acoes ?? []
  const h = v.findIndex((r) => chaveTexto(r[0]) === 'ACAO')
  const col = colunas(v[h])
  const linhas = []
  let total = null
  for (const r of v.slice(h + 1)) {
    const nome = String(r[0] ?? '').trim()
    if (!nome) continue
    if (chaveTexto(nome) === 'TOTAL') {
      total = { valor: num(r[col('VALOR (94%)')]), executado: num(r[col('VALOR EXECUTADO')]) }
      break
    }
    linhas.push({
      acao: nome,
      meios: String(r[col('MEIOS')] ?? '').trim(),
      situacao: String(r[col('SITUACAO')] ?? '').trim().toUpperCase(),
      valor: num(r[col('VALOR (94%)')]),
      executado: num(r[col('VALOR EXECUTADO')]),
      agencia: titulo(String(r[col('AGENCIA')] ?? '').trim()),
      verba: titulo(String(r[col('VERBA')] ?? '').trim()),
    })
  }
  const linhaMidiaweb = (resumo ?? []).find((r) => chaveTexto(r[1]) === 'MIDIAWEB') ?? []
  const validas = linhas.filter((l) => l.situacao !== 'CANCELADO')
  const porAgencia = [...agrupar(validas, (l) => l.agencia)].map(([agencia, ls]) => ({ agencia, valor: soma(ls, (l) => l.valor) }))
  const porVerba = [...agrupar(validas, (l) => l.verba)].map(([verba, ls]) => ({ verba, valor: soma(ls, (l) => l.valor) }))
  const conferido = soma(validas, (l) => l.valor)
  if (total && Math.abs(conferido - total.valor) > 1) avisos.push(`AÇÕES MÍDIA: soma das linhas (${conferido.toFixed(2)}) difere do TOTAL da planilha (${total.valor.toFixed(2)}).`)
  return {
    total: total?.valor ?? conferido,
    executado: total?.executado ?? soma(validas, (l) => l.executado),
    aprovadoMidiaweb: num(linhaMidiaweb[2]),
    emConstrucao: num(linhaMidiaweb[4]),
    acoes: validas.length,
    canceladas: linhas.length - validas.length,
    porAgencia,
    porVerba,
    linhas: validas,
  }
}
const investimento = lerInvestimento()

// ═══════════════════════════════════════════════════════════════════════════
// 2. ADSERVER — linhas normalizadas (templates REST + GraphQL 00px)
// ═══════════════════════════════════════════════════════════════════════════
const CAMPANHA_TEMPLATE = { 274: 'Capital de Giro', 279: 'Capital de Giro', 310: 'Custeio Agrícola', 315: 'Custeio Agrícola', 342: 'Custeio Agrícola', 343: 'Custeio Agrícola' }

/** Linhas diárias de todos os templates, já com chave de veículo. */
const adLinhas = []
for (const t of TEMPLATES) {
  for (const r of templates[t.id] ?? []) {
    const data = iso(r.date)
    if (!data.startsWith(ANO)) continue
    adLinhas.push({
      fonte: `tpl ${t.id}`,
      campanha: CAMPANHA_TEMPLATE[t.id],
      chave: chave(r.publisher_name),
      nome: String(r.publisher_name ?? '').trim(),
      data,
      impressoes: int(r.impressions),
      cliques: int(r.clicks),
      viewables: int(r.vieweables),
      inicios: int(r.start),
      completos: int(r.complete),
      vast: String(r.type ?? '').includes('vast'),
    })
  }
}
if (!(templates[343] ?? []).length) lacunas.push({ tema: 'Custeio · portais regionais', texto: 'O template 343 do AdServer voltou vazio, então os portais regionais do Custeio aparecem só com o que os outros templates registram.' })

/** GraphQL 00px: site → channels → placements → creatives → data_by_date. */
function linhasGraphql(id, campanha) {
  const camp = gql[id]
  if (!camp) return null
  const out = []
  for (const s of camp.sites ?? []) {
    let contratado = 0
    let cpv = false
    for (const ch of s.channels ?? []) {
      contratado += ch.channel_purchased_quantity || 0
      for (const p of ch.placements ?? []) {
        const tipo = String(p.purchase_type?.purchase_type_format ?? p.purchase_type?.purchase_type ?? '').toUpperCase()
        if (tipo.includes('CPV')) cpv = true
        for (const cr of p.creatives ?? []) {
          for (const d of cr.data_by_date ?? []) {
            const data = iso(d._id?.datetime ?? d.datetime)
            if (!data.startsWith(ANO)) continue
            out.push({
              fonte: `gql ${id}`,
              campanha,
              chave: chave(s.site_name),
              nome: String(s.site_name ?? '').trim(),
              data,
              impressoes: d.impressions || 0,
              cliques: d.clicks || 0,
              viewables: d.viewables || 0,
              inicios: d.views || 0,
              completos: d.completes || 0,
              vast: cpv,
            })
          }
        }
      }
    }
    out.push({ fonte: `gql ${id}`, campanha, chave: chave(s.site_name), contratoGql: { quantidade: contratado, tipo: cpv ? 'CPV' : 'CPM' } })
  }
  return out
}
const gqlE2Nacional = linhasGraphql(7240, 'Capital de Giro · Etapa 2')
const gqlE2Regional = linhasGraphql(7239, 'Capital de Giro · Etapa 2')
const gqlCirio = linhasGraphql(7268, 'Círio 2026')
if (!gqlE2Nacional || !gqlE2Regional || !gqlCirio) {
  lacunas.push({
    tema: 'AdServer 00px',
    texto: 'A API GraphQL do AdServer (00px) estava fora do ar na extração (erro 502). Por isso ficaram sem dados de entrega o GO ON e os 20 portais regionais da Capital de Giro · Etapa 2, além de IDEAL e Zoox no Círio. Quando ela voltar, basta rodar "npm run dados".',
  })
}

// ═══════════════════════════════════════════════════════════════════════════
// 3. BENCHMARK DE PORTAIS E PROGRAMÁTICA — AdServer 2025
// ═══════════════════════════════════════════════════════════════════════════
// Aba AdServer da base (só 2025). Campanha AGRONEGÓCIO = portais regionais;
// RIQUEZA = redes programáticas; PROJETO … = portais nacionais.
function benchmark2025() {
  const v = adserver2025 ?? []
  const grupos = { nacional: novoAcum(), regional: novoAcum(), programatica: novoAcum() }
  const porVeiculo = new Map()
  for (const r of v.slice(1)) {
    const camp = chaveTexto(r[1])
    const g = camp.startsWith('AGRONEGOCIO') ? 'regional' : camp.startsWith('RIQUEZA') ? 'programatica' : camp.startsWith('PROJETO') ? 'nacional' : null
    if (!g) continue
    const a = grupos[g]
    a.impressoes += num(r[11])
    a.viewables += num(r[14])
    a.cliques += num(r[15])
    a.inicios += num(r[23])
    a.completos += num(r[27])
    if (g !== 'programatica') {
      const k = chave(r[2])
      const b = porVeiculo.get(k) ?? novoAcum()
      b.impressoes += num(r[11])
      b.viewables += num(r[14])
      b.cliques += num(r[15])
      porVeiculo.set(k, b)
    }
  }
  const fmt = (a) => ({ impressoes: a.impressoes, ctr: div(a.cliques, a.impressoes), va: div(a.viewables, a.impressoes), vtr: div(a.completos, a.inicios) })
  return {
    grupos: Object.fromEntries(Object.entries(grupos).map(([k, a]) => [k, fmt(a)])),
    porVeiculo: new Map([...porVeiculo].map(([k, a]) => [k, fmt(a)])),
  }
}
function novoAcum() {
  return { impressoes: 0, cliques: 0, viewables: 0, inicios: 0, completos: 0, dias: new Map(), inicio: '9999', fim: '0000', campanhas: new Set() }
}
const bench = benchmark2025()

// ═══════════════════════════════════════════════════════════════════════════
// 4. GA4 — sessões de mídia paga por veículo (usado em portais, programática e tráfego)
// ═══════════════════════════════════════════════════════════════════════════
const MEIOS_NAO_PAGOS = new Set(['organic', '(none)', 'referral', 'email', '(not set)', '(data not available)', 'social', '', 'newsletter', 'emkt', 'emktrl'])
const FONTES_GOOGLE = new Set(['google', 'google_pmax', 'google_display', 'google_search', 'youtube', 'dv360'])
const FONTES_META = new Set(['ig', 'fb', 'instagram', 'facebook', 'meta', 'm.facebook.com', 'facebook.com', 'l.instagram.com', 'an', 'msg'])

function canalPago(fonte, meio) {
  const f = String(fonte ?? '').trim().toLowerCase()
  const m = String(meio ?? '').trim().toLowerCase()
  if (MEIOS_NAO_PAGOS.has(m)) return null
  if (FONTES_GOOGLE.has(f)) return { familia: 'Google Ads', chave: 'GOOGLE ADS' }
  if (FONTES_META.has(f)) return { familia: 'Meta', chave: 'META' }
  if (f.startsWith('linkedin')) return { familia: 'LinkedIn', chave: 'LINKEDIN' }
  if (f.startsWith('tiktok')) return { familia: 'TikTok', chave: 'TIKTOK' }
  if (!f || f.startsWith('{{') || f === '(direct)') return { familia: 'Sem origem', chave: 'SEM ORIGEM' }
  return { familia: 'Veículo', chave: chave(f) }
}

/**
 * Campanha da sessão (utm_campaign) → campanha do banco. As campanhas "2025_…"
 * ainda geravam tráfego em janeiro: contam no total do site, mas não entram no
 * custo por sessão de 2026 (o dinheiro delas é do orçamento de 2025).
 */
function campanhaDaSessao(c) {
  const s = String(c ?? '').toLowerCase()
  if (s.startsWith('2025')) return '2025'
  if (/agro|custeio/.test(s)) return 'Custeio Agrícola'
  if (/capital/.test(s)) return 'Capital de Giro'
  if (/cirio|círio/.test(s)) return 'Círio 2026'
  return 'Outras'
}

const sessoesPagas = new Map() // chave → sessões 2026 (sem campanhas de 2025)
const sessoesPagasCampanha = new Map() // chave|campanha → sessões
let sessoesTotal2026 = 0
let viewsTotal2026 = 0
let sessoesPagasTotal = 0
let sessoesCampanhas2025 = 0
const sessoesPorMeio = new Map()
for (const r of (ga4 ?? []).slice(1)) {
  if (!de2026(r[0])) continue
  const s = num(r[1])
  sessoesTotal2026 += s
  viewsTotal2026 += num(r[2])
  const meio = String(r[5] ?? '').trim().toLowerCase()
  const grupo = meio === 'organic' ? 'Busca orgânica' : meio === '(none)' ? 'Direto' : meio === 'referral' ? 'Referência' : MEIOS_NAO_PAGOS.has(meio) ? 'Outros não pagos' : 'Mídia paga'
  sessoesPorMeio.set(grupo, (sessoesPorMeio.get(grupo) ?? 0) + s)
  const c = canalPago(r[4], r[5])
  if (!c) continue
  sessoesPagasTotal += s
  const camp = campanhaDaSessao(r[3])
  if (camp === '2025') { sessoesCampanhas2025 += s; continue }
  sessoesPagas.set(c.chave, (sessoesPagas.get(c.chave) ?? 0) + s)
  sessoesPagasCampanha.set(`${c.chave}|${camp}`, (sessoesPagasCampanha.get(`${c.chave}|${camp}`) ?? 0) + s)
}
const sessoesDe = (k, campanhas) => soma(campanhas, (c) => sessoesPagasCampanha.get(`${k}|${c}`) ?? 0)

// ═══════════════════════════════════════════════════════════════════════════
// 5. PORTAIS (nacionais e regionais) — mesma lógica da página Portais 2026
// ═══════════════════════════════════════════════════════════════════════════
const ESPECIAIS = new Set(['GO ON', 'ALRIGHT', 'DEEZER', 'IDEAL', 'SPOTIFY', 'ZAP MEDIA', 'ZOOX', 'UBER', 'MIDIA MINDS', 'TIMES BRASIL'])

/** Planilha PROJETOS: chaves e investimento por veículo (cabeçalho localizado nas 6 primeiras linhas). */
function lerProjetos(v) {
  const keys = new Set()
  const invest = new Map()
  const contratado = new Map()
  const vals = v ?? []
  let hr = -1, cV = -1, cI = -1
  for (let i = 0; i < Math.min(6, vals.length) && hr < 0; i++) {
    vals[i].forEach((c, j) => {
      const t = semAcento(c).trim().toLowerCase()
      if (t === 'veiculo') { hr = i; cV = j }
      if (t === 'investimento') cI = j
    })
  }
  if (hr < 0) return { keys, invest, contratado }
  for (const r of vals.slice(hr + 1)) {
    const nome = r[cV]
    if (!nome || !String(nome).trim()) continue
    const k = chave(nome)
    keys.add(k)
    invest.set(k, (invest.get(k) ?? 0) + (cI >= 0 ? num(r[cI]) : 0))
  }
  return { keys, invest, contratado }
}
const nac = lerProjetos(projNet)
const reg = lerProjetos(projReg)

// Investimento: PROJETOS (Cálix, por veículo) + propostas da Escala (AÇÕES MÍDIA,
// "PROPOSTA <veículo>", meio Internet). A proposta da Cálix só entra se a planilha
// PROJETOS não trouxer valor (evita contar o mesmo contrato duas vezes).
// Diferença deliberada em relação ao dashboard: lá a proposta só entra como
// fallback, o que deixa de fora os R$ 202 mil da Escala no DOL.
const propostas = new Map() // chave → { escala, calix }
for (const l of investimento.linhas) {
  if (!/^PROPOSTA\s+/i.test(semAcento(l.acao))) continue
  if (!chaveTexto(l.meios).includes('INTERNET')) continue
  const k = chave(l.acao.replace(/^proposta\s+/i, ''))
  const p = propostas.get(k) ?? { escala: 0, calix: 0 }
  if (chaveTexto(l.agencia) === 'ESCALA') p.escala += l.valor
  else p.calix += l.valor
  propostas.set(k, p)
}
function investimentoPortal(k) {
  const proj = (nac.invest.get(k) ?? 0) + (reg.invest.get(k) ?? 0)
  const p = propostas.get(k) ?? { escala: 0, calix: 0 }
  const total = proj + p.escala + (proj > 0 ? 0 : p.calix)
  const origem = [proj > 0 && 'PROJETOS', p.escala > 0 && 'proposta Escala', proj === 0 && p.calix > 0 && 'proposta Cálix'].filter(Boolean)
  return { valor: total, origem: origem.join(' + ') }
}

/** Contratos do dashboard (CG + Custeio) somados por veículo e tipo. */
const contratosPortais = (() => {
  const por = new Map()
  for (const c of contratosDashboard) {
    const k = chave(c.publisher)
    const t = por.get(k) ?? new Map()
    const a = t.get(c.tipo) ?? { soma: 0, temNum: false }
    if (c.quantidade !== null) { a.soma += c.quantidade; a.temNum = true }
    t.set(c.tipo, a)
    por.set(k, t)
  }
  const out = new Map()
  for (const [k, t] of por) out.set(k, [...t].map(([tipo, a]) => ({ tipo, quantidade: a.temNum ? a.soma : null })))
  return out
})()

const diasRestantesNoMes = (inicio) => {
  const d = new Date(inicio + 'T00:00:00')
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() - d.getDate() + 1
}

function acumular(linhas) {
  const a = novoAcum()
  for (const l of linhas) {
    if (l.contratoGql) continue
    a.impressoes += l.impressoes
    a.cliques += l.cliques
    a.viewables += l.viewables
    a.inicios += l.inicios
    a.completos += l.completos
    a.dias.set(l.data, (a.dias.get(l.data) ?? 0) + l.impressoes)
    if (l.data < a.inicio) a.inicio = l.data
    if (l.data > a.fim) a.fim = l.data
    a.campanhas.add(l.campanha)
  }
  return a
}

function pacingContratos(a, contratos) {
  const diasValidos = [...a.dias.values()].filter((imp) => imp > 100).length
  return contratos.map((c) => {
    let entregue, meta
    if (c.tipo === 'CPM' || c.tipo === 'CPV') { entregue = a.impressoes; meta = c.quantidade }
    else if (c.tipo === 'CPC') { entregue = a.cliques; meta = c.quantidade }
    else { entregue = diasValidos; meta = c.quantidade ?? diasRestantesNoMes(a.inicio) }
    return { tipo: c.tipo, contratado: meta, entregue, pacing: meta ? Math.min(entregue / meta, 1) : null }
  })
}

const linhasPortal = adLinhas.filter((l) => !ESPECIAIS.has(l.chave))
const porVeiculo = agrupar(linhasPortal, (l) => l.chave)
const classificar = (k) => (nac.keys.has(k) ? 'nacional' : reg.keys.has(k) ? 'regional' : k === 'ROMA NEWS' ? 'regional' : 'outros')

const NOMES = {
  SPOTIFY: 'Spotify', DEEZER: 'Deezer', ALRIGHT: 'Alright', 'ZAP MEDIA': 'Zap Media', DOL: 'DOL (Diário do Pará)', PEGN: 'PEGN',
  GLOBO: 'Globo.com', 'O GLOBO': 'O Globo', ESTADAO: 'Estadão', 'FOLHA DE SAO PAULO': 'Folha de S.Paulo', 'CONEXAO TOCANTINS': 'Conexão Tocantins',
  'O IMPARCIAL': 'O Imparcial (MA)', 'DIARIO DA AMAZONIA': 'Diário da Amazônia', CNN: 'CNN Brasil', UOL: 'UOL', R7: 'R7', TERRA: 'Terra',
  VEJA: 'Veja', EXAME: 'Exame', INFOMONEY: 'InfoMoney', METROPOLES: 'Metrópoles', 'VALOR ECONOMICO': 'Valor Econômico', 'O LIBERAL': 'O Liberal',
  'GO ON': 'GO ON', IDEAL: 'IDEAL', ZOOX: 'Zoox', UBER: 'Uber', 'MIDIA MINDS': 'Mídia Minds', 'ROMA NEWS': 'Roma News',
  'RONDONIA AO VIVO': 'Rondônia ao Vivo', 'NEWS RONDONIA': 'News Rondônia', 'BRASIL NA PONTA': 'Brasil na Ponta', 'OLHAR DIRETO': 'Olhar Direto',
  MIDIANEWS: 'MidiaNews', 'D24 AM': 'D24AM', 'A CRITICA': 'A Crítica', 'CONTILNET NOTICIAS': 'ContilNet', 'REPORTER MT': 'Repórter MT',
  'GAZETA DO CERRADO': 'Gazeta do Cerrado', 'PORTAL IMIRANTE': 'Imirante', 'O PEQUENO': 'O Pequeno', 'AMAPA DIGITAL': 'Amapá Digital',
  'BNC AMAZONAS': 'BNC Amazonas', 'GAZETA DIGITAL': 'Gazeta Digital', 'PORTAL FOLHA DA BOA VISTA': 'Folha de Boa Vista',
  'TIMES BRASIL': 'Times Brasil',
}
const nomeDe = (k, cru) => NOMES[k] ?? titulo(cru ?? k)

const portais = []
for (const [k, ls] of porVeiculo) {
  const a = acumular(ls)
  const inv = investimentoPortal(k)
  const contratos = pacingContratos(a, contratosPortais.get(k) ?? [])
  const b25 = bench.porVeiculo.get(k)
  const sessoes = sessoesPagas.get(k) ?? 0
  portais.push({
    chave: k,
    nome: nomeDe(k, ls[0].nome),
    categoria: classificar(k),
    campanhas: [...a.campanhas],
    periodo: { inicio: a.inicio, fim: a.fim },
    investimento: inv.valor,
    investimentoOrigem: inv.origem,
    impressoes: a.impressoes,
    cliques: a.cliques,
    viewables: a.viewables,
    ctr: div(a.cliques, a.impressoes),
    va: div(a.viewables, a.impressoes),
    // CPM efetivo = investimento ÷ impressões medidas. Abaixo de 10 mil impressões o número não diz nada.
    cpm: inv.valor > 0 && a.impressoes >= 10_000 ? (inv.valor / a.impressoes) * 1000 : null,
    contratos,
    pacing: contratos.length ? Math.min(...contratos.map((c) => c.pacing ?? 1)) : null,
    sessoes,
    custoSessao: inv.valor > 0 && sessoes ? inv.valor / sessoes : null,
    ano2025: b25 && b25.impressoes > 50_000 ? { ctr: b25.ctr, va: b25.va, impressoes: b25.impressoes } : null,
  })
}

/**
 * Leitura de um veículo de entrega digital contra as referências do seu grupo
 * (regra repetida no slide "Como avaliamos").
 *
 *   Sinais negativos: entrega < 90% do contratado · CPM efetivo > 2× a mediana do
 *   grupo · viewability < 60% do benchmark 2025 · CTR < metade do benchmark 2025.
 *   Sinais positivos: CPM efetivo ≤ mediana · viewability ≥ benchmark · CTR ≥
 *   benchmark · (áudio e vídeo) conclusão ≥ 50%.
 *
 *   Atenção: entrega < 90%, CPM > 3× a mediana, ou dois sinais negativos.
 *   Destaque: dois sinais positivos e nenhum negativo. Os demais: dentro do esperado.
 *
 *   Entrega que faltou e que o plano do Fim de Ano ainda vai veicular (pagas e
 *   bonificadas, na mesma unidade do contrato) não é sinal negativo; na compra por
 *   clique, o CPC acima do contratado vem da mesma falta e também sai.
 */
const UNIDADE_CONTRATO = { DIARIA: 'diárias', CPC: 'cliques', CPM: 'impressões', CPV: 'impressões' }
// quanto do previsto ainda está livre para cobrir faltas (um mesmo plano não cobre duas linhas)
const livreNoPlano = new Map()
function cobertoPeloPlano(p, c, entregue) {
  const unidade = UNIDADE_CONTRATO[c.tipo] ?? 'impressões'
  const faltam = (c.contratado ?? 0) - (entregue ?? 0)
  if (!(faltam > 0)) return null
  const k = `${p.chave}|${unidade}`
  if (!livreNoPlano.has(k)) livreNoPlano.set(k, soma(previstoItens('internet', p.chave, p.periodo?.fim ?? '').filter((i) => i.unidade === unidade), (i) => i.quantidade))
  const livre = livreNoPlano.get(k)
  if (livre < faltam) return null
  livreNoPlano.set(k, livre - faltam)
  return { unidade, faltam, previsto: livre, contratado: c.contratado, entregue }
}
function avaliarEntrega(p, ref) {
  const neg = []
  const pos = []
  // Os mesmos sinais em forma de dado, para gráficos e textos curtos:
  // lado (pos/neg), kpi, valor e referência na mesma unidade, e se menor é melhor.
  const sinais = []
  const sinal = (lado, kpi, valor, referencia, tipo, menorMelhor, curto) => sinais.push({ lado, kpi, valor, referencia, tipo, menorMelhor, curto })
  let grave = false
  const compensacoes = []
  const abaixo = (p.contratos ?? []).filter((c) => c.pacing != null && c.pacing < 0.9).sort((x, y) => x.pacing - y.pacing)
  if (p.impressoes > 0 && p.impressoes < 1000 && !(p.contratos ?? []).some((c) => c.tipo === 'CPC')) {
    const contrato = (p.contratos ?? []).find((c) => c.contratado > 0)
    const cob = contrato ? cobertoPeloPlano(p, contrato, p.impressoes) : null
    if (cob) compensacoes.push({ ...cob, quaseNada: true })
    else {
      neg.push(`praticamente não veiculou (${fmtInt(p.impressoes)} impressões medidas)`)
      sinal('neg', 'entrega', p.impressoes, null, 'qtd', false, 'quase sem veiculação')
      grave = true
    }
  } else if (abaixo.length) {
    const pior = abaixo.find((c) => {
      const cob = cobertoPeloPlano(p, c, c.entregue)
      if (cob) compensacoes.push(cob)
      return !cob
    })
    if (pior) {
      neg.push(textoEntrega(pior))
      sinal('neg', 'entrega', pior.entregue, pior.contratado, pior.tipo === 'DIARIA' ? 'diarias' : 'qtd', false, curtoEntrega(pior))
      sinais[sinais.length - 1].nomeUnidade = { DIARIA: 'diárias', CPC: 'cliques', CPV: 'visualizações' }[pior.tipo] ?? 'impressões'
      grave = true
    }
  }
  if (p.cpm != null && ref.medCpm) {
    const r = p.cpm / ref.medCpm
    if (r > 2) {
      neg.push(`CPM efetivo de ${brl(p.cpm)}, ${dec(r)}× a mediana do grupo (${brl(ref.medCpm)})`)
      sinal('neg', 'cpm', p.cpm, ref.medCpm, 'brl', true, `CPM ${dec(r)}× a mediana`)
    }
    if (r > 3) grave = true
    if (r <= 1) {
      pos.push(`CPM efetivo de ${brl(p.cpm)}, ${r > 0.99 ? 'na' : 'abaixo da'} mediana do grupo (${brl(ref.medCpm)})`)
      sinal('pos', 'cpm', p.cpm, ref.medCpm, 'brl', true, r > 0.99 ? 'CPM na mediana' : `CPM ${pct(1 - r)} abaixo da mediana`)
    }
  }
  const mede = p.impressoes >= 50_000
  if (mede && p.va != null && ref.va) {
    if (p.va < 0.6 * ref.va) {
      neg.push(`viewability de ${pct(p.va)} (benchmark ${pct(ref.va)})`)
      sinal('neg', 'va', p.va, ref.va, 'pct', false, `viewability ${pct(p.va)} (benchmark ${pct(ref.va)})`)
    } else if (p.va >= ref.va) {
      pos.push(`viewability de ${pct(p.va)} (benchmark ${pct(ref.va)})`)
      sinal('pos', 'va', p.va, ref.va, 'pct', false, `viewability ${pct(p.va)} (benchmark ${pct(ref.va)})`)
    }
  }
  // Áudio: o clique é só do banner companheiro, não mede a peça
  if (mede && p.ctr != null && ref.ctr && !/udio/.test(p.formato ?? '')) {
    if (p.ctr < 0.5 * ref.ctr) {
      neg.push(`CTR de ${pct(p.ctr, 2)} (benchmark ${pct(ref.ctr, 2)})`)
      sinal('neg', 'ctr', p.ctr, ref.ctr, 'pct2', false, `CTR ${pct(p.ctr, 2)} (benchmark ${pct(ref.ctr, 2)})`)
    } else if (p.ctr >= ref.ctr) {
      pos.push(`CTR de ${pct(p.ctr, 2)} (benchmark ${pct(ref.ctr, 2)})`)
      sinal('pos', 'ctr', p.ctr, ref.ctr, 'pct2', false, `CTR ${pct(p.ctr, 2)} (benchmark ${pct(ref.ctr, 2)})`)
    }
  }
  if (p.vtr != null) {
    if (p.vtr >= 0.5) {
      pos.push(`${pct(p.vtr)} das peças ouvidas ou vistas até o fim`)
      sinal('pos', 'vtr', p.vtr, ref.vtr ?? null, 'pct', false, `conclusão de ${pct(p.vtr)}`)
    } else if (ref.vtr && p.vtr < 0.5 * ref.vtr) {
      neg.push(`conclusão de ${pct(p.vtr)} (benchmark ${pct(ref.vtr)})`)
      sinal('neg', 'vtr', p.vtr, ref.vtr, 'pct', false, `conclusão ${pct(p.vtr)} (benchmark ${pct(ref.vtr)})`)
    }
  }
  if (p.cpcContratado && p.custo?.valor && !compensacoes.some((c) => c.unidade === 'cliques')) {
    const r = p.custo.valor / p.cpcContratado
    if (r > 1.25) {
      neg.push(`CPC efetivo de ${brl(p.custo.valor)} contra ${brl(p.cpcContratado)} contratado`)
      sinal('neg', 'cpc', p.custo.valor, p.cpcContratado, 'brl', true, `CPC ${brl(p.custo.valor)} (contratado ${brl(p.cpcContratado)})`)
    }
  }
  const status = grave || neg.length >= 2 ? 'atencao' : pos.length >= 2 && !neg.length ? 'destaque' : 'regular'
  // grave = entrega abaixo de 90%, CPM acima de 3× a mediana ou quase sem veiculação: vira "não recomendado"
  return { status, grave, motivos: status === 'atencao' ? neg : status === 'destaque' ? pos : [...pos, ...neg], positivos: pos, negativos: neg, sinais, compensacoes }
}
/** "65 de 177 diárias", "59% dos cliques contratados", "entregou 72% das impressões". */
function curtoEntrega(c) {
  if (c.tipo === 'DIARIA') return `${fmtInt(c.entregue)} de ${fmtInt(c.contratado)} diárias com entrega`
  if (c.tipo === 'CPC') return `${pct(c.pacing)} dos cliques contratados`
  return `${pct(c.pacing)} das ${c.tipo === 'CPV' ? 'visualizações' : 'impressões'} contratadas`
}
function textoEntrega(c) {
  if (c.tipo === 'DIARIA') return `${fmtInt(c.entregue)} dias com entrega para ${fmtInt(c.contratado)} diárias contratadas`
  if (c.tipo === 'CPC') return `${fmtInt(c.entregue)} cliques de ${fmtInt(c.contratado)} contratados (${pct(c.pacing)})`
  return `entregou ${pct(c.pacing)} das ${c.tipo === 'CPV' ? 'visualizações' : 'impressões'} contratadas`
}

function avaliarPortais(grupo) {
  const lista = portais.filter((p) => p.categoria === grupo)
  const b = bench.grupos[grupo] ?? bench.grupos.nacional
  const medCpm = mediana(lista.map((p) => p.cpm))
  for (const p of lista) Object.assign(p, avaliarEntrega(p, { medCpm, va: b.va, ctr: b.ctr }))
  // Observações de contexto que a regra não captura
  const pegn = lista.find((p) => p.chave === 'PEGN')
  const globo = lista.find((p) => p.chave === 'GLOBO')
  if (pegn && globo && globo.pacing < 0.9 && pegn.contratos[0]?.entregue > pegn.contratos[0]?.contratado) {
    globo.observacao = `PEGN, vendido no mesmo pacote da Globo, entregou ${dec(pegn.contratos[0].entregue / pegn.contratos[0].contratado)}× o contratado, e a soma dos dois passa do total comprado.`
  }
  const t = acumular(linhasPortal.filter((l) => classificar(l.chave) === grupo))
  const inv = soma(lista, (p) => p.investimento)
  const impComInvest = soma(lista.filter((p) => p.investimento > 0), (p) => p.impressoes)
  return {
    benchmark: { ctr: b.ctr, va: b.va, impressoes2025: b.impressoes },
    medianaCpm: medCpm,
    kpis: {
      veiculos: lista.length,
      investimento: inv,
      impressoes: t.impressoes,
      cliques: t.cliques,
      ctr: div(t.cliques, t.impressoes),
      va: div(t.viewables, t.impressoes),
      cpm: impComInvest ? (inv / impComInvest) * 1000 : null,
      sessoes: soma(lista, (p) => p.sessoes),
      destaques: lista.filter((p) => p.status === 'destaque').length,
      atencao: lista.filter((p) => p.status === 'atencao').length,
    },
    linhas: lista.sort((x, y) => y.investimento - x.investimento || y.impressoes - x.impressoes),
  }
}
const portaisNacionais = avaliarPortais('nacional')
const portaisRegionais = avaliarPortais('regional')
const portaisOutros = portais.filter((p) => p.categoria === 'outros')
if (portaisOutros.length) avisos.push(`Veículos do AdServer sem classificação nacional/regional: ${portaisOutros.map((p) => p.nome).join(', ')}.`)

// ═══════════════════════════════════════════════════════════════════════════
// 6. PROGRAMÁTICA, ÁUDIO E PROJETOS ESPECIAIS DIGITAIS
// ═══════════════════════════════════════════════════════════════════════════
// Investimento vem do Plano de mídia (valor desembolso 95%) ou do Controle de
// investimentos quando o veículo tem ação própria. Cada linha é veículo × campanha.
function planoValor(campanha, veiculo, tipo) {
  const v = plano ?? []
  return soma(
    v.slice(1).filter((r) => (de2026(r[11]) || de2026(r[12])) && chaveTexto(r[1]) === chaveTexto(campanha) && chave(r[6]) === veiculo && (!tipo || chaveTexto(r[14]) === tipo)),
    (r) => num(r[19]),
  )
}
function acaoValor(trecho) {
  const l = investimento.linhas.find((x) => chaveTexto(x.acao).includes(chaveTexto(trecho)))
  return l ? l.valor : 0
}

function linhaProgramatica({ veiculo, campanha, formato, investimento: inv, investimentoOrigem, contratos, linhas, pendente, observacao, sessoesCampanhas }) {
  const a = linhas ? acumular(linhas) : null
  const temDados = !!a && (a.impressoes > 0 || a.inicios > 0 || a.cliques > 0)
  const porClique = (contratos ?? [])[0]?.tipo === 'CPC'
  const pac = temDados ? pacingContratos(a, contratos ?? []) : []
  const custo = (() => {
    if (!temDados || !inv) return null
    if (porClique) return { rotulo: 'CPC efetivo', valor: a.cliques ? inv / a.cliques : null }
    return { rotulo: 'CPM efetivo', valor: a.impressoes >= 10_000 ? (inv / a.impressoes) * 1000 : null }
  })()
  const k = chave(veiculo)
  const sessoes = pendente ? null : sessoesCampanhas ? sessoesDe(k, sessoesCampanhas) : sessoesPagas.get(k) ?? 0
  const vast = !!linhas?.some((l) => l.vast)
  return {
    chave: k,
    nome: nomeDe(k, veiculo),
    campanha,
    formato,
    investimento: inv ?? 0,
    investimentoOrigem,
    pendente: !!pendente,
    semMedicao: !temDados,
    impressoes: a?.impressoes ?? 0,
    cliques: a?.cliques ?? 0,
    // Compra por clique (Zap): impressões não são o produto, CTR e viewability não se aplicam
    ctr: temDados && !porClique && a.impressoes ? div(a.cliques, a.impressoes) : null,
    va: temDados && !porClique && !vast ? div(a.viewables, a.impressoes) : null,
    // Sem nenhum "completo" registrado, o AdServer não mediu a conclusão (não é 0%)
    vtr: temDados && a.inicios > 1000 && a.completos > 0 ? div(a.completos, a.inicios) : null,
    inicios: a?.inicios ?? 0,
    completos: a?.completos ?? 0,
    contratos: pac.length ? pac : (contratos ?? []).map((c) => ({ tipo: c.tipo, contratado: c.quantidade, entregue: null, pacing: null })),
    pacing: pac.length ? Math.min(...pac.map((c) => c.pacing ?? 1)) : null,
    cpcContratado: porClique && inv && contratos[0].quantidade ? inv / contratos[0].quantidade : null,
    custo,
    sessoes,
    custoSessao: inv && sessoes ? inv / sessoes : null,
    periodo: temDados ? { inicio: a.inicio, fim: a.fim } : null,
    observacao,
  }
}

const adDe = (k, campanha) => adLinhas.filter((l) => l.chave === k && (!campanha || l.campanha === campanha))
const gqlDe = (linhas, k) => (linhas ? linhas.filter((l) => l.chave === k) : null)
const contratoGql = (linhas, k) => linhas?.find((l) => l.chave === k && l.contratoGql)?.contratoGql

const e2Plano = lerPlanoCampanha(e2PlanoV)
const ciPlanoL = lerPlanoCampanha(ciPlano)
const valorPlanoCampanha = (pl, k) => soma(pl.filter((l) => chave(l.veiculo) === k), (l) => l.investimento + l.execucao)

const programatica = [
  linhaProgramatica({
    veiculo: 'GO ON', campanha: 'Capital de Giro', formato: 'Display programático',
    investimento: planoValor('CAPITAL DE GIRO', 'GO ON', 'CPM'), investimentoOrigem: 'Plano de mídia',
    contratos: contratosPortais.get('GO ON') ?? [{ tipo: 'CPM', quantidade: 10_000_000 }],
    linhas: adDe('GO ON', 'Capital de Giro'), sessoesCampanhas: ['Capital de Giro'],
    observacao: 'As sessões no GA4 somam as duas etapas da Capital de Giro (mesma UTM).',
  }),
  linhaProgramatica({
    veiculo: 'GO ON', campanha: 'Capital de Giro · Etapa 2', formato: 'Display programático',
    investimento: valorPlanoCampanha(e2Plano, 'GO ON'), investimentoOrigem: 'Plano de mídia da Etapa 2',
    contratos: [contratoGql(gqlE2Nacional, 'GO ON') ?? { tipo: 'CPM', quantidade: 9_950_000 }],
    linhas: gqlDe(gqlE2Nacional, 'GO ON'), pendente: !gqlE2Nacional, sessoesCampanhas: [],
  }),
  linhaProgramatica({
    veiculo: 'ALRIGHT', campanha: 'Custeio Agrícola', formato: 'Display + vídeo',
    investimento: planoValor('CUSTEIO AGRÍCOLA', 'ALRIGHT'), investimentoOrigem: 'Plano de mídia',
    contratos: contratosPortais.get('ALRIGHT'), linhas: adDe('ALRIGHT'), sessoesCampanhas: ['Custeio Agrícola'],
  }),
  linhaProgramatica({
    veiculo: 'SPOTIFY', campanha: 'Custeio Agrícola', formato: 'Áudio + display',
    investimento: planoValor('CUSTEIO AGRÍCOLA', 'SPOTIFY'), investimentoOrigem: 'Plano de mídia',
    contratos: contratosPortais.get('SPOTIFY'), linhas: adDe('SPOTIFY'), sessoesCampanhas: ['Custeio Agrícola'],
    observacao: 'O AdServer não registrou conclusões de áudio para o Spotify.',
  }),
  linhaProgramatica({
    veiculo: 'DEEZER', campanha: 'Custeio Agrícola', formato: 'Áudio + display',
    investimento: planoValor('CUSTEIO AGRÍCOLA', 'DEEZER'), investimentoOrigem: 'Plano de mídia',
    contratos: contratosPortais.get('DEEZER'), linhas: adDe('DEEZER'), sessoesCampanhas: ['Custeio Agrícola'],
  }),
  linhaProgramatica({
    veiculo: 'ZAP MEDIA', campanha: 'Custeio Agrícola', formato: 'Mídia por clique',
    investimento: planoValor('CUSTEIO AGRÍCOLA', 'ZAP MEDIA'), investimentoOrigem: 'Plano de mídia',
    contratos: [{ tipo: 'CPC', quantidade: 32_115 }], linhas: adDe('ZAP MEDIA', 'Custeio Agrícola'), sessoesCampanhas: ['Custeio Agrícola'],
  }),
  linhaProgramatica({
    veiculo: 'ZAP MEDIA', campanha: 'Capital de Giro', formato: 'Mídia por clique',
    investimento: 0, investimentoOrigem: 'sem valor próprio no plano',
    contratos: [{ tipo: 'CPC', quantidade: 18_000 }], linhas: adDe('ZAP MEDIA', 'Capital de Giro'), sessoesCampanhas: ['Capital de Giro'],
    observacao: 'Sem valor próprio no plano (entra no pacote da campanha).',
  }),
  linhaProgramatica({
    veiculo: 'IDEAL', campanha: 'Custeio Agrícola · 2ª fase', formato: 'Display programático',
    investimento: acaoValor('PROPOSTA INTERNET PROGRAMATICA'), investimentoOrigem: 'Proposta "Internet Programática" (Escala)',
    contratos: [{ tipo: 'CPM', quantidade: 6_501_164 }], linhas: adDe('IDEAL'), sessoesCampanhas: ['Custeio Agrícola'],
    observacao: 'Valor da proposta "Internet Programática" da Escala: é a única proposta sem veículo nomeado, e a IDEAL é o único veículo da Escala na planilha de projetos sem proposta própria.',
  }),
  linhaProgramatica({
    veiculo: 'IDEAL', campanha: 'Círio 2026', formato: 'Display programático',
    investimento: valorPlanoCampanha(ciPlanoL, 'IDEAL'), investimentoOrigem: 'Plano de mídia do Círio',
    contratos: [contratoGql(gqlCirio, 'IDEAL') ?? { tipo: 'CPM', quantidade: 758_471 }],
    linhas: gqlDe(gqlCirio, 'IDEAL'), pendente: !gqlCirio, sessoesCampanhas: ['Círio 2026'],
  }),
  linhaProgramatica({
    veiculo: 'ZOOX', campanha: 'Círio 2026', formato: 'Vídeo em Wi-Fi público (CPV)',
    investimento: valorPlanoCampanha(ciPlanoL, 'ZOOX'), investimentoOrigem: 'Plano de mídia do Círio',
    contratos: [{ tipo: 'CPV', quantidade: 60_017 }],
    linhas: gqlDe(gqlCirio, 'ZOOX')?.map((l) => ({ ...l, impressoes: l.completos })), pendente: !gqlCirio, sessoesCampanhas: ['Círio 2026'],
    observacao: 'No CPV a entrega é o vídeo completo, como na página do Círio.',
  }),
  linhaProgramatica({
    veiculo: 'MIDIA MINDS', campanha: 'Custeio Agrícola · 2ª fase', formato: 'Display programático',
    investimento: acaoValor('MIDIA PROGRAMATICA'), investimentoOrigem: 'Controle de investimentos',
    contratos: [{ tipo: 'CPM', quantidade: 1_490_336 }], linhas: [], sessoesCampanhas: ['Custeio Agrícola'],
    observacao: 'Sem relatório de AdServer: a única medição é o tráfego no GA4.',
  }),
  linhaProgramatica({
    veiculo: 'UBER', campanha: 'Projetos 2026 (Escala)', formato: 'Mídia no app',
    investimento: acaoValor('PROPOSTA UBER'), investimentoOrigem: 'Controle de investimentos',
    contratos: [], linhas: [],
    observacao: 'Sem relatório de entrega em nenhuma fonte do dashboard.',
  }),
]
// Relatório de entrega do veículo (scripts/relatorio-veiculos.mjs) nas linhas sem dados:
// impressões informadas, sem CTR nem viewability. Com tudo entregue, cada linha recebe
// o seu contrato; com entrega parcial, só vale para uma linha. Com o resto no Fim de
// Ano, o valor do plano sai do CPM (o contrato fica inteiro e o plano cobre a falta).
for (const [k, ps] of agrupar(programatica, (p) => p.chave)) {
  const r = relatorioDe('internet', k)
  if (!r || r.realizado == null || r.campanha) continue
  const semDados = ps.filter((p) => p.semMedicao || p.pendente)
  const tudo = r.realizado >= r.previsto
  if (!semDados.length || (!tudo && semDados.length !== 1)) continue
  for (const p of semDados) {
    const contratado = tudo ? p.contratos[0]?.contratado : r.previsto
    const entregue = tudo ? contratado : r.realizado
    if (!(contratado > 0)) continue
    const inv = r.restoNoFimDeAno ? p.investimento - soma(previstoItens('internet', k), (i) => i.valor) : p.investimento
    const pacing = Math.min(entregue / contratado, 1)
    Object.assign(p, {
      investimento: inv, pendente: false, semMedicao: false,
      impressoes: entregue, cliques: 0, ctr: null, va: null, vtr: null,
      contratos: [{ tipo: 'CPM', contratado, entregue, pacing }], pacing,
      custo: { rotulo: 'CPM efetivo', valor: inv > 0 && entregue >= 10_000 ? (inv / entregue) * 1000 : null },
      custoSessao: inv > 0 && p.sessoes ? inv / p.sessoes : null,
      periodo: null,
      relatorio: { data: RELATORIO.data, contratado, entregue, tudo },
      observacao: 'Entrega informada pelo veículo (relatório de 23/12/2026); sem CTR e viewability.',
    })
  }
}
const benchProg = bench.grupos.programatica
// a mediana é do que o AdServer mediu: o número informado pelo veículo é comparado com ela, sem movê-la
const medCpmProg = mediana(programatica.filter((p) => p.custo?.rotulo === 'CPM efetivo' && !p.relatorio).map((p) => p.custo.valor))
for (const p of programatica) {
  if (p.pendente) { p.status = 'pendente'; p.motivos = ['aguardando a API do AdServer (00px) voltar']; continue }
  if (p.semMedicao) {
    p.status = 'sem-medicao'
    p.motivos = p.sessoes ? [`${fmtInt(p.sessoes)} sessões no site (${brl(p.custoSessao)} por sessão)`] : ['nenhum relatório de entrega']
    continue
  }
  const cpm = p.custo?.rotulo === 'CPM efetivo' ? p.custo.valor : null
  Object.assign(p, avaliarEntrega({ ...p, cpm }, { medCpm: medCpmProg, va: benchProg.va, ctr: benchProg.ctr, vtr: benchProg.vtr }))
  if (p.chave === "ZAP MEDIA" && p.cliques > 1000 && p.sessoes != null && p.sessoes < p.cliques * 0.05) {
    p.negativos.push(`${fmtInt(p.cliques)} cliques reportados para ${fmtInt(p.sessoes)} sessões no GA4`)
    p.sinais.push({ lado: 'neg', kpi: 'sessoes', valor: p.sessoes, referencia: p.cliques, tipo: 'qtd', menorMelhor: false, curto: `${fmtInt(p.cliques)} cliques para ${fmtInt(p.sessoes)} sessões no GA4` })
    p.status = "atencao"
    p.motivos = p.negativos
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// 7. REDES SOCIAIS — 2026 contra o histórico de 2025 (benchmark)
// ═══════════════════════════════════════════════════════════════════════════
function plataformaDe(veiculo) {
  const v = String(veiculo ?? '').toLowerCase()
  if (!v || /face|insta|meta|messenger|audience/.test(v)) return 'Meta'
  if (/google|youtube|demand/.test(v)) return 'Google'
  if (/linked/.test(v)) return 'LinkedIn'
  if (/tiktok/.test(v)) return 'TikTok'
  if (/kwai/.test(v)) return 'Kwai'
  return titulo(v)
}
// Desde 15/07/2026 a coluna Veículo e o Tipo de Compra vêm vazios (linhas do Meta).
// Inferimos o tipo pelo sufixo do conjunto ou pelo objetivo no nome da campanha.
function tipoDe(r) {
  const t = chaveTexto(r[15])
  if (/^CP[MCVLE]$/.test(t)) return t
  const conj = chaveTexto(r[2])
  const m = /_(CP[MCVLE])\b/.exec(conj) ?? /_(CP[MCVLE])\b/.exec(chaveTexto(r[1]))
  if (m) return m[1]
  const camp = chaveTexto(r[1])
  if (/VISUALIZ|VIDEO|VIEW/.test(camp)) return 'CPV'
  if (/CONVERS|LEAD|CADASTRO|FORMUL/.test(camp)) return 'CPL'
  if (/TRAFEGO|CLIQUE|CLICK/.test(camp)) return 'CPC'
  if (/ALCANCE|RECONHEC|AWARENESS/.test(camp)) return 'CPM'
  if (/ENGAJ/.test(camp)) return 'CPE'
  return 'Outros'
}
function kpis(a) {
  return {
    investimento: a.investimento,
    impressoes: a.impressoes,
    cliques: a.cliques,
    views: a.views,
    completos: a.completos,
    engajamentos: a.engajamentos,
    cpm: a.impressoes ? (a.investimento / a.impressoes) * 1000 : null,
    ctr: div(a.cliques, a.impressoes),
    cpc: a.cliques ? a.investimento / a.cliques : null,
    vtr: div(a.completos, a.views),
    cpv: a.completos ? a.investimento / a.completos : null,
    cpe: a.engajamentos ? a.investimento / a.engajamentos : null,
  }
}
const somaRedes = () => ({ investimento: 0, impressoes: 0, cliques: 0, views: 0, completos: 0, engajamentos: 0 })
function lerRedes() {
  const por = new Map() // plataforma|ano|tipo
  const porCampanha2026 = new Map()
  let dadosAte = ''
  for (const r of (consolidado ?? []).slice(1)) {
    const d = iso(r[0])
    const ano = d.slice(0, 4)
    if (ano !== '2025' && ano !== '2026') continue
    if (ano === '2026' && d > dadosAte) dadosAte = d
    const plat = plataformaDe(r[14])
    const tipo = tipoDe(r)
    for (const k of [`${plat}|${ano}|*`, `${plat}|${ano}|${tipo}`]) {
      const a = por.get(k) ?? somaRedes()
      a.investimento += num(r[4]); a.impressoes += num(r[5]); a.cliques += num(r[6]); a.views += num(r[8]); a.completos += num(r[12]); a.engajamentos += num(r[13])
      por.set(k, a)
    }
    if (ano === '2026') {
      const c = String(r[17] ?? '').trim() || 'Sem campanha'
      const a = porCampanha2026.get(`${c}|${plat}`) ?? somaRedes()
      a.investimento += num(r[4]); a.impressoes += num(r[5]); a.cliques += num(r[6]); a.views += num(r[8]); a.completos += num(r[12]); a.engajamentos += num(r[13])
      porCampanha2026.set(`${c}|${plat}`, a)
    }
  }
  return { por, porCampanha2026, dadosAte }
}
const redesBrutas = lerRedes()

// KPI principal por tipo de compra (e se "menor é melhor").
const KPI_TIPO = {
  CPM: [['cpm', true, 'CPM'], ['ctr', false, 'CTR']],
  CPC: [['cpc', true, 'CPC'], ['ctr', false, 'CTR']],
  CPV: [['cpv', true, 'custo por view completa'], ['vtr', false, 'VTR']],
  CPE: [['cpe', true, 'custo por engajamento'], ['ctr', false, 'CTR']],
}
function compararPlataforma(plat) {
  const g = (ano, tipo) => redesBrutas.por.get(`${plat}|${ano}|${tipo}`)
  const total25 = g('2025', '*')
  const total26 = g('2026', '*')
  if (!total26 || total26.investimento < 1000) return null
  const tipos = []
  let placar = 0
  let peso = 0
  for (const tipo of ['CPM', 'CPC', 'CPV', 'CPE', 'CPL', 'Outros']) {
    const a = g('2026', tipo)
    if (!a || a.investimento < 3000) continue
    const b = g('2025', tipo)
    const k26 = kpis(a)
    const k25 = b && b.investimento >= 3000 ? kpis(b) : null
    const leituras = []
    // YouTube: em 2025 era todo vídeo comprado por CPM; a resposta do vídeo é a conclusão, não o clique.
    const regras = plat === 'Google' && tipo === 'CPM' ? [['cpm', true, 'CPM'], ['vtr', false, 'VTR']] : KPI_TIPO[tipo]
    if (k25 && regras) {
      for (const [campo, menorMelhor, rotulo] of regras) {
        const v25 = k25[campo]
        const v26 = k26[campo]
        // CTR de 2025 abaixo de 0,01% é falha de registro de clique (YouTube de alcance), não base
        if (v25 == null || v26 == null || v25 <= 0 || (campo === 'ctr' && v25 < 0.0001)) continue
        const delta = v26 / v25 - 1
        const melhor = menorMelhor ? delta < -0.05 : delta > 0.05
        const pior = menorMelhor ? delta > 0.05 : delta < -0.05
        leituras.push({ kpi: campo, rotulo, v2025: v25, v2026: v26, delta, sentido: melhor ? 'melhor' : pior ? 'pior' : 'igual' })
      }
      // Nota do tipo: KPI de custo vale 60%, o de resposta 40%.
      if (leituras.length) {
        const nota = soma(leituras, (l) => (l.kpi === regras[0][0] ? 0.6 : 0.4) * (l.sentido === 'melhor' ? 1 : l.sentido === 'pior' ? -1 : 0))
          / soma(leituras, (l) => (l.kpi === regras[0][0] ? 0.6 : 0.4))
        placar += a.investimento * nota
        peso += a.investimento
      }
    }
    tipos.push({ tipo, k2026: k26, k2025: k25, leituras })
  }
  // Índice de -1 (tudo pior) a +1 (tudo melhor), ponderado pelo investimento de 2026 em cada tipo de compra.
  const indice = peso ? placar / peso : null
  const todasIguais = tipos.every((t) => t.leituras.every((l) => l.sentido === 'igual'))
  const ressalvas = {
    Google: 'Em 2025 o Google da base era só YouTube de alcance; em 2026 o vídeo é de visualização. Busca e PMax, que levaram a maior parte da verba do Google em 2026, não têm histórico na base e são avaliados pelo custo por lead.',
    LinkedIn: 'O custo por mil caiu, mas os cliques caíram mais: em 2026 o LinkedIn rodou vídeo (Maquininha e Capital de Giro), com boa conclusão e pouco clique.',
  }
  return {
    plataforma: plat,
    k2025: total25 ? kpis(total25) : null,
    k2026: kpis(total26),
    tipos,
    comparavel: peso / total26.investimento,
    indice,
    veredito: indice == null ? 'sem-base' : todasIguais ? 'estavel' : indice > 0.25 ? 'melhorou' : indice < -0.25 ? 'piorou' : 'misto',
    ressalva: ressalvas[plat] ?? null,
  }
}
const redes = ['Meta', 'Google', 'LinkedIn', 'TikTok', 'Kwai'].map(compararPlataforma).filter(Boolean)
const semInvest2026 = ['TikTok', 'Kwai'].filter((p) => !redes.find((r) => r.plataforma === p) && redesBrutas.por.get(`${p}|2025|*`)?.investimento > 1000)
  .map((p) => ({ plataforma: p, investimento2025: redesBrutas.por.get(`${p}|2025|*`).investimento }))

// ═══════════════════════════════════════════════════════════════════════════
// 8. CONVERSÃO — leads e CPL por campanha e por plataforma
// ═══════════════════════════════════════════════════════════════════════════
function lerConsolCampanha(v, campanha) {
  const vals = v ?? []
  if (!vals.length) return []
  const col = colunas(vals[0])
  const temPos = vals[0].some((h) => chaveTexto(h) === 'POSICIONAMENTO')
  return vals.slice(1).filter((r) => de2026(r[col('Date')])).map((r) => {
    const veic = String(r[col('Veículo')] ?? '').trim()
    const v2 = veic.toLowerCase()
    const plataforma = /linked/.test(v2) ? 'LinkedIn' : /youtube|demand/.test(v2) ? 'Google · vídeo' : /google/.test(v2) ? 'Google · busca e PMax' : /face|insta|meta|audience|messenger/.test(v2) ? 'Meta' : titulo(veic || 'Outros')
    return {
      campanha,
      chaveLinha: [iso(r[col('Date')]), r[col('Campaign name')], r[col('Ad Set Name')], r[col('Ad Name')], veic].join('|'),
      data: iso(r[col('Date')]),
      campanhaPlataforma: String(r[col('Campaign name')] ?? ''),
      veiculo: veic,
      plataforma,
      custo: num(r[col('Cost')]),
      impressoes: num(r[col('Impressions')]),
      cliques: num(r[col('Clicks')]),
      views: num(r[col('Video views')]),
      completos: num(r[col('Video completions')]),
      leads: num(r[col('Leads')]),
      posicionamento: temPos ? String(r[col('Posicionamento')] ?? '') : '',
      campanhaColuna: String(r[col('Campanha')] ?? ''),
    }
  })
}
const cgRows = lerConsolCampanha(cgConsol, 'Capital de Giro').filter((r) => chaveTexto(r.campanhaColuna).includes('CAPITAL DE GIRO'))
const e2Rows = lerConsolCampanha(e2Consol, 'Capital de Giro · Etapa 2').filter((r) => chaveTexto(r.campanhaColuna).includes('ETAPA 2'))
const cuRows = lerConsolCampanha(cuConsol, 'Custeio Agrícola')
const ciRows = lerConsolCampanha(ciConsol, 'Círio 2026')

const sumRows = (rs) => ({
  custo: soma(rs, (r) => r.custo), impressoes: soma(rs, (r) => r.impressoes), cliques: soma(rs, (r) => r.cliques),
  views: soma(rs, (r) => r.views), completos: soma(rs, (r) => r.completos), leads: soma(rs, (r) => r.leads),
})
const ehGoogle = (r) => /google/i.test(r.veiculo) && !/youtube|demand/i.test(r.veiculo)

// Lógica de cada página do dashboard, para os números baterem com o que o banco vê.
const rdCgConv = rdCg?.conversion_count ?? 0
const rdCuConv = rdCu?.conversion_count ?? 0
const cgT = sumRows(cgRows)
const cgGoogleLeads = soma(cgRows.filter(ehGoogle), (r) => r.leads)
const cuT = sumRows(cuRows)
const cuGoogleLeads = soma(cuRows.filter((r) => /google/i.test(r.veiculo)), (r) => r.leads)
const e2T = sumRows(e2Rows)
const ciT = sumRows(ciRows)

const conversaoCampanhas = [
  {
    campanha: 'Capital de Giro',
    investimentoDigital: cgT.custo,
    leads: cgT.leads - cgGoogleLeads + rdCgConv,
    regra: 'Leads das plataformas sem os do Google (que já caem na landing page) + conversões da LP no RD Station.',
  },
  {
    campanha: 'Capital de Giro · Etapa 2',
    investimentoDigital: e2T.custo,
    leads: e2T.leads,
    regra: 'Leads registrados nas plataformas (a LP da Etapa 2 não tem RD).',
  },
  {
    campanha: 'Custeio Agrícola',
    investimentoDigital: cuT.custo,
    leads: rdCuConv + Math.max(cuT.leads - cuGoogleLeads, 0),
    regra: 'Conversões da LP no RD Station + leads de formulário fora do Google.',
  },
].map((c) => ({ ...c, cpl: c.leads ? c.investimentoDigital / c.leads : null }))

// Por plataforma: números que cada plataforma reporta, sem RD, com linhas
// repetidas entre planilhas removidas (a Etapa 2 repete o Meta da Capital de Giro).
const vistas = new Set()
const unicas = []
for (const r of [...cgRows, ...e2Rows, ...cuRows]) {
  if (vistas.has(r.chaveLinha)) continue
  vistas.add(r.chaveLinha)
  unicas.push(r)
}
const repetidas = cgRows.length + e2Rows.length + cuRows.length - unicas.length
const conversaoPlataformas = [...agrupar(unicas, (r) => r.plataforma)].map(([plataforma, rs]) => {
  const t = sumRows(rs)
  const porCampanha = [...agrupar(rs, (r) => r.campanha)].map(([campanha, x]) => {
    const s = sumRows(x)
    return { campanha, custo: s.custo, leads: s.leads, cpl: s.leads ? s.custo / s.leads : null }
  })
  const temLead = t.leads >= 50
  return { plataforma, custo: t.custo, leads: t.leads, cpl: temLead ? t.custo / t.leads : null, cliques: t.cliques, cpc: t.cliques ? t.custo / t.cliques : null, porCampanha }
}).filter((p) => p.custo >= 100).sort((a, b) => b.custo - a.custo)

// ═══════════════════════════════════════════════════════════════════════════
// 9. OFF-LINE — TV, rádio, DOOH/OOH (planos e execuções das páginas de campanha)
// ═══════════════════════════════════════════════════════════════════════════
function lerPlanoCampanha(v) {
  const vals = v ?? []
  if (!vals.length) return []
  const col = colunas(vals[0])
  return vals.slice(1).filter((r) => String(r[0] ?? '').trim()).map((r) => ({
    meio: chaveTexto(r[col('MEIO')]),
    veiculo: String(r[col('VEÍCULO')] ?? '').trim(),
    praca: String(r[col('PRAÇA')] ?? '').trim(),
    tipo: String(r[col('TIPO DE COMPRA')] ?? '').trim(),
    quantidade: num(r[col('TOTAL CONTRATADO')]),
    investimento: num(r[col('INVESTIMENTO')]),
    execucao: num(r[col('EXECUÇÃO PROJETO')]),
  }))
}
function lerOffline(v, campanha) {
  const vals = v ?? []
  if (!vals.length) return []
  const h = vals[0].map(chaveTexto)
  const iQ = h.findIndex((x) => x.startsWith('TOTAL INSER'))
  const iI = h.indexOf('INVESTIMENTO')
  const iE = h.findIndex((x) => x.includes('PROJETO'))
  return vals.slice(1).filter((r) => String(r[0] ?? '').trim()).map((r) => ({
    campanha,
    meio: chaveTexto(r[0]),
    veiculo: String(r[1] ?? '').trim(),
    praca: String(r[2] ?? '').trim(),
    quantidade: num(r[iQ]),
    investimento: num(r[iI]),
    execucao: iE >= 0 ? num(r[iE]) : 0,
  }))
}

const offRows = [
  ...lerOffline(cgOffline, 'Capital de Giro'),
  ...lerOffline(cuOffline, 'Custeio Agrícola'),
  ...e2Plano.filter((l) => !/INTERNET|REDES|PORTAIS/.test(l.meio)).map((l) => ({ ...l, campanha: 'Capital de Giro · Etapa 2' })),
  ...ciPlanoL.filter((l) => !/INTERNET|REDES|PORTAIS/.test(l.meio)).map((l) => ({ ...l, campanha: 'Círio 2026' })),
]

/** Unidade de compra do DOOH: impactos (fluxo) ou inserções (exibições). */
function unidadeDooh(meio, veiculo, tipo, quantidade) {
  if (/FACE/i.test(tipo ?? '')) return 'faces'
  // 4 "inserções" por R$ 256 mil (NEOOH no Custeio) é período de exibição, não inserção
  if (quantidade > 0 && quantidade < 100) return 'periodos'
  if (meio === 'MUB' || meio === 'DOOH SHOPPING') return 'impactos'
  if (meio === 'DOOH AEROPORTO' && !/GOL/i.test(veiculo)) return 'impactos'
  return 'insercoes'
}
/** Grafia dos veículos off-line (a planilha vem em caixa alta ou sem acento). */
const NOMES_OFF = {
  JCDECAUX: 'JCDecaux', ULTRAOOH: 'UltraOOH', NEOOH: 'NEOOH', 'GOL MIDIA': 'Gol Mídia', 'AZE MIDIA': 'Aze Mídia', LEDME: 'LedMe',
  'WE SUPER OOH': 'We Super OOH', 'BUREAU DE MIDIA': 'Bureau de Mídia', 'REDE TV': 'RedeTV!', 'AMAZON SAT': 'Amazon Sat', SBT: 'SBT',
}
const nomeOff = (v) => NOMES_OFF[semAcento(String(v ?? '')).toUpperCase().trim()] ?? titulo(v)
const familiaOff = (meio) => (meio.startsWith('TV') ? 'tv' : meio.startsWith('RADIO') ? 'radio' : 'dooh')
const rotuloMeio = (meio) => ({
  'TV ABERTA': 'TV aberta', 'TV FECHADA': 'TV fechada', 'TV ABERTA - SEGMENTADAS': 'TV segmentada', RADIO: 'Rádio',
  DOOH: 'DOOH (painéis)', 'DOOH SHOPPING': 'DOOH shopping', MUB: 'MUB (mobiliário urbano)', 'DOOH AEROPORTO': 'DOOH aeroporto',
}[meio] ?? titulo(meio))

const offAgg = [...agrupar(offRows, (r) => `${r.campanha}|${r.meio}|${chaveTexto(r.veiculo)}`)].map(([, rs]) => {
  const r0 = rs[0]
  const inv = soma(rs, (r) => r.investimento)
  const exe = soma(rs, (r) => r.execucao)
  const q = soma(rs, (r) => r.quantidade)
  const unidade = familiaOff(r0.meio) === 'dooh' ? unidadeDooh(r0.meio, r0.veiculo, r0.tipo, soma(rs, (r) => r.quantidade)) : 'insercoes'
  const total = inv + exe
  return {
    campanha: r0.campanha,
    familia: familiaOff(r0.meio),
    meio: rotuloMeio(r0.meio),
    veiculo: nomeOff(r0.veiculo),
    pracas: [...new Set(rs.map((r) => titulo(r.praca)))],
    quantidade: q,
    unidade,
    investimento: inv,
    execucao: exe,
    total,
    custoUnitario: q && total ? (unidade === 'impactos' ? (total / q) * 1000 : total / q) : null,
  }
})

function blocoTv() {
  const linhas = offAgg.filter((l) => l.familia === 'tv').sort((a, b) => b.total - a.total)
  return {
    insercoes: soma(linhas, (l) => l.quantidade),
    investimento: soma(linhas, (l) => l.total),
    porCampanha: [...agrupar(linhas, (l) => l.campanha)].map(([campanha, ls]) => ({ campanha, insercoes: soma(ls, (l) => l.quantidade), investimento: soma(ls, (l) => l.total) })),
    linhas,
  }
}
function blocoRadio() {
  const linhas = offAgg.filter((l) => l.familia === 'radio')
  const med = mediana(linhas.map((l) => l.custoUnitario))
  for (const l of linhas) {
    l.status = l.custoUnitario && med && l.custoUnitario > 2 * med ? 'acima' : l.custoUnitario && med && l.custoUnitario < 0.5 * med ? 'abaixo' : 'faixa'
  }
  const ord = [...linhas].sort((a, b) => b.total - a.total)
  return {
    emissoras: linhas.length,
    insercoes: soma(linhas, (l) => l.quantidade),
    investimento: soma(linhas, (l) => l.total),
    medianaInsercao: med,
    faixa: { min: Math.min(...linhas.map((l) => l.custoUnitario ?? Infinity)), max: Math.max(...linhas.map((l) => l.custoUnitario ?? 0)) },
    maiores: ord.slice(0, 8),
    acimaDaFaixa: linhas.filter((l) => l.status === 'acima').sort((a, b) => b.custoUnitario - a.custoUnitario),
    linhas: ord,
  }
}
function blocoDooh() {
  const linhas = offAgg.filter((l) => l.familia === 'dooh').sort((a, b) => b.total - a.total)
  // Status só onde a unidade permite comparar: CPM de impactos entre si, custo por inserção entre si.
  const medImp = mediana(linhas.filter((l) => l.unidade === 'impactos' && l.total > 0).map((l) => l.custoUnitario))
  const medIns = mediana(linhas.filter((l) => l.unidade === 'insercoes' && l.total > 0).map((l) => l.custoUnitario))
  // Relatório do veículo: entra no lugar da linha sem valor do plano, com a PI da base.
  // As medianas já estão calculadas: o número do veículo é comparado com elas, sem movê-las.
  for (const r of RELATORIO.itens.filter((x) => x.meio === 'exterior' && x.realizado != null)) {
    const doVeiculo = linhas.filter((l) => chaveExterior(l.veiculo) === r.chave)
    const semValor = doVeiculo.filter((l) => !l.total)
    const pi = soma(base.linhas.filter((l) => l.meio === 'exterior' && l.chave === r.chave), (l) => l.desembolso) - soma(doVeiculo, (l) => l.total)
    if (!(pi > 0)) continue
    for (const l of semValor) linhas.splice(linhas.indexOf(l), 1)
    const ref = semValor[0] ?? doVeiculo[0]
    const unidade = r.unidade === 'impactos' ? 'impactos' : 'insercoes'
    linhas.push({
      campanha: ref?.campanha ?? 'Projetos 2026', familia: 'dooh', meio: ref?.meio ?? 'DOOH (painéis)', veiculo: ref?.veiculo ?? nomeVeiculo(r.chave),
      pracas: ref?.pracas ?? [], quantidade: r.realizado, unidade, investimento: pi, execucao: 0, total: pi,
      custoUnitario: unidade === 'impactos' ? (pi / r.realizado) * 1000 : pi / r.realizado,
      relatorio: { data: RELATORIO.data, contratado: r.previsto, entregue: r.realizado },
    })
  }
  for (const l of linhas) {
    const med = l.unidade === 'impactos' ? medImp : l.unidade === 'insercoes' ? medIns : null
    if (!l.total) { l.status = 'sem-valor'; l.motivo = 'sem valor lançado na planilha'; continue }
    if (!l.quantidade) { l.status = 'sem-valor'; l.motivo = 'sem quantidade lançada'; continue }
    if (!med || l.unidade === 'faces' || l.unidade === 'periodos') { l.status = 'regular'; l.motivo = l.unidade === 'periodos' ? 'lançado como período de exibição: sem base de comparação' : 'compra por faces: sem base de comparação'; continue }
    const r = l.custoUnitario / med
    l.comparavel = true
    l.razaoMediana = r
    l.status = r <= 0.5 ? 'destaque' : r >= 2 ? 'atencao' : 'regular'
    l.motivo = `${l.unidade === 'impactos' ? 'CPM de impactos' : 'custo por inserção'} de ${brl(l.custoUnitario)} (mediana ${brl(med)})`
  }
  return {
    investimento: soma(linhas, (l) => l.total),
    medianaImpactos: medImp,
    medianaInsercao: medIns,
    impactos: soma(linhas.filter((l) => l.unidade === 'impactos'), (l) => l.quantidade),
    insercoes: soma(linhas.filter((l) => l.unidade === 'insercoes'), (l) => l.quantidade),
    linhas,
  }
}
const tv = blocoTv()
const radio = blocoRadio()
const dooh = blocoDooh()
const custeioDoohSemValor = dooh.linhas.filter((l) => l.status === 'sem-valor')
if (custeioDoohSemValor.length) {
  lacunas.push({ tema: 'DOOH', texto: `Algumas linhas de DOOH estão sem valor ou sem quantidade na planilha: ${juntarTxt(custeioDoohSemValor.map((l) => `${l.veiculo} (${l.campanha})`))}.` })
}

// ═══════════════════════════════════════════════════════════════════════════
// 10. TRÁFEGO E ENGAJAMENTO (GA4) — foco na mídia paga
// ═══════════════════════════════════════════════════════════════════════════
function lerTrafego() {
  let novos = 0, engajadas = 0, sessoesC = 0, duracaoPond = 0
  for (const r of (ga4Consol ?? []).slice(1)) {
    if (!de2026(r[0])) continue
    const s = num(r[1])
    sessoesC += s
    novos += num(r[2])
    duracaoPond += parseFloat(String(r[3]).replace(',', '.')) * s || 0
    engajadas += num(r[4])
  }
  let conversoes = 0
  for (const r of (ga4Event ?? []).slice(1)) if (de2026(r[0])) conversoes += num(r[3])

  // Investimento por família para custo por sessão (só onde o objetivo principal é tráfego/conversão).
  const meta26 = redesBrutas.por.get('Meta|2026|*')?.investimento ?? 0
  const linked26 = redesBrutas.por.get('LinkedIn|2026|*')?.investimento ?? 0
  const googleBusca = soma(unicas.filter((r) => r.plataforma === 'Google · busca e PMax'), (r) => r.custo)
  const canais = [...sessoesPagas].map(([k, s]) => ({ chave: k, sessoes: s }))
  const familia = (k) => (k === 'GOOGLE ADS' ? 'Google Ads' : k === 'META' ? 'Meta' : k === 'LINKEDIN' ? 'LinkedIn' : k === 'TIKTOK' ? 'TikTok' : k === 'SEM ORIGEM' ? 'Sem origem identificada' : null)
  const portaisChaves = new Set(portais.map((p) => p.chave))
  const progChaves = new Set(programatica.map((p) => p.chave))
  const grupos = new Map()
  for (const c of canais) {
    const f = familia(c.chave) ?? (portaisChaves.has(c.chave) ? 'Portais' : progChaves.has(c.chave) ? 'Programática e áudio' : 'Outros parceiros')
    const g = grupos.get(f) ?? { canal: f, sessoes: 0, itens: [] }
    g.sessoes += c.sessoes
    g.itens.push(c)
    grupos.set(f, g)
  }
  const investFamilia = {
    'Google Ads': googleBusca + soma(unicas.filter((r) => r.plataforma === 'Google · vídeo'), (r) => r.custo) + soma(ciRows.filter((r) => /youtube|google/i.test(r.veiculo)), (r) => r.custo),
    Meta: meta26,
    LinkedIn: linked26,
    Portais: soma(portais, (p) => p.investimento),
    'Programática e áudio': soma(programatica.filter((p) => !p.pendente && p.sessoes), (p) => p.investimento),
  }
  const porCanal = [...grupos.values()].map((g) => ({
    canal: g.canal,
    sessoes: g.sessoes,
    investimento: investFamilia[g.canal] ?? null,
    custoSessao: investFamilia[g.canal] && g.sessoes ? investFamilia[g.canal] / g.sessoes : null,
    principais: g.itens.sort((a, b) => b.sessoes - a.sessoes).slice(0, 6).map((i) => ({ nome: nomeDe(i.chave, i.chave), sessoes: i.sessoes })),
  })).sort((a, b) => b.sessoes - a.sessoes)
  if (sessoesCampanhas2025) porCanal.push({ canal: 'Campanhas de 2025 (janeiro)', sessoes: sessoesCampanhas2025, investimento: null, custoSessao: null, principais: [] })

  const veiculos = [...portais, ...programatica.filter((p) => !p.pendente)]
    .filter((p) => p.sessoes > 0 && p.investimento > 0)
    .map((p) => ({ nome: p.nome, campanha: p.campanhas?.join(' + ') ?? p.campanha, sessoes: p.sessoes, investimento: p.investimento, custoSessao: p.investimento / p.sessoes }))
  // GO ON/IDEAL aparecem em mais de uma linha: soma as sessões uma vez só
  const unicosVeic = [...agrupar(veiculos, (v) => v.nome)].map(([nome, vs]) => ({ nome, sessoes: vs[0].sessoes, investimento: soma(vs, (v) => v.investimento), custoSessao: soma(vs, (v) => v.investimento) / vs[0].sessoes }))
  return {
    sessoes: sessoesTotal2026,
    visualizacoes: viewsTotal2026,
    novosUsuarios: novos,
    sessoesEngajadas: engajadas,
    taxaEngajamento: div(engajadas, sessoesC),
    duracaoMedia: sessoesC ? duracaoPond / sessoesC : null,
    conversoes,
    sessoesPagas: sessoesPagasTotal,
    participacaoPaga: div(sessoesPagasTotal, sessoesTotal2026),
    porOrigem: [...sessoesPorMeio].map(([grupo, sessoes]) => ({ grupo, sessoes })).sort((a, b) => b.sessoes - a.sessoes),
    porCanal,
    custoPorSessaoVeiculos: unicosVeic.sort((a, b) => a.custoSessao - b.custoSessao),
  }
}
const trafego = lerTrafego()

// ═══════════════════════════════════════════════════════════════════════════
// 11. CAMPANHAS — resumo no formato das páginas do dashboard
// ═══════════════════════════════════════════════════════════════════════════
const offPorCampanha = (c) => soma(offAgg.filter((l) => l.campanha === c), (l) => l.total)
const e2PlanoTotal = soma(e2Plano, (l) => l.investimento + l.execucao)
const ciPlanoTotal = soma(ciPlanoL, (l) => l.investimento + l.execucao)
const ccba = redesCampanha('CCBA')
const alwaysOn = redesCampanha('Always On')
function redesCampanha(nome) {
  const out = somaRedes()
  for (const [k, a] of redesBrutas.porCampanha2026) {
    if (k.split('|')[0] !== nome) continue
    for (const c of Object.keys(out)) out[c] += a[c]
  }
  return kpis(out)
}
const ganhoGrupo = (c) => soma(adLinhas.filter((l) => l.campanha === c), (l) => l.impressoes)

const campanhas = [
  {
    nome: 'Capital de Giro', agencia: 'Cálix', periodo: periodoDe(cgRows),
    investimentoDigital: cgT.custo, investimentoOffline: offPorCampanha('Capital de Giro'),
    impressoesRedes: cgT.impressoes, impressoesAdServer: ganhoGrupo('Capital de Giro'),
    leads: conversaoCampanhas[0].leads, cpl: conversaoCampanhas[0].cpl,
    meios: ['Redes', 'Google', 'Portais', 'Programática', 'TV aberta', 'DOOH', 'MUB', 'Aeroportos'],
  },
  {
    nome: 'Capital de Giro · Etapa 2', agencia: 'Cálix', periodo: periodoDe(e2Rows),
    investimentoDigital: e2T.custo, investimentoPlano: e2PlanoTotal, investimentoOffline: offPorCampanha('Capital de Giro · Etapa 2'),
    impressoesRedes: e2T.impressoes, impressoesAdServer: gqlE2Nacional ? soma([...(gqlE2Nacional ?? []), ...(gqlE2Regional ?? [])], (l) => l.impressoes || 0) : null,
    leads: conversaoCampanhas[1].leads, cpl: conversaoCampanhas[1].cpl,
    meios: ['Google', 'Meta', 'LinkedIn', 'GO ON', 'Portais regionais', 'DOOH', 'TV fechada'],
  },
  {
    nome: 'Custeio Agrícola', agencia: 'Escala', periodo: periodoDe(cuRows),
    investimentoDigital: cuT.custo, investimentoOffline: offPorCampanha('Custeio Agrícola'),
    impressoesRedes: cuT.impressoes, impressoesAdServer: ganhoGrupo('Custeio Agrícola'),
    leads: conversaoCampanhas[2].leads, cpl: conversaoCampanhas[2].cpl,
    meios: ['Google PMax', 'Meta', 'YouTube', 'Portais', 'Programática e áudio', 'TV', 'Rádio', 'DOOH'],
  },
  {
    nome: 'Círio 2026', agencia: 'Escala', periodo: periodoDe(ciRows),
    investimentoDigital: ciT.custo, investimentoPlano: ciPlanoTotal, investimentoOffline: offPorCampanha('Círio 2026'),
    impressoesRedes: ciT.impressoes, views: ciT.views, completos: ciT.completos, vtr: div(ciT.completos, ciT.views),
    leads: null, cpl: null,
    meios: ['Meta', 'YouTube', 'IDEAL', 'Zoox', 'TV aberta', 'DOOH'],
  },
  {
    nome: 'Centro Cultural (CCBA)', agencia: '—', periodo: null,
    investimentoDigital: ccba.investimento, impressoesRedes: ccba.impressoes, cpm: ccba.cpm, ctr: ccba.ctr, vtr: ccba.vtr,
    leads: null, cpl: null, meios: ['Meta'],
  },
  {
    nome: 'Always On', agencia: 'Cálix', periodo: null,
    investimentoDigital: alwaysOn.investimento, impressoesRedes: alwaysOn.impressoes, cpm: alwaysOn.cpm, ctr: alwaysOn.ctr, vtr: alwaysOn.vtr,
    leads: null, cpl: null, meios: ['Meta', 'LinkedIn'],
  },
]
function periodoDe(rs) {
  const ds = rs.map((r) => r.data).filter(Boolean).sort()
  return ds.length ? { inicio: ds[0], fim: ds[ds.length - 1] } : null
}

// ═══════════════════════════════════════════════════════════════════════════
// 12. DISTRIBUIÇÃO POR MEIO — quanto do investimento aprovado foi avaliado
// ═══════════════════════════════════════════════════════════════════════════
const investRedesMeta = redesBrutas.por.get('Meta|2026|*')?.investimento ?? 0
const investRedesLinked = redesBrutas.por.get('LinkedIn|2026|*')?.investimento ?? 0
const investGoogle = trafego.porCanal.find((c) => c.canal === 'Google Ads')?.investimento ?? 0
const distribuicao = [
  { meio: 'Redes sociais (Meta e LinkedIn)', valor: investRedesMeta + investRedesLinked, base: 'valor gasto nas plataformas' },
  { meio: 'Google (busca, PMax e vídeo)', valor: investGoogle, base: 'valor gasto na plataforma' },
  { meio: 'Portais', valor: portaisNacionais.kpis.investimento + portaisRegionais.kpis.investimento, base: 'projetos e propostas' },
  { meio: 'Programática, áudio e apps', valor: soma(programatica, (p) => p.investimento), base: 'plano e propostas' },
  { meio: 'TV', valor: tv.investimento, base: 'planos das campanhas' },
  { meio: 'Rádio', valor: radio.investimento, base: 'plano do Custeio' },
  { meio: 'DOOH e OOH', valor: dooh.investimento, base: 'planos das campanhas' },
]
const avaliado = soma(distribuicao, (d) => d.valor)

// ═══════════════════════════════════════════════════════════════════════════
// 13. LACUNAS FIXAS (o que nenhuma fonte do dashboard mede)
// ═══════════════════════════════════════════════════════════════════════════
const googleAon = acaoValor('GOOGLE - AON')
if (googleAon) lacunas.push({ tema: 'Google Always On', texto: `A ação "Google - AON - 2S" (${brl(googleAon)}) não tem planilha de resultados no dashboard.` })
lacunas.push({ tema: 'TV e rádio', texto: 'As planilhas trazem inserções e valores, mas não audiência (GRP/TRP). Dá para avaliar a execução e o custo por inserção, mas não o alcance.' })
// com relatório de entrega (scripts/relatorio-veiculos.mjs), o projeto sai da lista
const projetosSemMedicao = ['Carnaval e Rede Amazônica', 'Norte Bumbás', 'Climate Protection Forum', !relatorioDe('tv', 'GRUPO:FUNDACAO NAZARE')?.entregas && 'Fundação Nazaré', 'Andando pelo Pará'].filter(Boolean)
lacunas.push({ tema: 'Projetos sem medição', texto: `Patrocínios e projetos multimeio (${projetosSemMedicao.join(', ')}) não têm relatório de entrega nas fontes do dashboard.` })
if (repetidas) avisos.push(`${repetidas} linhas de redes aparecem nas planilhas de Capital de Giro e da Etapa 2 ao mesmo tempo; nos totais por plataforma contam uma vez.`)

// ═══════════════════════════════════════════════════════════════════════════
// 14. DESTAQUES E PONTOS DE ATENÇÃO (para os slides de síntese)
// ═══════════════════════════════════════════════════════════════════════════
const destaques = []
const atencoes = []
const empurrar = (lista, meio, nome, motivos, investimento) => lista.push({ meio, nome, motivo: juntarTxt(motivos.slice(0, 2)), investimento })
for (const p of [...portaisNacionais.linhas, ...portaisRegionais.linhas]) {
  const meio = p.categoria === 'nacional' ? 'Portais nacionais' : 'Portais regionais'
  if (p.status === 'destaque') empurrar(destaques, meio, p.nome, p.motivos, p.investimento)
  if (p.status === 'atencao') empurrar(atencoes, meio, p.nome, p.motivos, p.investimento)
}
for (const p of programatica) {
  if (p.status === 'destaque') empurrar(destaques, 'Programática e áudio', `${p.nome} · ${p.campanha}`, p.motivos, p.investimento)
  if (p.status === 'atencao') empurrar(atencoes, 'Programática e áudio', `${p.nome} · ${p.campanha}`, p.motivos, p.investimento)
  if (p.status === 'sem-medicao' && p.investimento > 100_000 && p.chave !== 'MIDIA MINDS') empurrar(atencoes, 'Programática e áudio', p.nome, [`${brl(p.investimento)} sem nenhum relatório de entrega`], p.investimento)
}
for (const r of redes) {
  const lido = r.tipos.flatMap((t) => t.leituras.filter((l) => l.kpi === KPI_TIPO[t.tipo]?.[0]?.[0]).map((l) => `${l.rotulo} ${l.sentido === 'melhor' ? 'caiu' : l.sentido === 'pior' ? 'subiu' : 'estável'} ${Math.abs(l.delta * 100).toFixed(0)}%`))
  if (r.veredito === 'melhorou') empurrar(destaques, 'Redes sociais', r.plataforma, [`melhorou em relação a 2025: ${juntarTxt(lido)}`], r.k2026.investimento)
  if (r.veredito === 'piorou') empurrar(atencoes, 'Redes sociais', r.plataforma, [`piorou em relação a 2025: ${juntarTxt(lido)}`], r.k2026.investimento)
}
for (const l of dooh.linhas) {
  if (l.status === 'destaque') empurrar(destaques, 'DOOH e OOH', `${l.veiculo} · ${l.meio}`, [l.motivo], l.total)
  if (l.status === 'atencao') empurrar(atencoes, 'DOOH e OOH', `${l.veiculo} · ${l.meio}`, [l.motivo], l.total)
}

// ═══════════════════════════════════════════════════════════════════════════
// 15. BASE CONSOLIDADA — investimento (PIs) × execução, por meio e por veículo
// ═══════════════════════════════════════════════════════════════════════════
// Investimento = valor desembolso das PIs de 2026 da base Cálix + Escala, sem o
// saldo de 2025 (ver base-consolidada.mjs). Execução tem dois lados:
//   financeiro: aprovado no controle (AÇÕES MÍDIA) contra o que virou PI;
//   entrega: o que as fontes do dashboard mediram (AdServer, plataformas, GA4,
//   planos de TV, rádio e DOOH), cruzado com a PI pelo veículo.
// TV, rádio e jornal agrupam pelo grupo comercial; internet e exterior, pelo veículo.
const dadosAte = [redesBrutas.dadosAte, ...((ga4 ?? []).slice(1).map((r) => iso(r[0])).filter((d) => d.startsWith(ANO)))].sort().pop()
const linhasBase = base.linhas ?? []
const MEIOS_DECK = [
  { id: 'internet', rotulo: 'Internet' },
  { id: 'exterior', rotulo: 'Mídia exterior' },
  { id: 'tv', rotulo: 'TV' },
  { id: 'impressos', rotulo: 'Jornal e revista' },
  { id: 'radio', rotulo: 'Rádio' },
]
const rotuloMeioDeck = (id) => MEIOS_DECK.find((m) => m.id === id)?.rotulo ?? titulo(id)

const NOMES_CAMPANHA = {
  'PROJETOS 2026 - 1º SEMESTRE': 'Projetos 2026 · 1º semestre', 'CAMPANHA FIM DE ANO - MANIFESTO': 'Fim de Ano · Manifesto',
  'CAMPANHA AGRONEGOCIO': 'Agronegócio (Custeio)', 'CAMPANHA CAPITAL DE GIRO 2026': 'Capital de Giro',
  'CAMPANHA AON META + LINKEDIN': 'Always On Meta + LinkedIn', 'PROJETOS REGIONAIS - CIRIO': 'Projetos regionais · Círio',
  'CAMPANHA CIRIO 2026': 'Círio 2026', 'CAMPANHA GOOGLE AON - 2º SEMESTRE': 'Google Always On · 2º semestre',
  'PROJETO AEROPORTOS 2026': 'Aeroportos 2026', 'PROJETO NORTE BUMBAS': 'Norte Bumbás', 'CAMPANHA REDES SOCIAIS': 'Redes sociais',
  'PROJETOS NACIONAIS - 2 SEMESTRE': 'Projetos nacionais · 2º semestre', 'PROJETO CLIMATE PROTECTION FORUM': 'Climate Protection Forum',
  'PROJETO DIARIO DO PARA': 'Projeto Diário do Pará', 'PROJETO CARNAVAL AMAZONICO': 'Carnaval Amazônico',
  'MIDIA PROGRAMATICA AON': 'Mídia programática AON', 'PROJETO MIDIA PROGRAMATICA AON': 'Projeto mídia programática AON',
  'PROJETO REDE AMAZONICA': 'Rede Amazônica', 'PROJETO JCDECAUX': 'Projeto JCDecaux', 'FUNDACAO NAZARE 2026': 'Fundação Nazaré',
  'PROJETO ROMA - ANDANDO PELO PARA': 'Roma · Andando pelo Pará', 'CAMPANHA FEBRABAN 2026': 'Febraban 2026',
}
const nomeCampanha = (k, cru) => NOMES_CAMPANHA[k] ?? titulo(cru ?? k)
const dataMenos = (d, dias) => new Date(Date.parse(`${d}T00:00:00Z`) - dias * 86_400_000).toISOString().slice(0, 10)
const minData = (ds) => ds.filter(Boolean).sort()[0] ?? null
const maxData = (ds) => ds.filter(Boolean).sort().pop() ?? null

const campanhasBase = [...agrupar(linhasBase, (l) => l.campanha)].map(([k, ls]) => {
  const inicio = minData(ls.map((l) => l.inicio))
  const fim = maxData(ls.map((l) => l.fim))
  return {
    chave: k,
    nome: nomeCampanha(k, ls[0].campanhaOriginal),
    investimento: soma(ls, (l) => l.desembolso),
    agencias: [...new Set(ls.map((l) => l.agencia))].sort(),
    meios: MEIOS_DECK.map((m) => m.id).filter((m) => ls.some((l) => l.meio === m)),
    rubrica: ls[0].rubrica,
    inicio,
    fim,
    pis: ls.length,
    // Em veiculação: começou nas últimas seis semanas dos dados e ainda não terminou (hoje, só o Fim de Ano).
    emVeiculacao: !!(inicio && fim && dadosAte && fim > dadosAte && inicio >= dataMenos(dadosAte, 45)),
  }
}).sort((a, b) => b.investimento - a.investimento)
const campanhaBase = new Map(campanhasBase.map((c) => [c.chave, c]))
const investidoBase = soma(linhasBase, (l) => l.desembolso)
const emVeiculacaoBase = soma(campanhasBase.filter((c) => c.emVeiculacao), (c) => c.investimento)

/** "PROPOSTA GLOBO. COM" → "Proposta Globo.com"; "(belém)" → "(Belém)". */
const nomeAcao = (a) => titulo(a).replace(/\.\s*Com\b/g, '.com').replace(/\((\p{Ll})/gu, (_, c) => `(${c.toUpperCase()}`).replace(/\bAmazonica\b/g, 'Amazônica')
// Saldo por ação: aprovado − executado no controle. A ação "em construção" já tem PI na base, então não é saldo.
const saldoPorAcao = investimento.linhas
  .filter((l) => l.situacao === 'APROVADO' && l.valor - l.executado > 1000)
  .map((l) => ({ acao: nomeAcao(l.acao), agencia: l.agencia, aprovado: l.valor, executado: l.executado, saldo: l.valor - l.executado }))
  .sort((a, b) => b.saldo - a.saldo)
const porAgenciaBase = agrupar(linhasBase, (l) => l.agencia)
const financeiro = {
  fonte: path.basename(ARQUIVO_BASE),
  erro: base.erro,
  aprovado: investimento.total,
  investido: investidoBase,
  saldo: investimento.total - investidoBase,
  executadoControle: investimento.executado,
  emConstrucaoControle: investimento.emConstrucao,
  emVeiculacao: emVeiculacaoBase,
  campanhasEmVeiculacao: campanhasBase.filter((c) => c.emVeiculacao).map((c) => ({ nome: c.nome, investimento: c.investimento, fim: c.fim })),
  projetos: campanhasBase.length,
  projetosOnline: campanhasBase.filter((c) => c.meios.includes('internet')).length,
  projetosOffline: campanhasBase.filter((c) => c.meios.some((m) => m !== 'internet')).length,
  pis: linhasBase.length,
  veiculos: new Set(linhasBase.map((l) => `${l.meio}|${l.chave}`)).size,
  porAgencia: investimento.porAgencia.map((a) => {
    const investido = soma(porAgenciaBase.get(a.agencia) ?? [], (l) => l.desembolso)
    return { agencia: a.agencia, aprovado: a.valor, investido, saldo: a.valor - investido }
  }).sort((a, b) => b.investido - a.investido),
  porRubrica: [...agrupar(linhasBase, (l) => l.rubrica)].map(([rubrica, ls]) => ({ rubrica, investimento: soma(ls, (l) => l.desembolso) })).sort((a, b) => b.investimento - a.investimento),
  saldoPorAcao,
  saldo2025: base.saldo2025,
  saldo2025Total: soma(base.saldo2025, (s) => s.investimento),
  campanhas: campanhasBase,
}

// ─── Entrega por veículo ────────────────────────────────────────────────────
const AVALIADO = new Set(['destaque', 'regular', 'atencao'])
const RECOMENDACAO = {
  destaque: 'continuar', regular: 'avaliar', atencao: 'nao-recomendado', 'sem-medicao': 'solicitar-metricas',
  pendente: 'aguardando-dados', 'em-veiculacao': 'em-veiculacao',
}
/** Todos destaque → destaque; algum atenção sem destaque → atenção; o resto, dentro do esperado. */
function combinarStatus(ss) {
  if (!ss.length) return null
  if (ss.every((s) => s === 'destaque')) return 'destaque'
  if (ss.includes('atencao') && !ss.includes('destaque')) return 'atencao'
  return 'regular'
}
const frase = (s) => (s ? `${s.charAt(0).toUpperCase()}${s.slice(1)}${/[.!?]$/.test(s) ? '' : '.'}` : '')
const textoCampanhas = (cs) => juntarTxt(cs.map((c) => c.nome))

const portalDe = new Map([...portaisNacionais.linhas, ...portaisRegionais.linhas, ...portaisOutros].map((p) => [p.chave, p]))
const progDe = agrupar(programatica, (p) => p.chave)
// PEGN é vendido no pacote da Globo e entra na PI do Globo.com: na visão por veículo, os dois são um só.
const PORTAIS_JUNTOS = { GLOBO: ['GLOBO', 'PEGN'] }
function portalDoVeiculo(k) {
  const ps = (PORTAIS_JUNTOS[k] ?? [k]).map((x) => portalDe.get(x)).filter(Boolean)
  if (ps.length <= 1) return ps[0] ?? null
  const imp = soma(ps, (p) => p.impressoes)
  const cli = soma(ps, (p) => p.cliques)
  const vw = soma(ps, (p) => p.viewables)
  const inv = soma(ps, (p) => p.investimento)
  const contratos = [...agrupar(ps.flatMap((p) => p.contratos), (c) => c.tipo)].map(([tipo, cs]) => {
    const contratado = soma(cs, (c) => c.contratado)
    const entregue = soma(cs, (c) => c.entregue)
    return { tipo, contratado, entregue, pacing: contratado ? Math.min(entregue / contratado, 1) : null }
  })
  const p = {
    ...ps[0], nome: ps.map((x) => x.nome).join(' + '), investimento: inv, impressoes: imp, cliques: cli, viewables: vw,
    ctr: div(cli, imp), va: div(vw, imp), cpm: inv > 0 && imp >= 10_000 ? (inv / imp) * 1000 : null,
    contratos, pacing: contratos.length ? Math.min(...contratos.map((c) => c.pacing ?? 1)) : null, sessoes: soma(ps, (x) => x.sessoes),
  }
  const g = p.categoria === 'regional' ? portaisRegionais : portaisNacionais
  return Object.assign(p, avaliarEntrega(p, { medCpm: g.medianaCpm, va: g.benchmark.va, ctr: g.benchmark.ctr }))
}

/** Leitura das plataformas: o que reportam em 2026 contra a PI, e a comparação com 2025. */
const googleBuscaRows = unicas.filter((r) => r.plataforma === 'Google · busca e PMax')
const googleBusca = sumRows(googleBuscaRows)
function plataformaDoVeiculo(k) {
  const nomePlat = { META: 'Meta', GOOGLE: 'Google', LINKEDIN: 'LinkedIn', TIKTOK: 'TikTok', KWAI: 'Kwai' }[k]
  if (!nomePlat) return null
  const r = redes.find((x) => x.plataforma === nomePlat)
  const conv = conversaoPlataformas.filter((p) => p.plataforma.startsWith(nomePlat))
  const leads = soma(conv, (p) => p.leads)
  if (k === 'GOOGLE') {
    // Busca e PMax vêm das planilhas de campanha; o vídeo, da base de redes.
    const gasto = trafego.porCanal.find((c) => c.canal === 'Google Ads')?.investimento ?? 0
    const impressoes = googleBusca.impressoes + (r?.k2026.impressoes ?? 0)
    const cliques = googleBusca.cliques + (r?.k2026.cliques ?? 0)
    return { redes: r, gasto, impressoes, cliques, leads, cpl: leads >= 50 ? soma(conv, (p) => p.custo) / leads : null, cpm: impressoes ? (gasto / impressoes) * 1000 : null }
  }
  if (!r) return null
  return { redes: r, gasto: r.k2026.investimento, impressoes: r.k2026.impressoes, cliques: r.k2026.cliques, leads, cpl: leads >= 50 ? soma(conv, (p) => p.custo) / leads : null, cpm: r.k2026.cpm }
}
/**
 * Indicadores que aparecem em mais de um tipo de compra da plataforma (o CTR na
 * compra por CPM e na compra por CPC, por exemplo): só esses levam o tipo de
 * compra junto, para não repetir a sigla ("CPM, compra por CPM").
 */
const rotulosRepetidos = (r) => {
  const n = new Map()
  for (const t of r?.tipos ?? []) for (const l of new Set(t.leituras.filter((x) => x.delta != null).map((x) => x.rotulo))) n.set(l, (n.get(l) ?? 0) + 1)
  return new Set([...n].filter(([, c]) => c > 1).map(([l]) => l))
}
const variacaoTxt = (l) => `${l.delta > 0 ? '+' : '−'}${Math.abs(l.delta * 100).toFixed(0)}%`
/** "Em relação a 2025, melhorou o CPM (−24%) e o CPC (−11%); piorou o CTR da compra por CPM (−73%)". */
function leituraRedes(r) {
  if (!r) return ''
  const rep = rotulosRepetidos(r)
  const item = (t, l) => `o ${l.rotulo}${rep.has(l.rotulo) ? ` da compra por ${t.tipo}` : ''} (${variacaoTxt(l)})`
  const melhor = r.tipos.flatMap((t) => t.leituras.filter((l) => l.sentido === 'melhor').map((l) => item(t, l)))
  const pior = r.tipos.flatMap((t) => t.leituras.filter((l) => l.sentido === 'pior').map((l) => item(t, l)))
  if (!melhor.length && !pior.length) return ''
  return `em relação a ${Number(ANO) - 1}, ${[melhor.length && `melhorou ${juntarTxt(melhor.slice(0, 2))}`, pior.length && `piorou ${juntarTxt(pior.slice(0, 2))}`].filter(Boolean).join('; ')}`
}
/** Lista curta: "A, B, C e mais 3". Sobrando um só, ele vai pelo nome (nunca "e mais 1"). */
const listaCurta = (itens, n = 4) => (itens.length > n + 1 ? `${itens.slice(0, n).join(', ')} e mais ${itens.length - n}` : juntarTxt(itens))
const MEIO_EXT_CURTO = { 'DOOH (painéis)': 'painéis digitais', 'MUB (mobiliário urbano)': 'mobiliário urbano', 'DOOH shopping': 'shoppings', 'DOOH aeroporto': 'aeroportos' }

const doohDe = agrupar(dooh.linhas, (l) => chaveExterior(l.veiculo))
const tvDe = agrupar(offAgg.filter((l) => l.familia === 'tv'), (l) => chaveTvPlano(l.veiculo))
const plural = (n, um, varios) => `${fmtInt(n)} ${n === 1 ? um : varios}`
const UNIDADE = { impactos: ['impacto', 'impactos'], insercoes: ['inserção', 'inserções'], faces: ['face', 'faces'], periodos: ['período de exibição', 'períodos de exibição'] }

// ─── Gráficos dos cartões ───────────────────────────────────────────────────
// Um gráfico por veículo, do mesmo dado da leitura: o veículo entre os pares
// (com a mediana como referência), a variação contra 2025 ou a PI por campanha.
const TOM_STATUS = { destaque: 'bom', atencao: 'ruim', regular: 'neutro' }
const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1)
/** Barras: o veículo e os maiores pares (por investimento), do menor ao maior valor. */
function graficoPares({ titulo, unidade, valor, pares, mediana: med, rotuloMediana = 'mediana', max = 5 }) {
  if (valor == null) return null
  // Par muito fora da curva (acima de 4× a mediana) achataria as barras dos demais: fica de fora.
  const outros = pares.filter((x) => x.valor != null && x.valor > 0 && !(med && x.valor > 4 * med)).sort((a, b) => b.peso - a.peso).slice(0, max - 1)
  if (!outros.length) return null
  const linhas = [{ rotulo: '', valor, tom: 'neutro', proprio: true }, ...outros.map((x) => ({ rotulo: x.rotulo, valor: x.valor, tom: 'fraco' }))]
    .sort((a, b) => a.valor - b.valor)
  return { titulo, tipo: 'barras', unidade, linhas, referencia: med ? { rotulo: rotuloMediana, valor: med } : null }
}
const ROTULO_CURTO = { 'custo por engajamento': 'CPE', 'custo por visualização': 'CPV', 'custo por clique': 'CPC', 'custo por lead': 'CPL', 'taxa de engajamento': 'engajamento' }
/** Variação 2025 → 2026 por KPI, no sentido de "melhor" (direita) e "pior" (esquerda). */
function graficoVariacao(r) {
  if (!r) return null
  const rep = rotulosRepetidos(r)
  const linhas = r.tipos
    .flatMap((t) => t.leituras.filter((l) => l.delta != null && l.sentido !== 'igual').map((l) => ({
      rotulo: ROTULO_CURTO[l.rotulo] ?? l.rotulo,
      detalhe: rep.has(l.rotulo) ? `compra por ${t.tipo}` : undefined,
      valor: Math.min(Math.abs(l.delta), 1) * (l.sentido === 'melhor' ? 1 : -1),
      texto: variacaoTxt(l),
      tom: l.sentido === 'melhor' ? 'bom' : 'ruim',
      peso: t.k2026?.investimento ?? 0,
    })))
    .sort((a, b) => b.peso - a.peso)
    .slice(0, 5)
    .map(({ peso, ...l }) => l)
  return linhas.length >= 2 ? { titulo: `Variação em relação a ${Number(ANO) - 1}`, tipo: 'variacao', unidade: 'pct', linhas } : null
}
/** Sinais da comparação com 2025, no formato dos sinais do AdServer. */
const sinaisRedes = (r, rep = rotulosRepetidos(r)) => (r?.tipos ?? []).flatMap((t) => t.leituras.filter((l) => l.sentido !== 'igual').map((l) => ({
  lado: l.sentido === 'melhor' ? 'pos' : 'neg', kpi: l.kpi, rotulo: l.rotulo, valor: l.v2026, referencia: l.v2025, tipo: 'x', menorMelhor: null, compra: t.tipo, repetido: rep.has(l.rotulo),
  curto: `${l.rotulo}${rep.has(l.rotulo) ? ` da compra por ${t.tipo}` : ''} ${variacaoTxt(l)} em relação a ${Number(ANO) - 1}`,
})))
const curtoDe = (v) => (v.sinais ?? []).find((x) => x.lado === 'neg')?.curto ?? v.motivos[0] ?? ''

// ─── "Ou seja": a mesma leitura na língua do cliente ────────────────────────
// Sem sigla: o que ganhamos e o que perdemos, numa frase. O "*Ou seja,*" sai
// destacado no slide (trecho entre asteriscos).
const SIMPLES = {
  entrega: { neg: (x) => (x.tipo === 'diarias' ? 'a campanha ficou no ar menos dias que o contratado' : 'o veículo entregou menos do que foi comprado') },
  cpm: { pos: 'pagamos menos que em veículos parecidos', neg: 'pagamos mais caro que em veículos parecidos' },
  custo: { pos: 'pagamos menos que nos outros fornecedores', neg: 'pagamos mais caro que nos outros fornecedores', neutro: 'pagamos o preço médio dos fornecedores' },
  cpc: { pos: 'cada clique saiu mais barato que o contratado', neg: 'cada clique saiu mais caro que o contratado' },
  sessoes: { neg: 'os cliques quase não viraram visitas ao site' },
}
const ORDEM_SIMPLES = ['entrega', 'cpm', 'custo', 'cpc', 'resposta', 'sessoes']
// Resposta do público, numa cláusula só: "o anúncio foi mais visto e mais clicado que a média".
const RESPOSTA = { va: 'visto', ctr: 'clicado', vtr: 'assistido até o fim' }
// Plataformas comparam com o ano anterior: custo de quê e tipo de compra em palavras.
const CUSTO_PLAT = { cpm: ['aparecer para o público', false], cpc: ['cada clique', false], cpe: ['cada interação', true], cpv: ['cada visualização', true] }
const COMPRA_SIMPLES = { CPM: 'pagos por exibição', CPC: 'pagos por clique', CPE: 'pagos por interação', CPV: 'pagos por visualização' }
function clausulasPlataforma(xs, lado) {
  const out = []
  const custos = xs.filter((x) => CUSTO_PLAT[x.kpi])
  if (custos.length) {
    const nomes = [...new Map(custos.map((x) => [x.kpi, CUSTO_PLAT[x.kpi]])).values()]
    const fem = nomes.every(([, f]) => f)
    const adj = lado === 'pos' ? 'barat' : 'car'
    out.push(nomes.length === 1 ? `${nomes[0][0]} ficou mais ${adj}${nomes[0][1] ? 'a' : 'o'}` : `${juntarTxt(nomes.map(([n]) => n))} ficaram mais ${adj}${fem ? 'as' : 'os'}`)
  }
  for (const x of xs.filter((y) => !CUSTO_PLAT[y.kpi])) {
    const onde = x.repetido && COMPRA_SIMPLES[x.compra] ? ` nos anúncios ${COMPRA_SIMPLES[x.compra]}` : ''
    if (x.kpi === 'ctr') out.push(`${lado === 'pos' ? 'mais' : 'menos'} gente clicou${onde}`)
    if (x.kpi === 'vtr') out.push(`${lado === 'pos' ? 'mais' : 'menos'} gente viu os vídeos até o fim${onde}`)
  }
  return [...new Set(out)]
}
const respostaDe = (xs, lado) => [...new Set(xs.filter((x) => x.lado === lado && RESPOSTA[x.kpi]).map((x) => RESPOSTA[x.kpi]))].map((r) => `${lado === 'pos' ? 'mais' : 'menos'} ${r}`)
function clausulasSimples(xs, lado, semResposta = false) {
  const doLado = xs.filter((x) => x.lado === lado)
  const resposta = semResposta ? [] : [...new Set(doLado.filter((x) => RESPOSTA[x.kpi]).map((x) => RESPOSTA[x.kpi]))]
  const out = [
    ...doLado.filter((x) => SIMPLES[x.kpi]?.[lado]).map((x) => ({ k: x.kpi, t: typeof SIMPLES[x.kpi][lado] === 'function' ? SIMPLES[x.kpi][lado](x) : SIMPLES[x.kpi][lado] })),
    ...(resposta.length ? [{ k: 'resposta', t: `o anúncio foi ${resposta.map((r) => `${lado === 'pos' ? 'mais' : 'menos'} ${r}`).join(' e ')} que a média` }] : []),
  ].sort((a, b) => ORDEM_SIMPLES.indexOf(a.k) - ORDEM_SIMPLES.indexOf(b.k))
  return [...new Set(out.map((o) => o.t))]
}
/** "Ou seja, X e Y, mas Z." — até duas cláusulas de cada lado, cortando a frase longa. */
function montarOuSeja(pos, neg, prefixo = '', max = 180) {
  pos = pos.slice(0, 2)
  neg = neg.slice(0, 2)
  const montar = () => {
    const a = juntarTxt(pos)
    const b = juntarTxt(neg)
    const corpo = a && b ? `${a}, mas ${b}` : a || b
    return corpo ? `*Ou seja,* ${prefixo}${corpo}.` : null
  }
  while ((montar()?.length ?? 0) > max && (pos.length > 1 || neg.length > 1)) (pos.length >= neg.length ? pos : neg).pop()
  return montar()
}
/**
 * O principal ponto de atenção numa frase curta, sem sigla, para ficar embaixo
 * do selo "Atenção" na tabela do meio: "custo 2,6× o de veículos parecidos".
 */
function pontoSimples(x) {
  const r = x.valor != null && x.referencia ? x.valor / x.referencia : null
  const vezes = (t) => (r != null && r >= 1.05 ? `${t} ${dec(r)}× ` : `${t} acima d`)
  if (x.tipo === 'x') {
    // plataformas: comparação com o ano anterior
    const delta = r != null ? ` (${r > 1 ? '+' : '−'}${pct(Math.abs(r - 1))})` : ''
    if (CUSTO_PLAT[x.kpi]) return `${CUSTO_PLAT[x.kpi][0]} ficou mais ${CUSTO_PLAT[x.kpi][1] ? 'cara' : 'caro'} que em ${Number(ANO) - 1}${delta}`
    if (x.kpi === 'ctr') return `menos cliques que em ${Number(ANO) - 1}${delta}`
    if (x.kpi === 'vtr') return `menos vídeos vistos até o fim que em ${Number(ANO) - 1}`
    return x.curto
  }
  switch (x.kpi) {
    case 'cpm': return `${vezes('custo')}o de veículos parecidos`
    case 'custo': return `${vezes('preço')}o dos outros fornecedores`
    case 'cpc': return x.referencia ? `clique a ${brl(x.valor)} (contratado: ${brl(x.referencia)})` : 'clique mais caro que o contratado'
    case 'entrega':
      if (x.tipo === 'diarias' && x.referencia) return `veiculou ${fmtInt(x.valor)} de ${fmtInt(x.referencia)} diárias contratadas`
      if (x.referencia) return `entregou ${pct(x.valor / x.referencia)} do contratado`
      return 'quase sem veiculação'
    case 'va': return `anúncio visível em ${pct(x.valor)} das vezes (média: ${pct(x.referencia)})`
    case 'ctr': return `poucos cliques: ${pct(x.valor, 2)} (média: ${pct(x.referencia, 2)})`
    case 'vtr': return 'poucos viram o vídeo até o fim'
    case 'sessoes': return 'cliques quase não viraram visitas ao site'
    default: return x.curto
  }
}
function ouSejaDe(v) {
  const sin = v.sinais ?? []
  const medidoTxt = `só ${pct(v.cobertura)} do valor tem entrega comprovada`
  if (v.fonte === 'Plataforma') {
    return montarOuSeja(clausulasPlataforma(sin.filter((x) => x.lado === 'pos'), 'pos'), clausulasPlataforma(sin.filter((x) => x.lado === 'neg'), 'neg'), `em relação a ${Number(ANO) - 1}, `)
  }
  if (sin.length) {
    // visto e clicado em sentidos opostos: uma cláusula só ("mais visto, mas menos clicado que a média")
    const rp = respostaDe(sin, 'pos')
    const rn = respostaDe(sin, 'neg')
    if (rp.length && rn.length) {
      const pos = clausulasSimples(sin, 'pos', true)
      const neg = clausulasSimples(sin, 'neg', true)
      const resto = [pos.length && juntarTxt(pos.slice(0, 1)), neg.length && `${pos.length ? 'mas ' : ''}${juntarTxt(neg.slice(0, 1))}`].filter(Boolean).join(', ')
      return `*Ou seja,* o anúncio foi ${rp.join(' e ')}, mas ${rn.join(' e ')} que a média${resto ? `; ${resto}` : ''}.`
    }
    const pos = clausulasSimples(sin, 'pos')
    const neutro = clausulasSimples(sin, 'neutro')
    const neg = clausulasSimples(sin, 'neg')
    // pouca cobertura: o resultado vale para uma parte só da PI
    if (v.status === 'sem-medicao' || (v.cobertura != null && v.cobertura < 0.5 && v.status !== 'atencao')) neg.push(medidoTxt)
    return montarOuSeja([...pos, ...neutro], neg)
  }
  if (v.status === 'sem-medicao') return '*Ou seja,* não há como saber se o que foi comprado foi entregue: é preciso pedir os números ao veículo.'
  if (v.meio === 'tv') {
    const proprio = v.grafico?.linhas.find((l) => l.proprio)
    const ref = v.grafico?.referencia?.valor
    if (!proprio || !ref) return null
    const r = proprio.valor / ref
    const preco = r < 0.9 ? 'cada inserção saiu mais barata que a média dos canais' : r > 1.1 ? 'cada inserção saiu mais cara que a média dos canais' : 'cada inserção custou perto da média dos canais'
    return `*Ou seja,* ${preco}, mas as planilhas não mostram quantas pessoas assistiram.`
  }
  if (v.meio === 'exterior' && v.fonte) return '*Ou seja,* a veiculação está nos planos, mas a forma de compra não permite comparar o preço com outros fornecedores.'
  return null
}

// CPM por veículo na programática (linhas somadas) e custo por inserção por canal de TV.
const progCpm = [...agrupar(programatica.filter((p) => p.custo?.rotulo === 'CPM efetivo' && p.custo.valor != null && !p.relatorio), (p) => p.chave)]
  .map(([k, ps]) => ({ chave: k, rotulo: ps[0].nome, peso: soma(ps, (p) => p.investimento), valor: (soma(ps, (p) => p.investimento) / soma(ps, (p) => p.impressoes)) * 1000 }))
const tvCusto = [...tvDe].map(([k, ls]) => {
  const xs = ls.filter((l) => l.quantidade > 0 && l.total > 0)
  const q = soma(xs, (l) => l.quantidade)
  const t = soma(xs, (l) => l.total)
  return q && t ? { chave: k, rotulo: nomeVeiculo(k, xs[0].veiculo), valor: t / q, peso: t } : null
}).filter(Boolean)
const medianaTv = mediana(tvCusto.map((x) => x.valor))

/**
 * opcoes.extraEmVeiculacao: valor previsto no plano do Fim de Ano que ainda não é
 * PI do Fim de Ano (projeto aprovado que está no ar em dez/jan). Marca a campanha
 * de mesmo valor como em veiculação; sem uma que bata, soma o valor solto.
 * opcoes.semFda: o cartão mostra o previsto, então o texto não repete o que está no ar.
 */
function veiculoDaBase(meio, k, ls, opcoes = {}) {
  const investimentoV = soma(ls, (l) => l.desembolso)
  const camps = [...agrupar(ls, (l) => l.campanha)].map(([c, xs]) => ({
    nome: campanhaBase.get(c)?.nome ?? c, investimento: soma(xs, (l) => l.desembolso), emVeiculacao: !!campanhaBase.get(c)?.emVeiculacao,
  })).sort((a, b) => b.investimento - a.investimento)
  let extraSolto = 0
  let emVeiculacaoPlano = 0
  let campanhaPeloPlano = null
  if (opcoes.extraEmVeiculacao > 0) {
    const x = opcoes.extraEmVeiculacao
    const alvo = camps.find((c) => !c.emVeiculacao && Math.abs(c.investimento - x) <= Math.max(50, 0.02 * x))
    if (alvo) {
      alvo.emVeiculacao = true
      emVeiculacaoPlano = alvo.investimento
      campanhaPeloPlano = alvo.nome
    } else {
      extraSolto = Math.min(x, investimentoV - soma(camps.filter((c) => c.emVeiculacao), (c) => c.investimento))
      emVeiculacaoPlano = extraSolto
    }
  }
  const v = {
    id: `${meio}:${k}`,
    chave: k,
    nome: nomeVeiculo(k, ls[0].grupo && meio !== 'internet' && meio !== 'exterior' ? ls[0].grupo : ls[0].veiculo),
    meio,
    meioRotulo: rotuloMeioDeck(meio),
    investimento: investimentoV,
    investimentoMedido: 0,
    cobertura: 0,
    emVeiculacao: soma(camps.filter((c) => c.emVeiculacao), (c) => c.investimento) + extraSolto,
    emVeiculacaoPlano,
    campanhaPeloPlano,
    campanhas: camps,
    agencias: [...new Set(ls.map((l) => l.agencia))].sort(),
    periodo: { inicio: minData(ls.map((l) => l.inicio)), fim: maxData(ls.map((l) => l.fim)) },
    fonte: null,
    kpis: [],
    status: 'sem-medicao',
    grave: false,
    motivos: [],
    sinais: [],
    grafico: null,
    texto: '',
  }
  const fdaTxt = !opcoes.semFda && v.emVeiculacao > 0 && v.emVeiculacao < investimentoV ? `${brl(v.emVeiculacao)} ainda em veiculação (${textoCampanhas(camps.filter((c) => c.emVeiculacao))}).` : ''
  const fecha = (partes) => partes.filter(Boolean).map(frase).join(' ')

  if (meio === 'internet') {
    const plat = plataformaDoVeiculo(k)
    const portal = portalDoVeiculo(k)
    const progs = progDe.get(k) ?? []
    if (plat) {
      v.fonte = 'Plataforma'
      const naoFda = investimentoV - v.emVeiculacao
      v.investimentoMedido = Math.min(plat.gasto, naoFda)
      v.cobertura = naoFda ? Math.min(plat.gasto / naoFda, 1) : 0
      v.kpis = [
        { rotulo: 'Impressões', valor: plat.impressoes, tipo: 'qtd' },
        plat.leads >= 50 ? { rotulo: 'Leads', valor: plat.leads, tipo: 'qtd' } : { rotulo: 'Cliques', valor: plat.cliques, tipo: 'qtd' },
        plat.cpl ? { rotulo: 'Custo por lead', valor: plat.cpl, tipo: 'brl' } : { rotulo: 'CPM', valor: plat.cpm, tipo: 'brl' },
      ]
      const entregaTxt = `${fmtInt(plat.impressoes)} impressões${plat.leads >= 50 ? `, ${fmtInt(plat.cliques)} cliques e ${fmtInt(plat.leads)} leads a ${brl(plat.cpl)} cada` : ` e ${fmtInt(plat.cliques)} cliques`}, segundo a própria plataforma`
      const lido = leituraRedes(plat.redes)
      const semDados = camps.filter((c) => !c.emVeiculacao && /GOOGLE ALWAYS ON/i.test(semAcento(c.nome).toUpperCase()))
      if (v.cobertura < 0.5) {
        v.status = 'sem-medicao'
        v.motivos = [`a plataforma reporta ${brl(plat.gasto)} gastos para ${brl(naoFda)} em PI`]
        v.grafico = {
          titulo: 'PI × gasto reportado pela plataforma', tipo: 'barras', unidade: 'brl',
          linhas: [{ rotulo: v.emVeiculacaoPlano > 0 ? 'PI fora do que está no ar' : 'PI fora do Fim de Ano', valor: naoFda, tom: 'fraco' }, { rotulo: 'Gasto reportado', valor: plat.gasto, tom: 'ruim' }],
        }
        v.texto = fecha([entregaTxt, `A plataforma reporta ${brl(plat.gasto)} gastos para ${brl(naoFda)} em PI (${pct(v.cobertura)}): faltam os resultados de ${textoCampanhas(camps.filter((c) => !c.emVeiculacao))}`, fdaTxt])
        v.ouSeja = '*Ou seja,* a plataforma mostra o resultado de só parte do que foi investido: faltam os números do restante.'
      } else {
        const ver = plat.redes?.veredito
        v.status = ver === 'melhorou' ? 'destaque' : ver === 'piorou' ? 'atencao' : 'regular'
        v.motivos = lido ? [lido] : []
        v.sinais = sinaisRedes(plat.redes)
        v.grafico = graficoVariacao(plat.redes)
        v.texto = fecha([
          entregaTxt,
          ...semDados.map((c) => `A campanha ${c.nome} (${brl(c.investimento)}) não tem planilha de resultados`),
          fdaTxt,
        ])
      }
    } else if (portal || progs.length) {
      v.fonte = 'AdServer'
      v.compensacoes = [...(portal?.compensacoes ?? []), ...progs.flatMap((p) => p.compensacoes ?? [])]
      // quase não veiculou e o plano do Fim de Ano prevê o que faltou: o que se mediu não diz nada, a entrega está no ar
      const soPrevisto = (p) => p.compensacoes?.some((c) => c.quaseNada) && !(p.sinais ?? []).length
      const avaliadas = [...(portal && AVALIADO.has(portal.status) && !soPrevisto(portal) ? [portal] : []), ...progs.filter((p) => AVALIADO.has(p.status) && !soPrevisto(p))]
      const pendentes = progs.filter((p) => p.status === 'pendente')
      const semMed = progs.filter((p) => p.status === 'sem-medicao')
      if (avaliadas.length) {
        const doRelatorio = avaliadas.filter((p) => p.relatorio)
        const doAdServer = avaliadas.filter((p) => !p.relatorio)
        if (!doAdServer.length) v.fonte = 'Relatório do veículo'
        else if (doRelatorio.length) v.comRelatorio = true
        v.status = combinarStatus(avaliadas.map((p) => p.status))
        v.grave = avaliadas.some((p) => p.grave)
        const imp = soma(avaliadas, (p) => p.impressoes)
        const cli = soma(avaliadas, (p) => p.cliques)
        const comCpm = avaliadas.filter((p) => (p.cpm ?? (p.custo?.rotulo === 'CPM efetivo' ? p.custo.valor : null)) != null)
        const cpm = comCpm.length ? (soma(comCpm, (p) => p.investimento) / soma(comCpm, (p) => p.impressoes)) * 1000 : null
        const porClique = avaliadas.some((p) => p.custo?.rotulo === 'CPC efetivo')
        const pacs = avaliadas.map((p) => p.pacing).filter((x) => x != null)
        const vtr = avaliadas.find((p) => p.vtr != null)?.vtr ?? null
        v.investimentoMedido = Math.min(soma(avaliadas, (p) => p.investimento), investimentoV)
        v.kpis = porClique
          ? [{ rotulo: 'Cliques', valor: cli, tipo: 'qtd' }, { rotulo: 'CPC efetivo', valor: avaliadas.find((p) => p.custo?.rotulo === 'CPC efetivo')?.custo?.valor ?? null, tipo: 'brl' }, { rotulo: 'Sessões no site', valor: soma(avaliadas, (p) => p.sessoes ?? 0), tipo: 'qtd' }]
          : [
              { rotulo: 'Impressões', valor: imp, tipo: 'qtd' },
              { rotulo: 'CPM efetivo', valor: cpm, tipo: 'brl' },
              vtr != null ? { rotulo: 'Conclusão', valor: vtr, tipo: 'pct' } : pacs.length ? { rotulo: 'Entrega do contratado', valor: Math.min(...pacs), tipo: 'pct' } : { rotulo: 'CTR', valor: div(cli, imp), tipo: 'pct2' },
            ]
        const pos = [...new Set(avaliadas.flatMap((p) => p.positivos ?? []))]
        const neg = [...new Set(avaliadas.flatMap((p) => p.negativos ?? []))]
        const motivos = v.status === 'atencao' ? neg : v.status === 'destaque' ? pos : [...pos, ...neg]
        v.motivos = motivos.slice(0, 3)
        v.sinais = avaliadas.flatMap((p) => (p.sinais ?? []).map((x) => ({ ...x, campanha: p.campanha })))
        // CPM entre os pares do grupo da linha principal (portal ou programática)
        const principalCpm = [...comCpm].sort((a, b) => b.investimento - a.investimento)[0]
        if (cpm != null && principalCpm) {
          const g = principalCpm === portal ? (portal.categoria === 'regional' ? portaisRegionais : portaisNacionais) : null
          const juntos = PORTAIS_JUNTOS[k] ?? [k]
          v.grafico = g
            ? graficoPares({ titulo: `CPM efetivo entre os portais ${portal.categoria === 'regional' ? 'regionais' : 'nacionais'}`, unidade: 'brl', valor: cpm, pares: g.linhas.filter((x) => !juntos.includes(x.chave) && x.investimento > 0).map((x) => ({ rotulo: x.nome, valor: x.cpm, peso: x.investimento })), mediana: g.medianaCpm, rotuloMediana: 'mediana do grupo' })
            : graficoPares({ titulo: 'CPM efetivo na programática', unidade: 'brl', valor: cpm, pares: progCpm.filter((x) => x.chave !== k), mediana: medCpmProg, rotuloMediana: 'mediana do grupo' })
        }
        const entregaNeg = v.sinais.find((x) => x.kpi === 'entrega' && x.referencia)
        if (!v.grafico && entregaNeg) {
          v.grafico = {
            titulo: `${maiuscula(entregaNeg.nomeUnidade ?? 'entrega')}: contratado × entregue`, tipo: 'barras', unidade: 'qtd',
            linhas: [{ rotulo: 'Contratado', valor: entregaNeg.referencia, tom: 'fraco', detalhe: entregaNeg.campanha }, { rotulo: 'Entregue', valor: entregaNeg.valor, tom: 'neutro', proprio: true }],
          }
        }
        const leitura = v.status === 'destaque' ? `Destaque: ${juntarTxt(pos.slice(0, 2))}`
          : v.status === 'atencao' ? `Ponto de atenção: ${juntarTxt(neg.slice(0, 2))}`
          : `Dentro do esperado${pos.length ? `: ${juntarTxt(pos.slice(0, 2))}` : ''}${neg.length ? `${pos.length ? ', mas ' : ': '}${neg[0]}` : ''}`
        const impAd = soma(doAdServer, (p) => p.impressoes)
        const cliAd = soma(doAdServer, (p) => p.cliques)
        const relatorioTxt = doRelatorio.map((p) => {
          const r = p.relatorio
          const qtd = r.tudo ? `${fmtInt(r.entregue)} impressões, todo o contratado` : `${fmtInt(r.entregue)} impressões de ${fmtInt(r.contratado)} contratadas`
          return doAdServer.length ? `No ${p.campanha}, ${qtd}, segundo o relatório do veículo` : `${qtd}, segundo o relatório do veículo`
        })
        v.texto = fecha([
          doAdServer.length && (porClique ? `${fmtInt(cliAd)} cliques medidos no AdServer` : `${fmtInt(impAd)} impressões e ${fmtInt(cliAd)} cliques medidos no AdServer`),
          ...relatorioTxt,
          leitura,
          pendentes.length && `Os números de ${textoCampanhas(pendentes.map((p) => ({ nome: p.campanha })))} ainda não chegaram`,
          fdaTxt,
        ])
      } else if ([portal, ...progs].some((p) => p && soPrevisto(p))) {
        const c = v.compensacoes.find((x) => x.quaseNada)
        v.status = 'em-veiculacao'
        v.motivos = ['a entrega que faltou está prevista no plano do Fim de Ano']
        v.texto = fecha([`Quase não veiculou em ${textoCampanhas(camps.filter((x) => !x.emVeiculacao))}: ${fmtInt(c.entregue)} ${c.unidade} de ${fmtInt(c.contratado)} contratadas`, fdaTxt])
      } else if (pendentes.length) {
        v.status = 'pendente'
        v.motivos = ['aguardando a API do AdServer (00px)']
        v.texto = fecha([`Os números de ${textoCampanhas(pendentes.map((p) => ({ nome: p.campanha })))} ainda não chegaram: o sistema que mede a entrega estava fora do ar na extração`, fdaTxt])
      } else {
        const sess = soma(semMed, (p) => p.sessoes ?? 0)
        v.status = 'sem-medicao'
        v.motivos = ['nenhum relatório de entrega']
        v.texto = fecha([`Nenhum relatório de entrega nas fontes do dashboard${sess ? `; o GA4 registra ${fmtInt(sess)} sessões vindas do veículo (${brl(investimentoV / sess)} por sessão)` : ''}`, fdaTxt])
      }
    }
  } else if (meio === 'exterior') {
    const linhas = doohDe.get(k) ?? []
    if (linhas.length) {
      const comparaveis = linhas.filter((l) => l.comparavel)
      const comValor = linhas.filter((l) => l.total > 0 && l.quantidade > 0)
      const doRelatorio = comValor.filter((l) => l.relatorio)
      const soRelatorio = doRelatorio.length > 0 && doRelatorio.length === comValor.length
      v.fonte = soRelatorio ? 'Relatório do veículo' : 'Plano de mídia'
      if (doRelatorio.length && !soRelatorio) v.comRelatorio = true
      const segundo = soRelatorio ? 'segundo o relatório do veículo' : doRelatorio.length ? 'segundo os planos de mídia e o relatório do veículo' : 'segundo os planos de mídia'
      v.investimentoMedido = Math.min(soma(comValor, (l) => l.total), investimentoV)
      const impactos = soma(comValor.filter((l) => l.unidade === 'impactos'), (l) => l.quantidade)
      const insercoes = soma(comValor.filter((l) => l.unidade === 'insercoes'), (l) => l.quantidade)
      // A linha que explica o status: a maior entre as que têm o status do veículo.
      const statusComp = combinarStatus(comparaveis.map((l) => l.status))
      const porTotal = (ls) => [...ls].sort((a, b) => b.total - a.total)[0]
      const principal = porTotal(comparaveis.filter((l) => l.status === statusComp)) ?? porTotal(comValor)
      const rotuloCusto = (u) => (u === 'impactos' ? 'CPM de impactos' : 'custo por inserção')
      v.kpis = [
        impactos ? { rotulo: 'Impactos', valor: impactos, tipo: 'qtd' } : insercoes ? { rotulo: 'Inserções', valor: insercoes, tipo: 'qtd' } : null,
        principal?.comparavel ? { rotulo: frase(rotuloCusto(principal.unidade)).replace(/\.$/, ''), valor: principal.custoUnitario, tipo: 'brl' } : null,
        soRelatorio
          ? { rotulo: 'Entrega do contratado', valor: Math.min(soma(doRelatorio, (l) => l.relatorio.entregue) / soma(doRelatorio, (l) => l.relatorio.contratado), 1), tipo: 'pct' }
          : { rotulo: 'Valor nos planos', valor: soma(comValor, (l) => l.total), tipo: 'brl' },
      ].filter(Boolean)
      const qtdTxt = juntarTxt([...agrupar(comValor, (l) => l.unidade)].map(([u, xs]) => plural(soma(xs, (l) => l.quantidade), ...UNIDADE[u])))
      const ondeTxt = `em ${juntarTxt([...new Set(comValor.map((l) => MEIO_EXT_CURTO[l.meio] ?? l.meio))])} (${juntarTxt([...new Set(comValor.map((l) => l.campanha))])})`
      if (comparaveis.length) {
        v.status = statusComp
        const r = principal.razaoMediana
        const custoTxt = `${rotuloCusto(principal.unidade)} de ${brl(principal.custoUnitario)}, ${r < 1 ? `${pct(1 - r)} abaixo da` : `${dec(r)}× a`} mediana dos fornecedores (${brl(principal.custoUnitario / r)})`
        v.motivos = [custoTxt]
        const med = principal.custoUnitario / r
        v.sinais = [{
          lado: v.status === 'destaque' ? 'pos' : v.status === 'atencao' ? 'neg' : 'neutro', kpi: 'custo', rotulo: rotuloCusto(principal.unidade),
          valor: principal.custoUnitario, referencia: med, tipo: 'brl', menorMelhor: true,
          curto: r < 1 ? `${rotuloCusto(principal.unidade)} ${pct(1 - r)} abaixo da mediana` : `${rotuloCusto(principal.unidade)} ${dec(r)}× a mediana`,
        }]
        const u = principal.unidade
        v.grafico = graficoPares({
          titulo: `${maiuscula(rotuloCusto(u))} entre os fornecedores`, unidade: 'brl', valor: principal.custoUnitario,
          pares: [...doohDe].filter(([kk]) => kk !== k).map(([kk, xs]) => {
            const c = xs.filter((l) => l.comparavel && l.unidade === u && !l.relatorio).sort((a, b) => b.total - a.total)[0]
            return c ? { rotulo: nomeVeiculo(kk, xs[0].veiculo), valor: c.custoUnitario, peso: c.total } : null
          }).filter(Boolean),
          mediana: med, rotuloMediana: 'mediana',
        })
        const leitura = v.status === 'destaque' ? `Destaque: ${custoTxt}` : v.status === 'atencao' ? `Ponto de atenção: ${custoTxt}` : `Custo dentro da faixa: ${custoTxt}`
        v.texto = fecha([`${qtdTxt} ${ondeTxt}, ${segundo}`, leitura, fdaTxt])
      } else if (comValor.length) {
        v.status = 'regular'
        v.motivos = [comValor[0].motivo ?? 'sem base de comparação']
        v.texto = fecha([`${qtdTxt} ${ondeTxt}, ${segundo}`, `Sem base de comparação de custo: ${comValor[0].unidade === 'periodos' ? 'a compra foi lançada como período de exibição' : comValor[0].unidade === 'faces' ? 'a compra é por faces' : 'unidade de compra única'}`, fdaTxt])
      } else {
        v.status = 'sem-medicao'
        v.motivos = [linhas[0].motivo ?? 'sem valor no plano']
        v.texto = fecha([`O plano de ${juntarTxt([...new Set(linhas.map((l) => l.campanha))])} lista o veículo ${linhas[0].motivo ?? 'sem valor'}: falta comprovar a entrega`, fdaTxt])
      }
    }
  } else if (meio === 'tv') {
    const linhas = (tvDe.get(k) ?? []).filter((l) => l.quantidade > 0)
    if (linhas.length) {
      v.fonte = 'Plano de mídia'
      const ins = soma(linhas, (l) => l.quantidade)
      const tot = soma(linhas, (l) => l.total)
      v.investimentoMedido = Math.min(tot, investimentoV)
      v.status = 'regular'
      v.kpis = [
        { rotulo: 'Inserções', valor: ins, tipo: 'qtd' },
        { rotulo: 'Custo médio por inserção', valor: tot && ins ? tot / ins : null, tipo: 'brl' },
        { rotulo: 'Praças', valor: new Set(linhas.flatMap((l) => l.pracas)).size, tipo: 'qtd' },
      ]
      v.motivos = ['execução comprovada pelos planos; sem dado de audiência']
      v.grafico = graficoPares({ titulo: 'Custo médio por inserção entre os canais de TV', unidade: 'brl', valor: tot / ins, pares: tvCusto.filter((x) => x.chave !== k), mediana: medianaTv, rotuloMediana: 'mediana dos canais' })
      v.texto = fecha([
        `${plural(ins, 'inserção', 'inserções')} nos planos de ${juntarTxt([...new Set(linhas.map((l) => l.campanha))])}, a ${brl(tot / ins)} por inserção em média`,
        fdaTxt,
      ])
    }
  }

  // Sem nenhuma medição: ou está no ar agora, ou falta relatório.
  if (v.status === 'sem-medicao' && !v.texto) {
    v.texto = fecha([
      meio === 'impressos' ? `Nenhuma fonte do dashboard traz tiragem ou comprovante de veiculação de ${textoCampanhas(camps)}` : `Nenhum relatório de entrega nas fontes do dashboard para ${textoCampanhas(camps)}`,
      fdaTxt,
    ])
    v.motivos = [meio === 'impressos' ? 'sem comprovação de veiculação' : 'nenhum relatório de entrega']
  }
  if (v.status === 'sem-medicao' && v.emVeiculacao >= investimentoV - 1) {
    v.status = 'em-veiculacao'
    const fim = maxData(ls.map((l) => l.fim))
    v.motivos = ['em veiculação']
    v.texto = fecha([`Em veiculação em ${textoCampanhas(camps)}${fim ? ` até ${fim.split('-').reverse().join('/')}` : ''}; entra na avaliação quando os relatórios fecharem`])
  }
  const foraFda = investimentoV - v.emVeiculacao
  if (v.fonte !== 'Plataforma') v.cobertura = foraFda > 0 ? Math.min(v.investimentoMedido / foraFda, 1) : 0
  // Parte relevante da PI sem medição (fora o que está no ar): fica explícito no texto.
  const naoMedido = foraFda - v.investimentoMedido
  if (v.fonte && v.fonte !== 'Plataforma' && AVALIADO.has(v.status) && naoMedido > Math.max(20_000, 0.2 * investimentoV)) {
    v.texto += ` ${frase(`${brl(naoMedido)} da PI fora do Fim de Ano não ${meio === 'internet' ? 'tem relatório de entrega' : 'aparece nos planos com entrega'}`)}`
  }
  if (!AVALIADO.has(v.status)) {
    v.kpis = []
    if (v.status !== 'pendente') v.fonte = null
  }
  // Recomendar continuar pede entrega medida sobre a maior parte da PI; com menos
  // de um quarto medido, o que falta é relatório. (Plataformas já têm a regra delas.)
  if (AVALIADO.has(v.status) && v.fonte !== 'Plataforma' && foraFda > 0) {
    if (v.cobertura < 0.25) {
      v.status = 'sem-medicao'
      v.motivos = [`só ${pct(v.cobertura)} da PI com entrega medida`]
      // a cobertura baixa vai para o "Ou seja" ("só X% do valor tem entrega comprovada")
    } else if (v.status === 'destaque' && v.cobertura < 0.5) {
      v.status = 'regular'
      v.motivos = [...v.motivos, `só ${pct(v.cobertura)} da PI com entrega medida`]
    }
  }
  if (PORTAIS_JUNTOS[k] && meio === 'internet' && v.fonte === 'AdServer') v.nome = juntarTxt(PORTAIS_JUNTOS[k].map((x) => nomeDe(x, x)))
  // Sem outro gráfico: a PI por campanha; com uma campanha só e sem medição, PI × o que tem entrega medida.
  if (!v.grafico && camps.length >= 2) {
    v.grafico = {
      titulo: 'PI por campanha', tipo: 'barras', unidade: 'brl',
      linhas: camps.slice(0, 5).map((c) => ({ rotulo: c.nome, valor: c.investimento, tom: c.emVeiculacao ? 'fraco' : 'neutro', detalhe: c.emVeiculacao ? 'em veiculação' : undefined })),
    }
  } else if (!v.grafico && v.status === 'sem-medicao') {
    v.grafico = {
      titulo: 'PI × entrega medida', tipo: 'barras', unidade: 'brl',
      linhas: [{ rotulo: 'PI', detalhe: camps[0]?.nome, valor: investimentoV, tom: 'fraco' }, { rotulo: 'Com entrega medida', valor: v.investimentoMedido, tom: 'ruim' }],
    }
  }
  for (const l of v.grafico?.linhas ?? []) {
    if (!l.proprio) continue
    if (!l.rotulo) l.rotulo = v.nome
    l.tom = TOM_STATUS[v.status] ?? 'neutro'
  }
  const negPrincipal = v.sinais.find((x) => x.lado === 'neg')
  v.recomendacao = RECOMENDACAO[v.status]
  v.ouSeja = v.ouSeja ?? ouSejaDe(v)
  v.ponto = v.status === 'atencao' ? (negPrincipal ? pontoSimples(negPrincipal) : (v.motivos[0] ?? null)) : null
  // Cartão próprio no deck: veículos grandes, fora o que ainda está no ar. Rádio é lido no meio.
  v.noDeck = investimentoV >= 140_000 && v.status !== 'em-veiculacao'
  return v
}

// ─── Plano do Fim de Ano no veículo ─────────────────────────────────────────
// Nos veículos com ponto de atenção ou sem métricas, o cartão e a tabela do meio
// mostram o que o plano ainda vai veicular depois da data dos dados.
const MASCULINO = new Set(['cliques', 'anúncios'])
const SINGULAR = { 'diárias': 'diária', 'impressões': 'impressão', 'inserções': 'inserção', cliques: 'clique', 'viagens com anúncio': 'viagem com anúncio', faces: 'face', 'ações especiais': 'ação especial', 'anúncios': 'anúncio' }
const MES_NOME = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const diaMes = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`
const qtdLonga = (n, u) => (n >= 1_000_000 ? `${dec(n / 1_000_000)} milhões de ${u}` : `${fmtInt(n)} ${n === 1 ? SINGULAR[u] ?? u : u}`)

function resumoPrevisto(meio, k) {
  const itens = previstoItens(meio, k, dataMenos(dadosAte, 1))
  if (!itens.length) return null
  const unidade = (i) => (i.unidade === 'viagens' ? 'viagens com anúncio' : meio === 'impressos' && i.unidade === 'inserções' ? 'anúncios' : i.unidade)
  return {
    inicio: minData(itens.map((i) => i.periodo.inicio)),
    fim: maxData(itens.map((i) => i.periodo.fim)),
    valor: soma(itens, (i) => i.valor),
    agencias: [...new Set(itens.map((i) => i.agencia))].sort(),
    porUnidade: [...agrupar(itens, unidade)].map(([u, xs]) => ({
      unidade: u,
      total: soma(xs, (i) => i.quantidade),
      bonificadas: soma(xs.filter((i) => i.bonificado), (i) => i.quantidade),
      meses: new Set(xs.map((i) => i.periodo.inicio.slice(0, 7))).size,
    })).sort((a, b) => b.total - a.total),
  }
}
/** "até 31/12" se já está no ar, "em dezembro" se é o mês inteiro, senão "de 17/12 a 19/01". */
function periodoPrevisto(p) {
  if (p.inicio <= dadosAte) return `até ${diaMes(p.fim)}`
  const [a, m] = p.inicio.split('-').map(Number)
  const inteiro = p.inicio.endsWith('-01') && p.fim === `${a}-${String(m).padStart(2, '0')}-${new Date(Date.UTC(a, m, 0)).getUTCDate()}`
  return inteiro ? `em ${MES_NOME[m - 1]}` : `de ${diaMes(p.inicio)} a ${diaMes(p.fim)}`
}
function qtdPrevista(u) {
  const fem = !MASCULINO.has(u.unidade)
  if (u.unidade === 'faces' && u.meses > 1) {
    const n = Math.round(u.total / u.meses)
    return `${fmtInt(n)} ${n === 1 ? 'face' : 'faces'} por mês`
  }
  const base = qtdLonga(u.total, u.unidade)
  if (!u.bonificadas) return base
  if (u.bonificadas >= u.total) return `${base} ${fem ? 'bonificada' : 'bonificado'}${u.total === 1 ? '' : 's'}`
  return `${base}, ${fmtInt(u.bonificadas)} ${fem ? 'delas bonificadas' : 'deles bonificados'}`
}
/** Texto do cartão, aviso curto da tabela e o que foi coberto. */
function textoPrevisto(prev, v) {
  const periodo = periodoPrevisto(prev)
  const cobre = (v.compensacoes ?? []).map((c) => `Cobre ${MASCULINO.has(c.unidade) ? 'os' : 'as'} ${fmtInt(c.faltam)} ${c.unidade} que faltaram.`)
  const noAr = v.emVeiculacaoPlano > 0
    ? v.campanhaPeloPlano ? `É a campanha ${v.campanhaPeloPlano}, que ainda está no ar.` : 'Esse valor ainda está no ar e sai da conta do que falta medir.'
    : ''
  return {
    texto: [`${maiuscula(periodo)}: ${juntarTxt(prev.porUnidade.slice(0, 2).map(qtdPrevista))}${prev.valor > 0 ? ` (${brl(prev.valor)})` : ''}.`, ...cobre, noAr].filter(Boolean).join(' '),
    curto: `${cobre.length ? 'entrega que faltou prevista' : 'veiculação prevista'} ${periodo}`,
    fim: prev.fim,
    valor: prev.valor,
    cobre: (v.compensacoes ?? []).map(({ unidade, faltam, previsto }) => ({ unidade, faltam, previsto })),
  }
}
const MOSTRA_PREVISTO = new Set(['atencao', 'sem-medicao', 'pendente'])
function veiculoComPlano(meio, k, ls) {
  const v = veiculoDaBase(meio, k, ls)
  const prev = resumoPrevisto(meio, k)
  if (!prev || !(MOSTRA_PREVISTO.has(v.status) || v.compensacoes?.length)) return v
  // sem métricas: o que o plano prevê e ainda não é PI do Fim de Ano conta como em veiculação
  const extra = v.status === 'sem-medicao' || v.compensacoes?.length ? prev.valor - v.emVeiculacao : 0
  const v2 = veiculoDaBase(meio, k, ls, { semFda: true, extraEmVeiculacao: extra > 1 ? extra : 0 })
  v2.previsto = textoPrevisto(prev, v2)
  return v2
}

const veiculos = MEIOS_DECK.filter((m) => m.id !== 'radio').flatMap((m) =>
  [...agrupar(linhasBase.filter((l) => l.meio === m.id), (l) => l.chave)]
    .filter(([, ls]) => soma(ls, (l) => l.desembolso) > 0)
    .map(([k, ls]) => veiculoComPlano(m.id, k, ls))
    .sort((a, b) => b.investimento - a.investimento),
)

// ─── Jornal: entrega comprovada pelos veículos ──────────────────────────────
// Nenhuma fonte do dashboard traz tiragem ou comprovante de jornal, mas o núcleo
// recebeu os comprovantes de veiculação dos grupos e conferiu tudo (23/12/2026).
// Vale para o que já saiu; o que ainda está no ar segue em veiculação. Sem tiragem
// não há custo a comparar, então o selo diz só que a entrega está comprovada.
const JORNAL_COMPROVADO = true
if (JORNAL_COMPROVADO) {
  for (const v of veiculos) {
    const saiu = v.campanhas.filter((c) => !c.emVeiculacao)
    if (v.meio !== 'impressos' || v.status !== 'sem-medicao' || !saiu.length) continue
    const noAr = v.campanhas.filter((c) => c.emVeiculacao)
    v.status = 'comprovado'
    v.fonte = 'Comprovante'
    v.investimentoMedido = v.investimento - v.emVeiculacao
    v.cobertura = 1
    v.kpis = []
    v.motivos = ['veiculação comprovada pelo veículo']
    v.texto = [
      frase(`Os comprovantes de veiculação de ${textoCampanhas(saiu)} foram conferidos, sem pendências`),
      // com o previsto do Fim de Ano no cartão, o texto não repete o que está no ar
      noAr.length && !v.previsto ? frase(`${brl(v.emVeiculacao)} ainda em veiculação (${textoCampanhas(noAr)})`) : '',
    ].filter(Boolean).join(' ')
    v.ouSeja = '*Ou seja,* o banco recebeu o que comprou neste jornal.'
    v.recomendacao = 'entrega-comprovada'
    v.ponto = null
  }
}

// ─── Relatório de entrega dos veículos: o que fica fora da avaliação ─────────
// Multimeio (TV, rádio e portal num projeto só): a entrega está comprovada, mas não
// dá para separar o custo de cada meio. Número de uma campanha só: entra no texto.
const ONDE = { portal: 'no portal', TV: 'na TV', 'rádio': 'no rádio' }
for (const v of veiculos) {
  const r = relatorioDe(v.meio, v.chave)
  if (!r || !comNumeros(r)) continue
  if (r.entregas?.length && v.status === 'sem-medicao') {
    const tudo = r.entregas.every((e) => e.realizado >= e.previsto)
    v.status = 'comprovado'
    v.fonte = 'Relatório do veículo'
    v.investimentoMedido = v.investimento - v.emVeiculacao
    v.cobertura = 1
    v.kpis = r.entregas.map((e) => e.impressoes
      ? { rotulo: `Impressões ${ONDE[e.onde] ?? e.onde}`, valor: e.impressoes, tipo: 'qtd' }
      : { rotulo: `${maiuscula(e.unidade)} ${ONDE[e.onde] ?? e.onde}`, valor: e.realizado, tipo: 'qtd' })
    v.motivos = ['entrega informada pelo veículo']
    const partes = r.entregas.map((e) => `${plural(e.realizado, e.unidade.replace(/ões$/, 'ão').replace(/s$/, ''), e.unidade)} ${ONDE[e.onde] ?? e.onde}${e.impressoes ? ` (${fmtInt(e.impressoes)} impressões)` : ''}`)
    v.texto = frase(`O veículo informa ${juntarTxt(partes)} no projeto ${textoCampanhas(v.campanhas)}${tudo ? ', todo o contratado' : ''}`)
    v.ouSeja = tudo ? '*Ou seja,* o banco recebeu o que comprou neste veículo.' : null
    v.recomendacao = 'entrega-comprovada'
    v.ponto = null
    v.grafico = null
  } else if (r.campanha && r.realizado != null) {
    const qtd = r.realizado >= r.previsto ? `${fmtInt(r.realizado)} ${r.unidade}, todo o contratado` : `${fmtInt(r.realizado)} de ${fmtInt(r.previsto)} ${r.unidade} contratadas`
    v.texto = `${v.texto} ${frase(`No ${r.campanha}, o veículo informa ${qtd}`)}`
    v.comRelatorio = true
  }
}

// ─── Meios ──────────────────────────────────────────────────────────────────
const contar = (vs, s) => vs.filter((v) => v.status === s).length
// ", e o relatório do veículo em Mídia Minds e IDEAL" (o número de uma campanha só não é medição do veículo)
const relatorioMeio = (vs, ligacao = ', e o') => {
  const ns = vs.filter((v) => (v.fonte === 'Relatório do veículo' || v.comRelatorio) && !relatorioDe(v.meio, v.chave)?.campanha).map((v) => v.nome)
  return ns.length ? `${ligacao} relatório do veículo em ${juntarTxt(ns)}` : ''
}
const impressoesAdServer = soma(adLinhas, (l) => l.impressoes || 0) + soma([...(gqlE2Nacional ?? []), ...(gqlE2Regional ?? []), ...(gqlCirio ?? [])], (l) => l.impressoes || 0)
const cliquesAdServer = soma(adLinhas, (l) => l.cliques || 0) + soma([...(gqlE2Nacional ?? []), ...(gqlE2Regional ?? []), ...(gqlCirio ?? [])], (l) => l.cliques || 0)
const impressoesPlataformas = soma(redes, (r) => r.k2026.impressoes) + googleBusca.impressoes
const cliquesPlataformas = soma(redes, (r) => r.k2026.cliques) + googleBusca.cliques
const leadsTotal = soma(conversaoCampanhas, (c) => c.leads)

const meios = MEIOS_DECK.map(({ id, rotulo }) => {
  const ls = linhasBase.filter((l) => l.meio === id)
  const inv = soma(ls, (l) => l.desembolso)
  const vs = veiculos.filter((v) => v.meio === id)
  const principais = id === 'radio'
    ? [...agrupar(ls, (l) => l.chave)].map(([k, xs]) => ({ id: `radio:${k}`, nome: nomeVeiculo(k, xs[0].grupo !== '(SEM GRUPO CADASTRADO)' ? xs[0].grupo : xs[0].veiculo), investimento: soma(xs, (l) => l.desembolso), status: null, ponto: null, previsto: null })).sort((a, b) => b.investimento - a.investimento)
    : vs.map((v) => ({ id: v.id, nome: v.nome, investimento: v.investimento, status: v.status, ponto: v.ponto, previsto: v.previsto?.curto ?? null }))
  const medido = id === 'radio' ? Math.min(radio.investimento, inv) : soma(vs, (v) => v.investimentoMedido)
  const emVeic = soma(ls.filter((l) => campanhaBase.get(l.campanha)?.emVeiculacao), (l) => l.desembolso) + soma(vs, (v) => v.emVeiculacaoPlano ?? 0)
  const nCamp = new Set(ls.map((l) => l.campanha)).size
  let entrega = []
  let texto = ''
  const coberturaTxt = (m) => `${pct(div(m, inv - emVeic) ?? 0)} do investimento fora do Fim de Ano tem entrega medida`
  if (id === 'internet') {
    entrega = [
      { rotulo: 'Impressões', valor: impressoesAdServer + impressoesPlataformas, tipo: 'qtd' },
      { rotulo: 'Cliques', valor: cliquesAdServer + cliquesPlataformas, tipo: 'qtd' },
      { rotulo: 'Sessões de mídia paga', valor: trafego.sessoesPagas, tipo: 'qtd' },
      { rotulo: 'Leads', valor: leadsTotal, tipo: 'qtd' },
    ]
    texto = `${coberturaTxt(medido)}: AdServer nos portais e na programática, as próprias plataformas nas redes e no Google${relatorioMeio(vs)}. ${frase(`${contar(vs, 'destaque')} veículos em destaque, ${contar(vs, 'atencao')} com ponto de atenção e ${contar(vs, 'sem-medicao') + contar(vs, 'pendente')} sem relatório de entrega`)}`
  } else if (id === 'exterior') {
    entrega = [
      { rotulo: 'Impactos', valor: dooh.impactos, tipo: 'qtd' },
      { rotulo: 'Inserções', valor: dooh.insercoes, tipo: 'qtd' },
      { rotulo: 'Fornecedores', valor: vs.length, tipo: 'qtd' },
    ]
    texto = `${coberturaTxt(medido)}, pelos planos de mídia das campanhas (impactos e inserções contratados)${relatorioMeio(vs, ' e pelo')}. O custo é comparado entre fornecedores com a mesma unidade de compra: ${contar(vs, 'destaque')} em destaque e ${contar(vs, 'atencao')} acima do dobro da mediana.`
  } else if (id === 'tv') {
    entrega = [
      { rotulo: 'Inserções', valor: tv.insercoes, tipo: 'qtd' },
      { rotulo: 'Custo médio por inserção', valor: tv.insercoes ? tv.investimento / tv.insercoes : null, tipo: 'brl' },
      { rotulo: 'Grupos e canais', valor: vs.length, tipo: 'qtd' },
    ]
    texto = `${coberturaTxt(medido)}, pelos planos das campanhas${relatorioMeio(vs, ' e pelo')}. As fontes trazem inserções e valores, mas não audiência (GRP/TRP): dá para avaliar a execução, não o alcance.`
  } else if (id === 'radio') {
    entrega = [
      { rotulo: 'Inserções', valor: radio.insercoes, tipo: 'qtd' },
      { rotulo: 'Emissoras no plano', valor: radio.emissoras, tipo: 'qtd' },
      { rotulo: 'Custo mediano por inserção', valor: radio.medianaInsercao, tipo: 'brl' },
    ]
    const acima = [...new Set(radio.acimaDaFaixa.map((l) => acentuar(l.veiculo)))]
    texto = `${plural(new Set(ls.map((l) => l.chave)).size, 'emissora ou grupo', 'emissoras e grupos')} com PI em ${ANO}; o plano do Custeio traz ${plural(radio.emissoras, 'emissora', 'emissoras')} e ${plural(radio.insercoes, 'inserção', 'inserções')}. ${acima.length ? frase(`${listaCurta(acima, 3)} ${acima.length === 1 ? 'custa' : 'custam'} mais que o dobro da mediana por inserção`) : 'Nenhuma emissora acima do dobro da mediana por inserção.'}`
  } else if (id === 'impressos') {
    entrega = [{ rotulo: 'Grupos', valor: vs.length, tipo: 'qtd' }, { rotulo: 'Campanhas', valor: nCamp, tipo: 'qtd' }]
    texto = JORNAL_COMPROVADO
      ? 'Os veículos enviaram os comprovantes de veiculação das campanhas encerradas, e tudo saiu como contratado.'
      : 'Nenhuma fonte do dashboard traz tiragem, circulação ou comprovante de veiculação dos jornais: é preciso pedir aos veículos antes de renovar.'
  }
  return {
    id, rotulo,
    investimento: inv,
    participacao: div(inv, investidoBase) ?? 0,
    veiculos: id === 'radio' ? principais.length : vs.length,
    campanhas: nCamp,
    medido,
    cobertura: div(medido, inv - emVeic) ?? 0,
    emVeiculacao: emVeic,
    entrega,
    contagem: { destaque: contar(vs, 'destaque'), regular: contar(vs, 'regular'), atencao: contar(vs, 'atencao'), semMedicao: contar(vs, 'sem-medicao'), pendente: contar(vs, 'pendente'), emVeiculacao: contar(vs, 'em-veiculacao') },
    principais: principais.slice(0, 10),
    outros: Math.max(principais.length - 10, 0),
    // sobrando um veículo só, a nota do slide diz qual é
    outroUnico: principais.length === 11 ? { nome: principais[10].nome, investimento: principais[10].investimento } : null,
    grafico: {
      titulo: 'Investimento por campanha', tipo: 'barras', unidade: 'brl',
      linhas: [...agrupar(ls, (l) => l.campanha)]
        .map(([c, xs]) => ({ rotulo: campanhaBase.get(c)?.nome ?? c, valor: soma(xs, (l) => l.desembolso), tom: campanhaBase.get(c)?.emVeiculacao ? 'fraco' : 'neutro', detalhe: campanhaBase.get(c)?.emVeiculacao ? 'em veiculação' : undefined }))
        .filter((l) => l.valor > 0)
        .sort((a, b) => b.valor - a.valor)
        .slice(0, 6),
    },
    texto,
  }
}).filter((m) => m.investimento > 0)

// ─── Resultados gerais, positivos e alertas (formato do deck de 2025) ──────
const resultados = [
  { id: 'impressoes', rotulo: 'impressões on-line', valor: impressoesAdServer + impressoesPlataformas, nota: 'AdServer e plataformas' },
  { id: 'cliques', rotulo: 'cliques', valor: cliquesAdServer + cliquesPlataformas, nota: 'AdServer e plataformas' },
  { id: 'leads', rotulo: 'leads', valor: leadsTotal, nota: 'Capital de Giro, Etapa 2 e Custeio' },
  // impactos informados pelo veículo (relatório de entrega) entram na soma: a nota diz de quem
  (() => {
    const rel = [...new Set(dooh.linhas.filter((l) => l.relatorio && l.unidade === 'impactos').map((l) => l.veiculo))]
    return { id: 'impactos', rotulo: 'impactos em mídia exterior', valor: dooh.impactos, nota: rel.length ? `contratados nos planos e, em ${juntarTxt(rel)}, informados pelo veículo` : 'contratados nos planos' }
  })(),
  { id: 'insercoes', rotulo: 'inserções em TV e rádio', valor: tv.insercoes + radio.insercoes, nota: 'planos das campanhas' },
]

const nomesDe = (vs, n = 4) => listaCurta(vs.map((v) => v.nome), n)
const positivos = []
const alertas = []
{
  const meta = veiculos.find((v) => v.chave === 'META')
  if (meta?.status === 'destaque') {
    const plat = plataformaDoVeiculo('META')
    const cpls = conversaoPlataformas.filter((p) => p.cpl != null).sort((a, b) => a.cpl - b.cpl)
    const menor = cpls[0]?.plataforma === 'Meta'
    positivos.push({
      id: 'positivo.meta',
      titulo: `Meta mais eficiente que em ${Number(ANO) - 1}`,
      texto: plat.leads >= 50 ? frase(`${fmtInt(plat.leads)} leads a ${brl(plat.cpl)} cada${menor ? ', o menor custo por lead entre as plataformas' : ''}`) : frase(leituraRedes(plat.redes)),
      ouSeja: meta.ouSeja,
      valor: meta.investimento,
      grafico: graficoVariacao(plat.redes),
    })
  }
  const conv = conversaoCampanhas.filter((c) => c.leads > 0).sort((a, b) => a.cpl - b.cpl)
  if (conv.length) {
    positivos.push({
      id: 'positivo.leads',
      titulo: `${fmtInt(leadsTotal)} leads nas campanhas de performance`,
      texto: `O Google (busca e Performance Max) trouxe ${fmtInt(soma(conversaoPlataformas.filter((p) => p.plataforma.startsWith('Google')), (p) => p.leads))} leads; a Meta, ${fmtInt(soma(conversaoPlataformas.filter((p) => p.plataforma === 'Meta'), (p) => p.leads))}.`,
      ouSeja: `*Ou seja,* as campanhas geraram ${fmtInt(leadsTotal)} contatos de pessoas interessadas; no ${conv[0].campanha}, cada contato custou ${brl(conv[0].cpl)}.`,
      valor: null,
      grafico: {
        titulo: 'Leads por campanha', tipo: 'barras', unidade: 'qtd',
        linhas: [...conv].sort((a, b) => b.leads - a.leads).map((c) => ({ rotulo: c.campanha, detalhe: `CPL ${brl(c.cpl)}`, valor: c.leads, tom: 'bom' })),
      },
    })
  }
  const digitaisDestaque = veiculos.filter((v) => v.fonte === 'AdServer' && v.status === 'destaque').sort((a, b) => b.investimento - a.investimento)
  if (digitaisDestaque.length) {
    positivos.push({
      id: 'positivo.portais',
      titulo: `${digitaisDestaque.length} portais e veículos digitais em destaque`,
      texto: `${nomesDe(digitaisDestaque, 5)}: custo abaixo da mediana do grupo e viewability, CTR ou conclusão acima do benchmark de ${Number(ANO) - 1}.`,
      ouSeja: (() => {
        const tem = (kpi, lado) => digitaisDestaque.filter((v) => v.sinais.some((x) => x.kpi === kpi && x.lado === lado)).length
        const resposta = [tem('va', 'pos') && 'mais vistos', tem('ctr', 'pos') && 'mais clicados', tem('vtr', 'pos') && 'mais assistidos até o fim'].filter(Boolean)
        const ganho = juntarTxt([tem('cpm', 'pos') && 'pagamos menos que em veículos parecidos', resposta.length && `os anúncios foram ${juntarTxt(resposta).replace(/ e ([^e]*)$/, ' ou $1')} que a média de ${Number(ANO) - 1}`].filter(Boolean))
        const nCtr = tem('ctr', 'neg')
        return `*Ou seja,* ${ganho}${nCtr ? `, mas em ${nCtr} deles menos gente clicou que a média` : ''}.`
      })(),
      valor: soma(digitaisDestaque, (v) => v.investimento),
      grafico: (() => {
        const comCpm = digitaisDestaque.map((v) => ({ v, x: v.sinais.find((y) => y.kpi === 'cpm' && y.lado === 'pos' && y.referencia) })).filter((o) => o.x)
        const semCpm = digitaisDestaque.filter((v) => !comCpm.some((o) => o.v === v))
        if (comCpm.length < 2) return null
        return {
          titulo: 'Veículos com maior aproveitamento da verba', tipo: 'barras', unidade: 'pct',
          linhas: comCpm.map(({ v, x }) => ({ rotulo: v.nome, detalhe: brl(x.valor), valor: 1 - x.valor / x.referencia, texto: `${pct(1 - x.valor / x.referencia)} mais barato`, tom: 'bom' }))
            .sort((a, b) => b.valor - a.valor),
          // na língua do cliente: o valor é o preço por mil exibições; o % é a distância do preço típico do grupo
          nota: [
            'Preço por mil exibições, comparado ao preço típico dos veículos do mesmo grupo.',
            semCpm.length
              ? `${juntarTxt(semCpm.map((v) => v.nome))} também ${semCpm.length > 1 ? 'se destacaram' : 'se destacou'}: anúncio ${juntarTxt([...new Set(semCpm.flatMap((v) => v.sinais.filter((y) => y.lado === 'pos').map((y) => ({ va: 'mais visto', ctr: 'mais clicado', vtr: 'mais assistido até o fim' })[y.kpi]).filter(Boolean)))])} que a média de ${Number(ANO) - 1}.`
              : null,
          ].filter(Boolean).join(' '),
        }
      })(),
    })
  }
  const extDestaque = veiculos.filter((v) => v.meio === 'exterior' && v.status === 'destaque').sort((a, b) => b.investimento - a.investimento)
  if (extDestaque.length) {
    positivos.push({
      id: 'positivo.exterior',
      titulo: 'Mídia exterior com custo abaixo da média',
      texto: `${nomesDe(extDestaque)} ${extDestaque.length === 1 ? 'custou' : 'custaram'} até metade da mediana dos fornecedores com a mesma unidade de compra. ${frase(`${extDestaque[0].nome}: ${extDestaque[0].motivos[0]}`)}`,
      valor: soma(extDestaque, (v) => v.investimento),
    })
  }

  // Alertas: só os veículos com entrega abaixo ou custo acima do esperado.
  // (Sem relatório, off-line sem audiência e AdServer fora do ar saíram a pedido.)
  const atencao = veiculos.filter((v) => v.status === 'atencao').sort((a, b) => b.investimento - a.investimento)
  // entrega que faltou e que o plano do Fim de Ano prevê: saiu dos pontos de atenção
  const cobertos = veiculos.filter((v) => v.compensacoes?.length).sort((a, b) => b.investimento - a.investimento)
  if (atencao.length) {
    const QUALIDADE = { va: 'viewability', ctr: 'CTR', vtr: 'conclusão' }
    const kpi = (v) => (v.sinais ?? []).find((x) => x.lado === 'neg')?.kpi
    const grupo = (v) => (['cpm', 'custo', 'cpc'].includes(kpi(v)) ? 'custo' : QUALIDADE[kpi(v)] ? 'qualidade' : kpi(v) === 'sessoes' ? 'visitas' : 'entrega')
    const por = [...agrupar(atencao, grupo)].sort((a, b) => b[1].length - a[1].length)
    const tem = (g) => por.some(([x]) => x === g)
    const problemas = [tem('entrega') && 'entrega abaixo', tem('custo') && 'custo acima', (tem('qualidade') || tem('visitas')) && 'resultado abaixo'].filter(Boolean)
    alertas.push({
      id: 'alerta.atencao',
      titulo: `${atencao.length} veículos com ${problemas.join(' ou ')} do esperado`,
      // O gráfico já lista cada veículo e o seu ponto; o texto resume por tipo de problema.
      ...(() => {
        const QUALIDADE_SIMPLES = { va: 'o anúncio foi menos visto que a média', ctr: 'o anúncio foi menos clicado que a média', vtr: 'o anúncio foi menos assistido até o fim que a média' }
        const kpisQualidade = [...new Set((por.find(([g]) => g === 'qualidade')?.[1] ?? []).map(kpi))]
        const FRASE = {
          custo: 'custo acima da mediana do grupo', qualidade: `${juntarTxt(kpisQualidade.map((k) => QUALIDADE[k])).replace(/ e ([^e]*)$/, ' ou $1')} abaixo do benchmark`,
          entrega: 'entrega abaixo do contratado', visitas: 'cliques que não viraram visitas ao site',
        }
        const SIMPLES_GRUPO = {
          custo: 'pagamos mais caro que em veículos parecidos',
          qualidade: kpisQualidade.length === 1 ? QUALIDADE_SIMPLES[kpisQualidade[0]] : 'o anúncio foi menos visto ou clicado que a média',
          entrega: 'recebemos menos do que foi comprado',
          visitas: 'os cliques quase não viraram visitas ao site',
        }
        return {
          texto: [
            frase(`Pelo principal ponto de cada um: ${juntarTxt(por.map(([g, xs]) => `${xs.length} por ${FRASE[g]}`))}`),
            cobertos.length && frase(`Em ${juntarTxt(cobertos.map((v) => v.nome))}, a entrega abaixo do contratado não conta: o que faltou está previsto no plano do Fim de Ano`),
          ].filter(Boolean).join(' '),
          ouSeja: `*Ou seja,* ${juntarTxt(por.map(([g, xs]) => `em ${xs.length} ${SIMPLES_GRUPO[g]}`))}.`,
        }
      })(),
      valor: soma(atencao, (v) => v.investimento),
      grafico: (() => {
        const max = 9
        const linhas = atencao.slice(0, atencao.length > max + 1 ? max : max + 1).map((v) => ({ rotulo: v.nome, detalhe: curtoDe(v), valor: v.investimento, tom: 'ruim' }))
        const resto = atencao.slice(linhas.length)
        if (resto.length) linhas.push({ rotulo: `Outros ${resto.length}`, detalhe: listaCurta(resto.map((v) => v.nome), 3), valor: soma(resto, (v) => v.investimento), tom: 'fraco' })
        return { titulo: 'PI de cada veículo e o principal ponto de atenção', tipo: 'barras', unidade: 'brl', linhas }
      })(),
    })
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// Saída
// ═══════════════════════════════════════════════════════════════════════════
const snapshot = {
  geradoEm: new Date().toISOString(),
  ano: Number(ANO),
  dadosAte,
  fontes: registro.map(({ nome, estado, detalhe }) => ({ nome, estado, detalhe })),
  avisos,
  lacunas,
  financeiro,
  resultados,
  positivos,
  alertas,
  meios,
  veiculos,
  investimento: { ...investimento, linhas: investimento.linhas, distribuicao, avaliado },
  benchmark: bench.grupos,
  portais: { nacional: portaisNacionais, regional: portaisRegionais, outros: portaisOutros },
  programatica,
  redes: {
    plataformas: redes,
    semInvestimento2026: semInvest2026,
    campanhas2026: [...redesBrutas.porCampanha2026].map(([k, a]) => ({ campanha: k.split('|')[0], plataforma: k.split('|')[1], ...kpis(a) })).filter((c) => c.investimento >= 1000).sort((a, b) => b.investimento - a.investimento), kpiPorTipo: Object.fromEntries(Object.entries(KPI_TIPO).map(([k, v]) => [k, v.map((x) => x[2])])) },
  conversao: { campanhas: conversaoCampanhas, plataformas: conversaoPlataformas, rd: { capitalDeGiro: rdCgConv, custeio: rdCuConv } },
  offline: { tv, radio, dooh },
  trafego,
  campanhas,
  sintese: {
    destaques: destaques.sort((a, b) => (b.investimento ?? 0) - (a.investimento ?? 0)),
    atencao: atencoes.sort((a, b) => (b.investimento ?? 0) - (a.investimento ?? 0)),
  },
}

fs.mkdirSync(path.dirname(SAIDA), { recursive: true })
fs.writeFileSync(SAIDA, JSON.stringify(snapshot, arredondar, 1))
console.log(`\nSnapshot gravado em ${path.relative(process.cwd(), SAIDA)} (dados até ${dadosAte})`)
conferencia()

// ─── auxiliares ─────────────────────────────────────────────────────────────
function arredondar(_k, v) {
  if (typeof v === 'number' && !Number.isInteger(v)) return Math.round(v * 1e6) / 1e6
  if (v instanceof Set) return [...v]
  if (v instanceof Map) return Object.fromEntries(v)
  return v
}
function dec(v, casas = 1) { return v.toFixed(casas).replace('.', ',') }
function pct(v, casas = 0) { return v == null ? '—' : `${(v * 100).toFixed(casas).replace('.', ',')}%` }
function brl(v) { return v == null ? '—' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: v < 100 ? 2 : 0 }) }
function fmtInt(v) { return Math.round(v).toLocaleString('pt-BR') }

/** Contratos fixos do dashboard (src/data/adserverContratos.ts), lidos sem copiar. */
function lerContratosDashboard() {
  const arq = path.resolve(AQUI, '../../dashboard/src/data/adserverContratos.ts')
  const src = fs.readFileSync(arq, 'utf8')
  const out = []
  for (const bloco of ['CONTRATOS_CUSTEIO_AGRICOLA', 'CONTRATOS_CAPITAL_DE_GIRO']) {
    const corpo = new RegExp(`${bloco}[^=]*=\\s*\\[([\\s\\S]*?)\\n\\]`).exec(src)?.[1] ?? ''
    for (const m of corpo.matchAll(/publisher:\s*"([^"]+)",\s*tipo:\s*"(\w+)",\s*quantidade:\s*([\d_]+|null)/g)) {
      out.push({ publisher: m[1], tipo: m[2], quantidade: m[3] === 'null' ? null : Number(m[3].replace(/_/g, '')), campanha: bloco })
    }
  }
  if (out.length < 40) throw new Error(`Esperava ~66 contratos em ${arq}, li ${out.length}.`)
  return out
}

function conferencia() {
  const L = (rot, v) => console.log(`  ${rot.padEnd(52)} ${v}`)
  console.log('\nConferência')
  L('Investimento aprovado (AÇÕES MÍDIA, 94%)', brl(investimento.total))
  L('Executado', brl(investimento.executado))
  L('Custeio off-line (esperado R$ 1.333.727,56 / 3.682)', `${brl(offPorCampanha('Custeio Agrícola'))} / ${fmtInt(soma(offAgg.filter((l) => l.campanha === 'Custeio Agrícola'), (l) => l.quantidade))}`)
  L('Etapa 2 plano (esperado 797.391,27 + 287.597,51)', `${brl(soma(e2Plano, (l) => l.investimento))} + ${brl(soma(e2Plano, (l) => l.execucao))}`)
  L('GA4 sessões 2026 (esperado ~1.076.808)', fmtInt(trafego.sessoes))
  L('Sessões de mídia paga', `${fmtInt(trafego.sessoesPagas)} (${pct(trafego.participacaoPaga)})`)
  L('Portais nacionais', `${portaisNacionais.kpis.veiculos} veículos · ${brl(portaisNacionais.kpis.investimento)} · ${fmtInt(portaisNacionais.kpis.impressoes)} imp.`)
  L('Portais regionais', `${portaisRegionais.kpis.veiculos} veículos · ${brl(portaisRegionais.kpis.investimento)} · ${fmtInt(portaisRegionais.kpis.impressoes)} imp.`)
  L('Benchmark 2025 nacional / regional / programática (VA)', `${pct(bench.grupos.nacional.va)} / ${pct(bench.grupos.regional.va)} / ${pct(bench.grupos.programatica.va)}`)
  for (const r of redes) L(`Redes · ${r.plataforma}`, `${brl(r.k2026.investimento)} · ${r.veredito} (índice ${r.indice?.toFixed(2)}; comparável ${pct(r.comparavel)})`)
  for (const c of conversaoCampanhas) L(`Leads · ${c.campanha}`, `${fmtInt(c.leads)} · CPL ${brl(c.cpl)}`)
  L('TV / rádio / DOOH', `${brl(tv.investimento)} / ${brl(radio.investimento)} / ${brl(dooh.investimento)}`)
  L('Destaques / atenção', `${destaques.length} / ${atencoes.length}`)
  L('Avaliado / aprovado', `${brl(avaliado)} / ${brl(investimento.total)}`)
  console.log('\n  Base consolidada')
  L('Investido (PIs 2026 sem saldo 2025; esperado 14.795.612)', brl(financeiro.investido))
  L('Aprovado − investido = saldo (esperado ~198.738)', `${brl(financeiro.aprovado)} − ${brl(financeiro.investido)} = ${brl(financeiro.saldo)}`)
  L('Saldo por ação (soma)', `${brl(soma(financeiro.saldoPorAcao, (s) => s.saldo))} em ${financeiro.saldoPorAcao.length} ações`)
  L('Executado controle + em construção', brl(financeiro.executadoControle + financeiro.emConstrucaoControle))
  L('Projetos / on-line / off-line', `${financeiro.projetos} / ${financeiro.projetosOnline} / ${financeiro.projetosOffline}`)
  L('Em veiculação', `${brl(financeiro.emVeiculacao)} · ${financeiro.campanhasEmVeiculacao.map((c) => c.nome).join(', ')}`)
  L('Saldo 2025 excluído', `${brl(financeiro.saldo2025Total)} · ${financeiro.saldo2025.map((s) => s.campanha).join(', ')}`)
  for (const a of financeiro.porAgencia) L(`  ${a.agencia}`, `aprovado ${brl(a.aprovado)} · investido ${brl(a.investido)} · saldo ${brl(a.saldo)}`)
  for (const m of meios) L(`Meio · ${m.rotulo}`, `${brl(m.investimento)} (${pct(m.participacao)}) · ${m.veiculos} veíc. · medido ${pct(m.cobertura)} · ${JSON.stringify(m.contagem)}`)
  const st = (s) => veiculos.filter((v) => v.status === s).length
  L('Veículos (destaque/regular/atenção/sem/pend/veic.)', `${veiculos.length}: ${st('destaque')}/${st('regular')}/${st('atencao')}/${st('sem-medicao')}/${st('pendente')}/${st('em-veiculacao')} · no deck ${veiculos.filter((v) => v.noDeck).length}`)
  for (const v of veiculos.filter((x) => x.noDeck)) L(`  ${v.meioRotulo} · ${v.nome}`, `${brl(v.investimento)} · ${v.status} · medido ${pct(v.cobertura)} · ${v.fonte ?? '—'}`)
  for (const r of resultados) L(`Resultado · ${r.rotulo}`, fmtInt(r.valor))
  for (const p of positivos) L(`+ ${p.titulo}`, '')
  for (const a of alertas) L(`! ${a.titulo}`, '')
  for (const a of avisos) console.log(`  ! ${a}`)
  for (const l of lacunas) console.log(`  · ${l.tema}: ${l.texto}`)
  const falhas = registro.filter((r) => r.estado === 'erro')
  if (falhas.length) console.log(`\n  ${falhas.length} fonte(s) sem dados: ${falhas.map((f) => f.nome).join('; ')}`)
}
