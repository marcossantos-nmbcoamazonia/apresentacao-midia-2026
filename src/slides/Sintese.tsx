/**
 * Resultados positivos e alertas, dois por slide como no deck de 2025, e os
 * divisores de seção. Títulos e textos vêm da extração e são editáveis.
 */
import { snapshot, type ItemDestaque } from '../data/snapshot'
import { Editavel } from '../textos/Textos'
import { Assinatura, Eyebrow, Folhagem, MARGEM, Nota, Palco } from './editorial'
import { SECAO } from './Abertura'
import { Grafico } from './Grafico'
import { brl, COR_PIOR, RECOMENDACAO } from './ui'

const s = snapshot

/** Com dois itens no slide, o gráfico de cada um fica embaixo do texto (`grafico`). */
function Item({ item, numero, cor, grafico = false }: { item: ItemDestaque; numero: number; cor: string; grafico?: boolean }) {
  return (
    <div style={{ borderTop: `2px solid ${cor}`, paddingTop: 20, height: 490, display: 'flex', flexDirection: 'column' }}>
      <div style={{ fontSize: 15, fontWeight: 700, letterSpacing: '0.1em', color: cor }}>{String(numero).padStart(2, '0')}</div>
      <Editavel
        as="p"
        id={`${item.id}.titulo`}
        campo="Título"
        padrao={item.titulo}
        style={{ margin: '16px 0 0', fontSize: 38, lineHeight: 1.12, fontWeight: 400, letterSpacing: '-0.02em', color: 'var(--areia)' }}
      />
      <Editavel
        as="p"
        id={`${item.id}.texto`}
        campo="Texto"
        padrao={item.texto}
        style={{ margin: '22px 0 0', fontSize: 20, lineHeight: 1.5, fontWeight: 300, color: 'rgb(245 240 226 / 82%)' }}
      />
      {item.ouSeja && (
        <Editavel
          as="p"
          id={`${item.id}.ouSeja`}
          campo="Ou seja"
          padrao={item.ouSeja}
          destaque={cor}
          style={{ margin: '14px 0 0', paddingLeft: 14, borderLeft: `2px solid ${cor}`, fontSize: 19, lineHeight: 1.45, fontWeight: 400, color: 'var(--areia)' }}
        />
      )}
      {item.valor != null && (
        <div style={{ marginTop: 22, fontSize: 14, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'rgb(245 240 226 / 50%)' }}>
          {brl(item.valor)} de investimento envolvido
        </div>
      )}
      {grafico && item.grafico && (
        <div style={{ marginTop: 'auto', height: 150 }}>
          <Grafico g={item.grafico} largura={524} variante="compacto" colunaRotulo={0.44} maxLinhas={5} />
        </div>
      )}
    </div>
  )
}

function PaginaItens({ tipo, itens, pagina }: { tipo: 'positivos' | 'alertas'; itens: ItemDestaque[]; pagina: number }) {
  const positivo = tipo === 'positivos'
  const cor = positivo ? 'var(--lima)' : COR_PIOR
  return (
    <Palco veu="nenhum" textura={positivo ? '/assets/mosaico-2.jpg' : '/assets/mosaico-4.jpg'}>
      <div style={{ position: 'absolute', left: MARGEM, top: 56 }}>
        <Eyebrow cor={cor}>{positivo ? 'Resultados positivos' : 'Alertas'}</Eyebrow>
      </div>
      <div style={{ position: 'absolute', left: MARGEM, right: MARGEM, top: 150, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 64 }}>
        {itens.map((it, i) => (
          <Item key={it.id} item={it} numero={pagina * 2 + i + 1} cor={cor} grafico={itens.length > 1} />
        ))}
        {/* item sozinho no slide: o gráfico ocupa a coluna da direita, maior */}
        {itens.length === 1 && itens[0].grafico && (
          <div style={{ borderTop: `1px solid rgb(245 240 226 / 14%)`, paddingTop: 20 }}>
            <Grafico g={itens[0].grafico} largura={524} variante="amplo" colunaRotulo={0.46} />
          </div>
        )}
      </div>
      <Assinatura periodo={String(s.ano)} secao={SECAO} />
    </Palco>
  )
}

/** Páginas de dois itens: uma função de slide por página. */
export function paginas(tipo: 'positivos' | 'alertas'): (() => React.ReactNode)[] {
  const lista = tipo === 'positivos' ? s.positivos : s.alertas
  const out: (() => React.ReactNode)[] = []
  for (let i = 0; i < lista.length; i += 2) {
    const itens = lista.slice(i, i + 2)
    const pagina = i / 2
    out.push(() => <PaginaItens tipo={tipo} itens={itens} pagina={pagina} />)
  }
  return out
}

// ------------------------------------------------------------- divisores

export function Divisor({ id, titulo, subtitulo, foto, posicao, children }: { id: string; titulo: string; subtitulo: string; foto: string; posicao: string; children?: React.ReactNode }) {
  return (
    <Palco foto={foto} alt="" posicao={posicao} veu="esquerda" escurecer={0.2}>
      <Folhagem lado="direita" largura={700} opacidade={0.85} />
      <div style={{ position: 'absolute', left: MARGEM, top: 220, width: 760 }}>
        <Eyebrow>{s.ano}</Eyebrow>
        <Editavel
          as="h2"
          id={`${id}.titulo`}
          campo="Título do divisor"
          padrao={titulo}
          style={{ margin: '18px 0 0', fontSize: 96, lineHeight: 0.98, fontWeight: 300, letterSpacing: '-0.04em', color: 'var(--areia)' }}
        />
        <div style={{ width: 96, height: 3, background: 'var(--verde-neon)', margin: '30px 0 22px' }} />
        <Editavel
          as="p"
          id={`${id}.subtitulo`}
          campo="Subtítulo do divisor"
          padrao={subtitulo}
          style={{ margin: 0, fontSize: 21, lineHeight: 1.45, fontWeight: 300, color: 'rgb(245 240 226 / 78%)' }}
        />
        {children}
      </div>
    </Palco>
  )
}

export function DivisorMeios() {
  return (
    <Divisor
      id="divisor.meios"
      titulo="Por meio"
      subtitulo={`${s.meios.length} meios, do investimento à entrega: quanto foi, quanto dá para medir e o que os números dizem.`}
      foto="/assets/produtores.jpg"
      posicao="center 40%"
    />
  )
}

export function DivisorVeiculos() {
  const itens: (keyof typeof RECOMENDACAO)[] = ['continuar', 'avaliar', 'nao-recomendado', 'solicitar-metricas']
  // o selo do jornal só entra na legenda quando algum cartão o usa
  if (s.veiculos.some((v) => v.noDeck && v.recomendacao === 'entrega-comprovada')) itens.push('entrega-comprovada')
  const regra: Record<string, string> = {
    continuar: 'custo abaixo do grupo e resposta acima do benchmark, em pelo menos metade da PI',
    avaliar: 'dentro do esperado ou com sinais para os dois lados',
    'nao-recomendado': 'entrega abaixo de 90% ou custo acima de 2× a mediana',
    'solicitar-metricas': 'sem relatório de entrega, ou com menos de 1/4 da PI medida',
    'entrega-comprovada': 'jornal com comprovante de veiculação conferido',
  }
  return (
    <Divisor
      id="divisor.veiculos"
      titulo="Por veículo"
      subtitulo={`Os ${s.veiculos.filter((v) => v.noDeck).length} veículos com mais investimento, cada um com a leitura da entrega e o custo-benefício.`}
      foto="/assets/retrato-1.jpg"
      posicao="62% 26%"
    >
      <div style={{ marginTop: 34, display: 'grid', gridTemplateColumns: '250px 1fr', rowGap: 10, columnGap: 16, alignItems: 'center' }}>
        {itens.map((k) => (
          <div key={k} style={{ display: 'contents' }}>
            <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: RECOMENDACAO[k].cor === 'var(--verde-noite)' || RECOMENDACAO[k].cor === '#3a0f05' ? RECOMENDACAO[k].fundo : RECOMENDACAO[k].cor }}>
              {RECOMENDACAO[k].rotulo}
            </span>
            <span style={{ fontSize: 14, color: 'rgb(245 240 226 / 72%)' }}>{regra[k]}</span>
          </div>
        ))}
      </div>
      <Nota style={{ marginTop: 18, maxWidth: 700 }}>
        Investimento: PIs de {s.ano} da base consolidada. Entrega: AdServer, plataformas, GA4 e planos de mídia, cruzados pelo veículo.
      </Nota>
    </Divisor>
  )
}
