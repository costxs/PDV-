# 🍔 Savora PDV - Relatório de Arquitetura e Fluxo do Sistema

Este documento descreve detalhadamente o funcionamento do aplicativo Savora PDV, mapeando seus fluxos desde o login do sistema até a impressão de comandas e gerenciamento de mesas, focando no caminho das informações entre o painel visual e o Banco de Dados.

---

## 1. O Executável (Electron + React)

O sistema "Roda na Máquina" utilizando duas tecnologias centrais trabalhando em conjunto:
- **Vite/React:** Responsável por exibir a interface gráfica (UX/UI) maravilhosa, os modais, as cores e interações do usuário.
- **Electron (`main.cjs`):** É o "coração do aplicativo desktop". Ele encapsula o site React e lhe dá superpoderes do Windows, como **Impressão Nativa Invisível**. Ao ser executado, o Electron aguarda a inicialização do Vite e empacota tudo na tela.

---

## 2. Autenticação e Login (`LoginScreen.tsx`)

O aplicativo não exige que o banco de dados do Supabase conheça os usuários em seu nível bruto, ele faz a inteligência via uma API externa.

* **Rota Principal de Backend:** `https://savora-back.vercel.app`
* **Fluxo de Acesso:** 
  1. O usuário entra com \`Código do Restaurante (@)\`, \`Usuário\` e \`Senha\`.
  2. A interface bate na rota `POST /login` da API com as credenciais.
  3. Se existir, o backend devolve um \`Token JWT\` e os dados do usuário.
  4. O aplicativo injeta o "tipo de usuário" (Garçom, Cozinha, Caixa, Admin) e molda a interface (Redirecionando para `PDVScreen.tsx`, `TablesView.tsx` ou `KitchenMonitor` dependendo do nível).

---

## 3. Schemas de Dados Locais (Supabase)

Toda a parte de operações rápidas do restaurante reside na base PostgreSQL hospedada no Supabase, facilitando conexão "Realtime". As tabelas cruciais são:

### 🗄️ `categories`
Responsável por agrupar os produtos (Bebidas, Lanches, Sobremesas).
- `id` (uuid)
- `name` (text)

### 🗄️ `products`
O catálogo do restaurante.
- `id` (uuid)
- `category_id` (uuid - estrangeira da categoria)
- `name` (text)
- `price` (decimal)
- `active` (boolean)

### 🗄️ `tables`
Gerencia fisicamente a existência das mesas virtuais disponíveis no salão (01, 02, 03...).
- `id` (uuid)
- `number` (text)
- `status` (text) - *open / closed*

### 🗄️ `orders` e `order_items`
Trabalham em dupla. `orders` diz de quem é a conta e o status (Aberto/Pago). `order_items` descreve quais produtos saíram.
- A aplicação localiza a conta da mesa procurando em `orders` um pedido cujo estado atual seja "open" ou "pending".

### 🗄️ `print_requests` *(Adicionado Recentemente)*
A ponte oficial entre "Pedidos feitos na Nuvem" e "Impressão Física do Electron".
- `id` (uuid)
- `table_id` e `order_id` (uuids)
- `status` (text) *(pending, printed)*

---

## 4. O Fluxo de Mesas e de Lançar Pedidos (`TablesView.tsx`)

Esta é a tela de maior uso pelo Garçom/Atendimento, renderizada em blocos visuais das mesas.

1. **Leitura (Init):** O aplicativo realiza um fetch na rota `GET /products` (do sistema do Savora) para listar o catálogo e no `GET /orders/open` para obter tudo que está pendente no salão.
2. **Adicionando Lanches:**
    - Clicando em uma mesa, uma _Sidebar_ elegante desliza pela lateral mostrando os pedidos em tempo real.
    - O botão `[+]` chama um Modal listando os *Produtos*. Ao selecionar um produto, abre-se o Modal de Quantidade configurando o item temporário.
    - Eles vão para uma seção "Amarela" na tela escrita **Novos Itens (Não enviados)**.
3. **Lançando na Cozinha:**
    - Ao apertar **"Confirmar Pedido"**, o sistema varre a seção Amarela e atira um `POST /orders` para a sua API central, salvando no banco de dados. 
    - Efeito Visual: Os itens descem para a lista de "Já Pedidos" (Cinza).
4. **Fechando e Cobrando (A novidade):**
    - Quando o restaurante lota, o garçom clica em **"Pedir Conta"**.
    - Isso faz um `INSERT` direto no Supabase em `print_requests`.
    - Automaticamente o listener mágico no arquivo **`PrintListener.tsx`** capta a inserção e manda imprimir no caixa sem depender de refresh, completando o status daquela mesa na visão do Cashier.
