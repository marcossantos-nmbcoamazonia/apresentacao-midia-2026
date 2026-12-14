import { snapshot, type GrupoPortais, type Portal, type Programatica } from '../data/snapshot'
import { Assinatura, MARGEM, Nota, Palco } from './editorial'
import { brl, brlUnit, Cabecalho, COR_PIOR, Entrega, FaixaKpis, inteiro, maiuscula, pct, qtd, Selo, Tabela, TEXTO_FRACO, type Coluna } from './ui'

const s = snapshot
const juntarNomes = (n: string[]) => (n.length <= 1 ? n.join('') : `${n.slice(0, -1).join(', ')} e ${n[n.length - 1]}`)

const lista = (nomes: string[]) =>
  nomes.length <= 1 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`

/** Rótulo de entrega: diária em dias, CPC em cliques, CPM em %. */
function rotuloEntrega(p: Portal | Programatica): string | undefined {
  const pior = [...p.contratos].filter((c) => c.pacing != null).sort((a, b) => (a.pacing ?? 0) - (b.pacing ?? 0))[0]
  if (!pior) return undefined
  if (pior.tipo === 'DIARIA') return `${inteiro(pior.entregue)}/${inteiro(pior.contratado)} d`
  return pct(pior.pacing, 0)
}

function corCpm(cpm: number | null, mediana: number | null) {
  if (cpm == null || mediana == null) return 'var(--areia)'
  if (cpm <= mediana) return 'var(--lima)'
  if (cpm > 2 * mediana) return COR_PIOR
  return 'var(--areia)'
}
function corTaxa(v: number | null, ref: number | null, piso: number) {
  if (v == null || ref == null) return 'var(--areia)'
  if (v >= ref) return 'var(--lima)'
  if (v < piso * ref) return COR_PIOR
  return 'var(--areia)'
}

function colunasPortais(g: GrupoPortais, compacto: boolean): Coluna<Portal>[] {
  const b = g.benchmark
  return [
    {
      titulo: 'Veículo',
      largura: '1fr',
      render: (p) => (
        <span>
          {p.nome}
          {p.campanhas.length > 0 && !compacto && (
            <span style={{ fontSize: 11, color: TEXTO_FRACO, marginLeft: 8 }}>{p.campanhas.map((c) => (c.startsWith('Capital') ? 'CG' : 'Custeio')).filter((v, i, a) => a.indexOf(v) === i).join(' + ')}</span>
          )}
        </span>
      ),
    },
    { titulo: 'Investimento', largura: '104px', alinhar: 'right', render: (p) => (p.investimento ? brl(p.investimento) : <span style={{ color: TEXTO_FRACO }}>—</span>) },
    { titulo: 'Impressões', largura: '82px', alinhar: 'right', render: (p) => qtd(p.impressoes) },
    { titulo: 'Entrega', largura: '118px', alinhar: 'right', render: (p) => <Entrega pacing={p.pacing} rotulo={rotuloEntrega(p)} /> },
    { titulo: 'CPM efetivo', largura: '92px', alinhar: 'right', render: (p) => <span style={{ color: corCpm(p.cpm, g.medianaCpm) }}>{brlUnit(p.cpm)}</span> },
    { titulo: 'Viewability', largura: '84px', alinhar: 'right', render: (p) => <span style={{ color: p.impressoes >= 50_000 ? corTaxa(p.va, b.va, 0.6) : 'var(--areia)' }}>{pct(p.va, 0)}</span> },
    { titulo: 'CTR', largura: '64px', alinhar: 'right', render: (p) => <span style={{ color: p.impressoes >= 50_000 ? corTaxa(p.ctr, b.ctr, 0.5) : 'var(--areia)' }}>{pct(p.ctr, 2)}</span> },
    { titulo: 'Sessões', largura: '62px', alinhar: 'right', render: (p) => (p.sessoes ? inteiro(p.sessoes) : <span style={{ color: TEXTO_FRACO }}>—</span>) },
    { titulo: 'Leitura', largura: '104px', alinhar: 'right', render: (p) => <Selo status={p.status} compacto /> },
  ]
}

function SlidePortais({ grupo, rotulo }: { grupo: GrupoPortais; rotulo: 'nacionais' | 'regionais' }) {
  const k = grupo.kpis
  const b = grupo.benchmark
  const bons = grupo.linhas.filter((p) => p.status === 'destaque').map((p) => p.nome.replace(/ \(.*\)/, ''))
  const ruins = grupo.linhas.filter((p) => p.status === 'atencao')
  const ruinsInvest = ruins.reduce((a, p) => a + p.investimento, 0)
  const compacto = grupo.linhas.length > 17
  const topo = 214
  const altura = Math.min(27, Math.floor((612 - topo - 24) / grupo.linhas.length))

  return (
    <Palco veu="nenhum" textura={rotulo === 'nacionais' ? '/assets/mosaico-2.jpg' : '/assets/mosaico-4.jpg'}>
      <Cabecalho
        secao={`Portais ${rotulo} · AdServer`}
        tamanho={32}
        largura={1112}
        titulo={
          <>
            <span style={{ color: 'var(--lima)' }}>{lista(bons)}</span> se destacaram, mas {ruins.length} portais ({brl(ruinsInvest)}) ficaram abaixo
          </>
        }
      />
      <FaixaKpis
        top={128}
        tamanho={22}
        itens={[
          { rotulo: 'Investimento', valor: brl(k.investimento), detalhe: `${k.veiculos} veículos` },
          { rotulo: 'Impressões', valor: qtd(k.impressoes) },
          { rotulo: 'CPM efetivo', valor: brlUnit(k.cpm), detalhe: `mediana ${brlUnit(grupo.medianaCpm)}` },
          { rotulo: 'Viewability', valor: pct(k.va, 1), detalhe: `2025: ${pct(b.va, 1)}`, cor: k.va != null && k.va >= b.va ? 'var(--lima)' : COR_PIOR },
          { rotulo: 'CTR', valor: pct(k.ctr, 2), detalhe: `2025: ${pct(b.ctr, 2)}`, cor: k.ctr != null && k.ctr >= b.ctr ? 'var(--lima)' : COR_PIOR },
          { rotulo: 'Sessões no site', valor: qtd(k.sessoes), detalhe: 'GA4, UTM do veículo' },
        ]}
      />
      <Tabela
        top={topo}
        alturaLinha={altura}
        fonte={altura < 24 ? 12.5 : 13.5}
        colunas={colunasPortais(grupo, compacto)}
        linhas={grupo.linhas}
        chave={(p) => p.chave}
        dica={(p) => [...p.motivos, p.observacao].filter(Boolean).join(' · ')}
      />
      <Nota style={{ position: 'absolute', left: MARGEM, top: 622, width: 1112 }}>
        Verde-lima: melhor que a referência (mediana de CPM do grupo e benchmark de 2025). Salmão: CPM acima de 2× a mediana, viewability abaixo de 60%
        ou CTR abaixo da metade do benchmark. Nas compras por diária, a entrega conta os dias com mais de 100 impressões.
        {rotulo === 'nacionais' ? ' O investimento soma projetos e propostas da Escala.' : ' Os 20 portais da Etapa 2 esperam a volta do AdServer 00px.'}
      </Nota>
      <Assinatura periodo={String(s.ano)} secao="Mídias contratadas" />
    </Palco>
  )
}

export const PortaisNacionais = () => <SlidePortais grupo={s.portais.nacional} rotulo="nacionais" />
export const PortaisRegionais = () => <SlidePortais grupo={s.portais.regional} rotulo="regionais" />

export function ProgramaticaSlide() {
  const linhas = s.programatica
  const b = s.benchmark.programatica
  const medidos = linhas.filter((p) => !p.pendente && !p.semMedicao)
  const semDado = linhas.filter((p) => p.pendente || p.semMedicao)
  const invest = linhas.reduce((a, p) => a + p.investimento, 0)
  const investSem = semDado.reduce((a, p) => a + p.investimento, 0)

  const colunas: Coluna<Programatica>[] = [
    {
      titulo: 'Veículo',
      largura: '200px',
      render: (p) => (
        <div style={{ lineHeight: 1.15 }}>
          <div style={{ fontSize: 13.5, fontWeight: 500 }}>{p.nome}</div>
          <div style={{ fontSize: 10.5, color: TEXTO_FRACO }}>{p.campanha} · {p.formato}</div>
        </div>
      ),
    },
    { titulo: 'Investimento', largura: '92px', alinhar: 'right', render: (p) => (p.investimento ? brl(p.investimento) : <span style={{ color: TEXTO_FRACO }}>no pacote</span>) },
    { titulo: 'Entrega', largura: '104px', alinhar: 'right', render: (p) => <Entrega pacing={p.pacing} rotulo={rotuloEntrega(p)} /> },
    {
      titulo: 'Custo efetivo',
      largura: '96px',
      alinhar: 'right',
      render: (p) =>
        p.custo?.valor != null ? (
          <span title={p.custo.rotulo}>
            {brlUnit(p.custo.valor)}
            <span style={{ fontSize: 10, color: TEXTO_FRACO, marginLeft: 4 }}>{p.custo.rotulo.startsWith('CPC') ? 'CPC' : 'CPM'}</span>
          </span>
        ) : (
          <span style={{ color: TEXTO_FRACO }}>—</span>
        ),
    },
    {
      titulo: 'Qualidade',
      largura: '96px',
      alinhar: 'right',
      render: (p) =>
        p.vtr != null ? (
          <span style={{ color: p.vtr >= 0.5 ? 'var(--lima)' : 'var(--areia)' }}>{pct(p.vtr, 0)} <span style={{ fontSize: 10, color: TEXTO_FRACO }}>concl.</span></span>
        ) : p.va != null ? (
          <span style={{ color: b.va != null && p.va >= b.va ? 'var(--lima)' : 'var(--areia)' }}>{pct(p.va, 0)} <span style={{ fontSize: 10, color: TEXTO_FRACO }}>VA</span></span>
        ) : (
          <span style={{ color: TEXTO_FRACO }}>—</span>
        ),
    },
    { titulo: 'Sessões', largura: '64px', alinhar: 'right', render: (p) => (p.sessoes ? inteiro(p.sessoes) : <span style={{ color: TEXTO_FRACO }}>—</span>) },
    { titulo: 'Leitura', largura: '108px', alinhar: 'center', render: (p) => <Selo status={p.status} compacto /> },
    {
      titulo: 'Por quê',
      largura: '1fr',
      quebra: true,
      render: (p) => <span style={{ fontSize: 11.5, color: 'rgb(245 240 226 / 74%)' }}>{p.motivos.length ? `${maiuscula(juntarNomes(p.motivos))}.` : ''}</span>,
    },
  ]

  const destaquesProg = medidos.filter((p) => p.status === 'destaque').map((p) => p.nome)
  return (
    <Palco veu="nenhum" textura="/assets/mosaico-5.jpg">
      <Cabecalho
        secao="Programática, áudio e apps"
        tamanho={32}
        largura={1112}
        titulo={
          <>
            {destaquesProg.length ? `${juntarNomes(destaquesProg)} ${destaquesProg.length > 1 ? 'se destacaram' : 'se destacou'}` : 'Nenhum veículo se destacou'}, mas{' '}
            <span style={{ color: COR_PIOR }}>{brl(investSem)}</span> dos {brl(invest)} seguem sem dados de entrega
          </>
        }
      />
      <Tabela
        top={140}
        alturaLinha={37}
        colunas={colunas}
        linhas={linhas}
        chave={(p, i) => `${p.chave}-${i}`}
        dica={(p) => [p.observacao, `Investimento: ${p.investimentoOrigem}`].filter(Boolean).join(' · ')}
      />
      <Nota style={{ position: 'absolute', left: MARGEM, top: 612, width: 1112 }}>
        Benchmark de 2025 (campanha Riqueza): viewability de {pct(b.va, 0)}, CTR de {pct(b.ctr, 2)} e {pct(b.vtr, 0)} dos vídeos vistos até o fim. O custo efetivo
        é o investimento dividido pela entrega medida. As sessões vêm do GA4, pela UTM de cada veículo, só de campanhas de 2026. O valor do IDEAL saiu da
        proposta “Internet Programática” da Escala, a única sem veículo nomeado.
      </Nota>
      <Assinatura periodo={String(s.ano)} secao="Mídias contratadas" />
    </Palco>
  )
}
