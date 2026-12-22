/**
 * Fechamento: próximos passos (rever os veículos em atenção e fechar o Fim de
 * Ano, editáveis) e o obrigado.
 */
import type { CSSProperties, ReactNode } from 'react'
import { snapshot, type Grafico as GraficoDados } from '../data/snapshot'
import { Editavel } from '../textos/Textos'
import { Assinatura, Eyebrow, Folhagem, MARGEM, Nota, Palco } from './editorial'
import { SECAO } from './Abertura'
import { Grafico } from './Grafico'
import { brl, Cabecalho, COR_PIOR, dataCurta, LINHA } from './ui'

const s = snapshot
const juntar = (l: string[]) => (l.length <= 1 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}`)

function proximosPassos(): { id: string; titulo: string; texto: string }[] {
  const atencao = s.veiculos.filter((v) => v.status === 'atencao' && v.noDeck).sort((a, b) => b.investimento - a.investimento)
  const out: { id: string; titulo: string; texto: string }[] = []
  if (atencao.length) {
    out.push({
      id: 'proximo.rever',
      titulo: 'Rever antes de renovar',
      texto: `${juntar(atencao.slice(0, 5).map((v) => v.nome))}: entrega abaixo do contratado ou custo bem acima do grupo.`,
    })
  }
  if (s.financeiro.emVeiculacao > 0) {
    out.push({
      id: 'proximo.fim-de-ano',
      titulo: 'Fechar a leitura do Fim de Ano',
      texto: `${brl(s.financeiro.emVeiculacao)} ainda em veiculação. Os veículos entram na avaliação quando os relatórios fecharem.`,
    })
  }
  return out
}

/** "Rever antes de renovar": cada veículo, o ponto principal e o que pedir. */
function TabelaRevisao() {
  const vs = s.veiculos.filter((v) => v.status === 'atencao' && v.noDeck && v.revisao).sort((a, b) => b.investimento - a.investimento).slice(0, 5)
  const grade = '150px 80px 1fr 1fr'
  const cab: CSSProperties = { fontSize: 10.5, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--verde-neon)' }
  const corta: CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }
  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: grade, columnGap: 14, paddingBottom: 7 }}>
        <span style={cab}>Veículo</span>
        <span style={{ ...cab, textAlign: 'right' }}>PI</span>
        <span style={cab}>Ponto principal</span>
        <span style={cab}>Pedir na renovação</span>
      </div>
      {vs.map((v) => (
        <div key={v.id} title={`${v.nome}: ${v.revisao!.ponto} → ${v.revisao!.pedir}`} style={{ display: 'grid', gridTemplateColumns: grade, columnGap: 14, alignItems: 'center', height: 30, borderTop: LINHA, fontSize: 13 }}>
          <span style={{ ...corta, color: 'var(--areia)' }}>{v.nome}</span>
          <span style={{ textAlign: 'right', color: 'var(--areia)', fontVariantNumeric: 'tabular-nums' }}>{brl(v.investimento)}</span>
          <span style={{ ...corta, color: 'rgb(245 240 226 / 72%)' }}>
            <span aria-hidden="true" style={{ display: 'inline-block', width: 7, height: 7, borderRadius: 999, background: COR_PIOR, marginRight: 7, verticalAlign: '1px' }} />
            {v.revisao!.ponto}
          </span>
          <span style={{ ...corta, color: 'var(--areia)', fontWeight: 500 }}>{v.revisao!.pedir.charAt(0).toUpperCase() + v.revisao!.pedir.slice(1)}</span>
        </div>
      ))}
    </div>
  )
}

/** "Fechar a leitura do Fim de Ano": o que está no ar, por meio, e até quando. */
function graficoFimDeAno(): GraficoDados | null {
  const linhas = s.meios
    .filter((m) => m.emVeiculacao > 0)
    .sort((a, b) => b.emVeiculacao - a.emVeiculacao)
    .map((m) => ({ rotulo: m.rotulo, valor: m.emVeiculacao, tom: 'neutro' as const }))
  if (!linhas.length) return null
  const camps = s.financeiro.campanhasEmVeiculacao
  const fim = camps.map((c) => c.fim).filter(Boolean).sort().pop()
  const veiculosNoAr = s.veiculos.filter((v) => v.emVeiculacao > 0).length
  return {
    titulo: 'Em veiculação, por meio',
    tipo: 'barras',
    unidade: 'brl',
    linhas,
    nota: `${camps.map((c) => c.nome).join(', ')}${fim ? `, no ar até ${dataCurta(fim)}` : ''}: ${veiculosNoAr} veículos com parte da PI ainda em veiculação.`,
  }
}

export function ProximosPassos() {
  const passos = proximosPassos()
  const fimDeAno = graficoFimDeAno()
  const visual: Record<string, ReactNode> = {
    'proximo.rever': <TabelaRevisao />,
    'proximo.fim-de-ano': fimDeAno && <Grafico g={fimDeAno} largura={640} variante="compacto" colunaRotulo={0.3} />,
  }
  return (
    <Palco veu="nenhum" textura="/assets/mosaico-3.jpg">
      <Cabecalho secao="Próximos passos" tamanho={34} largura={1112} titulo={<Editavel id="proximos.titulo" campo="Título" padrao="O que fazer *antes das próximas contratações*" />} />
      <div style={{ position: 'absolute', left: MARGEM, top: 156, width: 1112 }}>
        {passos.map((p, i) => (
          <div key={p.id} style={{ display: 'grid', gridTemplateColumns: '44px 330px 1fr', columnGap: 0, padding: '18px 0 22px', borderTop: LINHA }}>
            <span style={{ fontSize: 20, fontWeight: 700, color: 'var(--lima)' }}>{i + 1}</span>
            <div style={{ paddingRight: 36 }}>
              <Editavel as="div" id={`${p.id}.titulo`} campo="Passo" padrao={p.titulo} style={{ fontSize: 19, fontWeight: 600, color: 'var(--areia)' }} />
              <Editavel as="div" id={`${p.id}.texto`} campo="Detalhe do passo" padrao={p.texto} style={{ fontSize: 15, lineHeight: 1.45, color: 'rgb(245 240 226 / 72%)', marginTop: 6 }} />
            </div>
            <div style={{ minWidth: 0 }}>{visual[p.id]}</div>
          </div>
        ))}
      </div>
      <Nota style={{ position: 'absolute', left: MARGEM, top: 640, width: 1112 }}>
        Dados extraídos em {dataCurta(s.geradoEm)} · Investimento: base consolidada Cálix e Escala (PIs de {s.ano}, sem o saldo de {s.ano - 1}).
      </Nota>
      <Assinatura periodo={String(s.ano)} secao={SECAO} />
    </Palco>
  )
}

export function Obrigado() {
  return (
    <Palco foto="/assets/retrato-2.jpg" alt="Retrato amazônida em luz natural" posicao="70% 30%" veu="esquerda" escurecer={0.2}>
      <Folhagem lado="direita" largura={760} opacidade={0.9} />
      <img
        src="/assets/logo-basa-claro.png"
        alt="Banco da Amazônia"
        style={{ position: 'absolute', left: MARGEM, top: 62, width: 300, height: 52, objectFit: 'contain' }}
      />
      <div style={{ position: 'absolute', left: MARGEM, top: 270, width: 700 }}>
        <Eyebrow>Núcleo de Mídia</Eyebrow>
        <Editavel
          as="h2"
          id="obrigado.titulo"
          campo="Título"
          padrao="Obrigado"
          style={{ margin: '18px 0 0', fontSize: 110, lineHeight: 0.96, fontWeight: 300, letterSpacing: '-0.045em', color: 'var(--areia)' }}
        />
        <div style={{ width: 96, height: 3, background: 'var(--verde-neon)', margin: '30px 0 0' }} />
      </div>
    </Palco>
  )
}
