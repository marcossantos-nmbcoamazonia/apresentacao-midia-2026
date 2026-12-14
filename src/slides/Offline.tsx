import { snapshot, type LinhaOffline, type Status } from '../data/snapshot'
import { Assinatura, MARGEM, Nota, Palco } from './editorial'
import { brl, brlUnit, Cabecalho, COR_PIOR, FaixaKpis, inteiro, qtd, Selo, Tabela, TEXTO_FRACO, type Coluna } from './ui'

const s = snapshot
const SIGLA: Record<string, string> = {
  'Capital de Giro': 'Capital de Giro',
  'Capital de Giro · Etapa 2': 'CG · Etapa 2',
  'Custeio Agrícola': 'Custeio',
  'Círio 2026': 'Círio',
}
const sigla = (c: string) => SIGLA[c] ?? c
const CURTA: Record<string, string> = { 'Capital de Giro': 'CG', 'Capital de Giro · Etapa 2': 'CG E2', 'Custeio Agrícola': 'Custeio', 'Círio 2026': 'Círio' }
const MEIO_CURTO: Record<string, string> = { 'MUB (mobiliário urbano)': 'MUB', 'DOOH shopping': 'shopping', 'DOOH aeroporto': 'aeroporto', 'DOOH (painéis)': 'painéis' }

export function TvSlide() {
  const tv = s.offline.tv
  const linhas = tv.linhas
  const colunas: Coluna<LinhaOffline>[] = [
    { titulo: 'Campanha', largura: '150px', render: (l) => <span style={{ color: 'rgb(245 240 226 / 70%)' }}>{sigla(l.campanha)}</span> },
    { titulo: 'Veículo', largura: '1fr', render: (l) => <span style={{ fontWeight: 500 }}>{l.veiculo}</span> },
    { titulo: 'Meio', largura: '130px', render: (l) => <span style={{ color: TEXTO_FRACO }}>{l.meio}</span> },
    { titulo: 'Praças', largura: '64px', alinhar: 'right', render: (l) => inteiro(l.pracas.length) },
    { titulo: 'Inserções', largura: '86px', alinhar: 'right', render: (l) => inteiro(l.quantidade) },
    { titulo: 'Investimento', largura: '112px', alinhar: 'right', render: (l) => brl(l.total) },
    { titulo: 'Custo por inserção', largura: '130px', alinhar: 'right', destaque: true, render: (l) => <span style={{ fontWeight: 600 }}>{brlUnit(l.custoUnitario)}</span> },
  ]
  const altura = Math.min(26, Math.floor(380 / linhas.length))
  return (
    <Palco veu="nenhum" textura="/assets/mosaico-4.jpg">
      <Cabecalho
        secao="TV aberta, fechada e segmentada"
        tamanho={32}
        largura={1112}
        titulo={
          <>
            A TV levou {brl(tv.investimento)} em {inteiro(tv.insercoes)} inserções, mas{' '}
            <span style={{ color: COR_PIOR }}>sem dados de audiência</span>
          </>
        }
      />
      <FaixaKpis
        top={128}
        tamanho={22}
        itens={tv.porCampanha
          .sort((a, b) => b.investimento - a.investimento)
          .map((c) => ({ rotulo: sigla(c.campanha), valor: brl(c.investimento), detalhe: `${inteiro(c.insercoes)} inserções · ${brlUnit(c.investimento / c.insercoes)} cada` }))}
      />
      <Tabela top={212} alturaLinha={altura} fonte={13.5} colunas={colunas} linhas={linhas} chave={(l) => `${l.campanha}-${l.veiculo}-${l.meio}`} dica={(l) => l.pracas.join(', ')} />
      <Nota style={{ position: 'absolute', left: MARGEM, top: 624, width: 1112 }}>
        Fontes: Veiculação Off-line de Capital de Giro e Custeio e Plano de Mídia da Etapa 2 e do Círio. O custo por inserção varia com praça, horário e duração da peça,
        por isso usamos esse número para conferir preço, e não como nota. Como as fontes não trazem GRP/TRP, não dá para dizer se a TV se pagou. É o primeiro dado a pedir às agências.
      </Nota>
      <Assinatura periodo={String(s.ano)} secao="Mídias contratadas" />
    </Palco>
  )
}

export function RadioSlide() {
  const r = s.offline.radio
  const ordenadas = [...r.linhas].filter((l) => l.custoUnitario != null).sort((a, b) => (b.custoUnitario ?? 0) - (a.custoUnitario ?? 0))
  const max = ordenadas[0]?.custoUnitario ?? 1
  const med = r.medianaInsercao ?? 0
  const larguraGrafico = 560
  const alturaGrafico = 330
  const passo = larguraGrafico / ordenadas.length
  return (
    <Palco veu="nenhum" textura="/assets/mosaico-1.jpg">
      <Cabecalho
        secao="Rádio · Custeio Agrícola"
        tamanho={32}
        largura={1112}
        titulo={
          <>
            Das {r.emissoras} emissoras, {r.acimaDaFaixa.length} cobraram{' '}
            <span style={{ color: COR_PIOR }}>mais que o dobro da mediana</span> por inserção
          </>
        }
      />
      <FaixaKpis
        top={128}
        tamanho={24}
        itens={[
          { rotulo: 'Investimento', valor: brl(r.investimento) },
          { rotulo: 'Inserções', valor: inteiro(r.insercoes), detalhe: `${inteiro(Math.round(r.insercoes / r.emissoras))} por emissora, em média` },
          { rotulo: 'Mediana por inserção', valor: brlUnit(med) },
          { rotulo: 'Faixa', valor: `${brlUnit(r.faixa.min)} a ${brlUnit(r.faixa.max)}` },
        ]}
      />
      {/* custo por inserção de cada emissora, do maior para o menor, com a mediana */}
      <div style={{ position: 'absolute', left: MARGEM, top: 232, width: larguraGrafico, height: alturaGrafico }} aria-label="Custo por inserção por emissora">
        {ordenadas.map((l, i) => {
          const h = ((l.custoUnitario ?? 0) / max) * alturaGrafico
          const cor = l.status === 'acima' ? COR_PIOR : l.status === 'abaixo' ? 'var(--lima)' : 'rgb(245 240 226 / 45%)'
          return (
            <div key={l.veiculo} title={`${l.veiculo}: ${brlUnit(l.custoUnitario)} por inserção`} style={{ position: 'absolute', left: i * passo + 1, bottom: 0, width: Math.max(passo - 3, 2), height: h, background: cor, borderRadius: '2px 2px 0 0' }} />
          )
        })}
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: (med / max) * alturaGrafico, borderTop: '1px dashed var(--lima)' }} />
        <div style={{ position: 'absolute', right: 0, bottom: (med / max) * alturaGrafico + 4, fontSize: 11.5, color: 'var(--lima)' }}>mediana {brlUnit(med)}</div>
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: ((2 * med) / max) * alturaGrafico, borderTop: '1px dashed rgb(255 181 158 / 70%)' }} />
        <div style={{ position: 'absolute', right: 0, bottom: ((2 * med) / max) * alturaGrafico + 4, fontSize: 11.5, color: COR_PIOR }}>2× a mediana</div>
      </div>
      <div style={{ position: 'absolute', left: MARGEM, top: 570, width: larguraGrafico, fontSize: 11.5, color: TEXTO_FRACO }}>
        Cada barra é uma emissora, do maior para o menor custo por inserção. Em salmão, as que passaram do dobro da mediana. Em lima, as que ficaram abaixo da metade.
      </div>
      <div style={{ position: 'absolute', left: 720, top: 226, width: 1280 - 720 - MARGEM }}>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: COR_PIOR, marginBottom: 6 }}>Acima de 2× a mediana</div>
        {r.acimaDaFaixa.map((l) => (
          <div key={l.veiculo} style={{ display: 'grid', gridTemplateColumns: '1fr 80px 74px', gap: 10, padding: '6px 0', borderTop: '1px solid rgb(245 240 226 / 12%)', fontSize: 13.5, fontVariantNumeric: 'tabular-nums' }}>
            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{l.veiculo}</span>
            <span style={{ textAlign: 'right', color: 'rgb(245 240 226 / 60%)' }}>{brl(l.total)}</span>
            <span style={{ textAlign: 'right', color: COR_PIOR, fontWeight: 600 }}>{brlUnit(l.custoUnitario)}</span>
          </div>
        ))}
      </div>
      <Nota style={{ position: 'absolute', left: MARGEM, top: 612, width: 1112 }}>
        Fonte: Veiculação Off-line do Custeio. Quase todas as emissoras receberam 30 inserções, então o que muda entre elas é o preço. As fontes não trazem audiência.
        Antes de renovar, vale pedir às agências a audiência das emissoras mais caras para ver se o preço se justifica.
      </Nota>
      <Assinatura periodo={String(s.ano)} secao="Mídias contratadas" />
    </Palco>
  )
}

const UNIDADE: Record<LinhaOffline['unidade'], string> = { impactos: 'impactos', insercoes: 'inserções', faces: 'faces', periodos: 'períodos' }

function statusDooh(l: LinhaOffline): Status {
  if (l.status === 'destaque' || l.status === 'atencao') return l.status
  if (l.status === 'sem-valor') return 'sem-medicao'
  return 'regular'
}

export function DoohSlide() {
  const d = s.offline.dooh
  const impactos = d.linhas.filter((l) => l.unidade === 'impactos')
  const insercoes = d.linhas.filter((l) => l.unidade !== 'impactos')
  const col = (unidade: 'impactos' | 'outros'): Coluna<LinhaOffline>[] => [
    {
      titulo: 'Veículo',
      largura: '1fr',
      render: (l) => (
        <span>
          {l.veiculo} <span style={{ fontSize: 10.5, color: TEXTO_FRACO }}>{CURTA[l.campanha] ?? l.campanha} · {MEIO_CURTO[l.meio] ?? l.meio}</span>
        </span>
      ),
    },
    { titulo: 'Investimento', largura: '84px', alinhar: 'right', render: (l) => (l.total ? brl(l.total) : <span style={{ color: TEXTO_FRACO }}>sem valor</span>) },
    { titulo: unidade === 'impactos' ? 'Impactos' : 'Quantidade', largura: '92px', alinhar: 'right', render: (l) => <span>{qtd(l.quantidade)}{unidade === 'outros' && l.unidade !== 'insercoes' && <span style={{ fontSize: 10, color: TEXTO_FRACO }}> {UNIDADE[l.unidade]}</span>}</span> },
    {
      titulo: unidade === 'impactos' ? 'Custo/mil' : 'Custo/inserção',
      largura: '92px',
      alinhar: 'right',
      destaque: true,
      render: (l) => <span style={{ color: l.status === 'destaque' ? 'var(--lima)' : l.status === 'atencao' ? COR_PIOR : 'var(--areia)' }}>{l.unidade === 'insercoes' || l.unidade === 'impactos' ? brlUnit(l.custoUnitario) : '—'}</span>,
    },
    { titulo: '', largura: '92px', alinhar: 'right', render: (l) => <Selo status={statusDooh(l)} compacto /> },
  ]
  const comCusto = impactos.filter((l) => l.custoUnitario != null).sort((a, b) => (a.custoUnitario ?? 0) - (b.custoUnitario ?? 0))
  const melhor = comCusto[0]
  const pior = comCusto[comCusto.length - 1]
  const larg = (1280 - MARGEM * 2 - 40) / 2
  return (
    <Palco veu="nenhum" textura="/assets/mosaico-3.jpg">
      <Cabecalho
        secao="DOOH e OOH"
        tamanho={32}
        largura={1112}
        titulo={
          <>
            Mil impactos em mídia exterior custaram de{' '}
            <span style={{ color: 'var(--lima)' }}>{brlUnit(melhor?.custoUnitario)} ({melhor?.veiculo})</span> a{' '}
            <span style={{ color: COR_PIOR }}>{brlUnit(pior?.custoUnitario)} ({pior?.veiculo})</span>
          </>
        }
      />
      <div style={{ position: 'absolute', left: MARGEM, top: 134, fontSize: 11, fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--verde-neon)' }}>
        Comprado por impacto · mediana {brlUnit(d.medianaImpactos)} por mil
      </div>
      <Tabela top={156} left={MARGEM} largura={larg} alturaLinha={30} fonte={13} colunas={col('impactos')} linhas={impactos} chave={(l) => `${l.campanha}-${l.veiculo}-${l.meio}`} dica={(l) => l.motivo} />
      <div style={{ position: 'absolute', left: MARGEM + larg + 40, top: 134, fontSize: 11, fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--verde-neon)' }}>
        Comprado por inserção · mediana {brlUnit(d.medianaInsercao)}
      </div>
      <Tabela top={156} left={MARGEM + larg + 40} largura={larg} alturaLinha={Math.min(30, Math.floor(440 / insercoes.length))} fonte={12.5} colunas={col('outros')} linhas={insercoes} chave={(l) => `${l.campanha}-${l.veiculo}-${l.meio}`} dica={(l) => l.motivo} />
      <div style={{ position: 'absolute', left: MARGEM, top: 156 + 30 + impactos.length * 30 + 24, width: larg, fontSize: 13.5, lineHeight: 1.5, color: 'rgb(245 240 226 / 76%)' }}>
        <p style={{ margin: 0 }}>
          O custo por mil impactos serve para comparar mídias de fluxo entre si. Quem passou do dobro da mediana do grupo aparece em salmão, e quem ficou abaixo da metade aparece em lima.
        </p>
        <p style={{ margin: '10px 0 0', color: TEXTO_FRACO, fontSize: 12.5 }}>
          Aeroporto costuma custar mais porque o público é mais qualificado. Ali, o número é um alerta de preço, sem dizer que a mídia foi uma má escolha.
        </p>
      </div>
      <Nota style={{ position: 'absolute', left: MARGEM, top: 628, width: 1112 }}>
        Total em DOOH e OOH: {brl(d.investimento)} (abas Offline e Plano de Mídia). “Sem valor” é linha sem investimento na planilha, como bonificação ou valor lançado em outra ação.
        O NEOOH do Custeio veio como 4 “inserções” por {brl(d.linhas.find((l) => l.unidade === 'periodos')?.total ?? 0)}, então tratamos como período e não comparamos.
      </Nota>
      <Assinatura periodo={String(s.ano)} secao="Mídias contratadas" />
    </Palco>
  )
}
