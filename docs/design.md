# TechPulse AI — Documento de desenho (v1)

Data: 2026-12-17 · Estado: proposta para aprovação

## 1. Intenção

Um website para acompanhar todos os dias, num só sítio, o que acontece em IA e tecnologia
(IA, ML, LLMs, robótica, programação, cibersegurança, dados, cloud, startups, hardware, big tech,
investigação). Atualiza-se sozinho várias vezes por dia, mesmo com o computador desligado, e
gera um "TechPulse Daily" que se lê em ~5 minutos.

Dois objetivos com o mesmo peso:
- **Uso diário real** — conteúdo verdadeiro, recente, útil.
- **Aprender a construí-lo** — o projeto é feito por fases, como aulas; o autor escreve as peças
  centrais com orientação, e o resultado vai para o portefólio.

## 2. Objetivos, não-objetivos, anti-objetivos

**Objetivos**
- Recolha automática de fontes credíveis por RSS/APIs oficiais, várias vezes por dia.
- Classificação (categoria, empresa, tecnologia), relevância, deduplicação, tendências.
- Resumos, pontos-chave, contexto, impacto e "Explica-me isto" por IA quando há chave; versão sem IA funcional quando não há.
- Resumo diário automático com arquivo.
- Todas as páginas e funcionalidades pedidas (ver §6), responsivo, dark mode por omissão.
- Custo zero.

**Não-objetivos (v1)**
- Contas de utilizador / multi-utilizador (é para uma pessoa).
- Base de dados relacional em servidor (fica como possível v2 — ver §10).
- Scraping de páginas de artigos.

**Anti-objetivos (falha mesmo que "funcione")**
- Notícias inventadas, ou notícias antigas apresentadas como recentes.
- Botões decorativos que não fazem nada.
- Chaves de API visíveis no site ou no repositório.
- Texto de feeds/artigos a controlar o comportamento da IA ou do site.
- Reproduzir artigos protegidos na íntegra.

## 3. Restrições

- Sem dependências pagas obrigatórias.
- Atualização independente do navegador e do computador do autor.
- O autor está a aprender: preferir menos tecnologias e mais claras a mais tecnologias.
- Máquina do autor: ainda sem Node.js (instalar Node 24 LTS); Git já instalado.

## 4. Abordagens consideradas

| Abordagem | Como é | Ganha | Perde |
|---|---|---|---|
| A. App completa | Next.js + Prisma + PostgreSQL (Neon) + Vercel + cron externo | Base de dados real, pesquisa no servidor, IA a pedido | Muitas tecnologias de uma vez; mais difícil de aprender; mais peças para manter |
| **B. Site estático gerado por automação (escolhida)** | GitHub Actions corre a cada 3 h, recolhe e processa, grava ficheiros JSON; site HTML/CSS/JS no GitHub Pages lê esses ficheiros | Grátis, robusto, funciona com o PC desligado, aprende-se por partes, chaves ficam no servidor | Sem base de dados relacional; IA só pré-gerada (não a pedido); pesquisa no navegador sobre os últimos 30 dias |
| C. Página única no navegador | HTML que lê os feeds diretamente | O mais simples | Não cumpre: muitos feeds bloqueiam pedidos do navegador (CORS), não atualiza sozinho, chave de IA exposta |

**Escolha do autor: B.** Cumpre o que foi pedido com muito menos peças, e a parte de "dados" fica
organizada de forma que uma migração futura para PostgreSQL (A) seja um passo natural.

## 5. Arquitetura

```
GitHub Actions (cron a cada 3 h + botão manual)
   └─ pipeline (Node.js)
        1. recolher   → feeds RSS/Atom + API Hacker News + API arXiv (em paralelo; falhas isoladas)
        2. limpar     → texto sem HTML, links só http(s), datas validadas
        3. filtrar    → descartar já vistos e com mais de 72 h ou sem data
        4. deduplicar → URL normalizado + títulos semelhantes entre fontes (agrupar "a mesma notícia")
        5. classificar→ categoria / empresa / tecnologia (regras; IA refina se houver chave)
        6. pontuar    → relevância 0–100
        7. IA         → resumo, pontos-chave, contexto, impacto, "Explica-me isto" (só para as mais relevantes)
        8. tendências → temas que sobem em várias fontes
        9. daily      → uma vez por dia (07:00 Lisboa) gera o TechPulse Daily
       10. gravar     → ficheiros JSON em data/ + estado das fontes + hora da atualização
   └─ commit dos dados → publica no GitHub Pages

Navegador
   └─ páginas HTML + CSS + JavaScript (módulos), lêem data/*.json
   └─ favoritos, histórico, lidas/não lidas, categorias preferidas → guardados no navegador (localStorage)
```

**Linguagem:** JavaScript moderno (ES modules) em todo o lado, sem passo de build, com
`// @ts-check` e JSDoc para apanhar erros de tipos no editor. Uma só linguagem para aprender.
CSS próprio com variáveis (tema escuro/claro), sem framework.

**Dependências (mínimas):** um parser de RSS/Atom (`fast-xml-parser`), e o runner de testes
incluído no Node (`node --test`). Pedidos HTTP com `fetch` nativo.

### Estrutura de pastas

```
techpulse-ai/
  .github/workflows/update.yml   # agendamento
  pipeline/
    sources.js        # lista de fontes (nome, url, tipo, categoria por omissão)
    fetch.js          # recolha com timeout e limite de tamanho
    parse.js          # RSS/Atom/HN/arXiv → formato comum
    sanitize.js       # limpeza de conteúdo não confiável
    dedupe.js
    classify.js       # dicionários de empresas/tecnologias/categorias
    score.js          # relevância
    trends.js
    daily.js
    ai/
      provider.js     # interface comum
      none.js         # sem IA (regras)
      gemini.js       # opcional, plano gratuito
      groq.js         # opcional, plano gratuito
      ollama.js       # opcional, modelo local (só ao correr no PC)
    store.js          # ler/gravar JSON
    run.js            # orquestra tudo
  site/
    index.html  ia.html  tecnologia.html  explorar.html  noticia.html
    daily.html  tendencias.html  biblioteca.html  fontes.html  preferencias.html
    css/  js/  (componentes: card, header, filtros, storage, tema, partilha)
  data/                # gerado pela automação (vai para o site)
  tests/  + fixtures/  # feeds de exemplo para testes
  docs/
  README.md
```

### Dados (o "modelo de dados" em ficheiros)

- `data/articles.json` — notícias dos últimos 30 dias. Cada uma: `id` (hash do URL normalizado),
  `title`, `url`, `source`, `author?`, `publishedAt`, `fetchedAt`, `image?`, `excerpt` (do feed, curto),
  `category`, `subcategories[]`, `companies[]`, `technologies[]`, `tags[]`, `relevance`,
  `coverage` (nº de fontes que deram a mesma notícia), `alsoIn[]` (outras fontes), `ai?`
  (`summary`, `keyPoints[]`, `context`, `impact`, `explain`, `facts[]`, `claims[]`, `predictions[]`, `model`, `generatedAt`).
- `data/daily/AAAA-MM-DD.json` + `data/daily/index.json` — arquivo de resumos diários.
- `data/trends.json` — temas, contagem 24 h vs média 7 dias, notícias ligadas.
- `data/sources.json` — por fonte: última tentativa, último sucesso, nº de itens, erro.
- `data/meta.json` — hora da última atualização, versão, se a IA estava ativa.
- `pipeline/state/seen.json` — ids já processados (60 dias) para não repetir trabalho nem gastar IA.

Prevenção de duplicados: `id` por URL normalizado (sem `utm_*`, `ref`, barra final, `www`),
mais agrupamento por semelhança de títulos entre fontes.

## 6. Páginas e funcionalidades

- **Início:** destaque (a mais relevante), última hora (últimas 3 h), top do dia, IA, tecnologia,
  recomendadas (pelas categorias preferidas e histórico), últimas adicionadas, cartão do Daily,
  "atualizado há X min".
- **IA** e **Tecnologia:** com as subcategorias pedidas como filtros (OpenAI, Anthropic, DeepMind,
  Microsoft AI, Meta AI, Nvidia/hardware, LLMs, agentes, ML, investigação / software, hardware,
  programação, ciber, cloud, startups, big tech, ciência).
- **Explorar:** filtros por categoria, empresa, tecnologia, fonte, intervalo de datas, relevância
  mínima; ordenar por data ou relevância; pesquisa global por texto.
- **Notícia:** título, imagem, fonte, autor, data, resumo IA, pontos-chave, contexto, impacto,
  "Explica-me isto", factos vs declarações vs previsões, link para o original, relacionadas, partilhar.
- **Daily:** top 5, IA, big tech, novos modelos/ferramentas, ciência, "merece a tua atenção",
  tendências; navegação para dias anteriores.
- **Tendências:** temas em subida, com as notícias de cada um.
- **Biblioteca:** favoritos e histórico de leitura.
- **Fontes:** estado de cada fonte (ok / com erro / última atualização).
- **Preferências:** categorias favoritas, tema claro/escuro, marcar tudo como lido, limpar histórico.
- Em todo o lado: marcador lida/não lida, favorito, partilhar (Web Share API; senão copiar link).

**Popularidade:** como o site é de uma pessoa, "mais populares" = pontos do Hacker News + nº de
fontes que cobrem a mesma notícia (não há contagem de visitas).

## 7. IA

- Interface única `generate(article) → resultado validado`; fornecedor escolhido por variável
  `AI_PROVIDER` (`none` | `gemini` | `groq` | `ollama`). Chaves só em GitHub Secrets.
- **Sem chave:** classificação e relevância por regras; resumo = excerto do feed, marcado
  claramente como "excerto da fonte", e sem "Explica-me isto" (botão escondido, não decorativo).
- **Com chave:** IA só para as ~25 notícias novas mais relevantes por execução (limites gratuitos).
  Recebe apenas título + excerto do feed → resumos originais, sem reproduzir o artigo.
  Indica-se sempre que o resumo se baseia no excerto da fonte.
- **Segurança contra instruções nos artigos:** o texto externo vai delimitado e identificado
  como dados; a IA não tem ferramentas nem acesso a nada; a resposta tem de ser JSON com
  formato fixo, validada e com tamanhos limitados — se falhar, cai para o modo sem IA.
- Daily: com IA é um texto corrido; sem IA são listas estruturadas pelas mesmas secções.
- Títulos ficam no original; com IA acrescenta-se título em português.

## 8. Segurança e qualidade

- Todo o conteúdo externo é tratado como não confiável: HTML removido no pipeline; no site o texto
  entra sempre como texto (`textContent`), nunca como HTML; links só `http(s)`; imagens só `https`.
- Content-Security-Policy no site (sem scripts de terceiros).
- Recolha com timeout (10 s), tamanho máximo (2 MB), user-agent identificado, `Promise.allSettled`
  para uma fonte em baixo não parar as outras; erros registados em `sources.json` e no log da Action.
- Sem rotas de administração: a única forma de "administrar" é o botão manual do workflow,
  protegido pela autenticação do GitHub.
- Testes com `node --test`: normalização de URL, deduplicação, classificação, relevância, limpeza,
  datas/frescura, validação da resposta da IA, e um teste ponta-a-ponta do pipeline com feeds de exemplo.

## 9. Fontes

A verificar na Fase de recolha (feed oficial a funcionar): Hacker News (API Algolia), TechCrunch,
The Verge, Ars Technica, MIT Technology Review, Wired, The Register, Google AI Blog, OpenAI News,
NVIDIA (newsroom/blog), Microsoft Research, Google DeepMind, arXiv (cs.AI, cs.LG, cs.CL).
Fontes sem feed oficial (provavelmente Anthropic) ficam documentadas como não integradas — não se
faz scraping. Novas fontes = uma linha em `sources.js`.

## 10. Agendamento e publicação

- GitHub Actions: `cron: "15 */3 * * *"` (8×/dia) + `workflow_dispatch`. O Daily é gerado na
  primeira execução depois das 07:00 de Lisboa.
- Grátis em repositório público (necessário também para GitHub Pages grátis).
- Riscos conhecidos: o GitHub pode atrasar execuções agendadas alguns minutos; workflows agendados
  podem ser desativados após 60 dias sem atividade no repositório — documentar como reativar.
- Correr localmente: `npm run update` (pipeline) e um servidor estático para o site.
- **v2 possível:** mover dados para PostgreSQL (Neon) + API, se for preciso IA a pedido ou multi-utilizador.

## 11. Como vamos trabalhar (aprender)

Cada fase: (1) explico o conceito e as decisões, (2) monto o esqueleto e a configuração,
(3) o autor escreve as peças centrais com pistas, (4) revejo e corrigimos juntos.

0. Preparar: instalar Node 24 LTS, conta GitHub, criar repositório. *(autor)*
1. Fontes e recolha: ler um feed, formato comum. *(autor escreve o parser de um feed)*
2. Limpeza, frescura e deduplicação + primeiros testes. *(autor escreve normalização de URL)*
3. Classificação e relevância. *(autor escreve as regras de pontuação)*
4. Site: layout, tema, cartões, página inicial. *(autor faz o cartão de notícia)*
5. Restantes páginas, filtros, pesquisa, favoritos/histórico.
6. IA: interface, fornecedor gratuito, validação. *(autor cria a chave gratuita)*
7. Tendências e Daily.
8. Automação no GitHub Actions + GitHub Pages.
9. Testes finais, README, relatório.

## 12. Decisões deixadas ao construtor

Paleta e tipografia (identidade própria, fontes gratuitas), textos da interface, dicionários de
classificação, fórmula exata de relevância (documentada), limites de retenção ajustáveis.
