/**
 * Um slide por meio: quanto foi investido, quanto tem entrega medida, os
 * números de entrega e os principais veículos com a leitura de cada um.
 */
import { snapshot, type Meio, type MeioId } from '../data/snapshot'
import { Editavel } from '../textos/Textos'
import { Assinatura, MARGEM, Nota, NumeroHeroi, Palco } from './editorial'
import { SECAO } from './Abertura'
import { Grafico } from './Grafico'
import { brl, brlCheio, Cabecalho, COR_PIOR, formatarKpi, LINHA, pct, Selo, TEXTO_FRACO } from './ui'

const s = snapshot
const TEXTURA: Record<MeioId, string> = {
  internet: '/assets/mosaico-1.jpg',
  exterior: '/assets/mosaico-2.jpg',
  tv: '/assets/mosaico-3.jpg',
  impressos: '/assets/mosaico-4.jpg',
  radio: '/assets/mosaico-5.jpg',
}

function tituloPadrao(m: Meio): string {
  const c = m.contagem
  if (m.id === 'radio') return `*${brl(m.investimento)}* em ${m.veiculos} emissoras e grupos`
  if (m.id === 'impressos') {
    const comprovacao = m.cobertura >= 0.995 ? 'com todas as entregas comprovadas' : m.cobertura > 0 ? `com ${pct(m.cobertura, 0)} das entregas comprovadas` : 'sem comprovação de entrega'
    return `*${brl(m.investimento)}* em jornal, ${comprovacao}`
  }
  const partes = [c.destaque && `${c.destaque} em destaque`, c.atencao && `${c.atencao} com ponto de atenção`].filter(Boolean)
  return `*${brl(m.investimento)}* em ${m.veiculos} ${m.id === 'tv' ? 'grupos e canais' : m.id === 'exterior' ? 'fornecedores' : 'veículos'}${partes.length ? `: ${partes.join(' e ')}` : ''}`
}

export function MeioSlide({ id }: { id: MeioId }) {
  const m = s.meios.find((x) => x.id === id)
  if (!m) return null
  const linhas = m.principais
  const max = Math.max(...linhas.map((l) => l.investimento), 1)
  // cada nota embaixo do selo ocupa uma linha a mais: com muitas, as linhas ficam mais baixas
  const altura = linhas.filter((l) => l.ponto || l.previsto).length > 4 ? 34 : 38
  return (
    <Palco veu="nenhum" textura={TEXTURA[id]}>
      <Cabecalho secao={`Por meio · ${m.rotulo}`} largura={1112} tamanho={34} titulo={<Editavel id={`meio.${id}.titulo`} campo="Título" padrao={tituloPadrao(m)} />} />

      {/* coluna esquerda: investimento, cobertura e entrega */}
      <div style={{ position: 'absolute', left: MARGEM, top: 168, width: 470 }}>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--verde-neon)' }}>Investido</div>
        <NumeroHeroi valor={m.investimento} formatar={(n) => brl(n)} tamanho={64} titulo={brlCheio(m.investimento)} style={{ marginTop: 10 }} />
        <div style={{ fontSize: 15, color: 'rgb(245 240 226 / 70%)', marginTop: 10 }}>
          {pct(m.participacao, 0)} do total · {m.campanhas} campanhas
          {m.emVeiculacao > 0 ? ` · ${brl(m.emVeiculacao)} em veiculação` : ''}
        </div>
        <div style={{ marginTop: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: TEXTO_FRACO }}>
            <span>Com entrega medida</span>
            <span style={{ color: 'var(--areia)', fontWeight: 600 }}>{pct(m.cobertura, 0)}</span>
          </div>
          <div aria-hidden="true" style={{ marginTop: 6, height: 6, borderRadius: 3, background: 'rgb(245 240 226 / 12%)', overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${Math.min(m.cobertura, 1) * 100}%`, background: 'var(--lima)' }} />
          </div>
        </div>
        {m.entrega.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 20px', marginTop: 22 }}>
            {m.entrega.map((k) => (
              <div key={k.rotulo} style={{ borderTop: LINHA, paddingTop: 8 }}>
                <div style={{ fontSize: 10.5, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: TEXTO_FRACO }}>{k.rotulo}</div>
                <div style={{ fontSize: 24, fontWeight: 600, color: 'var(--areia)', marginTop: 4, fontVariantNumeric: 'tabular-nums' }}>{formatarKpi(k)}</div>
              </div>
            ))}
          </div>
        )}
        <Editavel
          as="p"
          id={`meio.${id}.texto`}
          campo="Leitura do meio"
          padrao={m.texto}
          style={{ margin: '20px 0 0', fontSize: 14.5, lineHeight: 1.5, fontWeight: 300, color: 'rgb(245 240 226 / 82%)' }}
        />
      </div>

      {/* coluna direita: principais veículos */}
      <div style={{ position: 'absolute', left: 620, top: 168, width: 1280 - 620 - MARGEM }}>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--verde-neon)', marginBottom: 8 }}>
          Principais veículos
        </div>
        {linhas.map((l) => (
          <div key={l.id} style={{ borderTop: LINHA }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 150px 110px', columnGap: 14, alignItems: 'center', height: altura }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 14.5, color: 'var(--areia)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{l.nome}</div>
              <div aria-hidden="true" style={{ marginTop: 4, height: 3, width: `${(l.investimento / max) * 100}%`, background: 'rgb(226 255 106 / 45%)', borderRadius: 2 }} />
            </div>
            <div style={{ textAlign: 'right', fontSize: 15, fontWeight: 600, color: 'var(--lima)', fontVariantNumeric: 'tabular-nums' }}>{brlCheio(l.investimento)}</div>
            <div style={{ textAlign: 'right' }}>{l.status ? <Selo status={l.status} compacto /> : <span style={{ color: TEXTO_FRACO, fontSize: 12 }}>no meio</span>}</div>
          </div>
          {/* logo abaixo do selo: o que olhar (em atenção) e o que o plano do Fim de Ano ainda prevê */}
          {(l.ponto || l.previsto) && (
            <div style={{ margin: '-5px 0 0', paddingBottom: 7, textAlign: 'right', fontSize: 12, lineHeight: 1.3 }}>
              {l.ponto && <Editavel id={`meio.${id}.ponto.${l.id}`} campo={`Ponto de atenção · ${l.nome}`} padrao={l.ponto} style={{ color: COR_PIOR }} />}
              {l.ponto && l.previsto && <span style={{ color: TEXTO_FRACO }}> · </span>}
              {l.previsto && <Editavel id={`meio.${id}.previsto.${l.id}`} campo={`Plano do Fim de Ano · ${l.nome}`} padrao={l.previsto} style={{ color: 'var(--verde-neon)' }} />}
            </div>
          )}
          </div>
        ))}
        {/* poucos veículos: a quebra por campanha completa a coluna */}
        {m.principais.length <= 4 && m.grafico.linhas.length >= 2 && (
          <Grafico g={m.grafico} largura={1280 - 620 - MARGEM} variante="amplo" colunaRotulo={0.42} style={{ marginTop: 34 }} />
        )}
        {m.outroUnico ? (
          <Nota style={{ marginTop: 10 }}>
            e também {m.outroUnico.nome}, com {brlCheio(m.outroUnico.investimento)}
          </Nota>
        ) : m.outros > 0 && <Nota style={{ marginTop: 10 }}>e mais {m.outros} {m.id === 'radio' ? (m.outros === 1 ? 'emissora' : 'emissoras e grupos') : m.outros === 1 ? 'veículo' : 'veículos'} de menor valor</Nota>}
      </div>
      <Assinatura periodo={String(s.ano)} secao={SECAO} />
    </Palco>
  )
}
