/**
 * Fechamento: uma observação sobre o Fim de Ano (editável) e o obrigado.
 * O deck não traz recomendação de compra: usar os dados e decidir o que fazer
 * fica a cargo do banco.
 */
import { snapshot } from '../data/snapshot'
import { Editavel } from '../textos/Textos'
import { Assinatura, Eyebrow, Folhagem, MARGEM, Nota, Palco } from './editorial'
import { SECAO } from './Abertura'
import { brl, dataCurta } from './ui'

const s = snapshot
const juntar = (l: string[]) => (l.length <= 1 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}`)

/** As métricas do Fim de Ano (ainda no ar) não entraram na contabilização. */
export function Observacao() {
  const camps = s.financeiro.campanhasEmVeiculacao
  const fimNoAr = camps.map((c) => c.fim).filter(Boolean).sort().pop()
  const detalhe = camps.length
    ? `${camps.length === 1 ? 'A campanha' : 'As campanhas'} ${juntar(camps.map((c) => c.nome))} ${camps.length === 1 ? 'segue' : 'seguem'} no ar${fimNoAr ? ` até ${dataCurta(fimNoAr)}` : ''}. Os ${brl(s.financeiro.emVeiculacao)} investidos ${camps.length === 1 ? 'nela' : 'nelas'} estão incluídos no total investido.`
    : ''
  return (
    <Palco veu="nenhum" textura="/assets/mosaico-3.jpg">
      <div style={{ position: 'absolute', left: MARGEM, top: 210, width: 960 }}>
        <Eyebrow>Observação</Eyebrow>
        <Editavel
          as="h2"
          id="observacao.titulo"
          campo="Observação"
          padrao="As métricas da campanha de *Fim de Ano* não entraram na contabilização dos números."
          style={{ margin: '22px 0 0', fontSize: 46, lineHeight: 1.14, fontWeight: 300, letterSpacing: '-0.025em', color: 'var(--areia)' }}
        />
        <div style={{ width: 96, height: 3, background: 'var(--verde-neon)', margin: '34px 0 24px' }} />
        {detalhe && (
          <Editavel
            as="p"
            id="observacao.texto"
            campo="Detalhe da observação"
            padrao={detalhe}
            style={{ margin: 0, maxWidth: 760, fontSize: 20, lineHeight: 1.5, fontWeight: 300, color: 'rgb(245 240 226 / 78%)' }}
          />
        )}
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
