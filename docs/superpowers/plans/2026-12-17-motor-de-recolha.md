# TechPulse AI — Plano 1: Motor de recolha (Fases 0–3)

> **Estado:** concluído a 24 de dezembro de 2026. A pedido do autor, o código passou a ser todo escrito
> pelo Claude; as marcas **[TU]**/**[EU]** abaixo são do plano original.

## O que mudou em relação ao plano

- **Sem `seen.json`:** cada notícia guarda em `alsoIn` as repetidas que absorveu (`{sourceId, id, url}`).
  Chega para não repetir trabalho, é um ficheiro a menos e permite ao site ligar às outras fontes.
- **Duplicados por peso das palavras (TF-IDF ≥ 0,35)** em vez de Jaccard ≥ 0,6: com notícias reais, o método
  inicial juntava só 1 par; os títulos de fontes diferentes raramente têm 60% das palavras iguais.
- **Números diferentes no título nunca se juntam** (GPT-5 e GPT-6 são notícias diferentes).
- **Filtro de promoções** (`pipeline/quality.js`): descontos e listas de compras chegavam ao top 10.
- **Relevância:** −15 pontos se nada na notícia for de tecnologia (ex.: cinema, política).
- **Categoria decidida pelo título:** menções de passagem a IA no texto não contam.
- **Autor do Hacker News vazio** quando o link é de outro site: quem partilha não é o autor.
- Node `>=24.2` (usa `import.meta.main`).

**Objetivo:** um comando `npm run update` que recolhe notícias reais das fontes, limpa, descarta
antigas, junta duplicados, classifica, pontua e grava `data/*.json`.

**Arquitetura:** módulos pequenos e puros em `pipeline/` (cada um com os seus testes), um
orquestrador `run.js` que recebe `fetch` injetado (para testar sem internet).

**Tecnologia:** Node.js 24 LTS, JavaScript ES modules com `// @ts-check`, `fast-xml-parser`,
`node:test` + `node:assert/strict`, `node:crypto`.

**Desenho:** `docs/design.md`

## Restrições globais

- Node `>=24`. `"type": "module"`. Única dependência de produção: `fast-xml-parser`.
- Notícias com mais de **72 h** ou sem data são descartadas na recolha.
- Retenção em `data/articles.json`: **30 dias**. Estado `seen`: **60 dias**.
- Recolha: timeout **10 000 ms**, tamanho máximo **2 000 000 bytes**, user-agent
  `TechPulseAI/1.0 (+https://github.com/<utilizador>/techpulse-ai)`.
- Conteúdo externo é não confiável: sem HTML, links só `http:`/`https:`, imagens só `https:`.
- Excerto máx. **400** caracteres; título máx. **300**.
- Uma fonte a falhar nunca pára as outras.

## Foco de revisão

1. Um feed com XML partido → essa fonte fica `ok:false` com erro; as restantes gravam normalmente.
2. Datas em formatos diferentes (RFC 822 `Tue, 16 Dec 2026 10:00:00 GMT`, ISO com fuso) → todas viram ISO UTC.
3. Data no futuro (> 1 h à frente) → tratada como inválida e descartada.
4. A mesma notícia em duas fontes com URLs diferentes e títulos quase iguais → um só artigo com `coverage: 2`.
5. `<script>`/entidades HTML/`javascript:` no título, excerto ou link → texto limpo, link rejeitado.

---

## Tipos partilhados (`pipeline/types.js`, só JSDoc)

```js
/** @typedef {{ id: string, name: string, url: string, type: 'rss'|'atom'|'hn'|'arxiv',
 *   homepage: string, tier: 1|2|3, defaultCategory: 'ia'|'tecnologia' }} Source */
/** @typedef {{ sourceId: string, title: string, url: string, publishedAt: string|null,
 *   author: string|null, excerpt: string, image: string|null, points?: number }} RawItem */
/** @typedef {RawItem & { id: string, fetchedAt: string, category: 'ia'|'tecnologia',
 *   subcategories: string[], companies: string[], technologies: string[], tags: string[],
 *   relevance: number, coverage: number, alsoIn: string[] }} Article */
```

---

### Tarefa 1: Esqueleto do projeto (Fase 0)

**Ficheiros:** criar `package.json`, `.gitignore`, `pipeline/types.js`, `tests/smoke.test.js`

- [x] **[TU]** Instalar Node.js 24 LTS (nodejs.org) e confirmar: `node -v` → `v24.x`.
- [x] **[EU]** `package.json` com `"type":"module"`, `"engines":{"node":">=24"}`, scripts
  `"test": "node --test \"tests/**/*.test.js\""`, `"update": "node pipeline/run.js"`; `.gitignore` com `node_modules/`.
- [x] **[TU]** `npm install fast-xml-parser` e `git init` + primeiro commit.
- [x] **[EU]** Teste `smoke`: `assert.ok(true)`. Correr `npm test` → 1 pass.
- [x] Commit: `chore: esqueleto do projeto`.

### Tarefa 2: Ler feeds RSS e Atom (Fase 1)

**Ficheiros:** criar `pipeline/parse.js`, `tests/parse.test.js`, `tests/fixtures/rss.xml`, `tests/fixtures/atom.xml`

**Interfaces:** produz `parseFeed(xml: string, source: Source): RawItem[]` e `toIsoDate(s: string|undefined): string|null`.

- [x] **[EU]** Fixtures: RSS com 3 itens (um com `<media:content url>`, um com `<dc:creator>`,
  um sem data); Atom com 2 entradas (`<link rel="alternate" href>`, `<updated>`).
- [x] **[EU]** Testes que falham:
  - `toIsoDate('Tue, 16 Dec 2026 10:00:00 GMT') === '2026-12-16T10:00:00.000Z'`; `toIsoDate('lixo') === null`; `toIsoDate(undefined) === null`.
  - RSS: 3 itens; o 1.º tem `image` do `media:content`; o 2.º tem `author`; o 3.º `publishedAt === null`.
  - Atom: 2 itens, `url` vem do link `alternate`, `publishedAt` do `<published>` ou senão `<updated>`.
  - XML inválido → lança `Error`.
- [x] Correr `npm test` → falham.
- [x] **[TU]** Implementar `toIsoDate` e `parseFeed` com `XMLParser` (`ignoreAttributes:false`, `attributeNamePrefix:'@_'`). Pista: um item pode vir como objeto ou array — normalizar sempre para array.
- [x] Correr `npm test` → passam. **[EU]** revisão.
- [x] Commit: `feat: parser RSS/Atom`.

### Tarefa 3: Hacker News e arXiv (Fase 1)

**Ficheiros:** modificar `pipeline/parse.js`; criar `tests/fixtures/hn.json`, `tests/fixtures/arxiv.xml`; testes em `tests/parse.test.js`

**Interfaces:** produz `parseHackerNews(json: object, source: Source): RawItem[]` e `parseArxiv(xml: string, source: Source): RawItem[]`.

- [x] **[EU]** Testes: HN (formato API Algolia `hits[]`) → `title`, `url` (se faltar, usa `https://news.ycombinator.com/item?id=<objectID>`), `publishedAt` de `created_at`, `points`, `author`. arXiv → autores juntos com `", "`, `excerpt` do `<summary>`, `url` do `<id>`.
- [x] **[EU]** Implementar (o arXiv reutiliza a lógica Atom da Tarefa 2).
- [x] Testes passam. Commit: `feat: parsers HN e arXiv`.

### Tarefa 4: Limpeza de conteúdo não confiável (Fase 2)

**Ficheiros:** criar `pipeline/sanitize.js`, `tests/sanitize.test.js`

**Interfaces:** produz `stripHtml(s: string): string`, `safeUrl(s: string, {httpsOnly?: boolean}): string|null`, `cleanItem(raw: RawItem): RawItem|null`.

- [x] **[EU]** Testes:
  - `stripHtml('<p>Olá <b>mundo</b><script>alert(1)</script></p>') === 'Olá mundo'`
  - `stripHtml('AT&amp;T &#8217;s') === 'AT&T ’s'`; espaços múltiplos colapsados.
  - `safeUrl('javascript:alert(1)') === null`; `safeUrl('https://x.com/a') === 'https://x.com/a'`; `safeUrl('http://x.com/i.png', {httpsOnly:true}) === null`.
  - `cleanItem` com título vazio → `null`; excerto de 1000 chars → 400 terminando em `…`; imagem `http:` → `null`.
- [x] **[TU]** Implementar `stripHtml` e `safeUrl` (pista: `new URL()` dentro de `try`, verificar `.protocol`).
- [x] **[EU]** Implementar `cleanItem`. Testes passam. Commit: `feat: limpeza de conteúdo`.

### Tarefa 5: Frescura, URL normalizado e duplicados (Fase 2)

**Ficheiros:** criar `pipeline/dedupe.js`, `tests/dedupe.test.js`

**Interfaces:** produz `normalizeUrl(url: string): string`, `articleId(url: string): string`,
`isFresh(item: RawItem, now: Date, maxAgeHours?: number): boolean`,
`groupDuplicates(items: (RawItem & {id:string})[]): (RawItem & {id:string, coverage:number, alsoIn:string[]})[]`.

- [x] **[EU]** Testes:
  - `normalizeUrl('https://www.Site.com/a/?utm_source=x&ref=hn&id=3#top') === 'https://site.com/a?id=3'`
  - `articleId` → 12 caracteres hex, igual para URLs que normalizam igual.
  - `isFresh`: 71 h atrás → `true`; 73 h → `false`; `publishedAt:null` → `false`; 2 h no futuro → `false`.
  - `groupDuplicates`: "OpenAI launches GPT-6 model" (techcrunch) + "OpenAI Launches the GPT-6 Model" (verge) (o da techcrunch publicado 1 h antes) → 1 item da techcrunch, `coverage:2`, `alsoIn:['verge']`; títulos diferentes → 2 itens; títulos iguais com 3 dias de diferença → 2 itens.
- [x] **[TU]** Implementar `normalizeUrl` e `isFresh`.
- [x] **[EU]** Implementar `articleId` (sha1 do URL normalizado, primeiros 12 hex) e `groupDuplicates`:
  mesmo `id` → duplicado; senão semelhança de Jaccard ≥ **0.6** entre conjuntos de palavras do título
  (minúsculas, sem pontuação, sem palavras de ≤ 2 letras) e publicados com ≤ **48 h** de diferença.
  Fica o item publicado primeiro; os outros entram em `alsoIn` (ids de fonte).
- [x] Testes passam. Commit: `feat: frescura e deduplicação`.

### Tarefa 6: Classificação (Fase 3)

**Ficheiros:** criar `pipeline/classify.js`, `pipeline/dictionaries.js`, `tests/classify.test.js`

**Interfaces:** produz `classify(item: RawItem, source: Source): {category, subcategories, companies, technologies, tags}`.

Subcategorias (ids fixos, usados depois pelo site):
IA → `openai`, `anthropic`, `deepmind`, `microsoft-ai`, `meta-ai`, `nvidia-hardware`, `llm`, `agentes`, `ml`, `investigacao`.
Tecnologia → `software`, `hardware`, `programacao`, `ciberseguranca`, `cloud`, `startups`, `big-tech`, `ciencia`.

- [x] **[EU]** `dictionaries.js`: por empresa/tecnologia/subcategoria, lista de termos (ex.: `anthropic: ['anthropic','claude']`). Correspondência por palavra inteira, sem distinguir maiúsculas.
- [x] **[EU]** Testes:
  - "Anthropic releases new Claude model" → `category:'ia'`, subcategorias incluem `anthropic` e `llm`, `companies` inclui `Anthropic`.
  - "Critical vulnerability found in OpenSSL" → `category:'tecnologia'`, inclui `ciberseguranca`.
  - Fonte arXiv sem termos → `category:'ia'`, `investigacao`.
  - "Paris weather" sem termos → usa `source.defaultCategory`, `subcategories:[]`.
  - "Claudette's bakery" não conta como `anthropic` (palavra inteira).
- [x] **[TU]** Implementar `classify`: categoria = `'ia'` se alguma subcategoria de IA bater, senão `'tecnologia'` se alguma de tecnologia bater, senão `defaultCategory`.
- [x] Testes passam. Commit: `feat: classificação por regras`.

### Tarefa 7: Relevância (Fase 3)

**Ficheiros:** criar `pipeline/score.js`, `tests/score.test.js`

**Interfaces:** produz `relevance(a: {publishedAt:string, coverage:number, points?:number, companies:string[], technologies:string[]}, source: Source, now: Date): number` (inteiro 0–100).

Fórmula (documentada e fixa nesta versão):
- fonte: tier 1 → 30, tier 2 → 20, tier 3 → 10
- cobertura: `min(30, (coverage-1) * 15)`
- pontos HN: `min(20, round(log10(points+1) * 7))`
- recência: `round(20 * max(0, 1 - horas/48))`
- interesse: `min(10, 5 * (nº de companies + technologies))`
- total limitado a 0–100.

- [x] **[EU]** Testes: tier 1, coverage 3, 0 pontos, publicado agora, 1 empresa → `30+30+0+20+5 = 85`; tier 3, coverage 1, 60 h, nada → `10`; valores enormes → `100`.
- [x] **[TU]** Implementar `relevance`.
- [x] Testes passam. Commit: `feat: pontuação de relevância`.

### Tarefa 8: Recolha, gravação e orquestração (Fases 1–3)

**Ficheiros:** criar `pipeline/sources.js`, `pipeline/fetch.js`, `pipeline/store.js`, `pipeline/run.js`, `tests/run.test.js`

**Interfaces:**
- `fetchSource(source: Source, fetchImpl: typeof fetch, opts?: {timeoutMs?:number, maxBytes?:number}): Promise<{ok:boolean, items:RawItem[], error?:string, ms:number}>`
- `readJson(path: string, fallback: any): Promise<any>`, `writeJson(path: string, data: any): Promise<void>` (escreve para `.tmp` e renomeia)
- `run({now?: Date, fetchImpl?: typeof fetch, dataDir?: string, stateDir?: string}): Promise<{added:number, total:number, sourcesOk:number, sourcesFailed:number}>`

Ficheiros escritos: `data/articles.json` (`Article[]`, ordenado por `publishedAt` desc, retenção 30 dias),
`data/sources.json` (`{[id]: {name, lastAttempt, lastSuccess, items, ok, error}}`),
`data/meta.json` (`{lastUpdated, articles, sourcesOk, sourcesFailed, aiEnabled:false}`),
`pipeline/state/seen.json` (`{[articleId]: isoDate}`, 60 dias).

- [x] **[EU]** Teste ponta-a-ponta com `fetchImpl` falso (fixtures + uma fonte que devolve XML partido + uma que dá timeout): corre `run` num diretório temporário; verifica que `articles.json` tem os itens frescos, deduplicados, classificados e com `relevance`; a fonte partida tem `ok:false` com `error`; correr `run` 2.ª vez → `added:0`.
- [x] **[EU]** Implementar `fetch.js` (com `AbortSignal.timeout`, verificação de `content-length` e de tamanho lido, user-agent) e `store.js`.
- [x] **[TU]** Implementar `run.js` seguindo a ordem: recolher (em paralelo, `Promise.allSettled`) → `cleanItem` → `isFresh` → `articleId` → filtrar `seen` → `groupDuplicates` (também contra artigos já gravados, para atualizar `coverage`) → `classify` → `relevance` → juntar, aplicar retenção, gravar. Pista: escrever primeiro em comentários os passos, depois o código.
- [x] Testes passam. Commit: `feat: orquestrador do pipeline`.

### Tarefa 9: Fontes reais

**Ficheiros:** modificar `pipeline/sources.js`; criar `docs/fontes.md`

- [x] **[EU]** Para cada fonte do desenho §9, confirmar o feed oficial com um pedido real e registar em `docs/fontes.md`: URL, tipo, tier, se funciona. Sem feed oficial → "não integrada" e porquê.
- [x] **[TU]** Correr `npm run update` e abrir `data/articles.json` e `data/sources.json`: confirmar que há notícias reais das últimas 72 h e ver quais fontes falharam.
- [x] **[EU]** Revisão conjunta dos resultados (classificações estranhas → ajustar dicionários).
- [ ] Commit do bloco (feito pelo autor).

---

## Próximos planos (depois deste)

- Plano 2 — Site (Fases 4–5): layout, tema, todas as páginas, filtros, pesquisa, favoritos/histórico.
- Plano 3 — IA, tendências e Daily (Fases 6–7).
- Plano 4 — Automação GitHub Actions + Pages, README e relatório (Fases 8–9).
