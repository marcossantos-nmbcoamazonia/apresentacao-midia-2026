/**
 * Relatório de entrega dos veículos (tabela "Relatório NM Banco da Amazônia",
 * recebida em 23/12/2026), para os veículos sem medição nas fontes do dashboard.
 * Os números foram digitados da tabela como vieram: previsto e realizado.
 *
 * Como o extrator usa cada linha:
 *   - internet: as impressões entram na linha de programática do veículo que estava
 *     sem dados, sem CTR nem viewability (o relatório não traz). O CPM é comparado
 *     com a mediana do grupo, mas não entra no cálculo dela nem no gráfico dos outros.
 *     `restoNoFimDeAno`: a diferença entre previsto e realizado vai ao ar no Fim de
 *     Ano; o valor dessa parte (o do plano) sai do cálculo do CPM.
 *     `campanha`: o número vale só para aquela campanha e entra como informação.
 *   - exterior: a linha do relatório substitui a linha sem valor do plano, com a PI
 *     da base. Mesma regra da mediana.
 *   - `entregas` (multimeio): entrega comprovada, sem custo a comparar.
 *   - realizado null: o relatório não trouxe números (nada muda).
 *
 * As chaves são as da base consolidada (meio + chave do veículo).
 */
export const RELATORIO = {
  data: '2026-12-23',
  itens: [
    {
      meio: 'internet', chave: 'MIDIA MINDS', unidade: 'impressões', previsto: 1_535_332, realizado: 610_772, restoNoFimDeAno: true,
      obs: 'A diferença está programada para veicular na Campanha de Fim de Ano.',
    },
    // previsto = soma dos contratos do Custeio (6.501.164) e do Círio (758.471)
    { meio: 'internet', chave: 'IDEAL', unidade: 'impressões', previsto: 7_259_635, realizado: 7_259_635, obs: 'Todo o volume contratado foi executado.' },
    // "Diário do Pará" no relatório: o portal no Projeto Diário do Pará (confirmado em 23/12/2026)
    {
      meio: 'internet', chave: 'DOL', campanha: 'Projeto Diário do Pará', unidade: 'impressões', previsto: 442_741, realizado: 442_741,
      obs: 'Todo o volume contratado foi executado.',
    },
    { meio: 'exterior', chave: 'ULTRAOOH', previsto: null, realizado: null, obs: 'Cálix' },
    { meio: 'exterior', chave: 'LEGACY', unidade: 'impactos', previsto: 88_320_000, realizado: 88_320_000, obs: 'Todo o volume contratado foi executado.' },
    { meio: 'internet', chave: 'UBER', previsto: null, realizado: null, obs: 'Relatório enviado, não sabemos qual dado seria necessário' },
    {
      meio: 'tv', chave: 'GRUPO:FUNDACAO NAZARE',
      entregas: [
        { onde: 'portal', unidade: 'diárias', previsto: 44, realizado: 44, impressoes: 296_587 },
        { onde: 'TV', unidade: 'inserções', previsto: 315, realizado: 315 },
        { onde: 'rádio', unidade: 'inserções', previsto: 315, realizado: 315 },
      ],
      obs: 'Todo o volume contratado foi executado.',
    },
  ],
}

export const relatorioDe = (meio, chave) => RELATORIO.itens.find((i) => i.meio === meio && i.chave === chave) ?? null

/** Itens com números (os demais só registram a resposta). */
export const comNumeros = (i) => i.realizado != null || !!i.entregas?.length
