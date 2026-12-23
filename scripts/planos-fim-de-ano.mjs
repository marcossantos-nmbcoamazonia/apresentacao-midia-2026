/**
 * Planos de mídia da campanha Fim de Ano · Manifesto 2026, rateada entre
 * Escala e Cálix (um xlsx por agência, na raiz do projeto).
 *
 * As métricas do Fim de Ano não entram no relatório; os planos dizem o que cada
 * veículo ainda vai veicular até janeiro. O extrator usa isso para três coisas
 * (decisão do Núcleo em 23/12/2026):
 *   1. mostrar, no cartão do veículo e na tabela do meio, o que ainda vai ao ar,
 *      nos veículos com ponto de atenção ou sem métricas;
 *   2. entrega abaixo do contratado deixa de ser ponto de atenção quando o plano
 *      prevê a quantidade que faltou, contando as pagas e as bonificadas;
 *   3. em veículo sem métricas, a parte prevista no plano passa a contar como
 *      em veiculação, e não como "sem relatório".
 *
 * Cada aba de detalhe tem o seu layout; as colunas são achadas pelo nome do
 * cabeçalho (a primeira linha com "VEÍCULO"). A coluna de e-mails dos portais
 * regionais não é lida. TV aberta fica de fora: as abas são grades diárias por
 * praça, e nenhum canal de TV aberta está com ponto de atenção ou sem métricas.
 *
 * Os arquivos ficam fora do Git (ver .gitignore): trazem contatos dos veículos.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ExcelJS from 'exceljs'
import { chaveTexto } from './util.mjs'
import { chaveExterior, chaveInternet, chaveTvPlano } from './base-consolidada.mjs'

const AQUI = path.dirname(fileURLToPath(import.meta.url))
const RAIZ = path.resolve(AQUI, '..')

/** O arquivo mais recente de cada agência ("…FIM DE ANO MANIFESTO…RATEIO ESCALA….xlsx"). */
function arquivosDosPlanos() {
  const nomes = fs.readdirSync(RAIZ).filter((n) => /\.xlsx$/i.test(n) && !n.startsWith('~$'))
  const out = []
  for (const agencia of ['Escala', 'Cálix']) {
    const re = new RegExp(`PLANO DE M[IÍ]DIA.*FIM DE ANO.*MANIFESTO.*RATEIO ${agencia === 'Cálix' ? 'C[AÁ]LIX' : 'ESCALA'}`, 'i')
    const achados = nomes.filter((n) => re.test(n)).map((n) => ({ n, t: fs.statSync(path.join(RAIZ, n)).mtimeMs })).sort((a, b) => b.t - a.t)
    if (achados.length) out.push({ agencia, arquivo: path.join(RAIZ, achados[0].n) })
  }
  return out
}

/** Abas lidas e o meio de cada uma. As abas de grupo (Liberal, Diário do Pará) decidem o meio pela seção. */
const ABAS = [
  [/^PORTAIS REGIONAIS$/, 'internet'], [/^INTERNET$/, 'internet'], [/^METROPOLES$/, 'internet'], [/^VALOR ECONOMICO$/, 'internet'],
  [/^REDES SOCIAIS/, 'internet'], [/^DOOH/, 'exterior'], [/^KALLAS/, 'exterior'], [/^TV FECHADA/, 'tv'], [/^GRUPO /, 'grupo'],
]
/** Jornal das abas de grupo → grupo comercial da base. */
const GRUPO_DA_ABA = { 'GRUPO O LIBERAL': 'GRUPO:LIBERAL', 'GRUPO DIARIO DO PARA': 'GRUPO:RBA' }
/** Nomes do plano que a chave da base não reconhece sozinha. */
const APELIDOS = { 'PORTAL O LIBERAL': 'O LIBERAL', 'META (INSTAGRAM)': 'META', 'LINKEDIN (CONTENT)': 'LINKEDIN', 'PRIME VIDEO': 'AMAZON ADS', 'GOOGLE BRASIL': 'GOOGLE' }

const MESES = { JANEIRO: 1, FEVEREIRO: 2, MARCO: 3, ABRIL: 4, MAIO: 5, JUNHO: 6, JULHO: 7, AGOSTO: 8, SETEMBRO: 9, OUTUBRO: 10, NOVEMBRO: 11, DEZEMBRO: 12 }
const MES_CURTO = { JAN: 1, FEV: 2, MAR: 3, ABR: 4, MAI: 5, JUN: 6, JUL: 7, AGO: 8, SET: 9, OUT: 10, NOV: 11, DEZ: 12 }
const dois = (n) => String(n).padStart(2, '0')
const ultimoDia = (a, m) => new Date(Date.UTC(a, m, 0)).getUTCDate()
const mesInteiro = (a, m) => ({ inicio: `${a}-${dois(m)}-01`, fim: `${a}-${dois(m)}-${dois(ultimoDia(a, m))}` })

/**
 * Período do plano → datas ISO. Aceita "01/12/2026 a 03/01/2027", "17/12/26 A
 * 19/01/2027", "20/12 a 03/01/2027", "11 A 15/01/2027" e "DEZEMBRO/2026".
 */
export function lerPeriodo(texto) {
  const t = chaveTexto(texto)
  const mes = /^([A-Z]+)\/(\d{4})$/.exec(t)
  if (mes && MESES[mes[1]]) return mesInteiro(Number(mes[2]), MESES[mes[1]])
  const datas = [...t.matchAll(/(\d{1,2})(?:\/(\d{1,2}))?(?:\/(\d{2,4}))?/g)].map((m) => ({ d: Number(m[1]), m: m[2] ? Number(m[2]) : null, a: m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : null }))
  if (datas.length < 2) return null
  const [i, f] = [datas[0], datas[datas.length - 1]]
  if (!f.m || !f.a) return null
  const mi = i.m ?? f.m
  const ai = i.a ?? (mi > f.m ? f.a - 1 : f.a)
  return { inicio: `${ai}-${dois(mi)}-${dois(i.d)}`, fim: `${f.a}-${dois(f.m)}-${dois(f.d)}` }
}

/** Valor de célula do exceljs, já resolvido (fórmula sem resultado guardado vira null). */
function valor(c) {
  const v = c?.value
  if (v == null) return null
  if (v instanceof Date) return v
  if (typeof v === 'object') {
    if ('richText' in v) return v.richText.map((x) => x.text).join('')
    if ('formula' in v || 'sharedFormula' in v) return v.result ?? null
    if ('result' in v) return v.result ?? null
    if ('text' in v) return v.text
    if ('error' in v) return null
    return null
  }
  return v
}
const numero = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'object' && v && typeof v.result === 'number' ? v.result : 0)

/** Unidade da quantidade da linha. */
function unidadeDe({ tipo, aba, secao, meio, quantidade, porDia, colQtd }) {
  const t = chaveTexto(tipo)
  if (t === 'CPC') return 'cliques'
  if (/CPT|VIAGEM/.test(t)) return 'viagens'
  if (t === 'DIARIA') return 'diárias'
  if (t === 'UNITARIO') return quantidade >= 1000 ? 'impressões' : 'ações especiais'
  if (t === 'CPM' || colQtd === 'IMPRESSOES') return 'impressões'
  if (/^KALLAS/.test(aba)) return 'faces'
  if (/INTERNET|DISPLAY/.test(secao) || meio === 'internet') {
    // abas de grupo: "inserções/dia" = 1 é uma diária; quantidades grandes são impressões
    if (porDia === 1) return 'diárias'
    return quantidade >= 1000 ? 'impressões' : 'inserções'
  }
  return 'inserções'
}

function lerAba(ws, agencia) {
  const aba = chaveTexto(ws.name)
  const meioAba = ABAS.find(([re]) => re.test(aba))?.[1]
  if (!meioAba) return []
  // cabeçalho: a primeira linha com "VEÍCULO"
  let cab = 0
  for (let n = 1; n <= Math.min(ws.rowCount, 20) && !cab; n++) {
    ws.getRow(n).eachCell((c) => { if (!cab && chaveTexto(valor(c)) === 'VEICULO') cab = n })
  }
  if (!cab) return []
  const nomes = new Map()
  ws.getRow(cab).eachCell((c, col) => {
    const k = chaveTexto(valor(c))
    if (k && !nomes.has(k)) nomes.set(k, col)
  })
  const col = (...ks) => ks.map((k) => nomes.get(k)).find((x) => x != null) ?? null
  const colMes = [...nomes].find(([k]) => /^[A-Z]+\/\d{4}$/.test(k) && MESES[k.split('/')[0]])
  const qtdOpcoes = [['QUANTIDADE CONTRATADA'], ['IMPRESSOES'], colMes ? [colMes[0]] : null, ['TOTAL DE INSERCOES PERIODO'], ['TOTAL DE INSERCOES NO PERIODO'], ['QTD']].filter(Boolean)
  const qtdNome = qtdOpcoes.find((ks) => col(...ks) != null)?.[0] ?? null
  const c = {
    veiculo: col('VEICULO'),
    descricao: col('ESPECIFICACAO', 'DESCRICAO', 'FORMATO', 'AREA', 'TIPO', 'ENDERECO'),
    periodo: col('PERIODO', 'PERIODO DE VEICULACAO'),
    tipo: col('TIPO DE COMPRA', 'TIPO DE VEICULACAO'),
    porDia: col('INSERCOES/DIA'),
    qtd: qtdNome ? col(qtdNome) : null,
    valor: col('VALOR TOTAL 94%', 'TOTAL 94%', 'VALOR TOTAL 94% PROJETO', 'DESEMBOLSO (95%)', 'DESEMBOLSO 94%', 'VALOR FINAL (DES. 6% / HONORARIOS)'),
    desconto: col('DESCONTO', 'DESCONTO %', 'NEGOCIACAO', 'NEGOCIACAO / RENTABILIDADE'),
  }
  if (c.veiculo == null || c.qtd == null) return []
  // sem coluna de período: o mês do cabeçalho (portais) ou o do nome da aba (Kallas)
  const mesAba = /- ([A-Z]{3}) - (\d{2})$/.exec(aba)
  const periodoPadrao = colMes ? lerPeriodo(colMes[0]) : mesAba && MES_CURTO[mesAba[1]] ? mesInteiro(2000 + Number(mesAba[2]), MES_CURTO[mesAba[1]]) : null

  const itens = []
  let secao = ''
  for (let n = cab + 1; n <= ws.rowCount; n++) {
    const r = ws.getRow(n)
    const nomeVeic = String(valor(r.getCell(c.veiculo)) ?? '').trim()
    const primeira = String(valor(r.getCell(2)) ?? '').trim()
    if (!nomeVeic) continue
    const kv = chaveTexto(nomeVeic)
    if (kv === 'VEICULO' || kv.startsWith('TOTAL')) continue
    // linha de seção: o mesmo texto em todas as colunas ("MÍDIA EXCLUSIVA - JORNAL")
    if (kv === chaveTexto(primeira) && chaveTexto(valor(r.getCell(c.veiculo + 1))) === kv) { secao = kv; continue }
    const quantidade = numero(valor(r.getCell(c.qtd)))
    if (!(quantidade > 0)) continue
    // valor mesclado entre as linhas de um pacote (shoppings da Helloo): conta só na célula principal
    const cv = c.valor != null ? r.getCell(c.valor) : null
    const valorBruto = cv && !(cv.isMerged && cv.master.address !== cv.address) ? valor(cv) : null
    const desconto = c.desconto != null ? numero(valor(r.getCell(c.desconto))) : 0
    const bonificado = desconto >= 0.999 || /BONIFIC/.test(chaveTexto(valorBruto))
    let meio = meioAba
    if (meioAba === 'grupo') meio = /JORNAL/.test(secao) ? 'impressos' : /INTERNET/.test(secao) ? 'internet' : null
    if (!meio) continue // rádio e TV das abas de grupo: bonificados, fora da leitura por veículo
    const chave = meio === 'impressos' ? GRUPO_DA_ABA[aba]
      : meio === 'exterior' ? chaveExterior(nomeVeic)
      : meio === 'tv' ? chaveTvPlano(nomeVeic)
      : APELIDOS[kv] ?? chaveInternet(nomeVeic)
    if (!chave) continue
    const textoPeriodo = c.periodo != null ? String(valor(r.getCell(c.periodo)) ?? '').trim() : ''
    const tipo = c.tipo != null ? String(valor(r.getCell(c.tipo)) ?? '').trim() : ''
    itens.push({
      agencia,
      aba: ws.name,
      meio,
      chave,
      veiculo: nomeVeic,
      descricao: c.descricao != null ? String(valor(r.getCell(c.descricao)) ?? '').trim() : '',
      periodoTexto: textoPeriodo,
      periodo: lerPeriodo(textoPeriodo) ?? periodoPadrao,
      tipo,
      quantidade,
      unidade: unidadeDe({ tipo, aba, secao, meio, quantidade, porDia: c.porDia != null ? numero(valor(r.getCell(c.porDia))) : null, colQtd: qtdNome }),
      bonificado,
      valor: bonificado ? 0 : numero(valorBruto),
    })
  }
  return itens
}

/**
 * Resumo de verba (aba "RESUMO DE INVESTIMENTO GERAL"): veículo, período e valor
 * 94% de cada linha. Serve para conferir as abas e para o período das abas que o
 * trazem errado (as de projeto aprovado do Metrópoles e do Valor dizem "abril a junho").
 */
function lerResumo(ws) {
  const out = []
  if (!ws) return out
  for (let n = 1; n <= ws.rowCount; n++) {
    const r = ws.getRow(n)
    const veic = String(valor(r.getCell(5)) ?? '').trim()
    const per = lerPeriodo(String(valor(r.getCell(7)) ?? ''))
    const v = numero(valor(r.getCell(9)))
    if (veic && per && !chaveTexto(veic).startsWith('TOTAL')) out.push({ veiculo: chaveTexto(veic).replace(/\*$/, ''), periodo: per, valor: v })
  }
  return out
}

/** Lê os dois planos. Sem arquivo, devolve lista vazia e o erro (o deck segue sem o previsto). */
export async function lerPlanosFimDeAno() {
  const arquivos = arquivosDosPlanos()
  if (!arquivos.length) return { itens: [], arquivos: [], erro: 'planos do Fim de Ano não encontrados na raiz do projeto' }
  const itens = []
  const lidos = []
  for (const { agencia, arquivo } of arquivos) {
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.readFile(arquivo)
    const resumo = lerResumo(wb.getWorksheet('RESUMO DE INVESTIMENTO GERAL'))
    const daqui = []
    wb.eachSheet((ws) => { if (ws.state === 'visible') daqui.push(...lerAba(ws, agencia)) })
    // período ilegível na aba: o do resumo para o mesmo veículo, o de valor mais próximo do total da aba
    for (const it of daqui.filter((x) => !x.periodo)) {
      const totalAba = daqui.filter((x) => x.aba === it.aba && x.chave === it.chave).reduce((a, x) => a + x.valor, 0)
      const cands = resumo.filter((r) => chaveTexto(it.veiculo).startsWith(r.veiculo) || r.veiculo.startsWith(chaveTexto(it.veiculo)))
      it.periodo = cands.sort((a, b) => Math.abs(a.valor - totalAba) - Math.abs(b.valor - totalAba))[0]?.periodo ?? null
    }
    itens.push(...daqui.filter((x) => x.periodo))
    lidos.push({ agencia, nome: path.basename(arquivo), itens: daqui.length, valor: daqui.reduce((a, x) => a + x.valor, 0) })
  }
  return { itens, arquivos: lidos, erro: null }
}
