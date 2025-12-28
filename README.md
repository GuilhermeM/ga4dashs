# documentação — GA4 dashboard (pai + filhos)

## 1) o que é este projeto
Este projeto gera um dashboard em HTML que:
1. faz login no Google via OAuth (Google Identity Services)
2. lista as GA4 properties acessíveis (Admin API)
3. roda consultas no GA4 Data API (runReport)
4. renderiza tabelas e gráficos por “análise”
5. exporta dados (CSV/TSV e atalho para Google Sheets via copiar + abrir planilha)

As análises atuais:
- MDE (metrics by page type)
- Hour analysis (tabela + 3 gráficos SVG)
- Page types (sessions / bounce / duration)
- States (region)
- Product categories (itemCategory)
- Products (itemName)

---

## 2) arquitetura de arquivos (pai + filhos)

### 2.1 arquivo pai
O **pai** concentra tudo que é comum:
- layout do topo (botões de conectar/reconectar, date range, property select)
- CSS base (tema, tabelas, botões, print/PDF)
- helpers utilitários:
  - `runReport()` e helpers de parsing
  - formatadores (money, pct, duration)
  - helpers de download (CSV/TSV, SVG/PNG)
  - “state global” (accessToken, propertyId, dateRange etc)

Ele também define um “contrato” para qualquer arquivo filho:
- o filho deve expor um módulo com:
  - `id` (string)
  - `title` (string)
  - `state` (objeto interno do filho)
  - `mount(root, ctx)` (monta o HTML da análise dentro do container)
  - `load(ctx)` (roda as chamadas e faz render)
  - `setDownloadsEnabled(on, ctx)` (liga/desliga botões daquela análise)

> o pai é quem injeta `ctx` (contexto) para o filho:  
> `{ root, api, ui, dateRange, propertyId, accessToken }`

### 2.2 arquivos filhos (1 por análise)
Cada filho é uma página separada (ex: `hour.html`, `products.html` etc) e:
- “puxa” o que é comum do pai (CSS e JS compartilhados)
- registra/usa o módulo da sua própria análise
- deve funcionar:
  1) embutido no pai (quando você navega pelas tabs)
  2) sozinho (abrindo o arquivo direto)

Para funcionar sozinho, o filho precisa:
- carregar os assets do pai (CSS/JS)
- ter um container raiz (ex: `<div id="app"></div>`)
- chamar um `bootstrap` do pai, informando qual módulo rodar

---

## 3) regra importante: NÃO usar arrow function em métodos que usam `this`

Se você define o módulo do filho como um objeto e usa `this.state`, então:
- **NÃO** faça `load: async (...) => { ... this.state ... }`
- **faça** `load: async function (...) { ... this.state ... }`

Motivo: arrow function não tem `this` próprio. Quando o pai chama `child.load(...)`,
o `this` precisa apontar para o objeto `child`. Com arrow, `this` vira `window`
e `this.state` fica `undefined`, gerando erro do tipo:
`Cannot set properties of undefined (setting 'propertyId')`.

Exemplo correto:

```js
const module = {
  id: "states",
  title: "States",
  state: { propertyId: null },

  setDownloadsEnabled: function (on, ctx) {
    // ...
  },

  load: async function (ctx) {
    this.state.propertyId = ctx.propertyId;
    // ...
  }
};

4) checklist quando criar uma análise nova
	1.	criar o arquivo filho (ex: new-analysis.html)
	2.	implementar mount, load, setDownloadsEnabled
	3.	em load:
	•	chamar api.runReport(...)
	•	tratar linhas vazias e (not set)
	•	calcular totais + percentuais
	•	renderizar tabela/gráfico
	4.	export:
	•	salvar o último dataset (ex: lastXData)
	•	conectar botões CSV/TSV quando existirem
	5.	validar:
	•	abrir o filho sozinho e conectar
	•	abrir pelo pai e navegar pela tab

⸻

5) compatibilidade de dimensões e métricas (itens)

Em análises com itemName e itemCategory:
	•	tente activeUsers
	•	se a Data API devolver erro de incompatibilidade, fazer fallback para itemViewEvents

⸻

6) checklist para outra IA dar manutenção
	1.	manter o login via GIS token client
	2.	nunca chamar Data API sem Authorization: Bearer ${accessToken}
	3.	se adicionar métrica nova, checar compatibilidade com a dimensão
	4.	se mudar cálculo de CVR/AOV/RPU, atualizar:
	•	render da tabela
	•	export CSV/TSV
	5.	ao criar seção nova:
	•	implementar fetch...() / load()
	•	implementar render...()
	•	armazenar last...Data
	•	adicionar botões de download (se fizer sentido)
	6.	se o módulo usa this.state, garantir que os métodos são function (não arrow)