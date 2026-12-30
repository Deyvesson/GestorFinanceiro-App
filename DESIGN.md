---
name: GestorFinanceiro
description: Lançamento rápido de gastos pessoais, no padrão da categoria feito com capricho.
colors:
  fundo: "#f2f2f7"
  folha: "#ffffff"
  tinta: "#111827"
  tinta-2: "#5b6170"
  tinta-3: "#8a8f9c"
  fio: "#e4e4eb"
  roxo: "#6c2bd9"
  roxo-forte: "#5a1fc0"
  roxo-claro: "#f1eafd"
  roxo-no-escuro: "#c9b5f5"
  desligado: "#ede9f6"
  desligado-tinta: "#6e6684"
  verde-texto: "#15803d"
  perigo: "#b42318"
typography:
  valor:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: "52px"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.03em"
    fontFeature: "tnum, lnum"
  valor-moeda:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: "24px"
    fontWeight: 600
  headline:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: "32px"
    fontWeight: 700
    letterSpacing: "-0.02em"
  section:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: "20px"
    fontWeight: 700
  title:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: "17px"
    fontWeight: 600
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.4
  row:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.4
  label:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 600
  caption:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.4
  choice:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    letterSpacing: "-0.01em"
  key:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: "26px"
    fontWeight: 500
rounded:
  campo-sm: "10px"
  campo: "12px"
  raio: "14px"
  folha: "20px"
  pilula: "999px"
  circulo: "50%"
spacing:
  xxs: "4px"
  xs: "8px"
  sm: "12px"
  linha: "14px"
  margem: "16px"
  md: "20px"
  lg: "32px"
components:
  button-primary:
    backgroundColor: "{colors.roxo}"
    textColor: "{colors.folha}"
    typography: "{typography.title}"
    rounded: "{rounded.pilula}"
    height: "54px"
    width: "100%"
  button-primary-pressed:
    backgroundColor: "{colors.roxo-forte}"
  button-primary-disabled:
    backgroundColor: "{colors.desligado}"
    textColor: "{colors.desligado-tinta}"
  button-round:
    backgroundColor: "{colors.fundo}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.circulo}"
    size: "40px"
  chip-data:
    backgroundColor: "{colors.fundo}"
    textColor: "{colors.tinta}"
    typography: "{typography.label}"
    rounded: "{rounded.pilula}"
    height: "40px"
    padding: "0 12px"
  segmented:
    backgroundColor: "{colors.fundo}"
    textColor: "{colors.tinta-2}"
    typography: "{typography.label}"
    rounded: "{rounded.pilula}"
    padding: "3px"
  segmented-active:
    backgroundColor: "{colors.folha}"
    textColor: "{colors.tinta}"
  grouped-list:
    backgroundColor: "{colors.folha}"
    rounded: "{rounded.raio}"
  list-row:
    typography: "{typography.row}"
    padding: "0 14px"
    height: "52px"
  list-item:
    typography: "{typography.body}"
    padding: "10px 14px"
    height: "66px"
  category-circle:
    size: "52px"
    rounded: "{rounded.circulo}"
  key:
    textColor: "{colors.tinta}"
    typography: "{typography.key}"
    rounded: "{rounded.campo}"
    height: "48px"
  field:
    backgroundColor: "{colors.folha}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.campo}"
    height: "50px"
    padding: "0 14px"
  sheet:
    backgroundColor: "{colors.folha}"
    rounded: "{rounded.folha}"
    width: "520px"
  toast:
    backgroundColor: "{colors.tinta}"
    textColor: "{colors.folha}"
    typography: "{typography.label}"
    rounded: "{rounded.raio}"
    padding: "6px 6px 6px 16px"
---

# Design System: GestorFinanceiro

## Overview

**Creative North Star: "O de sempre"**

O padrão que a categoria de finanças pessoais já ensinou, executado com capricho no nível do Organizze. Nada aqui tenta ser autoral: folha branca sobre cinza claro, tinta quase preta, um único roxo para agir e escolher, categorias como círculos de tinta clara, fonte do sistema e números tabulares. O usuário está em pé no caixa com o celular numa mão; o sistema existe para que ele reconheça tudo à primeira vista e salve em poucos segundos.

O capricho mora nos detalhes que a categoria às vezes descuida: o valor cresce dígito a dígito com os zeros que faltam esmaecidos, o lançamento salvo pousa no topo da lista com um tom roxo que se dissolve, a tela de lançamento encolhe em degraus para caber inteira em celulares baixos, e todo movimento cai para quase nada quando o sistema pede menos movimento. Direções autorais foram oferecidas e recusadas a favor do padrão; o sistema não deve ganhar ornamento, textura nem fonte de marca.

**Key Characteristics:**
- Folha branca (#ffffff) sobre fundo cinza (#f2f2f7), listas agrupadas com fios finos.
- Um só roxo (#6c2bd9) para a ação principal, a seleção, o foco e o cursor.
- Fonte do sistema com números tabulares em todo valor em reais.
- Pílulas para ações e segmentado; círculos para categorias, pessoas e botões de ícone.
- Ícones de traço (lucide), nunca glifos ou emoji.

## Colors

Neutros frios quase iOS, um roxo saturado como única voz de ação, e cor de categoria só dentro dos círculos.

### Primary
- **Roxo** (#6c2bd9): botão principal (Salvar, Lançar), anel da categoria ou pessoa escolhida, marca de opção marcada, ação dentro de folhas, contorno de foco, cursor e seleção de texto.
- **Roxo forte** (#5a1fc0): estado pressionado e hover do botão principal.
- **Roxo claro** (#f1eafd): só o tom de chegada do lançamento recém-salvo, que se dissolve.
- **Roxo no escuro** (#c9b5f5): ação (Desfazer) e foco sobre o aviso escuro.

### Neutral
- **Fundo** (#f2f2f7): chão das telas, botões redondos, chip de data, trilho do segmentado, tecla pressionada, cor da barra do PWA (theme_color e background_color).
- **Folha** (#ffffff): listas agrupadas, a tela de lançamento, folhas (dialog), segmento ativo, campos.
- **Tinta** (#111827): texto principal e o fundo do aviso.
- **Tinta 2** (#5b6170): rótulos e valores secundários de linha, detalhe de item, nota, segmento inativo, R$, placeholder.
- **Tinta 3** (#8a8f9c): dígitos que faltam no valor, chevrons, borda de campo, barra de rolagem.
- **Fio** (#e4e4eb): borda dos grupos e divisórias entre linhas.
- **Desligado** (#ede9f6) com **Desligado tinta** (#6e6684): botão principal desabilitado.

### Semantic
- **Verde texto** (#15803d): valor de receita na lista de lançamentos.
- **Perigo** (#b42318): erros, pedido de valor ("Digite o valor") e os zeros que faltam quando o valor é pedido.

### Category pairs
Cada categoria é um par fundo claro + traço escuro da mesma família (app/src/dados/categorias.ts): Alimentação #fde7d3/#c2410c, Mercado #dcfce7/#15803d, Transporte #dbeafe/#1d4ed8, Casa #fef3c7/#b45309, Saúde #fce7f3/#be185d, Lazer #cffafe/#0e7490, Compras #e0f2fe/#0369a1, Educação #e0e7ff/#4338ca, Assinaturas #ffe4e6/#be123c, Outros #f1f5f9/#475569, Salário #dcfce7/#15803d, Renda extra #ecfccb/#4d7c0f, Reembolso #ccfbf1/#0f766e. Pessoas (avatar) giram entre seis pares do mesmo tipo (#ccfbf1/#115e59, #dbeafe/#1e40af, #dcfce7/#166534, #fef3c7/#92400e, #fce7f3/#9d174d, #e0f2fe/#075985). Nenhum par de categoria ou pessoa usa a família violeta do roxo (o vizinho mais próximo é Educação, em índigo), então o tom de chegada roxo claro nunca se confunde com o fundo de um círculo.

### Named Rules
**The One Purple Rule.** O roxo da interface significa "agir" ou "escolhido"; nenhum outro elemento de interface (texto, borda, fundo de linha) usa roxo fora desses papéis.

**The Ink Circle Rule.** Cor de categoria vive só dentro do círculo: fundo claro e traço escuro do mesmo par. Linhas, textos e valores continuam em tinta neutra.

## Typography

**Fonte:** a pilha do sistema (-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif), a mesma em todos os papéis. É a voz nativa do aparelho, que é o que a categoria ensina; todo número em reais leva `.num` (tabular-nums, lining-nums).

### Hierarchy
- **Valor** (700, 52px, 1.1, -0.03em, tabular): o valor sendo digitado, centralizado. Desce para 44px abaixo de 760px de altura, 40px abaixo de 680px e 36px abaixo de 650px.
- **Valor moeda** (600, 24px, tinta 2): o "R$" menor, alinhado ao topo do número; 20px em telas baixas.
- **Headline** (700, 32px, -0.02em): nome do mês no Início.
- **Section** (700, 20px): "Últimos lançamentos".
- **Title** (600, 17px): título da barra de topo, título de folha, botão principal, título do estado vazio.
- **Body** (400, 16px, 1.4): opções de folha; título de item em 500, valor de item em 600.
- **Row** (400, 15px): linhas da lista agrupada (rótulo à esquerda, valor em tinta 2 à direita).
- **Label** (600, 14px): segmentado, chip de data, rótulo de campo, aviso; cabeçalho de dia em 13px.
- **Caption** (400, 13px, 1.4): detalhe de item, nota de parcelas, detalhe de opção.
- **Choice** (500, 12px, -0.01em): nome sob o círculo de categoria ou pessoa; 11px abaixo de 370px de largura.
- **Key** (500, 26px): dígitos do teclado; 24px abaixo de 680px de altura.

**The Waiting Zeros Rule.** No valor, o que já foi digitado vem em tinta cheia e os dígitos que faltam (",00", "0") em tinta 3; o último dígito entra com a animação de dígito.

## Layout

Coluna única, pensada para celular de 390×844 e mão única.
- **Margens:** 16px de calha lateral para grupos, segmentado e base; 20px para títulos e cabeçalhos de dia; 14px de recuo interno de linha.
- **Ritmo vertical:** 20px entre grupos no Início (16px na tela de lançamento), 32px antes de uma seção, 8px entre cabeçalho de dia e seu grupo.
- **Início:** coluna de até 560px centralizada; a base fixa com o botão Lançar flutua sobre um degradê do fundo (de #f2f2f7 a transparente) e o conteúdo reserva 150px embaixo.
- **Lançamento:** tela fixa em coluna; topo, segmentado, área do valor (cresce até 220px), linha de cinco escolhas, lista agrupada rolam; teclado 3×4 (gap 4px) e Salvar ficam presos na base.
- **Desktop (min-width 600px):** o lançamento vira um cartão de 440px centralizado com raio de 20px; folhas ficam centralizadas com cantos arredondados nos quatro lados.
- **Telas baixas, em degraus:** até 760px de altura (círculos de 46px, valor 44px, linhas de 46px, teclas de 46px, Salvar de 50px, fio no topo da base); até 680px (círculos de 40px, valor 40px, linhas de 44px, teclas de 44px com dígitos de 24px, folga de 2px no fim da rolagem); até 650px (as teclas ficam em 44px e a altura sai do espaço acima da lista: topo com 8px, segmentado a 8px, valor com 4px em cima e 36px, escolhas e grupo a 8px).
**The 44px Key Rule.** A tecla do teclado nunca fica abaixo de 44px de altura, em nenhum degrau; quando falta altura, ela sai das margens e do valor acima da lista, nunca do alvo de toque.

- Áreas seguras respeitadas com `env(safe-area-inset-*)` no topo e na base.

## Elevation & Depth

Plano com camadas tonais: a profundidade vem de folha branca sobre fundo cinza e de fios de 1px. Sombra só onde algo flutua acima do conteúdo.

**Shadow Vocabulary:**
- Segmento ativo (`0 1px 3px rgb(17 24 39 / 0.14)`): o polegar do segmentado.
- Botão Lançar (`0 6px 20px rgb(108 43 217 / 0.3)`): a pílula fixa do Início, que flutua sobre a lista.
- Aviso (`0 8px 24px rgb(17 24 39 / 0.22)`): o toast escuro de "salvo" com Desfazer.
- Cartão de lançamento no desktop (`0 24px 64px rgb(17 24 39 / 0.16), 0 2px 8px rgb(17 24 39 / 0.06)`).
- Véu de folha (`rgb(17 24 39 / 0.4)` no backdrop).
- Anel branco de 2px (`0 0 0 2px #ffffff`) em volta dos círculos de item, para não sumirem no tom de chegada.

**The Flat Rows Rule.** Listas e linhas nunca têm sombra; separação é fio (#e4e4eb) ou mudança de fundo.

## Shapes

- **Círculo:** categorias, pessoas, botões de ícone (40px) e ícones neutros.
- **Pílula (999px):** botão principal, chip de data, segmentado e seus segmentos.
- **14px:** listas agrupadas, listas de opções em folha, estado vazio, aviso.
- **12px:** teclas, campos de formulário, contorno de foco do valor.
- **10px:** campo embutido em opção e botão do aviso.
- **20px:** folha (só cantos de cima no celular) e cartão de lançamento no desktop.
- Bordas de 1px em fio para grupos; 1px em tinta 3 para campos. Grupos cortam o conteúdo (`overflow: hidden`).

## Components

**Botão principal.** A pílula roxa que fecha o trabalho. 54px de altura, largura total, 17px 600 branco. Pressionado: roxo forte e escala 0.98; hover (só com ponteiro): roxo forte; desabilitado: desligado com desligado tinta. No Início ganha a sombra roxa como Lançar.

**Botão redondo.** Círculo de 40px em fundo cinza com ícone de 18 a 20px; fechar e voltar.

**Chip de data.** Pílula de 40px em fundo cinza, ícone de calendário e data curta em 14px 600.

**Segmentado.** Trilho em pílula no fundo cinza com 3px de folga; segmento ativo em folha branca com a sombra mínima e tinta cheia, inativos em tinta 2. Transição de 180ms.

**Lista agrupada.** Bloco branco de 14px com borda e fios entre linhas. Linhas de 52px (48px no lançamento): rótulo à esquerda, valor em tinta 2 e chevron em tinta 3 à direita. Linha pressionada fica cinza; linha com campo em foco ganha contorno interno roxo de 2px.

**Item de lançamento.** Linha de 66px: círculo de categoria, título 16px 500 com detalhe 13px abaixo, valor 16px 600 à direita (verde texto quando é receita). O recém-salvo pousa: sobe 12px e o tom roxo claro se dissolve em 1600ms.

**Escolha de categoria ou pessoa.** Círculo de 52px com ícone de traço (46% do círculo, traço 2) e nome de 12px abaixo; escolhida ganha anel roxo de 2.5px afastado 3px e nome em tinta cheia. Linha de cinco no lançamento, grade de quatro na folha.

**Teclado.** Grade 3×4 de teclas transparentes de 48px (46px até 760px de altura, 44px abaixo disso e nunca menos), raio 12px, dígitos 26px 500; pressionada (e hover com ponteiro) fica cinza.

**Folha.** `<dialog>` nativo preso à base, até 520px de largura e 85dvh de altura, cantos de 20px em cima, entra subindo em 280ms sobre véu escuro. Opções em lista com borda, ícone de 32px em tinta 2 e check roxo na marcada.

**Campo.** Rótulo 14px 600 acima, caixa de 50px, borda 1px tinta 3, raio 12px, texto 17px; em foco, borda e contorno roxos.

**Aviso.** Toast escuro em tinta acima do Lançar, texto branco 14px, ação Desfazer em roxo no escuro; entra subindo em 260ms.

## Do's and Don'ts

### Do:
- **Do** usar o roxo (#6c2bd9) só para ação principal, seleção, foco e cursor.
- **Do** pôr todo valor em reais em números tabulares (`.num`).
- **Do** agrupar dados em blocos brancos de 14px com fios de 1px (#e4e4eb) sobre o fundo #f2f2f7.
- **Do** desenhar categorias como círculo de fundo claro com ícone de traço lucide na cor escura do mesmo par.
- **Do** manter a ação principal em pílula de 54px ao alcance do polegar, presa à base.
- **Do** entrar com `cubic-bezier(0.16, 1, 0.3, 1)` e manter a redução de movimento em 1ms.
- **Do** encolher a tela de lançamento em degraus de altura (760, 680, 650px) em vez de cortar ou esconder campos.
- **Do** manter toda tecla do teclado com pelo menos 44px de altura; em tela baixa, tirar a altura do espaço acima da lista.

### Don't:
- **Don't** introduzir um segundo acento, fonte de marca, textura ou ornamento; o padrão foi escolhido no lugar de direções autorais.
- **Don't** usar cor de categoria fora do círculo (em texto, borda ou fundo de linha).
- **Don't** pôr sombra em linhas ou grupos; sombra é só para o que flutua (Lançar, aviso, folha, cartão no desktop).
- **Don't** usar glifos, emoji ou caracteres como ícone; ícones são SVG de traço.
- **Don't** pôr rótulos em caixa alta ou "eyebrows" acima de títulos.
