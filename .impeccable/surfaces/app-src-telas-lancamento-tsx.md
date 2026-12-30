---
version: 1
slug: "app-src-telas-lancamento-tsx"
primary_target: "app/src/telas/Lancamento.tsx"
related_targets: ["app/src/telas/Inicio.tsx"]
---

# Lançamento rápido

Modo: Operate. Folha de lançamento aberta a partir do Início (resumo), mais o Início mínimo que a hospeda.

## Público e tarefa
O dono do app, no caixa ou saindo da loja, em pé, celular numa mão, poucos segundos. Registrar uma despesa, uma receita ou uma compra de outra pessoa no próprio cartão. Campos na própria tela: valor, categoria, forma de pagamento, parcelas e descrição. Data já vem como hoje.

## Decisões fechadas
- O app abre no Início (resumo) com um botão de lançar sempre à mão.
- Compra de outra pessoa entra pela mesma tela (terceira opção do seletor): pessoa, cartão, valor total, parcelas e mês da 1ª parcela; gera uma parcela por mês, fora dos gastos do usuário.
- Funciona offline: salva no aparelho (IndexedDB) na hora. A sincronização com a API vem quando a API existir.
- Visual: o padrão da categoria, régua Organizze (PRODUCT.md, Brand Commitments).
- Fora de escopo nesta tela: resumo completo (saldo, faturas, contas), cadastro completo de cartões e categorias, login.

## Suposições a confirmar com o usuário
- Categorias iniciais propostas por nós (editáveis depois).
- Centavos que sobram na divisão das parcelas vão para a 1ª parcela.

## Direction contract
THESIS: O lançamento rápido que a categoria já ensinou, executado no nível do Organizze: valor grande no centro, categorias em ícones, teclado próprio e Salvar no polegar. Recusa o formulário longo de campo por campo.
OWN-WORLD: Folha branca sobre cinza #F2F2F7, tinta #111827, um único roxo (#6C2BD9) para ação e seleção. Categorias como círculos de tinta clara com ícone de traço na cor da categoria. Fonte do sistema (SF, Roboto, Segoe), números tabulares. Lista agrupada com cantos de 14px e fios finos; segmentado e botão principal em pílula.
STORY: No Início, toca em Lançar; a folha abre com o teclado; digita 27,90; categoria e pagamento já vêm com o último usado; toca Salvar; a folha fecha e o lançamento aparece no topo dos últimos lançamentos, com aviso e Desfazer. Para outra pessoa: troca o seletor, escolhe a pessoa, cartão, parcelas e 1ª parcela, confere a divisão e salva.
FIRST VIEWPORT: Celular 390×844. Topo: fechar, título "Nova despesa", data. Segmentado Despesa | Receita | Outra pessoa. Valor central grande com R$ menor. Linha de quatro categorias e "Mais". Lista agrupada Pagamento, Parcelas, Descrição. Teclado 3×4. Salvar em pílula roxa fixa no rodapé. Assinatura: o valor cresce dígito a dígito e, ao salvar, o lançamento pousa no topo da lista do Início.
FORM: O de sempre (canon, o padrão da categoria), escolhido fora da lista ordenada da rodada; seed:34df79d2e99d5630.
FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
