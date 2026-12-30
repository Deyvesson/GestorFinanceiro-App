# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Mesmo padrão do projeto TreinoAI (`../TreinoAI`), que já roda no Azure Static Web Apps.

- **Hospedagem (definido pelo usuário):** Azure Static Web Apps, plano Free. O motivo da escolha é ser gratuito.
- **Banco (definido pelo usuário, sobre recomendação):** Azure Cosmos DB com free tier (1.000 RU/s e 25 GB gratuitos durante toda a vida da conta; só uma conta gratuita por assinatura). Escolhido em vez do Azure SQL free tier porque o SQL serverless pausa quando fica parado e demora a voltar no próximo acesso, o que quebra o lançamento rápido. O throughput total da conta precisa ficar em até 1.000 RU/s para não gerar cobrança.
- **Login (definido pelo usuário):** login simples do próprio app (usuário e senha), **não** o login embutido do Static Web Apps (GitHub ou conta Microsoft). Um único usuário. A senha nunca é guardada em texto puro, e a API confere a sessão em toda chamada, porque o endpoint fica exposto na internet e os dados são financeiros.
- **Offline (definido pelo usuário):** o lançamento é salvo no aparelho na hora, com ou sem sinal, e sincronizado com o Cosmos DB quando a conexão voltar.
- **Frontend (delegated):** Vite + React + TypeScript como SPA estática, entregue como PWA instalável no celular, com armazenamento local em IndexedDB. Motivo: o Static Web Apps serve SPA estática de forma nativa, o app não precisa de SSR nem de conteúdo público indexável, e a PWA abre como app na tela inicial.
- **API (delegated):** Azure Functions gerenciadas pelo Static Web Apps (`/api`, Node + TypeScript). Só a API fala com o Cosmos DB; as credenciais ficam nas app settings do Static Web Apps, nunca no cliente.
- **Deploy (seguindo o TreinoAI):** código no GitHub (repositório público novo, `Deyvesson/GestorFinanceiro-App`; o `Deyvesson/GestorFinanceiro` é um app antigo e fica como está) e deploy por GitHub Actions com o workflow do Static Web Apps.

## Users

Uma única pessoa: o dono do projeto, que cuida sozinho do dinheiro da casa (finanças pessoais e da família). É ela quem lança tudo; outras pessoas da família não usam o app. Uso próprio, sem lançamento público previsto.

Pessoas que compram nos cartões de crédito do usuário aparecem no app só como devedoras: não acessam o app nem recebem nada dele.

## Product Purpose

O GestorFinanceiro registra receitas e despesas, controla contas a pagar e a receber, acompanha os cartões de crédito com a fatura de cada mês, sabe quanto cada pessoa deve por compras feitas nos cartões do usuário, acompanha orçamento e metas e mostra uma visão geral do dinheiro da casa. Sucesso: cada gasto é registrado no momento em que acontece, as contas e faturas são conferidas e pagas sem surpresa, nenhuma parcela devida por outra pessoa é esquecida, e a visão geral reflete o que de fato aconteceu, porque nada ficou sem lançar.

## Positioning

**Lançar em segundos.** Registrar um gasto no celular tem que ser tão rápido que vira hábito, sem formulário longo. O resto do produto (orçamento, relatórios, contas) só vale o que vale a base de lançamentos, e essa base só fica completa se lançar não custar esforço na hora da compra.

Outros diferenciais oferecidos e **não** escolhidos como centro: previsibilidade do saldo até o fim do mês, simplicidade para leigos e privacidade total sem cadastro. Podem aparecer no produto, mas não definem a prioridade.

## Operating Context

- **Na hora da compra (momento dominante):** no caixa ou saindo da loja, em pé, celular numa mão, poucos segundos de atenção. O sinal pode ser fraco ou inexistente, por isso o lançamento funciona offline.
- **Antes de pagar contas:** conferir vencimentos e marcar contas como pagas.
- **Quando alguém paga uma parcela:** marcar aquela parcela como recebida.
- Lançar em lote no fim do dia e revisar o mês com calma (talvez no computador) **não** foram marcados como momentos frequentes. Orçamento, metas e relatórios fazem parte do escopo, mas sem um momento de uso longo confirmado.

## Capabilities and Constraints

- **Idioma e moeda:** interface só em português do Brasil, valores em reais (R$), datas no formato dd/mm/aaaa. Uma moeda só.
- **Funções:**
  - lançar receitas e despesas com categorias;
  - contas a pagar e a receber, com vencimentos, recorrências e status de pagamento;
  - cartões de crédito: cada cartão tem uma fatura por mês com as compras do usuário (à vista e parceladas) e as compras de outras pessoas. Na fatura, o usuário vê quanto vai pagar e quanto vai receber de volta;
  - compras de outras pessoas nos cartões do usuário (veja a regra abaixo);
  - orçamento e metas, com limites por categoria ou mês e quanto já foi usado;
  - relatórios e visão geral: saldos, evolução mensal e comparativos.
- **Compras de outras pessoas nos cartões do usuário:**
  - Ao lançar, o usuário informa pessoa, cartão, valor total, número de parcelas e o mês da primeira parcela. O app gera uma parcela por mês a partir desse mês, cada uma na fatura do seu mês e atribuída à pessoa. Exemplo confirmado: a pessoa A comprou R$ 1.000 no cartão X em 10x, com a primeira parcela em janeiro. São 10 parcelas de R$ 100, de janeiro a outubro.
  - A pessoa paga parcela por parcela, e cada parcela é marcada como recebida individualmente. Pagamento adiantado ou de valor livre não foi pedido.
  - Essas compras **não** entram nos gastos do usuário, no orçamento nem nos relatórios de gastos. Aparecem só na fatura do cartão e no que cada pessoa deve.
  - O controle de dívidas vale só para compras no cartão de crédito; empréstimos por Pix, transferência ou em dinheiro estão fora.
- **Faturas dos cartões (respostas do usuário em 30/12/2026):**
  - o mês da fatura é escolhido a cada compra no crédito, ao lançar ("Fatura" ou "1ª fatura"; o padrão é o mês seguinte). Não há dia de fechamento;
  - o mês da fatura é o mês em que ela é paga;
  - pagar a fatura é só marcar como paga, com o dia. O pagamento não vira lançamento e não conta de novo nos gastos;
  - limite do cartão fica de fora por enquanto;
  - os 4 últimos números do cartão são opcionais;
  - o cartão pode ser editado (nome, final e vencimento) e só pode ser excluído se não tiver compras (resposta do usuário em 30/12/2026);
  - na fatura, as compras de outras pessoas aparecem num bloco por pessoa, com o total dela naquela fatura e quanto ainda falta receber (pedido do usuário em 30/12/2026).
- **Contas a pagar (respostas do usuário em 30/12/2026):**
  - a tela mostra um mês por vez ("As contas do mês"): quanto falta pagar, as contas a pagar (atrasadas e as que vencem primeiro no topo) e as pagas;
  - o total do mês mostra quanto é do usuário e quanto é de outras pessoas (compras delas nas faturas), como na tela Fatura (pedido do usuário em 30/12/2026);
  - marcar uma conta como paga lança a despesa sozinho, na categoria da conta, com o dia e a forma do pagamento; desmarcar apaga essa despesa;
  - as faturas dos cartões entram na lista do mês. Cada cartão tem um dia de vencimento opcional. Pagar a fatura nas contas ou na tela Fatura é a mesma marcação e não vira despesa;
  - a conta pode repetir todo mês no mesmo dia ou ser de uma vez só. O valor sugerido ao pagar é o último pago, e o usuário corrige quando ele varia (luz, água);
  - contas mensais cobradas no cartão (academia, streaming) têm as duas entradas, a pedido do usuário: "Como paga: No cartão" na conta e "Todo mês" nas parcelas do lançamento no crédito. As duas criam a mesma cobrança mensal no cartão. O usuário escolhe a 1ª fatura (do mês da cobrança ou do seguinte); as seguintes caem mês a mês;
  - a cobrança no cartão vira compra sua na fatura no dia da cobrança (e entra nos gastos); os meses que ainda não chegaram aparecem na fatura como previstos. Ela não aparece como conta a pagar, para não contar duas vezes, e fica listada à parte em "Cobradas no cartão".
- **Entrada de dados na primeira versão:** só lançamento manual; recorrências se repetem sozinhas. Importar extrato (CSV/OFX) e conexão bancária (Open Finance) estão fora da primeira versão.
- **Um usuário, dados na nuvem:** os dados sincronizam entre os aparelhos dessa pessoa. Não há compartilhamento entre pessoas.
- **Custo:** tudo cabe nos planos gratuitos (Static Web Apps Free e Cosmos DB free tier). Nenhum recurso pago entra sem decisão explícita do usuário.
- **Segurança:** dados financeiros pessoais. A API é pública na internet, então toda rota de dados exige sessão válida e o login precisa resistir a tentativas repetidas de senha.
- **Decidido por padrão na implementação (pode mudar):**
  - sessão de 30 dias, renovada a cada uso; o aparelho lembra a conta e abre direto, mesmo offline, então o login não atrapalha o lançamento;
  - conflito do mesmo dado alterado offline em dois aparelhos: vence a alteração mais recente;
  - 5 senhas erradas seguidas bloqueiam a conta por 15 minutos;
  - a conta é criada uma única vez, com um código de uso único configurado na Azure;
  - sair do app apaga os dados daquele aparelho (eles continuam na nuvem);
  - compras no crédito lançadas antes da escolha da fatura entram na fatura do mês seguinte ao da compra;
  - se uma compra entra numa fatura já marcada como paga, a fatura mostra "Lançado depois de pagar" com a diferença;
  - uma conta nova cujo vencimento já passou no mês da tela começa no mês seguinte, para não nascer atrasada; o formulário avisa qual é a primeira;
  - excluir uma conta apaga a conta e os meses dela, mas mantém nos gastos as despesas já pagas;
  - editar uma conta muda os meses ainda não pagos; os pagos guardam o valor que foi pago;
  - "Atrasadas de meses anteriores" olha até 12 meses para trás;
  - conta paga pelo usuário só por Pix, débito ou dinheiro; a cobrada no cartão é a opção "No cartão";
  - editar uma cobrança no cartão vale para as próximas cobranças; excluir mantém nos gastos as compras já lançadas; um cartão com cobrança mensal não pode ser excluído;
  - "Desfazer" depois de um lançamento "Todo mês" apaga a compra e a cobrança mensal;
  - o dia de vencimento do cartão é definido no cadastro do cartão ou em "Editar cartão", na tela Fatura; num mês mais curto, vale o último dia do mês;
  - Cosmos DB: database `gestorfinanceiro` com 400 RU/s compartilhados entre os containers, deixando 600 RU/s da camada gratuita para outro app.
- **Em aberto:**
  - backup e exportação;
  - como dividir os centavos quando o total não divide exato pelas parcelas (ex.: R$ 1.000 em 3x);
  - categorias iniciais;
  - nome definitivo do produto.

## Brand Commitments

- Nome de trabalho: **GestorFinanceiro** (nome do projeto, não confirmado como marca final).
- Tudo em PT-BR.
- **Visual (escolha do usuário em 30/12/2026):** o padrão da categoria de apps de finanças pessoais, feito com capricho e sem invenção visual. A régua de acabamento é o **Organizze**: o GestorFinanceiro deve parecer à altura dele, sem copiar a marca. Direções autorais foram oferecidas e recusadas a favor do padrão.
- Ainda não existem logo nem tom de voz definidos.

## Evidence on Hand

Nenhuma. Não há dados financeiros reais no projeto, nem usuários além do dono, nem métricas. O trabalho futuro não deve inventar saldos, transações reais, depoimentos ou números de uso. Dados de exemplo para telas e testes são fictícios.

## Product Principles

1. **O lançamento na hora da compra manda.** Abrir, digitar o valor e salvar em poucos segundos, com uma mão. Cada toque a mais é um gasto que deixa de ser registrado.
2. **Nenhum lançamento se perde.** Salvo no aparelho na hora, com ou sem sinal, e sincronizado depois sem o usuário precisar pensar nisso.
3. **Contas e faturas sem surpresa.** Vencimentos, faturas e o que cada pessoa ainda deve ficam à vista antes do dia de pagar.
4. **Gratuito de verdade.** A arquitetura cabe nos planos gratuitos da Azure; sair deles é decisão do usuário, nunca efeito colateral.
5. **Só o dono entra.** Login próprio, sessão conferida pela API em toda chamada, nada de dado financeiro acessível sem autenticação.
