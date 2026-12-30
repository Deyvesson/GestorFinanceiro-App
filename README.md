# GestorFinanceiro

Finanças da casa no celular: lançar um gasto em segundos, cartões com fatura e quem te deve por compras no seu cartão. Contexto de produto em [PRODUCT.md](PRODUCT.md); sistema visual em [DESIGN.md](DESIGN.md).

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
- **Faturas** não guardam total: ele sai das compras a cada leitura. Só a situação (paga, o dia e o valor naquele momento) vai para a coleção `faturas`, com id fixo por cartão e mês. A API e o app precisam ir juntos para produção, porque a API antiga recusa a coleção `faturas`.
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
- **Início:** gastos e receitas do mês, faturas do mês, parcelas a receber no mês, últimos lançamentos por dia e o botão Lançar.
- **Lançamento rápido** (`/lancar`):
  - despesa, receita ou compra de outra pessoa no seu cartão;
  - teclado próprio, com suporte ao teclado físico no computador: números, vírgula, apagar, Enter salva e Esc fecha;
  - categoria e pagamento já vêm com o último usado;
  - no crédito, você escolhe em que fatura a compra cai ("Fatura" ou "1ª fatura");
  - cartões e pessoas são cadastrados na hora; os 4 últimos números do cartão são opcionais.
- **Compra de outra pessoa:** gera uma parcela por mês a partir do mês da 1ª parcela, fora dos seus gastos.
- **A receber** (`/receber`, tocando em "Parcelas a receber"): atrasadas e um bloco por mês, filtro por pessoa, e cada parcela é marcada como recebida com um toque.
- **Fatura** (`/faturas`, tocando em "Faturas deste mês"): um cartão e um mês por vez, com o total, sua parte, o que é de outras pessoas e as compras de cada lado. Dá para marcar a parcela de alguém como recebida, marcar a fatura como paga (com o dia) e desmarcar, e cadastrar cartão no "+".
- **Desfazer:** depois de salvar, o aviso tem um botão Desfazer.

Ainda não existem: editar ou apagar cartões, contas a pagar e a receber, orçamento e metas, relatórios, backup e exportação.

## Suposições a confirmar

- Categorias iniciais (`app/src/dados/categorias.ts`).
- Centavos que sobram na divisão das parcelas vão para a 1ª parcela.
- Os gastos do mês contam pela data da compra e pelo valor total, mesmo quando parcelados.
- O ícone do app é provisório, porque ainda não há logo.
