# TechPulse AI

As notícias de inteligência artificial, tecnologia e cibersegurança num só sítio, atualizadas sozinhas a cada 3 horas.

**Ver o site:** https://goncalofelicia-cmd.github.io/techpulse-ai/

## O que faz

- Junta notícias de 22 fontes, só através de feeds e APIs oficiais ([lista](docs/fontes.md)).
- Reconhece quando vários sites dão a mesma notícia e mostra-a uma vez, com todas as fontes.
- Escolhe a notícia do dia e mostra as mais quentes.
- Faz o **TechPulse Daily**, um resumo do dia para ler em cerca de 5 minutos, com arquivo por dia.
- Mostra **tendências**: temas de que se fala mais do que o normal.
- Tem pesquisa, filtros, favoritos, histórico, lidas e não lidas, recomendações por tema, modo escuro e claro.
- Traduz: o artigo inteiro pelo Google Tradutor, ou o título e o excerto no próprio Chrome ou Edge.

O site mostra o título e um excerto curto e liga sempre ao artigo original.

## Como funciona

```
GitHub Actions, a cada 3 horas
  robô (pipeline/): recolhe, limpa, junta repetidas, classifica, dá uma nota, calcula tendências, faz o Daily
  notícias: guardadas no ramo "dados"
  site (site/) + notícias: publicados no GitHub Pages
```

Não há servidor nem base de dados. O site é HTML, CSS e JavaScript simples que lê ficheiros JSON. Os favoritos e o
histórico ficam no navegador de cada pessoa e não são enviados para lado nenhum.

## Usar no computador

Precisas do [Node.js](https://nodejs.org) 24.2 ou mais recente.

| Comando | O que faz |
|---|---|
| `npm install` | Instala a única biblioteca usada (uma vez) |
| `npm run dados` | Traz as notícias que estão online |
| `npm run update` | Recolhe notícias novas para o teu computador |
| `npm run dev` | Abre o site em http://localhost:4173 |
| `npm test` | Corre os testes |

O que recolhes no computador não vai para o site. Só a automação atualiza as notícias online.

## A automação

O ficheiro é [.github/workflows/atualizar.yml](.github/workflows/atualizar.yml). Corre às 1h15, 4h15, 7h15, 10h15, 13h15,
16h15, 19h15 e 22h15 (hora de Lisboa), sempre que é enviado código novo para o `main`, e quando carregas no botão.
O Daily sai na primeira recolha depois das 7h.

- **Atualizar já:** separador *Actions*, "Atualizar o site", *Run workflow*.
- **Mudar o horário:** a linha `cron`. Os números são o minuto e as horas.
- **Se uma fonte falhar,** as outras continuam. O estado de cada uma está na página *Estado das fontes*.
- **Se a recolha ou os testes falharem,** fica online a versão anterior e o GitHub avisa por email.
- **Se o site deixar de se atualizar:** o GitHub pode atrasar recolhas em horas de muito uso. Também desliga automações
  agendadas em repositórios públicos sem atividade durante 60 dias. Para voltar a ligar: *Actions*, "Atualizar o site",
  *Enable workflow*.

## Segurança

- Não há chaves nem palavras-passe no código. Se um dia forem precisas, ficam em *Settings*, *Secrets and variables*, *Actions*.
- Tudo o que vem das fontes é tratado como não confiável: o HTML é removido, só são aceites links `http(s)`, e no site
  o texto entra sempre como texto.
- Cada página tem uma política de segurança (CSP) que não deixa correr código de outros sites.
- Não há página de administração. Só quem tem acesso ao repositório pode correr a automação à mão.

## Pastas

| Pasta | O que tem |
|---|---|
| `pipeline/` | O robô que recolhe e organiza |
| `site/` | As páginas |
| `tools/` | Servidor local e ligação ao ramo `dados` |
| `tests/` | Testes automáticos |
| `docs/` | [Desenho do projeto](docs/design.md) e [fontes](docs/fontes.md) |

## O que ainda não faz

- Os resumos por IA e o "Explica-me isto" ainda não estão ligados. Por agora os textos são excertos das fontes, em inglês.
- As tendências só conhecem os nomes que estão em `pipeline/dictionaries.js`.
- Algumas notícias repetidas podem escapar, se os títulos forem muito diferentes.
