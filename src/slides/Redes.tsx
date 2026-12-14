import type React from 'react'
import { snapshot, type KpisRede, type Leitura, type Plataforma } from '../data/snapshot'
import { Assinatura, MARGEM, Nota, Palco } from './editorial'
import { brl, brlUnit, Cabecalho, COR_PIOR, corLeitura, delta, inteiro, pct, qtd, Tabela, TEXTO_FRACO, type Coluna } from './ui'

const s = snapshot
const plat = (nome: string) => s.redes.plataformas.find((p) => p.plataforma === nome)

const VEREDITO: Record<Plataforma['veredito'], { texto: string; cor: string }> = {
  melhorou: { texto: 'Melhorou', cor: 'var(--lima)' },
  piorou: { texto: 'Piorou', cor: COR_PIOR },
  misto: { texto: 'Misto', cor: 'var(--areia)' },
  estavel: { texto: 'Estável', cor: 'var(--areia)' },
  'sem-base': { texto: 'Sem base', cor: TEXTO_FRACO },
}

const NOME_TIPO: Record<string, string> = { CPM: 'compra CPM', CPC: 'compra CPC', CPV: 'compra CPV', CPE: 'compra CPE', CPL: 'compra CPL', Outros: 'outros' }

function valorKpi(kpi: string, v: number) {
  if (kpi === 'ctr' || kpi === 'vtr') return pct(v, 2)
  return brlUnit(v)
}

const ROTULO_CURTO: Record<string, string> = { 'custo por engajamento': 'Custo/engaj.', 'custo por view completa': 'Custo/view' }

function LinhaLeitura({ l }: { l: Leitura }) {
  const cor = corLeitura(l.sentido)
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 70px 14px 70px 54px', columnGap: 6, alignItems: 'baseline', padding: '4px 0', fontVariantNumeric: 'tabular-nums' }}>
      <span style={{ fontSize: 13.5, color: 'var(--areia)', whiteSpace: 'nowrap' }}>{ROTULO_CURTO[l.rotulo] ?? l.rotulo}</span>
      <span style={{ fontSize: 13.5, textAlign: 'right', color: 'rgb(245 240 226 / 60%)' }}>{valorKpi(l.kpi, l.v2025)}</span>
      <span style={{ fontSize: 12, textAlign: 'center', color: TEXTO_FRACO }}>→</span>
      <span style={{ fontSize: 15, fontWeight: 600, textAlign: 'right', color: cor }}>{valorKpi(l.kpi, l.v2026)}</span>
      <span style={{ fontSize: 12.5, fontWeight: 600, textAlign: 'right', color: cor }}>{delta(l.delta)}</span>
    </div>
  )
}

function Cartao({ p, titulo, left, largura }: { p: Plataforma; titulo: string; left: number; largura: number }) {
  const v = VEREDITO[p.veredito]
  const comLeitura = p.tipos.filter((t) => t.leituras.length > 0)
  const semBase = p.tipos.filter((t) => !t.k2025)
  const KPI_TOPO = { fontSize: 10.5, fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', whiteSpace: 'nowrap' } as const
  return (
    <div style={{ position: 'absolute', left, top: 150, width: largura, height: 462, padding: '18px 20px 16px', background: 'rgb(0 30 19 / 55%)', border: '1px solid rgb(245 240 226 / 12%)', borderRadius: 6, display: 'flex', flexDirection: 'column', boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <span style={{ fontSize: 24, fontWeight: 500, color: 'var(--areia)' }}>{titulo}</span>
        <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: v.cor }}>{v.texto}</span>
      </div>
      <div style={{ marginTop: 10, display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
        <div>
          <div style={{ ...KPI_TOPO, color: 'var(--verde-neon)' }}>Invest. 2026</div>
          <div style={{ fontSize: 19, fontWeight: 600, color: 'var(--lima)', whiteSpace: 'nowrap' }}>{brl(p.k2026.investimento)}</div>
        </div>
        <div>
          <div style={{ ...KPI_TOPO, color: TEXTO_FRACO }}>Invest. 2025</div>
          <div style={{ fontSize: 19, fontWeight: 400, color: 'rgb(245 240 226 / 60%)', whiteSpace: 'nowrap' }}>{brl(p.k2025?.investimento)}</div>
        </div>
        <div>
          <div style={{ ...KPI_TOPO, color: TEXTO_FRACO }}>Impressões</div>
          <div style={{ fontSize: 19, fontWeight: 400, color: 'var(--areia)', whiteSpace: 'nowrap' }}>{qtd(p.k2026.impressoes)}</div>
        </div>
      </div>
      <div style={{ marginTop: 14, ...KPI_TOPO, color: TEXTO_FRACO }}>Mesmo tipo de compra · 2025 → 2026</div>
      {comLeitura.map((t) => (
        <div key={t.tipo} style={{ marginTop: 6, borderTop: '1px solid rgb(245 240 226 / 10%)', paddingTop: 4 }}>
          <div style={{ fontSize: 11, color: 'rgb(245 240 226 / 55%)' }}>
            {NOME_TIPO[t.tipo] ?? t.tipo} · {brl(t.k2026.investimento)}
          </div>
          {t.leituras.map((l) => (
            <LinhaLeitura key={l.kpi} l={l} />
          ))}
        </div>
      ))}
      {semBase.length > 0 && (
        <div style={{ fontSize: 11.5, color: TEXTO_FRACO, marginTop: 8, lineHeight: 1.35 }}>
          Sem comparação com 2025: {juntar(semBase.map((t) => `${NOME_TIPO[t.tipo] ?? t.tipo} (${brl(t.k2026.investimento)})`))}.
        </div>
      )}
      {p.ressalva && <div style={{ marginTop: 'auto', paddingTop: 8, fontSize: 12, lineHeight: 1.38, color: 'rgb(245 240 226 / 66%)' }}>{p.ressalva}</div>}
    </div>
  )
}

const NOME_CURTO: Record<string, string> = { Meta: 'Meta', Google: 'YouTube', LinkedIn: 'LinkedIn' }
const juntar = (n: string[]) => (n.length <= 1 ? n.join('') : `${n.slice(0, -1).join(', ')} e ${n[n.length - 1]}`)

/** Título a partir dos vereditos, para continuar certo quando os dados mudarem. */
function tituloRedes() {
  const por = (v: Plataforma['veredito']) => s.redes.plataformas.filter((p) => p.veredito === v).map((p) => NOME_CURTO[p.plataforma] ?? p.plataforma)
  const frases: React.ReactNode[] = []
  const add = (nomes: string[], um: string, varios: string, cor: string) => {
    if (!nomes.length) return
    const primeira = frases.length === 0
    frases.push(
      <span key={um}>
        {primeira ? '' : '. '}
        {juntar(nomes)} <span style={{ color: cor }}>{nomes.length > 1 ? varios : um}</span>
        {primeira ? ' em relação a 2025' : ''}
      </span>,
    )
  }
  add(por('melhorou'), 'melhorou', 'melhoraram', 'var(--lima)')
  add(por('piorou'), 'piorou', 'pioraram', COR_PIOR)
  add(por('misto'), 'teve resultado misto', 'tiveram resultado misto', 'var(--areia)')
  add(por('estavel'), 'ficou estável', 'ficaram estáveis', 'var(--areia)')
  return <>{frases}</>
}

export function RedesSlide() {
  const meta = plat('Meta')
  const google = plat('Google')
  const linked = plat('LinkedIn')
  const larg = (1280 - MARGEM * 2 - 2 * 20) / 3
  const fora = s.redes.semInvestimento2026
  return (
    <Palco veu="nenhum" textura="/assets/mosaico-3.jpg">
      <Cabecalho
        secao="Redes sociais · 2026 contra o benchmark de 2025"
        tamanho={32}
        largura={1112}
        titulo={tituloRedes()}
      />
      {meta && <Cartao p={meta} titulo="Meta" left={MARGEM} largura={larg} />}
      {google && <Cartao p={google} titulo="Google · YouTube" left={MARGEM + larg + 20} largura={larg} />}
      {linked && <Cartao p={linked} titulo="LinkedIn" left={MARGEM + 2 * (larg + 20)} largura={larg} />}
      <Nota style={{ position: 'absolute', left: MARGEM, top: 622, width: 1112 }}>
        Dados da aba Consolidado do dashboard. Cada tipo de compra é comparado com ele mesmo em 2025: em lima o que melhorou, em salmão o que piorou.
        No veredito, o custo pesa 60% e a resposta 40%, ponderados pelo investimento.{' '}
        {fora.length ? `${juntar(fora.map((f) => `${f.plataforma} (${brl(f.investimento2025)} em 2025)`))} ficaram sem verba em 2026.` : ''}
      </Nota>
      <Assinatura periodo={String(s.ano)} secao="Mídias contratadas" />
    </Palco>
  )
}

function tituloMeta(meta: Plataforma) {
  const ler = (tipo: string, kpi: string) => meta.tipos.find((t) => t.tipo === tipo)?.leituras.find((l) => l.kpi === kpi)
  const itens = [
    { nome: 'clique', l: ler('CPC', 'cpc') },
    { nome: 'alcance', l: ler('CPM', 'cpm') },
  ].filter((i) => i.l)
  const baratos = itens.filter((i) => i.l?.sentido === 'melhor').map((i) => i.nome)
  const caros = itens.filter((i) => i.l?.sentido === 'pior').map((i) => i.nome)
  const ctrAlcance = ler('CPM', 'ctr')
  const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
  const partes: React.ReactNode[] = []
  if (baratos.length)
    partes.push(
      <span key="b">
        {cap(juntar(baratos))} <span style={{ color: 'var(--lima)' }}>{baratos.length > 1 ? 'ficaram mais baratos' : 'ficou mais barato'}</span> que em 2025
      </span>,
    )
  if (caros.length)
    partes.push(
      <span key="c">
        {partes.length ? ', mas ' : ''}
        {partes.length ? juntar(caros) : cap(juntar(caros))} <span style={{ color: COR_PIOR }}>{caros.length > 1 ? 'ficaram mais caros' : 'ficou mais caro'}</span>
      </span>,
    )
  if (ctrAlcance?.sentido === 'pior')
    partes.push(
      <span key="ctr">
        {caros.length ? '. O alcance também ' : ', mas o alcance '}
        <span style={{ color: COR_PIOR }}>gera menos cliques</span>
      </span>,
    )
  return <>{partes}</>
}

/** Meta em detalhe: por tipo de compra e por campanha. */
export function MetaSlide() {
  const meta = plat('Meta')
  if (!meta) return null
  type Linha = { tipo: string; k26: KpisRede; k25: KpisRede | null }
  const linhas: Linha[] = meta.tipos.map((t) => ({ tipo: t.tipo, k26: t.k2026, k25: t.k2025 }))
  const par = (k26: number | null, k25: number | null | undefined, fmt: (v: number) => string, menorMelhor: boolean) => {
    if (k26 == null) return <span style={{ color: TEXTO_FRACO }}>—</span>
    if (k25 == null) return <span>{fmt(k26)}</span>
    const d = k26 / k25 - 1
    const melhor = menorMelhor ? d < -0.05 : d > 0.05
    const pior = menorMelhor ? d > 0.05 : d < -0.05
    return (
      <span>
        <span style={{ color: 'rgb(245 240 226 / 50%)', fontSize: 12 }}>{fmt(k25)} → </span>
        <span style={{ color: melhor ? 'var(--lima)' : pior ? COR_PIOR : 'var(--areia)', fontWeight: 600 }}>{fmt(k26)}</span>
      </span>
    )
  }
  const OBJETIVO: Record<string, string> = { CPM: 'alcance', CPC: 'tráfego', CPV: 'vídeo', CPE: 'engajamento', CPL: 'conversão' }
  const colunas: Coluna<Linha>[] = [
    { titulo: 'Tipo de compra', largura: '1fr', render: (l) => <span style={{ fontWeight: 500 }}>{l.tipo} <span style={{ fontWeight: 400, fontSize: 12.5, color: TEXTO_FRACO }}>{OBJETIVO[l.tipo] ?? ''}</span></span> },
    { titulo: 'Investimento 2026 / 2025', largura: '176px', alinhar: 'right', render: (l) => <span>{brl(l.k26.investimento)}<span style={{ fontSize: 11.5, color: TEXTO_FRACO }}> / {l.k25 ? brl(l.k25.investimento) : 'novo'}</span></span> },
    { titulo: 'CPM', largura: '150px', alinhar: 'right', render: (l) => par(l.k26.cpm, l.k25?.cpm, brlUnit, true) },
    { titulo: 'CTR', largura: '136px', alinhar: 'right', render: (l) => par(l.k26.ctr, l.k25?.ctr, (v) => pct(v, 2), false) },
    { titulo: 'CPC', largura: '136px', alinhar: 'right', render: (l) => par(l.k26.cpc, l.k25?.cpc, brlUnit, true) },
    { titulo: 'Custo/view completa', largura: '150px', alinhar: 'right', render: (l) => par(l.k26.cpv, l.k25?.cpv, brlUnit, true) },
  ]
  // texto lido das próprias leituras, para não contradizer a tabela se os dados mudarem
  const ler = (tipo: string, kpi: string) => meta.tipos.find((t) => t.tipo === tipo)?.leituras.find((l) => l.kpi === kpi)
  const novos = meta.tipos.filter((t) => !t.k2025)
  const mov = (l: Leitura | undefined, nome: string) =>
    !l ? null : (
      <>
        {nome} <b style={{ color: corLeitura(l.sentido) }}>{l.sentido === 'igual' ? 'estável' : `${l.v2026 < l.v2025 ? 'caiu' : 'subiu'} ${Math.abs(l.delta * 100).toFixed(0)}%`}</b>
      </>
    )
  const cpmPrin = ler('CPM', 'cpm')
  const cpcPrin = ler('CPC', 'cpc')
  const ctrTrafego = ler('CPC', 'ctr')
  const ctrAlcance = ler('CPM', 'ctr')
  const engaj = ler('CPE', 'cpe')
  const campanhas = s.redes.campanhas2026.filter((c) => c.plataforma === 'Meta').slice(0, 8)
  const colCamp: Coluna<(typeof campanhas)[number]>[] = [
    { titulo: 'Campanha', largura: '1fr', render: (c) => c.campanha.replace(/ 2026$/, '') },
    { titulo: 'Investimento', largura: '100px', alinhar: 'right', render: (c) => brl(c.investimento) },
    { titulo: 'CPM', largura: '74px', alinhar: 'right', render: (c) => brlUnit(c.cpm) },
    { titulo: 'CTR', largura: '64px', alinhar: 'right', render: (c) => pct(c.ctr, 2) },
    { titulo: 'CPC', largura: '64px', alinhar: 'right', render: (c) => brlUnit(c.cpc) },
  ]
  return (
    <Palco veu="nenhum" textura="/assets/mosaico-2.jpg">
      <Cabecalho
        secao="Meta em detalhe"
        tamanho={30}
        largura={1112}
        titulo={tituloMeta(meta)}
      />
      <Tabela top={146} alturaLinha={40} fonte={15} colunas={colunas} linhas={linhas} chave={(l) => l.tipo} />
      <div style={{ position: 'absolute', left: MARGEM, top: 386, fontSize: 11, fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--verde-neon)' }}>
        Para onde foi o Meta em 2026
      </div>
      <Tabela top={406} left={MARGEM} largura={620} alturaLinha={24} fonte={13} colunas={colCamp} linhas={campanhas} chave={(c) => c.campanha} />
      <div style={{ position: 'absolute', left: 760, top: 400, width: 1280 - 760 - MARGEM, fontSize: 14.5, lineHeight: 1.5, color: 'rgb(245 240 226 / 78%)' }}>
        <p style={{ margin: 0 }}>
          O CPM médio do Meta {(meta.k2025?.cpm ?? 0) < (meta.k2026.cpm ?? 0) ? 'subiu' : 'caiu'} de {brlUnit(meta.k2025?.cpm)} para {brlUnit(meta.k2026.cpm)}, em parte porque
          entraram compras novas em 2026 que custam mais por mil:{' '}
          {novos.map((t, i) => (
            <span key={t.tipo}>
              {i > 0 ? (i === novos.length - 1 ? ' e ' : ', ') : ''}
              <b style={{ color: 'var(--areia)' }}>{t.tipo}</b> ({brl(t.k2026.investimento)})
            </span>
          ))}
          . Por isso comparamos cada tipo de compra com ele mesmo.
        </p>
        <p style={{ margin: '10px 0 0' }}>
          Comparando assim, {mov(cpmPrin, 'o CPM do alcance')} e {mov(cpcPrin, 'o CPC do tráfego')}
          {ctrTrafego && <>, com o CTR passando de {valorKpi(ctrTrafego.kpi, ctrTrafego.v2025)} para {valorKpi(ctrTrafego.kpi, ctrTrafego.v2026)}</>}.
          {engaj && <> {mov(engaj, 'O custo por engajamento')}.</>}
          {ctrAlcance && ctrAlcance.sentido === 'pior' && (
            <>
              {' '}O ponto fraco é o CTR do alcance, que caiu de {valorKpi(ctrAlcance.kpi, ctrAlcance.v2025)} para {valorKpi(ctrAlcance.kpi, ctrAlcance.v2026)}.
            </>
          )}
        </p>
      </div>
      <Nota style={{ position: 'absolute', left: MARGEM, top: 636, width: 1112 }}>
        Desde 15/07/2026 a base traz o Meta sem as colunas de veículo e de tipo de compra. Nesses casos, o tipo foi identificado pelo nome do conjunto (_CPM, _CPC…) ou pelo objetivo da campanha.
      </Nota>
      <Assinatura periodo={String(s.ano)} secao="Mídias contratadas" />
    </Palco>
  )
}

export function ConversaoSlide() {
  const camp = s.conversao.campanhas
  const plats = s.conversao.plataformas
  const busca = plats.find((p) => p.plataforma.startsWith('Google · busca'))
  const meta = plats.find((p) => p.plataforma === 'Meta')
  const totalLeadsPlat = plats.reduce((a, p) => a + p.leads, 0)
  return (
    <Palco veu="nenhum" textura="/assets/mosaico-1.jpg">
      <Cabecalho
        secao="Conversão · leads e custo por lead"
        tamanho={32}
        largura={1112}
        titulo={
          <>
            Cada lead custou entre <span style={{ color: 'var(--lima)' }}>{brlUnit(Math.min(...camp.map((c) => c.cpl ?? Infinity)))}</span> e{' '}
            <span style={{ color: 'var(--lima)' }}>{brlUnit(Math.max(...camp.map((c) => c.cpl ?? 0)))}</span>, bem abaixo da referência de mercado
          </>
        }
      />
      <div style={{ position: 'absolute', left: MARGEM, top: 150, width: 1112, display: 'flex', gap: 20 }}>
        {camp.map((c) => (
          <div key={c.campanha} style={{ flex: 1, padding: '18px 20px', background: 'rgb(0 30 19 / 55%)', border: '1px solid rgb(245 240 226 / 12%)', borderRadius: 6 }}>
            <div style={{ fontSize: 17, fontWeight: 500, color: 'var(--areia)' }}>{c.campanha}</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 10 }}>
              <span style={{ fontSize: 44, fontWeight: 700, letterSpacing: '-0.03em', color: 'var(--lima)' }}>{qtd(c.leads)}</span>
              <span style={{ fontSize: 15, color: TEXTO_FRACO }}>leads</span>
            </div>
            <div style={{ fontSize: 15, color: 'var(--areia)', marginTop: 2 }}>
              CPL <b>{brlUnit(c.cpl)}</b> <span style={{ color: TEXTO_FRACO }}>· mídia digital {brl(c.investimentoDigital)}</span>
            </div>
            <div style={{ fontSize: 11.5, lineHeight: 1.4, color: TEXTO_FRACO, marginTop: 10 }}>{c.regra}</div>
          </div>
        ))}
      </div>
      <div style={{ position: 'absolute', left: MARGEM, top: 372, fontSize: 11, fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--verde-neon)' }}>
        Por plataforma · leads que cada uma registra
      </div>
      <Tabela
        top={392}
        alturaLinha={36}
        fonte={15}
        largura={1112}
        colunas={[
          { titulo: 'Plataforma', largura: '1fr', render: (p) => <span style={{ fontWeight: 500 }}>{p.plataforma}</span> },
          { titulo: 'Investimento', largura: '120px', alinhar: 'right', render: (p) => brl(p.custo) },
          { titulo: 'Leads', largura: '100px', alinhar: 'right', render: (p) => (p.leads >= 50 ? inteiro(p.leads) : <span style={{ color: TEXTO_FRACO }}>{inteiro(p.leads)}</span>) },
          { titulo: 'CPL', largura: '100px', alinhar: 'right', destaque: true, render: (p) => <span style={{ color: p.cpl != null ? 'var(--lima)' : TEXTO_FRACO, fontWeight: 600 }}>{brlUnit(p.cpl)}</span> },
          { titulo: 'CPC', largura: '90px', alinhar: 'right', render: (p) => brlUnit(p.cpc) },
          { titulo: 'Leads por campanha', largura: '440px', render: (p) => <span style={{ fontSize: 12.5, color: 'rgb(245 240 226 / 70%)' }}>{p.porCampanha.filter((c) => c.leads > 0).map((c) => `${c.campanha.replace('Capital de Giro', 'CG')}: ${qtd(c.leads)}`).join(' · ') || 'sem leads (objetivo de vídeo/alcance)'}</span> },
        ]}
        linhas={plats}
        chave={(p) => p.plataforma}
      />
      <Nota style={{ position: 'absolute', left: MARGEM, top: 566, width: 1112 }}>
        {busca && meta && (
          <>
            Busca e PMax trouxeram {pct(busca.leads / totalLeadsPlat, 0)} dos leads registrados nas plataformas, a {brlUnit(busca.cpl)} cada. No Meta, o lead saiu a {brlUnit(meta.cpl)}.{' '}
          </>
        )}
        O dashboard cita como referência de mercado de R$ 50 a R$ 420 por lead. Cada campanha segue a regra da sua página, que inclui as conversões no RD Station:{' '}
        {inteiro(s.conversao.rd.capitalDeGiro)} na LP de Capital de Giro e {inteiro(s.conversao.rd.custeio)} na de Custeio. A Etapa 2 repete o Meta da Capital de Giro, então na
        tabela por plataforma cada linha entra uma vez só. Os números mostram volume de leads. Quantos viraram contrato não aparece no dashboard.
      </Nota>
      <Assinatura periodo={String(s.ano)} secao="Mídias contratadas" />
    </Palco>
  )
}
