/**
 * Abertura no formato enxuto do deck de 2025: capa, o ano em três números, o
 * saldo, o investimento por meio e os resultados gerais.
 */
import { snapshot } from '../data/snapshot'
import { Editavel } from '../textos/Textos'
import { Assinatura, Eyebrow, Folhagem, LARGURA_UTIL, MARGEM, Nota, NumeroHeroi, Palco } from './editorial'
import { brl, brlCheio, Cabecalho, dataCurta, inteiro, LINHA, pct, TEXTO_FRACO, Tabela } from './ui'

const s = snapshot
const f = s.financeiro
export const SECAO = 'Mídias contratadas'

export function Capa() {
  return (
    <Palco foto="/assets/retrato-1.jpg" alt="Mulher amazônida em luz de fim de tarde, olhando para cima" posicao="62% 26%" veu="esquerda">
      <Folhagem lado="direita" largura={760} opacidade={0.9} />
      <img
        src="/assets/logo-basa-claro.png"
        alt="Banco da Amazônia"
        style={{ position: 'absolute', left: MARGEM, top: 62, width: 300, height: 52, objectFit: 'contain' }}
      />
      <div style={{ position: 'absolute', left: MARGEM, top: 214, width: 720 }}>
        <Eyebrow>Núcleo de Mídia · {s.ano}</Eyebrow>
        <Editavel
          as="h1"
          id="capa.titulo"
          campo="Título da capa"
          padrao={`Mídias contratadas\n*em ${s.ano}*`}
          style={{ margin: '22px 0 0', fontSize: 92, lineHeight: 0.96, fontWeight: 300, letterSpacing: '-0.04em', color: 'var(--areia)' }}
        />
        <div style={{ width: 96, height: 3, background: 'var(--verde-neon)', margin: '34px 0 24px' }} />
        <Editavel
          as="p"
          id="capa.subtitulo"
          campo="Subtítulo da capa"
          padrao="Investimento e resultados"
          style={{ margin: 0, fontSize: 26, fontWeight: 300, color: 'rgb(245 240 226 / 80%)' }}
        />
        <p style={{ margin: '10px 0 0', fontSize: 18, fontWeight: 400, color: 'rgb(245 240 226 / 58%)' }}>
          Janeiro a dezembro · dados até {dataCurta(s.dadosAte)}
        </p>
      </div>
      <p style={{ position: 'absolute', left: MARGEM, bottom: 56, margin: 0, fontSize: 14, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgb(245 240 226 / 52%)' }}>
        Documento interno
      </p>
    </Palco>
  )
}

// ------------------------------------------------------------ o ano em números

export function Numeros() {
  const agencias = f.porAgencia.map((a) => `${a.agencia} ${brl(a.investido)}`).join(' · ')
  const emVeic = f.campanhasEmVeiculacao
  const colunas = [
    { valor: f.projetos, formatar: (n: number) => inteiro(Math.round(n)), rotulo: 'projetos e campanhas', detalhe: `${f.projetosOnline} com mídia on-line · ${f.projetosOffline} com off-line` },
    { valor: f.investido, formatar: (n: number) => brl(n), rotulo: 'investidos', detalhe: agencias },
    { valor: f.saldo, formatar: (n: number) => brl(n), rotulo: 'de saldo', detalhe: `aprovado no controle: ${brl(f.aprovado)}` },
  ]
  return (
    <Palco foto="/assets/produtores.jpg" alt="Produtores rurais trabalhando a lavoura ao entardecer" posicao="center 38%" veu="moldura" escurecer={0.25}>
      <Folhagem lado="esquerda" largura={620} opacidade={0.7} />
      <div style={{ position: 'absolute', left: MARGEM, top: 78 }}>
        <Eyebrow>{s.ano} · Mídia</Eyebrow>
        <Editavel
          as="p"
          id="numeros.titulo"
          campo="Título"
          padrao={`O ano em *três números*`}
          style={{ margin: '18px 0 0', fontSize: 50, lineHeight: 1.08, fontWeight: 300, letterSpacing: '-0.03em', color: 'var(--areia)' }}
        />
      </div>
      <div style={{ position: 'absolute', left: MARGEM, right: MARGEM, top: 280, display: 'grid', gridTemplateColumns: '0.72fr 1.14fr 1.14fr' }}>
        {colunas.map((c, i) => (
          <div key={c.rotulo} style={{ paddingLeft: i === 0 ? 0 : 36, borderLeft: i === 0 ? undefined : '1px solid rgb(245 240 226 / 18%)' }}>
            <NumeroHeroi valor={c.valor} formatar={c.formatar} tamanho={64} titulo={i === 0 ? undefined : brlCheio(c.valor)} style={{ whiteSpace: 'nowrap' }} />
            <div style={{ fontSize: 24, fontWeight: 500, color: 'var(--areia)', marginTop: 16 }}>{c.rotulo}</div>
            <div style={{ fontSize: 15, fontWeight: 300, color: 'rgb(245 240 226 / 68%)', marginTop: 6 }}>{c.detalhe}</div>
          </div>
        ))}
      </div>
      <Editavel
        as="p"
        id="numeros.nota"
        campo="Nota"
        padrao={[
          emVeic.length ? `${brl(f.emVeiculacao)} do investido estão em veiculação (${emVeic.map((c) => `${c.nome}, até ${dataCurta(c.fim)}`).join('; ')}).` : '',
          f.saldo2025Total ? `O saldo de ${s.ano - 1} veiculado em ${s.ano} (${brl(f.saldo2025Total)}) não entra na conta.` : '',
        ].filter(Boolean).join(' ')}
        style={{ position: 'absolute', left: MARGEM, top: 560, width: 900, margin: 0, fontSize: 16, lineHeight: 1.45, fontWeight: 300, color: 'rgb(245 240 226 / 74%)' }}
      />
      <Nota style={{ position: 'absolute', left: MARGEM, top: 640, width: LARGURA_UTIL }}>
        Investido: PIs de {s.ano} na base consolidada Cálix + Escala (valor desembolso). Aprovado: aba AÇÕES MÍDIA do controle de investimentos (valor 94%).
      </Nota>
    </Palco>
  )
}

// ------------------------------------------------------------------ saldo

export function Saldo() {
  const linhas = f.saldoPorAcao.slice(0, 7)
  const outras = f.saldoPorAcao.slice(7)
  const somaListada = f.saldoPorAcao.reduce((a, l) => a + l.saldo, 0)
  const maior = f.porAgencia.reduce((a, b) => (b.saldo > a.saldo ? b : a), f.porAgencia[0])
  return (
    <Palco veu="nenhum" textura="/assets/mosaico-3.jpg">
      <Cabecalho
        secao="Saldo"
        largura={1112}
        titulo={
          <Editavel
            id="saldo.titulo"
            campo="Título"
            padrao={`*${brl(f.saldo)}* ainda por executar${maior && maior.saldo > f.saldo * 0.6 ? `, quase todo na ${maior.agencia}` : ''}`}
          />
        }
      />
      <div style={{ position: 'absolute', left: MARGEM, top: 172, display: 'flex', gap: 0 }}>
        {f.porAgencia.map((a, i) => (
          <div key={a.agencia} style={{ paddingLeft: i === 0 ? 0 : 30, paddingRight: 30, borderLeft: i === 0 ? undefined : '1px solid rgb(245 240 226 / 16%)' }}>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--verde-neon)' }}>{a.agencia}</div>
            <div style={{ fontSize: 30, fontWeight: 600, color: 'var(--lima)', marginTop: 6 }}>{brl(a.saldo)}</div>
            <div style={{ fontSize: 13, color: TEXTO_FRACO, marginTop: 3 }}>
              {brl(a.investido)} de {brl(a.aprovado)} aprovados
            </div>
          </div>
        ))}
      </div>
      <Tabela
        top={290}
        alturaLinha={36}
        fonte={14.5}
        linhas={linhas}
        chave={(l) => `${l.acao}-${l.agencia}`}
        colunas={[
          { titulo: 'Ação no controle', largura: '1fr', render: (l) => l.acao },
          { titulo: 'Agência', largura: '110px', render: (l) => l.agencia },
          { titulo: 'Aprovado', largura: '130px', alinhar: 'right', render: (l) => brlCheio(l.aprovado) },
          { titulo: 'Executado', largura: '130px', alinhar: 'right', render: (l) => brlCheio(l.executado) },
          { titulo: 'Saldo', largura: '120px', alinhar: 'right', destaque: true, render: (l) => <span style={{ color: 'var(--lima)', fontWeight: 600 }}>{brlCheio(l.saldo)}</span> },
        ]}
      />
      <Nota style={{ position: 'absolute', left: MARGEM, top: 290 + 26 + linhas.length * 36 + 14, width: LARGURA_UTIL }}>
        {outras.length === 1 ? `Outra ação soma ${brlCheio(outras[0].saldo)}. ` : outras.length > 1 ? `Outras ${outras.length} ações somam ${brlCheio(outras.reduce((a, l) => a + l.saldo, 0))}. ` : ''}
        Saldo total = aprovado no controle − PIs de {s.ano} na base ({brlCheio(f.saldo)}). Por ação, aprovado − executado no controle ({brlCheio(somaListada)}); a diferença é de arredondamento entre as duas fontes.
      </Nota>
      <Assinatura periodo={String(s.ano)} secao={SECAO} />
    </Palco>
  )
}

// ----------------------------------------------------------- por meio

export function InvestimentoMeios() {
  const meios = s.meios
  const max = Math.max(...meios.map((m) => m.investimento))
  return (
    <Palco veu="nenhum" textura="/assets/mosaico-1.jpg">
      <Cabecalho
        secao="Investimentos"
        largura={1112}
        titulo={
          <Editavel
            id="meios.titulo"
            campo="Título"
            padrao={`*${f.projetosOnline} projetos* com mídia on-line e *${f.projetosOffline}* com off-line`}
          />
        }
      />
      <div style={{ position: 'absolute', left: MARGEM, top: 176, width: LARGURA_UTIL }}>
        {meios.map((m) => (
          <div key={m.id} style={{ display: 'grid', gridTemplateColumns: '250px 1fr 190px', alignItems: 'center', columnGap: 24, height: 74, borderTop: LINHA }}>
            <div>
              <div style={{ fontSize: 20, fontWeight: 500, color: 'var(--areia)' }}>{m.rotulo}</div>
              <div style={{ fontSize: 12.5, color: TEXTO_FRACO, marginTop: 3 }}>
                {m.veiculos} veículos · {m.campanhas} campanhas
              </div>
            </div>
            <div aria-hidden="true" style={{ position: 'relative', height: 14 }}>
              <div style={{ position: 'absolute', left: 0, top: 0, height: 14, width: `${(m.investimento / max) * 100}%`, minWidth: 3, borderRadius: 2, background: 'rgb(226 255 106 / 28%)' }} />
              <div style={{ position: 'absolute', left: 0, top: 0, height: 14, width: `${(Math.min(m.medido, m.investimento) / max) * 100}%`, borderRadius: 2, background: 'var(--lima)' }} />
            </div>
            <div style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
              <span style={{ fontSize: 24, fontWeight: 600, color: 'var(--lima)' }}>{brl(m.investimento)}</span>
              <span style={{ fontSize: 13, color: TEXTO_FRACO, marginLeft: 8 }}>{pct(m.participacao, 0)}</span>
            </div>
          </div>
        ))}
      </div>
      <div style={{ position: 'absolute', left: MARGEM, top: 176 + meios.length * 74 + 18, display: 'flex', gap: 22, fontSize: 12.5, color: TEXTO_FRACO }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <span style={{ width: 18, height: 8, borderRadius: 2, background: 'var(--lima)' }} /> com entrega medida
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <span style={{ width: 18, height: 8, borderRadius: 2, background: 'rgb(226 255 106 / 28%)' }} /> sem medição ou em veiculação
        </span>
      </div>
      <Nota style={{ position: 'absolute', left: MARGEM, top: 640, width: LARGURA_UTIL }}>
        Valor desembolso das PIs de {s.ano}. Internet inclui portais, programática, redes e Google; mídia exterior junta DOOH e OOH. TV, rádio e jornal são agrupados pelo grupo comercial.
      </Nota>
      <Assinatura periodo={String(s.ano)} secao={SECAO} />
    </Palco>
  )
}

// ------------------------------------------------------------ resultados

export function ResultadosGerais() {
  const r = s.resultados
  return (
    <Palco foto="/assets/retrato-2.jpg" alt="Retrato amazônida em luz natural" posicao="70% 30%" veu="esquerda" escurecer={0.45}>
      <Folhagem lado="direita" largura={560} opacidade={0.55} />
      <div style={{ position: 'absolute', left: MARGEM, top: 64 }}>
        <Eyebrow>Resultados gerais</Eyebrow>
        <Editavel
          as="p"
          id="resultados.titulo"
          campo="Título"
          padrao="O que a mídia de *2026* entregou"
          style={{ margin: '16px 0 0', fontSize: 44, lineHeight: 1.08, fontWeight: 300, letterSpacing: '-0.03em', color: 'var(--areia)' }}
        />
      </div>
      <div style={{ position: 'absolute', left: MARGEM, top: 220, width: LARGURA_UTIL, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '44px 36px' }}>
        {r.map((x) => (
          <div key={x.id} style={{ borderTop: '1px solid rgb(245 240 226 / 18%)', paddingTop: 14 }}>
            <NumeroHeroi valor={x.valor} formatar={(n) => inteiro(Math.round(n))} tamanho={50} />
            <div style={{ fontSize: 20, fontWeight: 500, color: 'var(--areia)', marginTop: 10 }}>{x.rotulo}</div>
            <div style={{ fontSize: 13, color: 'rgb(245 240 226 / 55%)', marginTop: 3 }}>{x.nota}</div>
          </div>
        ))}
      </div>
      <Nota style={{ position: 'absolute', left: MARGEM, top: 640, width: 900 }}>
        Impressões e cliques: AdServer (portais e programática) e o que Meta, Google e LinkedIn reportam. Impactos e inserções: planos de mídia das campanhas.
        Dados até {dataCurta(s.dadosAte)}.
      </Nota>
    </Palco>
  )
}
