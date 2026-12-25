# TechPulse AI — Documento de desenho (v1)

Data: 2026-12-17 · Estado: aprovado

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
- Máquina do autor: Node.js 26 LTS e Git instalados.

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
   └─ guarda data/ no ramo "dados" → publica site/ + data/ no GitHub Pages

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
  .github/workflows/atualizar.yml   # a automação
  pipeline/
    sources.js        # lista de fontes (nome, url, tipo, categoria por omissão)
    fetch.js          # recolha com timeout e limite de tamanho
    parse.js          # RSS/Atom/HN/arXiv → formato comum
    sanitize.js       # limpeza de conteúdo não confiável
    dedupe.js
    classify.js       # dicionários de empresas/tecnologias/categorias
    score.js          # relevância
    trends.js         # temas em subida
    daily.js          # resumo do dia
    ai/
      groq.js         # fala com o serviço de IA; é o único ficheiro que o conhece
      article.js      # instruções e formato do resumo de uma notícia
      titles.js       # tradução dos títulos que ficam sem resumo
      check.js        # confirma o que a IA escreveu
      enrich.js       # escolhe as notícias e respeita os limites gratuitos
    quality.js        # afastar promoções e listas de compras
    dictionaries.js   # palavras para classificar
    store.js          # ler/gravar JSON
    run.js            # orquestra tudo
  site/
    index.html  ia.html  tecnologia.html  explorar.html  noticia.html  biblioteca.html  fontes.html  preferencias.html
    ciberseguranca.html  daily.html  tendencias.html
    css/style.css
    js/  shell.js (cabeçalho, erros)  components.js  dom.js  data.js  store.js (memória)  filters.js  recommend.js
         highlights.js (notícia do dia, mais quentes)  translate.js  format.js  labels.js  theme.js  pages/ (uma por página)
  tools/serve.js       # ver o site no computador: npm run dev
  tools/dados.js       # guardar e trazer as notícias do ramo "dados"
  data/                # gerado pelo robô; não vai para o ramo do código
  tests/  + fixtures/  # feeds de exemplo para testes
  docs/
  README.md
```

### Dados (o "modelo de dados" em ficheiros)

Os ficheiros vivem no ramo `dados`, separados do código. Assim o histórico do `main` tem só trabalho do autor e o robô
nunca entra em conflito com ele. O ramo tem sempre um único commit, para o repositório não crescer sem parar.
Se não houver ligação a esse ramo, a recolha pára com erro, em vez de começar do zero e apagar o arquivo.

- `data/articles.json` — notícias dos últimos 30 dias. Cada uma: `id` (hash do URL normalizado),
  `title`, `url`, `source`, `author?`, `publishedAt`, `fetchedAt`, `image?`, `excerpt` (do feed, curto),
  `category`, `subcategories[]`, `companies[]`, `technologies[]`, `tags[]`, `relevance`,
  `coverage` (nº de fontes que deram a mesma notícia), `alsoIn[]` (as outras: fonte, id, link e título), `ai?`
  (`title` em português e, se houver resumo, `summary`).
- `data/ai/<id>.json` — o resto do que a IA escreveu sobre uma notícia: `keyPoints[]` (cada um com o tipo: facto, declaração
  ou previsão), `context`, `impact`, `explanation`, `model`, `generatedAt`. Está à parte porque só a página da notícia o lê.
  É apagado quando a notícia sai do site.
- `data/daily/AAAA-MM-DD.json` + `data/daily/index.json` — arquivo de resumos diários (data, minutos, secções, temas em subida).
- `data/trends.json` — temas, contagem das últimas 24 h, normal por dia (até 7 dias anteriores), fontes e notícias ligadas.
- `data/sources.json` — por fonte: última tentativa, último sucesso, nº de itens, erro.
- `data/meta.json` — hora da última atualização, números da recolha, e como correu a IA (modelo, resumos, títulos, erro).

Prevenção de duplicados: `id` por URL normalizado (sem `utm_*`, `ref`, barra final, `www`),
mais agrupamento por semelhança de título e excerto entre fontes. Cada notícia é comparada com todas as versões do grupo.

## 6. Páginas e funcionalidades

- **Início:** notícia do dia (a mais relevante das últimas 24 h), as mais quentes (últimos 2 dias), cartão do Daily, IA, tecnologia, cibersegurança,
  última hora (últimas 3 h, relevância 40 ou mais), recomendadas (pelos temas preferidos e histórico),
  últimas adicionadas, hora da atualização.
- **IA** e **Tecnologia:** com as subcategorias pedidas como filtros (OpenAI, Anthropic, DeepMind,
  Microsoft AI, Meta AI, Nvidia/hardware, LLMs, agentes, ML, investigação / software, hardware,
  programação, cloud, startups, big tech, ciência).
- **Cibersegurança:** página própria (pedida depois), com falhas e correções, fugas de dados, ransomware e malware,
  phishing e burlas, estados e espionagem, crime e justiça. Estas notícias não aparecem em Tecnologia.
  Se também forem sobre IA, aparecem nas duas páginas.
- **Explorar:** filtros por categoria, empresa, tecnologia, fonte, intervalo de datas, relevância
  mínima; ordenar por data ou relevância; pesquisa global por texto.
- **Notícia:** título, imagem, fonte, autor, data, resumo IA, pontos-chave, contexto, impacto,
  "Explica-me isto", factos vs declarações vs previsões, link para o original, relacionadas, partilhar.
- **Daily:** as 5 mais importantes, IA, big tech, cibersegurança, novos modelos/ferramentas, ciência, "merece a tua
  atenção", temas em subida; navegação para dias anteriores. Usa as notícias das 24 horas anteriores, não repete nenhuma
  e, depois de feito, não muda. Uma notícia que já tenha saído do site (mais de 30 dias) abre no site original.
- **Tendências:** compara as últimas 24 horas com o normal dos dias anteriores (até 7). Um tema só está "em subida" com
  pelo menos 3 notícias de 2 fontes diferentes e 2 dias de histórico. O arXiv não conta, porque publica sempre muito.
  Só são reconhecidos os nomes que estão em `pipeline/dictionaries.js`.
- **Biblioteca:** favoritos e histórico de leitura.
- **Fontes:** estado de cada fonte (ok / com erro / última atualização).
- **Preferências:** categorias favoritas, tema claro/escuro, marcar tudo como lido, limpar histórico.
- Em todo o lado: marcador lida/não lida, favorito, partilhar (Web Share API; senão copiar link).

**Tradução (gratuita e sem chaves):**
- "Ler em português" abre o artigo original no Google Tradutor. Funciona em qualquer navegador; alguns sites podem recusar.
- "Traduzir título e excerto" usa o tradutor que já vem no Chrome e no Edge recentes. A tradução é feita no computador
  de quem lê; na primeira vez o navegador descarrega o dicionário. Nos outros navegadores o botão não aparece.
- As notícias que a IA já tratou têm o título e o resumo em português (ver §7). Nessas, o botão traduz só o excerto original.

**Popularidade ("mais quentes"):** como o site é de uma pessoa, "mais populares" = pontos do Hacker News + nº de
fontes que cobrem a mesma notícia (não há contagem de visitas).

## 7. IA

**Serviço escolhido: Groq, modelo `openai/gpt-oss-120b`** (visto nas páginas oficiais em 25 de dezembro de 2026). Tem plano gratuito
sem cartão, 100 pedidos e 200 mil tokens por dia, aceita clientes no Espaço Económico Europeu e, por omissão, não guarda o que recebe.
Garante também que a resposta vem no formato pedido. O que ficou de fora:

- **Gemini:** as regras da Google só permitem o plano pago em serviços disponíveis no Espaço Económico Europeu, e este site é público.
- **GitHub Models:** foi encerrado em 30 de julho de 2026.
- **Ollama** (modelo no próprio computador): só trabalharia com o PC ligado, e o site tem de se atualizar sem ele.

Para trocar de serviço basta outro ficheiro como `groq.js`, que devolva `{ model, ask }`.

- **O interruptor é a chave.** Com `GROQ_API_KEY` há IA; sem ela tudo o resto funciona na mesma, com o excerto da fonte, e o
  "Explica-me isto" não aparece. Online, a chave é um segredo do GitHub que só existe no passo da recolha. No computador, está no
  ficheiro `.env`, que o git ignora.
- **Limites:** por recolha, 6 resumos e 1 pedido que traduz até 30 títulos. Em 8 recolhas são 56 pedidos.
  O que limita são os tokens: cada resumo gasta perto de 3 mil.
  Primeiro vão as notícias que entrariam no Daily, depois as mais relevantes, só das últimas 48 horas. Com menos de 120 letras de
  excerto não se pede resumo: nos testes, a IA completava a história com coisas inventadas.
- **Crime e justiça sem resumo:** com a notícia de um suspeito real, a IA transformou "planear" em "tentar" um homicídio, mesmo com regras
  contra isso. Nestas notícias só traduz o título.
- **Esforço médio** (`reasoning_effort`): com o esforço baixo, mais barato, inventava pormenores nas notícias curtas.
- **O que a IA recebe:** só o título e o excerto públicos, uma notícia por pedido, para uma não influenciar o resumo de outra.
- **Contra instruções escondidas nas notícias:** o texto externo vai numa mensagem à parte das regras, em JSON, e as regras dizem que
  é matéria e não ordens. A IA não tem ferramentas nem acesso a nada: só pode devolver texto.
- **O que se confirma na resposta** (`check.js`): formato, tamanho, sem HTML nem links, nenhum número com 2 ou mais algarismos que não
  esteja na notícia, e nenhuma referência a Portugal que a notícia não faça. Uma parte má desaparece; se faltar o título, o resumo ou os pontos, fica o excerto da fonte. Só se tenta 2 vezes.
- **Factos, declarações e previsões:** cada ponto-chave tem o seu tipo à vista. O contexto e o impacto estão marcados como conhecimento
  geral da IA.
- **Honestidade:** cada texto diz que é da IA, com base em quê, e tem o título original e o link ao lado.
- **Daily:** mostra os títulos e resumos em português das notícias que a IA já tratou. Chegou a ter um texto corrido sobre o dia inteiro,
  retirado nos testes: ao juntar várias notícias, a IA trocava factos entre elas (deu como proibida em Portugal uma venda proibida nos
  Países Baixos).
- **Se a IA falhar:** a recolha e o Daily fazem-se na mesma, e a página *Estado das fontes* diz o que aconteceu.

Limitação conhecida: a verificação apanha números inventados, mas não todas as frases erradas. Por isso o aviso e o link para o original.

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

Verificadas em 24 de dezembro de 2026: 22 fontes a funcionar, 7 delas de cibersegurança. Lista completa, notas e fontes que ficaram de fora em `docs/fontes.md`.

## 10. Agendamento e publicação

- GitHub Actions: 8×/dia, das 1h15 às 22h15, no fuso horário de Lisboa, mais o botão manual e cada envio de código novo.
  O Daily é gerado na recolha das 7h15.
- Os testes correm em cada envio de código. Se falharem, o site não é publicado e fica a versão anterior.
- A parte que recolhe só pode escrever no repositório; a que publica só pode publicar.
- Grátis em repositório público (necessário também para GitHub Pages grátis).
- Riscos conhecidos: o GitHub pode atrasar execuções agendadas alguns minutos; workflows agendados
  podem ser desativados após 60 dias sem atividade no repositório. O README explica como reativar.
- Correr localmente: `npm run update` (pipeline) e um servidor estático para o site.
- **v2 possível:** mover dados para PostgreSQL (Neon) + API, se for preciso IA a pedido ou multi-utilizador.

## 11. Como vamos trabalhar (aprender)

O Claude escreve o código e explica-o em palavras simples. O autor corre os comandos, avalia os resultados,
faz os commits, cria as contas e toma as decisões.

0. Preparar: instalar Node 24 LTS, conta GitHub, criar repositório. *(autor)*
1. Fontes e recolha: ler um feed, formato comum.
2. Limpeza, frescura e deduplicação + primeiros testes.
3. Classificação e relevância.
4. Site: layout, tema, cartões, página inicial.
5. Restantes páginas, filtros, pesquisa, favoritos/histórico.
6. IA: interface, fornecedor gratuito, validação. *(autor cria a chave gratuita)*
7. Tendências e Daily.
8. Automação no GitHub Actions + GitHub Pages.
9. Testes finais, README, relatório.

Feito até agora: fases 0 a 8. Falta o relatório final.

## 12. Decisões deixadas ao construtor

Estilo escolhido pelo autor: **sóbrio** (maquetas em `docs/maquetas/estilos.html`). Azul-tinta com um só destaque dourado,
STIX Two Text nos títulos e Libre Franklin no resto; o tamanho do título mostra a importância.

Paleta e tipografia (identidade própria, fontes gratuitas), textos da interface, dicionários de
classificação, fórmula exata de relevância (documentada), limites de retenção ajustáveis.
