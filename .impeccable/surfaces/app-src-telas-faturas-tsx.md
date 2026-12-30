---
version: 1
slug: "app-src-telas-faturas-tsx"
primary_target: "app/src/telas/Faturas.tsx"
related_targets: ["app/src/telas/Inicio.tsx","app/src/telas/Lancamento.tsx"]
---

# Fatura do cartão

Modo: Operate. Tela /faturas, aberta pelo resumo do Início; inclui a linha "Fatura" do Lançamento e o cadastro de cartão sem os 4 números obrigatórios.

## Público e tarefa
O dono do app, antes de pagar contas, em casa ou no trabalho. Conferir quanto vem na fatura de cada cartão num mês, o que é dele e o que outras pessoas devem, e marcar a fatura como paga.

## Decisões fechadas
- O mês da fatura de cada compra no crédito é escolhido no lançamento ("Fatura" / "1ª fatura", padrão: mês seguinte). Compras antigas sem o campo vão para o mês seguinte à compra.
- O mês da fatura é o mês em que ela é paga.
- Pagar a fatura é só marcar como paga com a data; não vira lançamento e não entra de novo nos gastos.
- Sem limite do cartão por enquanto. Sem dia de fechamento ou vencimento.
- Os 4 últimos números do cartão são opcionais.

## Direction contract
THESIS: A fatura de um cartão num mês, como o usuário já conhece do app do banco: total grande, quanto é dele e quanto é de outras pessoas, e as compras que formam o total. Recusa a planilha de faturas lado a lado e o gráfico de meses.
OWN-WORLD: O mesmo mundo do Lançamento: fundo cinza #F2F2F7, listas agrupadas brancas de cantos 14px com fios finos, tinta #111827, um único roxo #6C2BD9 para ação e seleção, ícones de categoria em círculos claros, avatares com iniciais, fonte do sistema e números tabulares.
STORY: Abre pelo Início, vê a fatura deste mês do cartão de sempre, troca de cartão no segmentado ou de mês nas setas, confere Sua parte e Outras pessoas, marca a parcela de alguém como recebida e toca em "Marcar como paga" escolhendo o dia.
FIRST VIEWPORT: Celular 390×844. Voltar, título "Fatura" e "+" para novo cartão. Segmentado com os cartões. Setas e "Janeiro de 2027". Total central de 44px com R$ menor e a situação embaixo. Grupo Sua parte / Outras pessoas. Suas compras e De outras pessoas em listas. "Marcar como paga" em pílula roxa fixa no rodapé. Assinatura: marcar como paga troca a pílula pela situação "Paga em 05/01" sem sair da tela.
FORM: Fatura do mês, posição 1 da lista ordenada da rodada (decisão: fatura-do-mes); seed:b34b968743f823d1.
FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
