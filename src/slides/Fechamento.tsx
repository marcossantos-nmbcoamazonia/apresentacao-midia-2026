import type { ReactNode } from 'react'
import { fontesComFalha, snapshot, type Campanha, type ItemSintese } from '../data/snapshot'
import { Assinatura, Eyebrow, Folhagem, MARGEM, Nota, Palco } from './editorial'
import { brl, brlUnit, Cabecalho, COR_PIOR, dataCurta, FaixaKpis, inteiro, LINHA, maiuscula, pct, periodoCurto, qtd, Selo, Tabela, TEXTO_FRACO, type Coluna } from './ui'

const s = snapshot
const ROTULO_SECAO = 'Mídias contratadas'

// ------------------------------------------------------------------ tráfego

type Canal = (typeof s.trafego.porCanal)[number]
type VeiculoSessao = (typeof s.trafego.custoPorSessaoVeiculos)[number]

export function TrafegoSlide() {
  const t = s.trafego
  const canais = t.porCanal.filter((c) => c.custoSessao != null).sort((a, b) => (a.custoSessao ?? 0) - (b.custoSessao ?? 0))
  const semCusto = t.porCanal.filter((c) => c.custoSessao == null)
  const maisBarato = canais[0]
  const veiculos = t.custoPorSessaoVeiculos
  const baratos = veiculos.slice(0, 5)
  const caros = veiculos.slice(-5).reverse()
  const maxCusto = Math.max(...canais.filter((c) => c.sessoes > 100).map((c) => c.custoSessao ?? 0))

  const colunas: Coluna<Canal>[] = [
    { titulo: 'Origem paga', largura: '1fr', render: (c) => <span style={{ fontWeight: 500 }}>{c.canal}</span> },
    { titulo: 'Sessões', largura: '78px', alinhar: 'right', render: (c) => inteiro(c.sessoes) },
    { titulo: 'Investimento', largura: '96px', alinhar: 'right', render: (c) => brl(c.investimento) },
    {
      titulo: 'Custo por sessão',
      largura: '170px',
      alinhar: 'right',
      destaque: true,
      render: (c) =>
        c.sessoes < 100 ? (
          <span style={{ color: TEXTO_FRACO }}>{brlUnit(c.custoSessao)} · sem UTM</span>
        ) : (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, justifyContent: 'flex-end', width: '100%' }}>
            <span style={{ width: 70, height: 5, background: 'rgb(245 240 226 / 10%)', borderRadius: 3, overflow: 'hidden' }} aria-hidden="true">
              <span style={{ display: 'block', height: '100%', width: `${((c.custoSessao ?? 0) / maxCusto) * 100}%`, background: c === maisBarato ? 'var(--lima)' : 'rgb(245 240 226 / 55%)' }} />
            </span>
            <span style={{ minWidth: 62, color: c === maisBarato ? 'var(--lima)' : 'var(--areia)' }}>{brlUnit(c.custoSessao)}</span>
          </span>
        ),
    },
  ]

  const lista = (titulo: string, cor: string, itens: VeiculoSessao[]) => (
    <div>
      <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: cor, marginBottom: 4 }}>{titulo}</div>
      {itens.map((v) => (
        <div key={v.nome} style={{ display: 'grid', gridTemplateColumns: '1fr 64px 76px', gap: 10, padding: '5px 0', borderTop: LINHA, fontSize: 13, fontVariantNumeric: 'tabular-nums' }}>
          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{v.nome}</span>
          <span style={{ textAlign: 'right', color: TEXTO_FRACO }}>{inteiro(v.sessoes)}</span>
          <span style={{ textAlign: 'right', color: cor, fontWeight: 600 }}>{brlUnit(v.custoSessao)}</span>
        </div>
      ))}
    </div>
  )

  return (
    <Palco veu="nenhum" textura="/assets/mosaico-5.jpg">
      <Cabecalho
        secao="Tráfego e engajamento · mídia paga"
        tamanho={32}
        largura={1112}
        titulo={
          <>
            {pct(t.participacaoPaga, 0)} das sessões vieram de mídia paga, e as do {maisBarato.canal} saíram a{' '}
            <span style={{ color: 'var(--lima)' }}>{brlUnit(maisBarato.custoSessao)}</span>
          </>
        }
      />
      <FaixaKpis
        top={128}
        tamanho={24}
        itens={[
          { rotulo: `Sessões em ${s.ano}`, valor: inteiro(t.sessoes), detalhe: `${pct(t.taxaEngajamento, 0)} engajadas` },
          { rotulo: 'Vindas de mídia paga', valor: inteiro(t.sessoesPagas), detalhe: `${pct(t.participacaoPaga, 0)} do total` },
          ...t.porOrigem.filter((o) => o.grupo !== 'Mídia paga').slice(0, 2).map((o) => ({ rotulo: o.grupo, valor: inteiro(o.sessoes), detalhe: pct(o.sessoes / t.sessoes, 0) })),
        ]}
      />
      <Tabela top={226} largura={620} alturaLinha={32} fonte={14} colunas={colunas} linhas={canais} chave={(c) => c.canal} />
      <div style={{ position: 'absolute', left: MARGEM, top: 226 + 26 + canais.length * 32 + 12, width: 620, fontSize: 12.5, lineHeight: 1.45, color: TEXTO_FRACO }}>
        Sem investimento associado: {semCusto.map((c) => `${c.canal} (${inteiro(c.sessoes)})`).join(', ')}.
      </div>
      <div style={{ position: 'absolute', left: 760, top: 222, width: 1280 - 760 - MARGEM, display: 'grid', gap: 18 }}>
        <div style={{ fontSize: 13, color: 'rgb(245 240 226 / 70%)' }}>Custo por sessão dos veículos com UTM identificada</div>
        {lista('Mais baratos', 'var(--lima)', baratos)}
        {lista('Mais caros', COR_PIOR, caros)}
      </div>
      <Nota style={{ position: 'absolute', left: MARGEM, top: 616, width: 1112 }}>
        Fonte: GA4 do dashboard (origem/mídia de {s.ano}), cruzado com o investimento de cada veículo. Portais e programática são comprados para alcance e marca, então o custo
        por sessão mostra quanto do investimento virou visita, mas não diz se a compra valeu a pena. Sessões de campanhas de 2025 que ainda rodaram em janeiro ficaram fora da conta.
      </Nota>
      <Assinatura periodo={String(s.ano)} secao={ROTULO_SECAO} />
    </Palco>
  )
}

// ---------------------------------------------------------------- campanhas

function Linha({ rotulo, valor, cor }: { rotulo: string; valor: ReactNode; cor?: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '5px 0', borderTop: LINHA, fontSize: 13.5, fontVariantNumeric: 'tabular-nums' }}>
      <span style={{ color: TEXTO_FRACO }}>{rotulo}</span>
      <span style={{ color: cor ?? 'var(--areia)', fontWeight: 500, whiteSpace: 'nowrap' }}>{valor}</span>
    </div>
  )
}

function CartaoCampanha({ c }: { c: Campanha }) {
  const offline = c.investimentoPlano ?? c.investimentoOffline
  return (
    <div style={{ background: 'rgb(0 30 19 / 55%)', border: '1px solid rgb(245 240 226 / 10%)', borderRadius: 14, padding: '16px 18px 12px', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
        <div style={{ fontSize: 19, fontWeight: 600, letterSpacing: '-0.01em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.nome}</div>
        <div style={{ fontSize: 11.5, color: TEXTO_FRACO, whiteSpace: 'nowrap' }}>
          {c.agencia !== '—' ? `${c.agencia} · ` : ''}
          {c.periodo ? periodoCurto(c.periodo) : 'ano todo'}
        </div>
      </div>
      <div style={{ marginTop: 10 }}>
        <Linha rotulo="Redes e Google" valor={brl(c.investimentoDigital)} />
        {offline != null && <Linha rotulo={c.investimentoPlano != null ? 'Plano de mídia' : 'Off-line'} valor={brl(offline)} />}
        {c.leads != null ? (
          <>
            <Linha rotulo="Leads" valor={inteiro(c.leads)} />
            <Linha rotulo="Custo por lead" valor={brlUnit(c.cpl)} cor="var(--lima)" />
          </>
        ) : c.views ? (
          <>
            <Linha rotulo="Views de vídeo" valor={qtd(c.views)} />
            <Linha rotulo="Vídeo completo" valor={pct(c.vtr, 0)} cor="var(--lima)" />
          </>
        ) : (
          <>
            <Linha rotulo="Impressões" valor={qtd(c.impressoesRedes)} />
            <Linha rotulo="CPM" valor={brlUnit(c.cpm)} cor="var(--lima)" />
          </>
        )}
      </div>
      <div style={{ marginTop: 'auto', paddingTop: 8, fontSize: 11.5, color: 'rgb(245 240 226 / 55%)', lineHeight: 1.4 }}>{c.meios.join(' · ')}</div>
    </div>
  )
}

const curto = (nome: string) => nome.replace(' Agrícola', '').replace(' · Etapa 2', ' (Etapa 2)')

export function CampanhasSlide() {
  const comLead = s.campanhas.filter((c) => c.cpl != null).sort((a, b) => (a.cpl ?? 0) - (b.cpl ?? 0))
  const melhor = comLead[0]
  const pior = comLead[comLead.length - 1]
  return (
    <Palco veu="nenhum" textura="/assets/mosaico-2.jpg">
      <Cabecalho
        secao="Campanhas de 2026"
        tamanho={31}
        largura={1112}
        titulo={
          <>
            {curto(melhor.nome)} teve o lead mais barato (<span style={{ color: 'var(--lima)' }}>{brlUnit(melhor.cpl)}</span>) e o {curto(pior.nome)}, o mais caro ({brlUnit(pior.cpl)})
          </>
        }
      />
      <div style={{ position: 'absolute', left: MARGEM, top: 144, width: 1112, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gridAutoRows: 214, gap: 16 }}>
        {s.campanhas.map((c) => (
          <CartaoCampanha key={c.nome} c={c} />
        ))}
      </div>
      <Nota style={{ position: 'absolute', left: MARGEM, top: 604, width: 1112 }}>
        O custo por lead divide o investimento da campanha em redes e Google pelo número de leads, como nas páginas de campanha do dashboard. TV, portais e DOOH ficam de fora.
        O Custeio fala com produtor rural, um público menor e mais caro de alcançar. Círio, Centro Cultural e Always On não captam leads, então olhamos alcance e vídeo.
      </Nota>
      <Assinatura periodo={String(s.ano)} secao={ROTULO_SECAO} />
    </Palco>
  )
}

// ---------------------------------------------------- destaques e atenção

const colunasSintese = (cor: string): Coluna<ItemSintese>[] => [
  { titulo: 'Meio', largura: '170px', render: (i) => <span style={{ color: TEXTO_FRACO, fontSize: 12.5 }}>{i.meio}</span> },
  { titulo: 'Veículo', largura: '260px', render: (i) => <span style={{ fontWeight: 600, color: cor }}>{i.nome}</span> },
  { titulo: 'Por quê', largura: '1fr', quebra: true, render: (i) => <span style={{ fontSize: 13, color: 'rgb(245 240 226 / 80%)' }}>{maiuscula(i.motivo)}.</span> },
  { titulo: 'Investimento', largura: '96px', alinhar: 'right', render: (i) => (i.investimento ? brl(i.investimento) : <span style={{ color: TEXTO_FRACO }}>no pacote</span>) },
]

const somaInvest = (l: ItemSintese[]) => l.reduce((a, i) => a + i.investimento, 0)
const juntarNomes = (n: string[]) => (n.length <= 1 ? n.join('') : `${n.slice(0, -1).join(', ')} e ${n[n.length - 1]}`)

export function DestaquesSlide() {
  const d = s.sintese.destaques
  return (
    <Palco veu="nenhum" textura="/assets/mosaico-4.jpg">
      <Cabecalho
        secao="O que deu certo"
        tamanho={32}
        largura={1112}
        titulo={
          <>
            {d.length} veículos <span style={{ color: 'var(--lima)' }}>renderam acima do esperado</span>, com {brl(somaInvest(d))} investidos
          </>
        }
      />
      <div style={{ position: 'absolute', left: MARGEM, top: 128 }}>
        <Selo status="destaque" />
      </div>
      <Tabela top={170} alturaLinha={Math.min(42, Math.floor(420 / d.length))} fonte={14} colunas={colunasSintese('var(--lima)')} linhas={d} chave={(i) => `${i.meio}-${i.nome}`} />
      <Nota style={{ position: 'absolute', left: MARGEM, top: 624, width: 1112 }}>
        Para ser destaque, o veículo precisou de pelo menos dois sinais positivos (custo abaixo da mediana do grupo, viewability ou CTR acima do benchmark de 2025, vídeo
        assistido até o fim) e nenhum negativo. São bons candidatos para renovar ou receber mais verba.
      </Nota>
      <Assinatura periodo={String(s.ano)} secao={ROTULO_SECAO} />
    </Palco>
  )
}

export function AtencaoSlide() {
  const todos = [...s.sintese.atencao].sort((a, b) => b.investimento - a.investimento)
  const LIMITE = 11
  const mostrados = todos.slice(0, LIMITE)
  const resto = todos.slice(LIMITE)
  const top3 = todos.slice(0, 3)
  return (
    <Palco veu="nenhum" textura="/assets/mosaico-1.jpg">
      <Cabecalho
        secao="O que deixou a desejar"
        tamanho={32}
        largura={1112}
        titulo={
          <>
            {todos.length} veículos <span style={{ color: COR_PIOR }}>ficaram abaixo do esperado</span>. {juntarNomes(top3.map((i) => i.nome.split(' · ')[0].replace(/ \(.*\)/, '')))} somam {pct(somaInvest(top3) / somaInvest(todos), 0)} do valor
          </>
        }
      />
      <div style={{ position: 'absolute', left: MARGEM, top: 128, display: 'flex', alignItems: 'center', gap: 12 }}>
        <Selo status="atencao" />
        <span style={{ fontSize: 13.5, color: 'rgb(245 240 226 / 70%)' }}>{brl(somaInvest(todos))} investidos nesses {todos.length}</span>
      </div>
      <Tabela top={170} alturaLinha={34} fonte={14} colunas={colunasSintese(COR_PIOR)} linhas={mostrados} chave={(i) => `${i.meio}-${i.nome}`} />
      {resto.length > 0 && (
        <div style={{ position: 'absolute', left: MARGEM, top: 170 + 26 + mostrados.length * 34 + 10, width: 1112, fontSize: 13, lineHeight: 1.45, color: 'rgb(245 240 226 / 70%)' }}>
          <span style={{ color: COR_PIOR, fontWeight: 600 }}>Outros {resto.length}, de menor valor:</span> {juntarNomes(resto.map((i) => i.nome))}. Os motivos estão no slide de cada meio.
        </div>
      )}
      <Nota style={{ position: 'absolute', left: MARGEM, top: 638, width: 1112 }}>
        Entra aqui quem entregou menos de 90% do contratado, custou mais de 3× a mediana do grupo, quase não teve impressões ou somou dois sinais negativos.
      </Nota>
      <Assinatura periodo={String(s.ano)} secao={ROTULO_SECAO} />
    </Palco>
  )
}

// ----------------------------------------------------------------- lacunas

const PROXIMOS = [
  { titulo: 'Completar a entrega que faltou', texto: 'Quando a API 00px do AdServer voltar, rodar "npm run dados" de novo. Isso completa GO ON e os portais regionais da Etapa 2, além de IDEAL e Zoox no Círio.' },
  { titulo: 'Cobrar relatório de quem não mandou', texto: 'A Uber (R$ 200 mil) não mandou nenhum dado de entrega, e a Mídia Minds só aparece no GA4. Sem relatório, não dá para saber se valeu a pena.' },
  { titulo: 'Checar as UTMs da Zap Media', texto: 'Na Capital de Giro, 20.243 cliques reportados viraram só 2 sessões no GA4. Ou a UTM se perdeu no caminho, ou esses cliques não são de pessoas.' },
  { titulo: 'Pedir audiência de TV e rádio', texto: 'Pedir GRP/TRP por praça junto com o plano. Sem isso, só conseguimos avaliar se TV e rádio foram executados.' },
  { titulo: 'Rever antes de renovar', texto: 'Olhar com cuidado o DOL (65 de 177 diárias, CPM de R$ 303), o IDEAL (CPM 2,6× a mediana) e os portais regionais com viewability abaixo de 15%.' },
]

export function LacunasSlide() {
  return (
    <Palco veu="nenhum" textura="/assets/mosaico-3.jpg">
      <Cabecalho secao="Limites desta leitura" tamanho={32} largura={1112} titulo={<>O que ainda não dá para medir e como resolver</>} />
      <div style={{ position: 'absolute', left: MARGEM, top: 140, width: 540 }}>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: COR_PIOR, marginBottom: 6 }}>Lacunas</div>
        {s.lacunas.map((l) => (
          <div key={l.tema} style={{ padding: '7px 0', borderTop: LINHA }}>
            <div style={{ fontSize: 13.5, fontWeight: 600 }}>{l.tema}</div>
            <div style={{ fontSize: 12.5, lineHeight: 1.4, color: 'rgb(245 240 226 / 68%)', marginTop: 2 }}>{l.texto}</div>
          </div>
        ))}
      </div>
      <div style={{ position: 'absolute', left: 676, top: 140, width: 1280 - 676 - MARGEM }}>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--lima)', marginBottom: 6 }}>Próximos passos</div>
        {PROXIMOS.map((p, i) => (
          <div key={p.titulo} style={{ display: 'grid', gridTemplateColumns: '26px 1fr', padding: '8px 0', borderTop: LINHA }}>
            <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--lima)' }}>{i + 1}</span>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>{p.titulo}</div>
              <div style={{ fontSize: 12.5, lineHeight: 1.4, color: 'rgb(245 240 226 / 68%)', marginTop: 2 }}>{p.texto}</div>
            </div>
          </div>
        ))}
      </div>
      <Nota style={{ position: 'absolute', left: MARGEM, top: 650, width: 1112 }}>
        Dados extraídos em {dataCurta(s.geradoEm)}
        {fontesComFalha.length > 0 ? ` · ${fontesComFalha.length} fontes sem resposta: ${fontesComFalha.map((f) => f.nome.replace(/ · .*/, '')).filter((v, i, a) => a.indexOf(v) === i).join(', ')}` : ' · todas as fontes responderam'}.
      </Nota>
      <Assinatura periodo={String(s.ano)} secao={ROTULO_SECAO} />
    </Palco>
  )
}

// ------------------------------------------------------------------ resumo

function contar(linhas: { status: string }[], st: string) {
  return linhas.filter((l) => l.status === st).length
}

function nomes(linhas: { nome: string; status: string }[], st: string, max = 4) {
  const l = linhas.filter((x) => x.status === st).map((x) => x.nome.replace(/ \(.*\)/, ''))
  if (l.length <= max) return l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}` : (l[0] ?? '')
  return `${l.slice(0, max).join(', ')} e mais ${l.length - max}`
}

/** Abaixo se metade do dinheiro ou 40% dos veículos do grupo pedem atenção. */
function tomGrupo(g: typeof s.portais.nacional): 'misto' | 'ruim' {
  const inv = g.linhas.filter((l) => l.status === 'atencao').reduce((a, l) => a + l.investimento, 0)
  return inv / g.kpis.investimento > 0.5 || g.kpis.atencao / g.kpis.veiculos >= 0.4 ? 'ruim' : 'misto'
}

export function ResumoSlide() {
  const nac = s.portais.nacional
  const reg = s.portais.regional
  const prog = s.programatica
  const progAvaliados = prog.filter((p) => p.status !== 'pendente' && p.status !== 'sem-medicao')
  const meta = s.redes.plataformas.find((p) => p.plataforma === 'Meta')
  const mistos = s.redes.plataformas.filter((p) => p.veredito === 'misto').map((p) => p.plataforma)
  const busca = s.conversao.plataformas.find((p) => p.plataforma.startsWith('Google · busca'))
  const metaConv = s.conversao.plataformas.find((p) => p.plataforma === 'Meta')
  const off = s.offline
  const offTotal = off.tv.investimento + off.radio.investimento + off.dooh.investimento
  const idealCusteio = prog.find((p) => p.nome === 'IDEAL' && p.status === 'atencao')
  const doohBons = off.dooh.linhas.filter((l) => l.status === 'destaque').map((l) => l.veiculo)
  const doohRuins = off.dooh.linhas.filter((l) => l.status === 'atencao').map((l) => l.veiculo)

  const blocos: { meio: string; tom: 'bom' | 'misto' | 'ruim'; texto: ReactNode }[] = [
    {
      meio: 'Portais nacionais',
      tom: tomGrupo(nac),
      texto: (
        <>
          {nomes(nac.linhas, 'destaque')} entregaram mais pelo que custaram. {nomes(nac.linhas, 'atencao', 5)} ficaram abaixo, e o DOL entregou só {pct(nac.linhas.find((l) => l.chave.startsWith('DOL'))?.pacing ?? null, 0)} das diárias.
        </>
      ),
    },
    {
      meio: 'Portais regionais',
      tom: tomGrupo(reg),
      texto: (
        <>
          {contar(reg.linhas, 'atencao')} dos {reg.kpis.veiculos} portais tiveram entrega fraca, e a viewability média ficou em {pct(reg.kpis.va, 0)}. {nomes(reg.linhas, 'destaque')} foram as exceções.
        </>
      ),
    },
    {
      meio: 'Programática e áudio',
      tom: 'misto',
      texto: (
        <>
          Das {progAvaliados.length} compras com dados, a Deezer foi a melhor. {idealCusteio ? `O IDEAL (${brl(idealCusteio.investimento)}) saiu caro` : 'O IDEAL saiu caro'} e a Zap Media não entregou o que vendeu. Uber e Mídia Minds não mandaram relatório.
        </>
      ),
    },
    {
      meio: 'Redes sociais',
      tom: meta?.veredito === 'melhorou' ? 'bom' : 'misto',
      texto: (
        <>
          O Meta {meta?.veredito === 'melhorou' ? 'melhorou' : 'ficou estável'} em relação a 2025, com CPM e CPC mais baratos. {juntarNomes(mistos)} melhoraram no custo ou na resposta, mas não nos dois.
        </>
      ),
    },
    {
      meio: 'Conversão',
      tom: 'bom',
      texto: (
        <>
          Busca e PMax do Google trouxeram {qtd(busca?.leads ?? 0)} leads a {brlUnit(busca?.cpl)} cada, e o Meta, {qtd(metaConv?.leads ?? 0)} a {brlUnit(metaConv?.cpl)}. Vídeo e LinkedIn quase não geraram leads.
        </>
      ),
    },
    {
      meio: 'Off-line',
      tom: 'misto',
      texto: (
        <>
          Foram {brl(offTotal)} em TV, rádio e DOOH, com a execução conferida, mas sem dados de audiência. No DOOH, {juntarNomes(doohBons)} saíram baratos, e {juntarNomes(doohRuins)}, caros.
        </>
      ),
    },
  ]
  const COR = { bom: 'var(--lima)', misto: 'var(--areia)', ruim: COR_PIOR }
  const ROTULO = { bom: 'Rentável', misto: 'Em parte', ruim: 'Abaixo' }

  return (
    <Palco foto="/assets/retrato-2.jpg" alt="Retrato amazônida em luz natural" posicao="70% 30%" veu="esquerda" escurecer={0.5}>
      <Folhagem lado="direita" largura={560} opacidade={0.6} />
      <div style={{ position: 'absolute', left: MARGEM, top: 54, width: 1112 }}>
        <Eyebrow>Em resumo</Eyebrow>
        <p style={{ margin: '14px 0 0', fontSize: 34, lineHeight: 1.12, fontWeight: 300, letterSpacing: '-0.02em', maxWidth: 980 }}>
          Onde dá para medir, o digital de performance <span style={{ color: 'var(--lima)' }}>rendeu bem</span>. O que puxa a conta para baixo são os portais e as
          compras <span style={{ color: COR_PIOR }}>sem relatório</span>.
        </p>
      </div>
      <div style={{ position: 'absolute', left: MARGEM, top: 196, width: 1112, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '18px 26px' }}>
        {blocos.map((b) => (
          <div key={b.meio} style={{ borderTop: `2px solid ${COR[b.tom]}`, paddingTop: 12, background: 'rgb(0 30 19 / 55%)', padding: '12px 16px 14px', borderRadius: '0 0 10px 10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontSize: 16, fontWeight: 600 }}>{b.meio}</span>
              <span style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: COR[b.tom] }}>{ROTULO[b.tom]}</span>
            </div>
            <div style={{ fontSize: 14, lineHeight: 1.45, color: 'rgb(245 240 226 / 82%)', marginTop: 8 }}>{b.texto}</div>
          </div>
        ))}
      </div>
      <Nota style={{ position: 'absolute', left: MARGEM, top: 628, width: 1112 }}>
        Aqui, “rentável” quer dizer eficiência de mídia: custo por mil, por clique, por sessão e por lead, comparado com o próprio grupo e com 2025. O retorno em crédito
        contratado não aparece nas fontes do dashboard. Para fechar essa conta, é preciso cruzar os leads com a base de propostas do banco.
      </Nota>
      <Assinatura periodo={String(s.ano)} secao={ROTULO_SECAO} />
    </Palco>
  )
}
