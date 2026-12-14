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
 */
function avaliarEntrega(p, ref) {
  const neg = []
  const pos = []
  let grave = false
  const pior = (p.contratos ?? []).filter((c) => c.pacing != null).sort((x, y) => x.pacing - y.pacing)[0]
  if (p.impressoes > 0 && p.impressoes < 1000 && !(p.contratos ?? []).some((c) => c.tipo === 'CPC')) {
    neg.push(`praticamente não veiculou (${fmtInt(p.impressoes)} impressões medidas)`)
    grave = true
  } else if (pior && pior.pacing < 0.9) {
    neg.push(textoEntrega(pior))
    grave = true
  }
  if (p.cpm != null && ref.medCpm) {
    const r = p.cpm / ref.medCpm
    if (r > 2) neg.push(`CPM efetivo de ${brl(p.cpm)}, ${dec(r)}× a mediana do grupo (${brl(ref.medCpm)})`)
    if (r > 3) grave = true
    if (r <= 1) pos.push(`CPM efetivo de ${brl(p.cpm)}, ${r > 0.99 ? 'na' : 'abaixo da'} mediana do grupo (${brl(ref.medCpm)})`)
  }
  const mede = p.impressoes >= 50_000
  if (mede && p.va != null && ref.va) {
    if (p.va < 0.6 * ref.va) neg.push(`viewability de ${pct(p.va)} (benchmark ${pct(ref.va)})`)
    else if (p.va >= ref.va) pos.push(`viewability de ${pct(p.va)} (benchmark ${pct(ref.va)})`)
  }
  // Áudio: o clique é só do banner companheiro, não mede a peça
  if (mede && p.ctr != null && ref.ctr && !/udio/.test(p.formato ?? '')) {
    if (p.ctr < 0.5 * ref.ctr) neg.push(`CTR de ${pct(p.ctr, 2)} (benchmark ${pct(ref.ctr, 2)})`)
    else if (p.ctr >= ref.ctr) pos.push(`CTR de ${pct(p.ctr, 2)} (benchmark ${pct(ref.ctr, 2)})`)
  }
  if (p.vtr != null) {
    if (p.vtr >= 0.5) pos.push(`${pct(p.vtr)} das peças ouvidas ou vistas até o fim`)
    else if (ref.vtr && p.vtr < 0.5 * ref.vtr) neg.push(`conclusão de ${pct(p.vtr)} (benchmark ${pct(ref.vtr)})`)
  }
  if (p.cpcContratado && p.custo?.valor) {
    const r = p.custo.valor / p.cpcContratado
    if (r > 1.25) neg.push(`CPC efetivo de ${brl(p.custo.valor)} contra ${brl(p.cpcContratado)} contratado`)
  }
  const status = grave || neg.length >= 2 ? 'atencao' : pos.length >= 2 && !neg.length ? 'destaque' : 'regular'
  return { status, motivos: status === 'atencao' ? neg : status === 'destaque' ? pos : [...pos, ...neg], positivos: pos, negativos: neg }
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
const benchProg = bench.grupos.programatica
const medCpmProg = mediana(programatica.filter((p) => p.custo?.rotulo === 'CPM efetivo').map((p) => p.custo.valor))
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
  for (const l of linhas) {
    const med = l.unidade === 'impactos' ? medImp : l.unidade === 'insercoes' ? medIns : null
    if (!l.total) { l.status = 'sem-valor'; l.motivo = 'sem valor lançado na planilha'; continue }
    if (!l.quantidade) { l.status = 'sem-valor'; l.motivo = 'sem quantidade lançada'; continue }
    if (!med || l.unidade === 'faces' || l.unidade === 'periodos') { l.status = 'regular'; l.motivo = l.unidade === 'periodos' ? 'lançado como período de exibição: sem base de comparação' : 'compra por faces: sem base de comparação'; continue }
    const r = l.custoUnitario / med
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
lacunas.push({ tema: 'Projetos sem medição', texto: 'Patrocínios e projetos multimeio (Carnaval e Rede Amazônica, Norte Bumbás, Diário do Pará jornal, Climate Protection Forum, Fundação Nazaré, Andando pelo Pará) não têm relatório de entrega nas fontes do dashboard.' })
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
  const lido = r.tipos.flatMap((t) => t.leituras.filter((l) => l.kpi === KPI_TIPO[t.tipo]?.[0]?.[0]).map((l) => `${l.rotulo} ${l.sentido === 'melhor' ? 'caiu' : l.sentido === 'pior' ? 'subiu' : 'estável'} ${Math.abs(l.delta * 100).toFixed(0)}% na compra ${t.tipo}`))
  if (r.veredito === 'melhorou') empurrar(destaques, 'Redes sociais', r.plataforma, [`melhorou em relação a 2025: ${juntarTxt(lido)}`], r.k2026.investimento)
  if (r.veredito === 'piorou') empurrar(atencoes, 'Redes sociais', r.plataforma, [`piorou em relação a 2025: ${juntarTxt(lido)}`], r.k2026.investimento)
}
for (const l of dooh.linhas) {
  if (l.status === 'destaque') empurrar(destaques, 'DOOH e OOH', `${l.veiculo} · ${l.meio}`, [l.motivo], l.total)
  if (l.status === 'atencao') empurrar(atencoes, 'DOOH e OOH', `${l.veiculo} · ${l.meio}`, [l.motivo], l.total)
}

// ═══════════════════════════════════════════════════════════════════════════
// Saída
// ═══════════════════════════════════════════════════════════════════════════
const dadosAte = [redesBrutas.dadosAte, ...((ga4 ?? []).slice(1).map((r) => iso(r[0])).filter((d) => d.startsWith(ANO)))].sort().pop()
const snapshot = {
  geradoEm: new Date().toISOString(),
  ano: Number(ANO),
  dadosAte,
  fontes: registro.map(({ nome, estado, detalhe }) => ({ nome, estado, detalhe })),
  avisos,
  lacunas,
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
  for (const a of avisos) console.log(`  ! ${a}`)
  for (const l of lacunas) console.log(`  · ${l.tema}: ${l.texto}`)
  const falhas = registro.filter((r) => r.estado === 'erro')
  if (falhas.length) console.log(`\n  ${falhas.length} fonte(s) sem dados: ${falhas.map((f) => f.nome).join('; ')}`)
}
