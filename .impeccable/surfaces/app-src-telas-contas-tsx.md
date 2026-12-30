---
version: 1
slug: "app-src-telas-contas-tsx"
primary_target: "app/src/telas/Contas.tsx"
related_targets: ["app/src/telas/Inicio.tsx","app/src/telas/Faturas.tsx","app/src/componentes/NovoCartao.tsx"]
---

# Contas a pagar

Modo: Operate. Tela /contas, aberta pelo resumo do Início; inclui o dia de vencimento do cartão (no cadastro e na tela Fatura) e o total por pessoa na fatura.

## Público e tarefa
O dono do app, antes de pagar contas, em casa ou no trabalho. Ver quanto o mês ainda vai custar, o que está atrasado ou vence hoje, e marcar cada conta como paga corrigindo o valor quando ele varia.

## Decisões fechadas (respostas do usuário em 30/12/2026)
- Marcar uma conta como paga lança a despesa sozinho (categoria da conta, dia e forma do pagamento); desmarcar apaga essa despesa.
- As faturas dos cartões entram na lista do mês. Cada cartão ganha um dia de vencimento opcional. Pagar a fatura aqui ou na tela Fatura é a mesma marcação e não vira despesa.
- Contas que se repetem voltam todo mês no mesmo dia; o valor sugerido é o último pago, e se corrige ao pagar. Também há conta de uma vez só.
- Layout escolhido: "As contas do mês" (um mês por vez).

## Direction contract
THESIS: O mês das contas como o usuário confere antes de pagar: quanto ainda falta pagar em destaque, o que está atrasado ou vence primeiro no topo, as pagas no fim. Recusa o calendário e o cadastro de contas como tela principal.
OWN-WORLD: O mesmo mundo da Fatura e do Lançamento: fundo cinza #F2F2F7, listas agrupadas brancas de cantos 14px com fios finos, tinta #111827, um único roxo #6C2BD9 para ação e seleção, vermelho #B42318 só para atraso, ícones de categoria em círculos claros, fonte do sistema e números tabulares.
STORY: Abre pelo Início, vê quanto falta pagar no mês, confere a conta atrasada e a que vence hoje, toca no círculo de uma conta, confirma ou corrige o valor, a forma e o dia, e ela desce para as pagas com a despesa lançada. Cadastra uma conta nova pelo botão da base.
FIRST VIEWPORT: Celular 390×844. Voltar e título "Contas a pagar". Setas e "Dezembro de 2026". "Falta pagar" central de 44px com R$ menor e a contagem. Grupo Total do mês / Já pago (e De meses anteriores, quando houver). Listas A pagar e Pagas com o círculo de marcar. "Nova conta" em pílula roxa fixa no rodapé. Assinatura: ao pagar, a conta sai de A pagar e pousa em Pagas com o check roxo, e o Falta pagar diminui.
FORM: As contas do mês, posição 1 da lista ordenada da rodada (decisão: mes); seed:509bde95e2421fd5.
FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
