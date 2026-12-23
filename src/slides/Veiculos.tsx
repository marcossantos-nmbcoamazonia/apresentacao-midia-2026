/**
 * Seção "Por veículo": dois veículos por slide, como no deck de 2025. Cada
 * cartão traz o investimento (base consolidada), os números de entrega, a
 * leitura e o selo de custo-benefício. Leitura e rótulo do selo são editáveis.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { snapshot, type Veiculo } from '../data/snapshot'
import { Editavel, useTexto } from '../textos/Textos'
import { Assinatura, Eyebrow, MARGEM, Palco } from './editorial'
import { SECAO } from './Abertura'
import { Grafico } from './Grafico'
import { brl, brlCheio, formatarKpi, LINHA, pct, RECOMENDACAO, SeloRecomendacao, TEXTO_FRACO } from './ui'

const s = snapshot
const LARGURA = 520
/** De onde vem a entrega, no rodapé do cartão. */
const FONTE: Record<NonNullable<Veiculo['fonte']>, string> = {
  Plataforma: 'a própria plataforma',
  AdServer: 'AdServer e GA4',
  'Plano de mídia': 'planos de mídia',
  Comprovante: 'comprovantes do veículo',
  'Relatório do veículo': 'relatório do veículo',
}

/**
 * Quantas linhas do gráfico cabem no cartão. Começa por uma estimativa pelo
 * tamanho do texto, do "Ou seja" e do previsto (editáveis) e, se o cartão ainda
 * transborda, tira uma linha de contexto por vez, antes de pintar (mínimo de
 * duas). Se nem com duas ele cabe, o gráfico sai (0): o texto já traz a leitura.
 */
function useLinhasQueCabem(v: Veiculo) {
  const texto = useTexto(`veiculo.${v.id}.texto`, v.texto)
  const ouSeja = useTexto(`veiculo.${v.id}.ouSeja`, v.ouSeja ?? '')
  const previsto = useTexto(`veiculo.${v.id}.previsto`, v.previsto?.texto ?? '')
  // o rótulo e as margens de cada bloco ocupam o mesmo que uns 65 caracteres
  const extensao = texto.length + (ouSeja ? ouSeja.length + 65 : 0) + (v.previsto && previsto ? previsto.length + 65 : 0)
  const inicial = extensao > 430 ? 3 : extensao > 300 ? 4 : 5
  // a fonte carregada muda a altura do texto: quando ela chega, a medição recomeça
  // da estimativa (o corte só diminui, então o que se cortou antes dela voltaria errado)
  const [fontes, setFontes] = useState(0)
  const chave = `${texto}|${ouSeja}|${previsto}|${fontes}`
  const [corte, setCorte] = useState({ chave, linhas: inicial })
  const linhas = corte.chave === chave ? corte.linhas : inicial
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    document.fonts?.ready.then(() => setFontes((n) => n + 1))
  }, [])
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !v.grafico || linhas === 0) return
    if (el.scrollHeight > el.clientHeight + 1) setCorte({ chave, linhas: linhas > 2 ? linhas - 1 : 0 })
  })
  return { ref, linhas }
}

function Cartao({ v, left }: { v: Veiculo; left: number }) {
  const campanhas = v.campanhas.map((c) => c.nome)
  const linhasGrafico = useLinhasQueCabem(v)
  return (
    <div ref={linhasGrafico.ref} style={{ position: 'absolute', left, top: 70, width: LARGURA, height: 580, display: 'flex', flexDirection: 'column' }}>
      <Eyebrow style={{ fontSize: 12.5 }}>
        {v.meioRotulo} · {v.agencias.join(' e ')}
      </Eyebrow>
      <h2 style={{ flexShrink: 0, margin: '14px 0 0', fontSize: 38, lineHeight: 1.05, fontWeight: 300, letterSpacing: '-0.025em', color: 'var(--areia)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={v.nome}>
        {v.nome}
      </h2>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginTop: 16 }}>
        <span title={brlCheio(v.investimento)} style={{ fontSize: 40, fontWeight: 700, letterSpacing: '-0.03em', color: 'var(--lima)', fontVariantNumeric: 'tabular-nums' }}>
          {brl(v.investimento)}
        </span>
        <span style={{ fontSize: 14, color: 'rgb(245 240 226 / 62%)' }}>
          em {campanhas.length} {campanhas.length === 1 ? 'campanha' : 'campanhas'}
        </span>
      </div>
      <div style={{ flexShrink: 0, fontSize: 12.5, lineHeight: 1.4, color: TEXTO_FRACO, marginTop: 4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
        {campanhas.join(' · ')}
      </div>

      {v.kpis.length > 0 ? (
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${v.kpis.length}, 1fr)`, marginTop: 20, borderTop: LINHA, paddingTop: 12 }}>
          {v.kpis.map((k, i) => (
            <div key={k.rotulo} style={{ paddingLeft: i === 0 ? 0 : 16, borderLeft: i === 0 ? undefined : '1px solid rgb(245 240 226 / 14%)' }}>
              <div style={{ fontSize: 10.5, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--verde-neon)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{k.rotulo}</div>
              <div style={{ fontSize: 24, fontWeight: 600, color: 'var(--areia)', marginTop: 5, fontVariantNumeric: 'tabular-nums' }}>{formatarKpi(k)}</div>
            </div>
          ))}
        </div>
      ) : v.fonte === 'Comprovante' ? (
        // jornal: o comprovante não traz números, só confirma a publicação
        <div style={{ marginTop: 20, borderTop: LINHA }} />
      ) : (
        <div style={{ marginTop: 20, borderTop: LINHA, paddingTop: 12, fontSize: 14, color: TEXTO_FRACO }}>Sem números de entrega nas fontes do dashboard</div>
      )}

      <Editavel
        as="p"
        id={`veiculo.${v.id}.texto`}
        campo={`Leitura · ${v.nome}`}
        padrao={v.texto}
        style={{ margin: '18px 0 0', fontSize: 15, lineHeight: 1.5, fontWeight: 300, color: 'rgb(245 240 226 / 84%)' }}
      />
      {v.ouSeja && (
        <Editavel
          as="p"
          id={`veiculo.${v.id}.ouSeja`}
          campo={`Ou seja · ${v.nome}`}
          padrao={v.ouSeja}
          style={{ margin: '10px 0 0', paddingLeft: 12, borderLeft: '2px solid rgb(226 255 106 / 55%)', fontSize: 15, lineHeight: 1.45, fontWeight: 400, color: 'var(--areia)' }}
        />
      )}
      {v.previsto && (
        // o que ainda vai ao ar pelos planos do Fim de Ano (Escala e Cálix)
        // rótulo na mesma linha do texto: o cartão ganha uma linha para o gráfico
        <p style={{ flexShrink: 0, margin: '12px 0 0', fontSize: 14, lineHeight: 1.45, fontWeight: 300, color: 'rgb(245 240 226 / 84%)' }}>
          <span style={{ marginRight: 8, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--verde-neon)' }}>No plano do Fim de Ano</span>
          <Editavel id={`veiculo.${v.id}.previsto`} campo={`Plano do Fim de Ano · ${v.nome}`} padrao={v.previsto.texto} />
        </p>
      )}

      {v.grafico && linhasGrafico.linhas > 0 && (
        <>
          {/* empurra o gráfico para baixo, sem nunca encostar no texto */}
          <div style={{ flex: '1 0 14px' }} />
          <Grafico g={v.grafico} largura={LARGURA} variante="compacto" maxLinhas={linhasGrafico.linhas} style={{ paddingTop: 12, borderTop: LINHA }} />
        </>
      )}

      <div style={{ marginTop: v.grafico && linhasGrafico.linhas > 0 ? 16 : 'auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}>
        <SeloRecomendacao tipo={v.recomendacao}>
          <Editavel id={`veiculo.${v.id}.recomendacao`} campo={`Custo-benefício · ${v.nome}`} padrao={RECOMENDACAO[v.recomendacao].rotulo} />
        </SeloRecomendacao>
        {v.fonte && (
          <span style={{ fontSize: 12, color: TEXTO_FRACO, textAlign: 'right' }}>
            {pct(v.cobertura, 0)} da PI com entrega {v.fonte === 'Comprovante' ? 'comprovada' : v.fonte === 'Relatório do veículo' ? 'informada' : 'medida'}
            <br />
            fonte: {FONTE[v.fonte]}
            {v.comRelatorio ? ' e relatório do veículo' : ''}
          </span>
        )}
      </div>
    </div>
  )
}

export function ParVeiculos({ ids }: { ids: string[] }) {
  const vs = ids.map((id) => s.veiculos.find((v) => v.id === id)).filter((v): v is Veiculo => !!v)
  return (
    <Palco veu="nenhum" textura="/assets/mosaico-5.jpg">
      {vs[0] && <Cartao v={vs[0]} left={MARGEM} />}
      {vs[1] && (
        <>
          <div aria-hidden="true" style={{ position: 'absolute', left: 640, top: 70, width: 1, height: 560, background: 'rgb(245 240 226 / 14%)' }} />
          <Cartao v={vs[1]} left={1280 - MARGEM - LARGURA} />
        </>
      )}
      <Assinatura periodo={String(s.ano)} secao={`${SECAO} · Por veículo`} />
    </Palco>
  )
}

/** Veículos com cartão, na ordem do deck (meio, depois investimento), em pares. */
export function paresDeVeiculos(): { ids: string[]; titulo: string }[] {
  const lista = s.veiculos.filter((v) => v.noDeck)
  const pares: { ids: string[]; titulo: string }[] = []
  for (let i = 0; i < lista.length; i += 2) {
    const par = lista.slice(i, i + 2)
    pares.push({ ids: par.map((v) => v.id), titulo: par.map((v) => v.nome).join(' e ') })
  }
  return pares
}
