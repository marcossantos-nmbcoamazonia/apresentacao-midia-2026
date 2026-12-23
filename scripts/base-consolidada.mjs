/**
 * Base consolidada de investimentos (Cálix + Escala), aba "Base Detalhada".
 *
 * É a fonte de investimento do deck: uma linha por PI (veículo × meio ×
 * campanha × agência × período). A aba "Resumo" é só SUMIFS sobre esta, então
 * não é lida. O valor usado é o desembolso (94% do bruto; 110% na Meta).
 *
 * Conciliada em 22/12/2026 contra AÇÕES MÍDIA do controle: sem o saldo de
 * 2025, a soma bate com o VALOR EXECUTADO por agência (diferença < R$ 2 mil) e
 * a parte da Escala no Fim de Ano bate com a linha "em construção".
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ExcelJS from 'exceljs'
import { chave, chaveTexto, semAcento, titulo } from './util.mjs'

const AQUI = path.dirname(fileURLToPath(import.meta.url))
export const ARQUIVO_BASE = path.resolve(AQUI, '../BANCO_DA_AMAZONIA_CONTROLE_INVESTIMENTOS_2025-2026_CÁLIX E ESCALA_CONSOLIDADO.xlsx')

/**
 * Campanhas de ano de referência 2026 que são saldo de 2025 veiculado entre
 * janeiro e março. Nenhuma está no controle de 2026, e a conciliação só fecha
 * sem elas. "PORTAIS REGIONAIS" e "PROJETO PORTAIS REGIONAIS" são o mesmo
 * projeto lançado duas vezes (confirmado com o Núcleo).
 */
export const SALDO_2025 = new Set(['PROJETOS O LIBERAL 2025', 'PORTAIS REGIONAIS', 'PROJETO PORTAIS REGIONAIS', 'LIBTALKS'])

const SEM_GRUPO = '(SEM GRUPO CADASTRADO)'

/** Nome da PI → chave usada pelo AdServer e pelo GA4 (ver util.chave). */
const APELIDOS_INTERNET = {
  'IDEAL MIDIA PROGRAMATICA': 'IDEAL',
  'MIDIAMINDS LTDA': 'MIDIA MINDS',
  'ALRIGHT MEDIA TECH COMPANY': 'ALRIGHT',
  'SPOTIFY BRASIL': 'SPOTIFY',
  'ZOOX SOLUCOES EM MIDIA DIGITAL LTDA': 'ZOOX',
  'REDE BRASIL NA PONTA': 'BRASIL NA PONTA',
  'METROPOLES PRODUCOES': 'METROPOLES',
  'SITE JORNAL VALOR ECONOMICO ONLINE': 'VALOR ECONOMICO',
  'VALOR ONLINE': 'VALOR ECONOMICO',
  'GLOBO.COM': 'GLOBO',
  'PORTAL O GLOBO': 'O GLOBO',
  'SITE ESTADAO': 'ESTADAO',
  'TERRA NETWORKS BRASIL - MATRIZ': 'TERRA',
  'PORTAL LIBERAL': 'O LIBERAL',
  'PORTAL CNN': 'CNN',
  'GOOGLE BRASIL': 'GOOGLE',
  'TIK TOK': 'TIKTOK',
  'KWAI BRASIL': 'KWAI',
  '99 ADS': '99',
  'AMAZON ADS': 'AMAZON ADS',
  'SERASA': 'SERASA',
  'R7': 'R7',
  'SITE DO PORTAL A CRITICA - AMAZONAS': 'A CRITICA',
  'SITE JORNAL CORREIO BRAZILIENSE - CORREIO WEB': 'CORREIO BRAZILIENSE',
  'D24AM (EX - DIARIO DO AMAZONAS - DEZ MINUTOS)': 'D24 AM',
}
/** TV sem grupo cadastrado: nome da PI → chave usada também nos planos de mídia. */
const APELIDOS_TV = { 'TIMES BRASIL CNBC': 'TIMES BRASIL', 'TV AMAZON SAT': 'AMAZON SAT', 'CANAL RURAL - NACIONAL': 'CANAL RURAL', 'CANAL DO BOI.': 'CANAL DO BOI' }

/** Veículo do plano de TV → chave da base (Agromais e Terra Viva são canais da Band). */
const TV_PLANO = {
  GLOBO: 'GRUPO:GLOBO', SBT: 'GRUPO:SBT', RECORD: 'GRUPO:RECORD', 'RECORD NEWS': 'GRUPO:RECORD', BAND: 'GRUPO:BAND', AGROMAIS: 'GRUPO:BAND',
  'TERRA VIVA': 'GRUPO:BAND', 'REDETV!': 'GRUPO:REDE TV', 'REDE TV': 'GRUPO:REDE TV', 'TIMES BRASIL': 'TIMES BRASIL', 'AMAZON SAT': 'AMAZON SAT',
  'CANAL RURAL': 'CANAL RURAL', AGROCANAL: 'AGROCANAL', 'CANAL DO BOI': 'CANAL DO BOI',
}
export const chaveTvPlano = (v) => TV_PLANO[chaveTexto(v)] ?? chaveTexto(v)
/**
 * CNPJ decide quando o nome engana. A PI "ZAP" do Fim de Ano (CNPJ
 * 03.628.561/0001-28, R$ 131.600) já foi lida como o portal imobiliário, mas o
 * plano da Cálix mostra que é a Zap Media (programática por clique, mesmo
 * valor): sem regra, o nome "ZAP" cai na Zap Media.
 */
const POR_CNPJ = {}
/** Chave de veículo de internet, igual à das PIs (os planos do Fim de Ano usam a mesma). */
export const chaveInternet = (nome) => APELIDOS_INTERNET[chaveTexto(nome)] ?? chave(nome)

/** Mídia exterior: o mesmo fornecedor aparece com vários nomes de PI. */
const EXTERIOR = [
  [/^BUREAU/, 'BUREAU DE MIDIA'], [/ELETROMIDIA/, 'ELETROMIDIA'], [/^NEOOH HELLOO|^NEOOH|NEOOH DIGITAL/, 'NEOOH'], [/HELLOO/, 'HELLOO'],
  [/^ULTRA/, 'ULTRAOOH'], [/KALLAS/, 'KALLAS'], [/LEGACY/, 'LEGACY'], [/JCDECAUX/, 'JCDECAUX'], [/^LEDME/, 'LEDME'],
  [/^AZE/, 'AZE MIDIA'], [/WE SUPER/, 'WE SUPER OOH'], [/VIA DIRETA/, 'VIA DIRETA'], [/^DOORS/, 'DOORS'], [/MAJESTIC/, 'MAJESTIC'],
  [/^GOL MIDIA/, 'GOL MIDIA'], [/FAVELA/, 'FAVELA E PERIFA'], [/^METROPOLES/, 'METROPOLES DOOH'], [/^PO MIDIA/, 'PO MIDIA'],
]
export function chaveExterior(nome) {
  const n = chaveTexto(nome)
  return EXTERIOR.find(([re]) => re.test(n))?.[1] ?? n
}

/** Grafia de exibição. */
const NOMES = {
  GOOGLE: 'Google Ads', META: 'Meta', LINKEDIN: 'LinkedIn', TIKTOK: 'TikTok', KWAI: 'Kwai', PINTEREST: 'Pinterest', NETFLIX: 'Netflix',
  'AMAZON ADS': 'Amazon Ads', 99: '99 Ads', SERASA: 'Serasa', 'ELEVEN MOBILE': 'Eleven Mobile', UBER: 'Uber', 'MIDIA MINDS': 'Mídia Minds',
  IDEAL: 'IDEAL', ALRIGHT: 'Alright', 'GO ON': 'GO ON', SPOTIFY: 'Spotify', DEEZER: 'Deezer', 'ZAP MEDIA': 'Zap Media',
  ZOOX: 'Zoox', DOL: 'DOL (Diário do Pará)', METROPOLES: 'Metrópoles', GLOBO: 'Globo.com', 'O GLOBO': 'O Globo', 'VALOR ECONOMICO': 'Valor Econômico',
  ESTADAO: 'Estadão', TERRA: 'Terra', 'O LIBERAL': 'O Liberal', CNN: 'CNN Brasil', UOL: 'UOL', R7: 'R7', VEJA: 'Veja', EXAME: 'Exame',
  INFOMONEY: 'InfoMoney', 'FOLHA DE SAO PAULO': 'Folha de S.Paulo', PEGN: 'PEGN', 'BRASIL NA PONTA': 'Brasil na Ponta', 'A CRITICA': 'A Crítica',
  'CORREIO BRAZILIENSE': 'Correio Braziliense',
  'BUREAU DE MIDIA': 'Bureau de Mídia', ELETROMIDIA: 'Eletromidia', NEOOH: 'NEOOH', HELLOO: 'Helloo', ULTRAOOH: 'UltraOOH', KALLAS: 'Kallas',
  LEGACY: 'Legacy', JCDECAUX: 'JCDecaux', LEDME: 'LedMe', 'AZE MIDIA': 'Azê Mídia', 'WE SUPER OOH': 'We Super OOH', 'VIA DIRETA': 'Via Direta',
  DOORS: 'Doors Painéis', MAJESTIC: 'Majestic', 'GOL MIDIA': 'Gol Mídia', 'FAVELA E PERIFA': 'Favela & Perifa', 'METROPOLES DOOH': 'Metrópoles DOOH',
  'PO MIDIA': 'PO Mídia',
  'GRUPO:GLOBO': 'Globo e afiliadas', 'GRUPO:SBT': 'SBT', 'GRUPO:RECORD': 'Record', 'GRUPO:BAND': 'Band', 'GRUPO:REDE TV': 'RedeTV!',
  'GRUPO:FUNDACAO NAZARE': 'TV Nazaré', 'GRUPO:LIBERAL': 'Grupo Liberal', 'GRUPO:RBA': 'Grupo RBA (Diário do Pará)', 'GRUPO:ROMA': 'Grupo Roma',
  'GRUPO:MIX': 'Mix FM', 'GRUPO:MASSA': 'Massa FM', 'GRUPO:ALELUIA': 'Rede Aleluia', 'GRUPO:JCDECAUX': 'JCDecaux', 'GRUPO:ELETROMIDIA': 'Eletromidia',
  'TIMES BRASIL': 'Times Brasil (CNBC)', 'AMAZON SAT': 'Amazon Sat', 'CANAL RURAL': 'Canal Rural', AGROCANAL: 'AgroCanal', 'CANAL DO BOI': 'Canal do Boi',
  'D24 AM': 'D24AM', 'PORTAL AMAZONIA': 'Portal Amazônia', 'ELEVEN MOBILE': 'Eleven Mobile', MIDIANEWS: 'MidiaNews', 'GAZETA DO CERRADO': 'Gazeta do Cerrado',
  'RONDONIA AO VIVO': 'Rondônia ao Vivo', 'NEWS RONDONIA': 'News Rondônia', 'PORTAL IMIRANTE': 'Imirante', 'REPORTER MT': 'Repórter MT',
  'O IMPARCIAL': 'O Imparcial (MA)', 'CONEXAO TOCANTINS': 'Conexão Tocantins', 'ROMA NEWS': 'Roma News', 'O PEQUENO': 'O Pequeno',
  'DIARIO DA AMAZONIA': 'Diário da Amazônia', 'PORTAL FOLHA DA BOA VISTA': 'Folha de Boa Vista', 'BNC AMAZONAS': 'BNC Amazonas',
  'CONTILNET NOTICIAS': 'ContilNet', 'OLHAR DIRETO': 'Olhar Direto', 'GAZETA DIGITAL': 'Gazeta Digital', 'AMAPA DIGITAL': 'Amapá Digital',
}
/** Acentos que as planilhas perdem nos nomes de emissoras e praças. */
const ACENTOS = { Radio: 'Rádio', Maraba: 'Marabá', Lideranca: 'Liderança', Belem: 'Belém', Sao: 'São', Amazonia: 'Amazônia', Macapa: 'Macapá', Santarem: 'Santarém' }
export const acentuar = (s) => String(s ?? '').replace(/\b[A-Za-z]+\b/g, (p) => ACENTOS[p] ?? p)

export const nomeVeiculo = (k, cru) => NOMES[k] ?? acentuar(titulo(String(cru ?? k).replace(/^GRUPO:/, '')))

/** Meio da PI → meio do deck. Mídia exterior digital e analógica andam juntas. */
export const MEIO_DECK = {
  Internet: 'internet', 'Televisão': 'tv', 'Rádio': 'radio', 'Mídia Exterior Digital': 'exterior', 'Mídia Exterior': 'exterior', Jornal: 'impressos', Revista: 'impressos',
}

/** Lê a aba e devolve as linhas do ano pedido, já com chave de veículo. */
export async function lerBaseConsolidada(ano = 2026) {
  if (!fs.existsSync(ARQUIVO_BASE)) return { linhas: null, saldo2025: [], duplicadas: 0, erro: `arquivo não encontrado: ${path.basename(ARQUIVO_BASE)}` }
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.readFile(ARQUIVO_BASE)
  const ws = wb.getWorksheet('Base Detalhada')
  if (!ws) return { linhas: null, saldo2025: [], duplicadas: 0, erro: 'aba "Base Detalhada" não encontrada' }

  // cabeçalho: a linha cuja primeira célula é GRUPO
  let linhaCab = 0
  ws.eachRow((row, n) => {
    if (!linhaCab && chaveTexto(row.getCell(1).value) === 'GRUPO') linhaCab = n
  })
  const cab = ws.getRow(linhaCab).values.map((v) => chaveTexto(v))
  const c = (nome) => {
    const i = cab.indexOf(chaveTexto(nome))
    if (i < 0) throw new Error(`Base consolidada: coluna "${nome}" não encontrada`)
    return i
  }
  const col = {
    grupo: c('GRUPO'), veiculo: c('NOME VEÍCULO'), cnpj: c('CNPJ VEÍCULO'), meio: c('MEIO'), campanha: c('CAMPANHA / PROJETO'),
    agencia: c('AGÊNCIA'), bruto: c('VALOR TOTAL (BRUTO)'), desembolso: c('VALOR DESEMBOLSO'), inicio: c('INÍCIO'), fim: c('FIM'),
    rubrica: c('RUBRICA'), ano: c('ANO REFERÊNCIA'), obs: c('OBSERVAÇÃO'),
  }
  const valor = (v) => (v && typeof v === 'object' && 'result' in v ? v.result : v)
  const texto = (v) => String(valor(v) ?? '').trim()
  const numero = (v) => {
    const n = Number(valor(v))
    return Number.isFinite(n) ? n : 0
  }
  const dataIso = (v) => {
    const d = valor(v)
    return d instanceof Date ? d.toISOString().slice(0, 10) : ''
  }

  const todas = []
  for (let n = linhaCab + 1; n <= ws.rowCount; n++) {
    const r = ws.getRow(n).values
    if (!texto(r[col.veiculo])) continue
    todas.push({
      linha: n,
      grupo: chaveTexto(r[col.grupo]),
      veiculo: texto(r[col.veiculo]),
      cnpj: texto(r[col.cnpj]),
      meioPi: texto(r[col.meio]),
      campanha: chaveTexto(r[col.campanha]),
      campanhaOriginal: texto(r[col.campanha]),
      agencia: texto(r[col.agencia]),
      bruto: numero(r[col.bruto]),
      desembolso: numero(r[col.desembolso]),
      inicio: dataIso(r[col.inicio]),
      fim: dataIso(r[col.fim]),
      rubrica: texto(r[col.rubrica]),
      ano: numero(r[col.ano]),
      obs: texto(r[col.obs]),
    })
  }

  // linhas idênticas (mesma PI exportada duas vezes) contam uma vez
  const vistas = new Set()
  let duplicadas = 0
  const unicas = todas.filter((l) => {
    const k = JSON.stringify({ ...l, linha: 0 })
    if (vistas.has(k)) { duplicadas++; return false }
    vistas.add(k)
    return true
  })

  const doAno = unicas.filter((l) => l.ano === ano)
  const saldo = doAno.filter((l) => SALDO_2025.has(l.campanha))
  const linhas = doAno.filter((l) => !SALDO_2025.has(l.campanha)).map(comChave(doAno))

  const saldo2025 = [...agrupar(saldo, (l) => l.campanhaOriginal)].map(([campanha, ls]) => ({ campanha, investimento: soma(ls) }))
  return { linhas, saldo2025, duplicadas, totalLinhas: todas.length, erro: null }
}

/**
 * Chave do veículo. TV, rádio e jornal agrupam pelo grupo comercial (Globo,
 * SBT, Liberal…); sem grupo, pelo CNPJ, que junta "DIÁRIO DO PARÁ" e "JORNAL
 * DIARIO DO PARA". Internet e exterior ficam no veículo.
 */
function comChave(linhas) {
  const grupoDoCnpj = new Map()
  for (const l of linhas) if (l.grupo !== SEM_GRUPO) grupoDoCnpj.set(raizCnpj(l.cnpj), l.grupo)
  return (l) => {
    const meio = MEIO_DECK[l.meioPi] ?? 'outros'
    let k
    if (meio === 'tv' || meio === 'radio' || meio === 'impressos') {
      const g = l.grupo !== SEM_GRUPO ? l.grupo : grupoDoCnpj.get(raizCnpj(l.cnpj))
      k = g ? `GRUPO:${semAcento(g)}` : APELIDOS_TV[chaveTexto(l.veiculo)] ?? chaveTexto(l.veiculo)
    } else if (meio === 'exterior') {
      k = chaveExterior(l.veiculo)
    } else {
      k = POR_CNPJ[l.cnpj] ?? APELIDOS_INTERNET[chaveTexto(l.veiculo)] ?? chave(l.veiculo)
    }
    return { ...l, meio, chave: k }
  }
}

const raizCnpj = (c) => String(c).replace(/\D/g, '').slice(0, 8)
const soma = (ls) => ls.reduce((a, l) => a + l.desembolso, 0)
function agrupar(ls, f) {
  const m = new Map()
  for (const l of ls) {
    const k = f(l)
    if (!m.has(k)) m.set(k, [])
    m.get(k).push(l)
  }
  return m
}
