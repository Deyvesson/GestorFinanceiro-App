# GestorFinanceiro

Finanças da casa no celular: lançar um gasto em segundos, contas a pagar do mês, cartões com fatura e quem te deve por compras no seu cartão. Contexto de produto em [PRODUCT.md](PRODUCT.md); sistema visual em [DESIGN.md](DESIGN.md).

## Estrutura

| Pasta | O que é |
|---|---|
| `app/` | SPA Vite + React + TypeScript, instalável como PWA. Os dados ficam no aparelho (IndexedDB, via Dexie) e sincronizam com a nuvem. |
| `api/` | Azure Functions v4 (Node + TypeScript), gerenciadas pelo Static Web Apps: login e sincronização com o Cosmos DB. |
| `app/staticwebapp.config.json` | Rotas, fallback da SPA, headers de segurança e runtime da API |
| `.github/workflows/` | Build e deploy no SWA, com ambiente de preview por PR |

## Azure

Subscription "Assinatura do Visual Studio Professional", resource group `rg-gestorfinanceiro` (eastus2):

| Recurso | Nome | Observação |
|---|---|---|
| Static Web App (Free) | `gestorfinanceiro-swa` | https://orange-pond-0ba31f40f.8.azurestaticapps.net |
| Cosmos DB (free tier) | `gestorfinanceiro-cosmos` | database `gestorfinanceiro`, 400 RU/s compartilhados (sobram 600 RU/s gratuitos para outro app) |

Containers: `usuarios` (pk `/id`), `sessoes` (pk `/id`, TTL por item) e `dados` (pk `/usuarioId`, índice só em `usuarioId` e `versao`). Foram criados pelo az cli, não pelo app.

App settings do SWA: `COSMOS_ENDPOINT`, `COSMOS_KEY`, `COSMOS_DATABASE`, `CODIGO_CRIACAO`.

## Primeiro acesso

A conta é única e é criada pela própria tela do app, com o **código de criação** (vale uma vez só). O código está em `api/local.settings.json` (`CODIGO_CRIACAO`, fora do Git) ou na Azure:

```bash
az staticwebapp appsettings list -n gestorfinanceiro-swa -g rg-gestorfinanceiro --query properties.CODIGO_CRIACAO -o tsv
```

Depois de criada a conta, o código não serve mais para nada.

## Como funciona

- **Login:** usuário e senha do próprio app. A senha é guardada só como hash scrypt; a sessão é um cookie HttpOnly/Secure/SameSite=Strict de 30 dias, renovado no uso, e o banco guarda só o SHA-256 do token. Toda chamada de dados confere a sessão. Cinco senhas erradas seguidas bloqueiam a conta por 15 minutos.
- **Offline primeiro:** tudo é salvo no aparelho na hora. A sincronização envia o que mudou e recebe o que mudou em outros aparelhos: ao abrir, ao voltar a internet, ao voltar ao app, 1,5 s depois de cada mudança e a cada 5 minutos. Em conflito vence a alteração mais recente.
- **Faturas** não guardam total: ele sai das compras a cada leitura. Só a situação (paga, o dia e o valor naquele momento) vai para a coleção `faturas`, com id fixo por cartão e mês.
- **Contas a pagar** ficam na coleção `contas`; cada mês pago de uma conta é um registro em `pagamentos`, com id fixo por conta e mês, que aponta para a despesa lançada.
- **API e app vão juntos para produção:** a API recusa coleções que não conhece, então uma API antiga recusaria `faturas`, `contas` e `pagamentos`.
- **Sair** apaga os dados do aparelho (continuam na nuvem); se houver algo ainda não enviado, o app avisa antes.

## Rodar localmente

```bash
cd app && npm install && cd ../api && npm install && cd ..
cp api/local.settings.example.json api/local.settings.json   # e preencha COSMOS_KEY e CODIGO_CRIACAO
```

```bash
# terminal 1: API em http://localhost:7171 (usa o mesmo Cosmos da produção)
cd api && npm start -- --port 7171

# terminal 2: app em http://localhost:5173; o Vite repassa /api para a porta 7171
cd app && npm run dev
```

`npm run build` no `app/` verifica os tipos e gera o PWA em `app/dist`; `npm run lint` roda o oxlint. No `api/`, `npm test` roda os testes do hash de senha.

## Deploy

Cada push na `main` dispara o deploy pelo GitHub Actions. O workflow precisa do secret `AZURE_STATIC_WEB_APPS_API_TOKEN`:

```bash
az staticwebapp secrets list -n gestorfinanceiro-swa -g rg-gestorfinanceiro --query properties.apiKey -o tsv
```

## O que já funciona

- **Entrar / criar conta** e **Conta** (no ícone de nuvem do Início): situação da sincronização, sincronizar agora, trocar senha e sair.
- **Início:** gastos e receitas do mês, contas a pagar do mês (em vermelho quando há atraso), faturas do mês, parcelas a receber no mês, últimos lançamentos por dia e o botão Lançar.
- **Lançamento rápido** (`/lancar`):
  - despesa, receita ou compra de outra pessoa no seu cartão;
  - teclado próprio, com suporte ao teclado físico no computador: números, vírgula, apagar, Enter salva e Esc fecha;
  - categoria e pagamento já vêm com o último usado;
  - no crédito, você escolhe em que fatura a compra cai ("Fatura" ou "1ª fatura");
  - em Parcelas, "Todo mês" faz da despesa no crédito uma despesa fixa (academia, streaming): ela vira uma cobrança mensal no cartão;
  - cartões e pessoas são cadastrados na hora; os 4 últimos números e o dia de vencimento da fatura são opcionais.
- **Compra de outra pessoa:** gera uma parcela por mês a partir do mês da 1ª parcela, fora dos seus gastos.
- **A receber** (`/receber`, tocando em "Parcelas a receber"): atrasadas e um bloco por mês, filtro por pessoa, e cada parcela é marcada como recebida com um toque.
- **Fatura** (`/faturas`, tocando em "Faturas deste mês"): abre direto na fatura não paga que vence primeiro, deste mês em diante; com todas pagas, no último cartão usado. Os cartões ficam da esquerda para a direita pelo dia de vencimento. Mostra um cartão e um mês por vez, com o total, sua parte, o que é de outras pessoas e as suas compras. As compras de outras pessoas vêm num bloco por pessoa, com o total dela na fatura e quanto ainda falta receber. Dá para marcar a parcela de alguém como recebida, marcar a fatura como paga (com o dia) e desmarcar, editar o cartão (nome, final e vencimento) e cadastrar cartão no "+". Excluir um cartão só é possível quando ele não tem compras.
- **Contas a pagar** (`/contas`, tocando em "Contas a pagar no mês"): um mês por vez, com quanto falta pagar, o total (dividido em sua parte e de outras pessoas, quando as faturas têm compras de outras pessoas), o já pago e as atrasadas de meses anteriores. Entram as contas cadastradas e as faturas dos cartões.
  - A conta pode repetir todo mês ou ser de uma vez só. O valor sugerido ao pagar é o último pago (ou o editado depois dele), e dá para corrigir.
  - Marcar uma conta como paga lança a despesa no dia e na forma do pagamento. Desmarcar pede confirmação e apaga essa despesa.
  - Pagar a fatura aqui é a mesma marcação da tela Fatura e não lança despesa, porque as compras já estão nos gastos.
  - Tocar na conta abre a edição (e a exclusão); tocar na fatura abre a tela Fatura daquele mês.
  - Conta "No cartão" (cobrança mensal no cartão, como academia): todo mês, no dia da cobrança, ela entra sozinha como compra sua na fatura do cartão e nos gastos; os meses seguintes aparecem na fatura como "prevista". Ela não vira linha a pagar (já está na fatura) e fica na lista "Cobradas no cartão", onde se edita ou exclui. A mesma cobrança nasce de "Todo mês" no lançamento.
- **Cobranças no cartão** ficam em `contas` com `cartaoId`; cada mês lançado é uma compra comum em `lancamentos`, com id fixo por conta e mês e `contaId`. Quem lança é o próprio app (ao abrir, ao voltar ao app e quando as contas mudam); com o id fixo, dois aparelhos lançam a mesma compra, sem duplicar.
- **Desfazer:** depois de salvar, o aviso tem um botão Desfazer.

Ainda não existem: editar ou apagar lançamentos, contas a receber fora do cartão, orçamento e metas, relatórios, backup e exportação.

## Suposições a confirmar

- Categorias iniciais (`app/src/dados/categorias.ts`).
- Centavos que sobram na divisão das parcelas vão para a 1ª parcela.
- Os gastos do mês contam pela data da compra e pelo valor total, mesmo quando parcelados.
- Uma conta nova cujo dia de vencimento já passou no mês começa no mês seguinte.
- Excluir uma conta mantém as despesas dos meses já pagos.
- As atrasadas de meses anteriores olham até 12 meses para trás.
- O ícone do app é provisório, porque ainda não há logo.
