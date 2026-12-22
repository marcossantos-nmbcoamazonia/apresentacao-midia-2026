/**
 * Gráfico de barras horizontais dos slides: o veículo entre os pares (com a
 * mediana tracejada), a variação contra 2025 (pior ← → melhor) ou uma
 * quebra simples (PI por campanha, leads por campanha).
 *
 * Uma série por gráfico, nunca mais de um eixo. A cor diz o status (lima =
 * bom, salmão = ruim), o tom neutro marca o veículo sem status e o fraco são
 * os pares de contexto. Todo valor vem escrito na ponta da barra, e o texto
 * fica sempre nas cores de texto, não na da barra.
 */
import type { CSSProperties } from 'react'
import type { Grafico as GraficoDados, LinhaGrafico } from '../data/snapshot'
import { brl, brlUnit, COR_PIOR, pct, qtd, TEXTO_FRACO } from './ui'

const COR: Record<LinhaGrafico['tom'], string> = {
  bom: 'var(--lima)',
  ruim: COR_PIOR,
  neutro: 'rgb(245 240 226 / 82%)',
  fraco: 'rgb(245 240 226 / 30%)',
}
const EIXO = 'rgb(245 240 226 / 22%)'

interface Medidas {
  altura: number
  barra: number
  fonte: number
  fonteDetalhe: number
  /** rótulo em duas linhas (nome e detalhe) ou numa só */
  duasLinhas: boolean
}
const VARIANTES: Record<'compacto' | 'amplo', Medidas> = {
  compacto: { altura: 20, barra: 6, fonte: 12.5, fonteDetalhe: 11, duasLinhas: false },
  amplo: { altura: 38, barra: 8, fonte: 14, fonteDetalhe: 11.5, duasLinhas: true },
}

function formatar(g: GraficoDados, l: LinhaGrafico, maximo: number): string {
  if (l.texto) return l.texto
  if (g.unidade === 'pct') return pct(l.valor, 0)
  if (g.unidade === 'qtd') return qtd(l.valor)
  // custos unitários com centavos; investimentos compactos
  return maximo < 10_000 ? brlUnit(l.valor) : brl(l.valor)
}

/** Tira pares de contexto, do fim para o começo, até o gráfico caber. */
function limitar(g: GraficoDados, max?: number): GraficoDados {
  if (!max || g.linhas.length <= max) return g
  const linhas = [...g.linhas]
  while (linhas.length > max) {
    const i = linhas.map((l, j) => (l.proprio ? -1 : j)).filter((j) => j >= 0).pop()
    if (i == null) break
    linhas.splice(i, 1)
  }
  return { ...g, linhas }
}

export function Grafico({
  g,
  largura,
  variante = 'compacto',
  colunaRotulo = 0.4,
  maxLinhas,
  style,
}: {
  g: GraficoDados
  largura: number
  variante?: 'compacto' | 'amplo'
  /** fração da largura para os rótulos */
  colunaRotulo?: number
  /** corta pares de contexto (nunca a barra do próprio veículo) até caber */
  maxLinhas?: number
  style?: CSSProperties
}) {
  g = limitar(g, maxLinhas)
  const m = VARIANTES[variante]
  const variacao = g.tipo === 'variacao'
  const larguraRotulo = Math.round(largura * colunaRotulo)
  const larguraPlot = largura - larguraRotulo - 12
  const maximo = variacao ? 1 : Math.max(...g.linhas.map((l) => l.valor), g.referencia?.valor ?? 0, 1e-9)
  // espaço reservado para o valor escrito na ponta da barra (cresce com o texto mais longo)
  const maiorValor = Math.max(...g.linhas.map((l) => formatar(g, l, maximo).length))
  const folga = variacao ? 46 : Math.max(78, Math.ceil(maiorValor * (m.fonte - 0.5) * 0.56 + 8))
  const util = variacao ? larguraPlot / 2 - folga : larguraPlot - folga
  const x = (v: number) => (variacao ? larguraPlot / 2 : 0) + (v / maximo) * util
  const alturaLinhas = g.linhas.length * m.altura
  const fonteValor = m.fonte - 0.5
  // onde cada valor escrito fica: a linha de referência é interrompida nas
  // linhas em que o número passa por cima dela (sem sombra, que vira caixa no PDF)
  const faixaValor = (l: LinhaGrafico) => {
    const inicio = variacao ? Math.min(x(0), x(l.valor)) : 0
    const fim = variacao ? Math.max(x(0), x(l.valor)) : x(l.valor)
    const w = formatar(g, l, maximo).length * fonteValor * 0.62 + 4
    return variacao && l.valor < 0 ? [inicio - 6 - w, inicio - 6] : [fim + 6, fim + 6 + w]
  }
  const xRef = g.referencia ? x(g.referencia.valor) : null
  const trechosRef: Array<[number, number]> = []
  if (xRef != null) {
    g.linhas.forEach((l, i) => {
      const [a, b] = faixaValor(l)
      if (xRef >= a - 2 && xRef <= b + 2) return
      const topo = i === 0 ? -3 : i * m.altura
      const base = i === g.linhas.length - 1 ? alturaLinhas + 3 : (i + 1) * m.altura
      const ultimo = trechosRef[trechosRef.length - 1]
      if (ultimo && ultimo[1] === topo) ultimo[1] = base
      else trechosRef.push([topo, base])
    })
  }
  const resumo = g.linhas.map((l) => `${l.rotulo}${l.detalhe ? ` (${l.detalhe})` : ''}: ${formatar(g, l, maximo)}`).join('; ')

  return (
    <figure role="img" aria-label={`${g.titulo}. ${resumo}`} style={{ margin: 0, width: largura, ...style }}>
      <figcaption style={{ fontSize: 10.5, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--verde-neon)', marginBottom: 8, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {g.titulo}
      </figcaption>

      <div style={{ display: 'grid', gridTemplateColumns: `${larguraRotulo}px ${larguraPlot}px`, columnGap: 12 }}>
        {/* rótulos */}
        <div>
          {g.linhas.map((l, i) => (
            <div
              key={i}
              title={`${l.rotulo}${l.detalhe ? ` · ${l.detalhe}` : ''}: ${formatar(g, l, maximo)}`}
              style={{ height: m.altura, display: 'flex', flexDirection: 'column', justifyContent: 'center', minWidth: 0 }}
            >
              {m.duasLinhas ? (
                <>
                  <span style={{ fontSize: m.fonte, lineHeight: 1.15, color: l.tom === 'fraco' ? 'rgb(245 240 226 / 70%)' : 'var(--areia)', fontWeight: l.proprio ? 600 : 400, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{l.rotulo}</span>
                  {l.detalhe && <span style={{ fontSize: m.fonteDetalhe, lineHeight: 1.2, color: TEXTO_FRACO, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{l.detalhe}</span>}
                </>
              ) : (
                <span style={{ fontSize: m.fonte, color: l.tom === 'fraco' ? 'rgb(245 240 226 / 62%)' : 'var(--areia)', fontWeight: l.proprio ? 600 : 400, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {l.rotulo}
                  {l.detalhe && <span style={{ fontSize: m.fonteDetalhe, color: TEXTO_FRACO }}> · {l.detalhe}</span>}
                </span>
              )}
            </div>
          ))}
        </div>

        {/* barras */}
        <div style={{ position: 'relative', height: alturaLinhas }}>
          {variacao && <div aria-hidden="true" style={{ position: 'absolute', left: larguraPlot / 2, top: 0, width: 1, height: alturaLinhas, background: EIXO }} />}
          {!variacao && <div aria-hidden="true" style={{ position: 'absolute', left: 0, top: 0, width: 1, height: alturaLinhas, background: EIXO }} />}
          {g.linhas.map((l, i) => {
            const topo = i * m.altura + (m.altura - m.barra) / 2
            const inicio = variacao ? Math.min(x(0), x(l.valor)) : 0
            const fim = variacao ? Math.max(x(0), x(l.valor)) : x(l.valor)
            const paraEsquerda = variacao && l.valor < 0
            const texto = formatar(g, l, maximo)
            return (
              <div key={i}>
                {fim - inicio > 0.5 && (
                  <div
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      left: inicio,
                      top: topo,
                      width: fim - inicio,
                      height: m.barra,
                      background: COR[l.tom],
                      // ponta arredondada, base reta no eixo
                      borderRadius: paraEsquerda ? '4px 0 0 4px' : '0 4px 4px 0',
                    }}
                  />
                )}
                <span
                  style={{
                    position: 'absolute',
                    top: i * m.altura,
                    height: m.altura,
                    display: 'flex',
                    alignItems: 'center',
                    ...(paraEsquerda ? { right: larguraPlot - inicio + 6 } : { left: fim + 6 }),
                    fontSize: fonteValor,
                    fontWeight: l.proprio ? 700 : 500,
                    color: l.tom === 'fraco' ? 'rgb(245 240 226 / 62%)' : 'var(--areia)',
                    fontVariantNumeric: 'tabular-nums',
                    whiteSpace: 'nowrap',
                    zIndex: 1,
                  }}
                >
                  {texto}
                </span>
              </div>
            )
          })}
          {xRef != null &&
            trechosRef.map(([topo, base], i) => (
              <div
                key={`ref-${i}`}
                aria-hidden="true"
                style={{ position: 'absolute', left: xRef, top: topo, height: base - topo, borderLeft: `1.5px dashed ${TEXTO_FRACO}` }}
              />
            ))}
        </div>
      </div>

      {/* rodapé do gráfico: referência ou sentido da variação */}
      {(g.referencia || variacao) && (
        <div style={{ position: 'relative', marginLeft: larguraRotulo + 12, width: larguraPlot, height: 16, marginTop: 3, fontSize: 10.5, color: TEXTO_FRACO, whiteSpace: 'nowrap' }}>
          {variacao ? (
            <>
              <span style={{ position: 'absolute', left: 0 }}>← pior</span>
              <span style={{ position: 'absolute', right: 0 }}>melhor →</span>
            </>
          ) : (
            g.referencia &&
            xRef != null &&
            (() => {
              // com a linha à direita, o texto vem antes e a marca fecha o rótulo, alinhada à linha
              const aDireita = xRef > larguraPlot * 0.55
              const marca = <span style={{ display: 'inline-block', height: 10, borderLeft: `1.5px dashed ${TEXTO_FRACO}`, [aDireita ? 'marginLeft' : 'marginRight']: 5, verticalAlign: '-1px' }} />
              const texto = `${g.referencia.rotulo} ${formatar(g, { rotulo: '', valor: g.referencia.valor, tom: 'fraco' }, maximo)}`
              return (
                <span style={{ position: 'absolute', ...(aDireita ? { right: larguraPlot - xRef - 1.5 } : { left: xRef }) }}>
                  {aDireita ? <>{texto}{marca}</> : <>{marca}{texto}</>}
                </span>
              )
            })()
          )}
        </div>
      )}
      {g.nota && <div style={{ fontSize: 11.5, lineHeight: 1.4, color: TEXTO_FRACO, marginTop: 6 }}>{g.nota}</div>}
    </figure>
  )
}
