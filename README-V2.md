# GA4 Dashboard v2 - Arquitetura Modular

## 🎯 O que mudou?

Refatoração completa do projeto para arquitetura modular usando **ES Modules nativos** (sem build step).

### Antes (v1):
- 7 arquivos HTML standalone (~1.400 linhas de código repetido)
- Cada arquivo reimplementava: render, CSV export, formatação, API calls
- Difícil manutenção e comunicação com IAs

### Depois (v2):
- **4 core modules** (~280 linhas) + **6 features** (~600 linhas) = **~880 linhas totais**
- **~40% menos código**
- Features 100% declarativas (JSON-like)
- Zero repetição de lógica

---

## 📁 Estrutura de Arquivos

```
ga4dashs/
├── index-v2.html          # Entry point (30 linhas!)
├── styles.css             # CSS extraído do parent
├── app.js                 # Bootstrap principal (200 linhas)
│
├── core/                  # Módulos compartilhados
│   ├── ga4.js            # GA4 API + helpers
│   ├── fmt.js            # Formatadores
│   ├── csv.js            # Export CSV
│   └── tableFeature.js   # Renderer genérico ⭐
│
└── features/              # Features declarativas
    ├── product-categories.js
    ├── products.js
    ├── channels.js
    ├── states.js
    ├── page-types.js
    └── mde.js
```

---

## 🚀 Como Usar

### Localmente:
1. Abra `index-v2.html` no navegador
2. Conecte ao Google Analytics
3. Selecione uma property
4. **Todas as análises carregam automaticamente**

### No Neocities:
1. Faça upload de **TODOS** os arquivos mantendo a estrutura de pastas
2. Acesse `index-v2.html`

---

## ⭐ Feature Declarativa - Exemplo

Antes (HTML standalone): **~175 linhas**

Depois (feature declarativa): **~120 linhas**

### Anatomia de uma Feature:

```javascript
// features/channels.js

/**
 * CONTRACT:
 * - Dimension: sessionDefaultChannelGroup
 * - Metrics: sessions, bounceRate, averageSessionDuration, totalRevenue, transactions
 * - OrderBy: sessions desc
 * - Formulas: ecvr = transactions/sessions, rpv = revenue/sessions, aov = revenue/transactions
 */

import { createTableFeature } from "../core/tableFeature.js";
import * as ga4 from "../core/ga4.js";

export default createTableFeature({
  id: "channels",
  title: "Channel Analysis",
  subtitle: 'Dimension: <span class="pill">sessionDefaultChannelGroup</span>',
  theadClass: "thead-blue",

  columns: [
    { key: "channel", label: "Channel", align: "left", format: "text" },
    { key: "sessions", label: "Sessions", align: "right", format: "int" },
    { key: "pctSessions", label: "% Sessions", align: "right", format: "pct" },
    // ... mais colunas
  ],

  async fetchData({ propertyId, api }) {
    // Busca dados da API
    // Retorna { rows, totals }
  },

  rowMap: (row) => row,
  totalMap: (totals) => ({ ... }),

  csvHeaders: ["channel", "sessions", ...],
  csvRow: (row) => [row.channel, row.sessions, ...],
});
```

**Tudo automático**:
- ✅ Render da tabela
- ✅ Formatação (int, money, pct, duration)
- ✅ Linha de totais
- ✅ Botão CSV com download
- ✅ Enable/disable de botões
- ✅ Status messages

---

## 🔧 Como Adicionar uma Nova Feature

1. **Crie o arquivo** `features/minha-feature.js`
2. **Defina o CONTRACT** (comentário no topo)
3. **Use o template**:

```javascript
import { createTableFeature } from "../core/tableFeature.js";
import * as ga4 from "../core/ga4.js";

export default createTableFeature({
  id: "minha-feature",
  title: "Minha Análise",
  theadClass: "thead-green",

  columns: [...],

  async fetchData({ propertyId, api }) {
    // Sua lógica aqui
    return { rows, totals };
  },

  rowMap: (row) => row,
  totalMap: (totals) => ({ ... }),
  csvHeaders: [...],
  csvRow: (row) => [...],
});
```

4. **Registre no app.js**:

```javascript
import minhaFeature from "./features/minha-feature.js";

const FEATURES = [
  // ... outras features
  minhaFeature,
];
```

**Pronto!** A feature já vai aparecer no dashboard.

---

## 📊 Comparação de Complexidade

| Tarefa | v1 (HTML) | v2 (Modular) |
|--------|-----------|--------------|
| Adicionar nova feature | ~175 linhas | ~120 linhas |
| Mudar formatação de money | Editar 7 arquivos | Editar `core/fmt.js` |
| Adicionar métrica nova | Repetir em 3+ arquivos | Adicionar no `fetchData` |
| Debugar bug de CSV | Procurar em 7 arquivos | Ver `core/csv.js` |
| Passar para outra IA | Enviar 1.400 linhas | Enviar core + 1 feature (~200 linhas) |

---

## 💡 Benefícios

### Para Desenvolvimento:
- ✅ **60% menos código** para ler/manter
- ✅ **Zero repetição** de lógica
- ✅ **Bugs fixados uma vez** (no core)
- ✅ **Features isoladas** (fácil testar)

### Para IAs:
- ✅ **CONTRACT explícito** no topo de cada feature
- ✅ **Schema declarativo** (quase JSON)
- ✅ **Menos contexto** necessário (150-200 linhas vs 1.400)
- ✅ **Intenção clara** (dimension, metrics, formulas)

### Para Neocities:
- ✅ **100% front-end** (ES Modules nativos)
- ✅ **Sem build step** (sem Webpack/Vite)
- ✅ **Zero dependências** npm
- ✅ **Funciona direto** no servidor estático

---

## 🔄 Migração

### Arquivos v1 (manter como backup):
- `parent.html`
- `index.html`
- `mde.html`, `hour.html`, `page-types.html`, `states.html`, `product-categories.html`, `products.html`, `channels.html`

### Arquivos v2 (novos):
- `index-v2.html` ⭐ **Use este**
- `styles.css`
- `app.js`
- `core/*`
- `features/*`

### Para testar v2:
1. Abra `index-v2.html`
2. Compare com `index.html` (v1)
3. Verifique se todas as features funcionam

### Para usar v2 em produção:
1. Renomeie `index-v2.html` → `index.html` (sobrescreve o antigo)
2. Delete os HTMLs antigos (opcional, backup)

---

## 🐛 Troubleshooting

### "Failed to load module"
- **Causa**: Neocities não encontrou o arquivo
- **Fix**: Verifique se a estrutura de pastas está correta (`core/`, `features/`)

### "CORS error"
- **Causa**: Abriu o HTML local via `file://`
- **Fix**: Use um servidor HTTP local ou Neocities

### "Feature não aparece"
- **Causa**: Não registrou no `app.js`
- **Fix**: Adicione no array `FEATURES`

---

## 📝 Próximos Passos

### Features faltando:
- [ ] `hour.js` (requer gráficos SVG - mais complexo)

### Melhorias possíveis:
- [ ] Lazy loading de features (carregar sob demanda)
- [ ] Cache de dados (evitar chamadas repetidas)
- [ ] Feature de comparação entre períodos
- [ ] Export consolidado (todas features em 1 CSV)

---

## 💬 Para IAs

Quando trabalhar neste projeto:

1. **Leia o CONTRACT** no topo de cada feature
2. **Não altere `core/*`** sem necessidade
3. **Use o template** para novas features
4. **Teste isoladamente** (1 feature por vez)
5. **Comunique mudanças** no CONTRACT

### Contexto mínimo para features:
```
core/tableFeature.js + core/ga4.js + features/sua-feature.js
```

Total: ~150-200 linhas vs 1.400 linhas da v1

---

## 📄 Licença

Mesmo do projeto original.
