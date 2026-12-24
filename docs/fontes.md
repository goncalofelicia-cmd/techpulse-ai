# Fontes de notícias

Verificadas com um pedido real a 24 de dezembro de 2026. Só usamos feeds e APIs que os sites
publicam para serem lidos por programas. A lista que o robô usa está em `pipeline/sources.js`.

| Fonte | Formato | Importância | Imagens no feed | Notas |
|---|---|---|---|---|
| TechCrunch | RSS | 1 | não | |
| The Verge | Atom | 1 | sim | Só traz as 10 últimas |
| Ars Technica | RSS | 1 | sim | |
| MIT Technology Review | RSS | 1 | algumas | |
| BleepingComputer | RSS | 2 | não | Só cibersegurança |
| Krebs on Security | RSS | 1 | sim | Só cibersegurança. Publica pouco, mas é investigação própria |
| The Record | RSS | 2 | não | Só cibersegurança |
| SecurityWeek | RSS | 2 | não | Só cibersegurança |
| Dark Reading | RSS | 2 | sim | Só cibersegurança |
| The Hacker News (segurança) | RSS | 2 | sim | Só cibersegurança. Não é o Hacker News (ver abaixo) |
| CyberScoop | RSS | 2 | algumas | Traz também política tecnológica, por isso cada notícia é classificada pelo texto |
| OpenAI | RSS | 1 | não | Traz o arquivo completo (cerca de 900 KB) |
| Google DeepMind | RSS | 1 | sim | Publica pouco |
| Wired | RSS | 2 | sim | Muitas listas de compras, que são filtradas |
| The Register | Atom/RSS | 2 | sim | Redireciona para a API deles |
| Google AI Blog | RSS | 2 | sim | Publica pouco |
| Google Research | RSS | 2 | sim | |
| Microsoft Research | RSS | 2 | sim | Publica pouco |
| NVIDIA Newsroom | RSS | 2 | sim | Publica pouco |
| NVIDIA Blog | RSS | 2 | sim | Publica pouco |
| Hacker News | API pública (Algolia) | 3 | não | Dá também os pontos da comunidade |
| arXiv | API oficial | 3 | não | Os 30 artigos mais recentes de IA, ML e linguagem |

"Publica pouco" quer dizer que é normal não haver notícias dessa fonte nas últimas 72 horas.

**Hacker News e The Hacker News são sites diferentes.** O primeiro é uma comunidade que vota em links. O segundo é
um jornal de cibersegurança. No site, o segundo aparece como "The Hacker News (segurança)".

## Não integradas

- **Anthropic:** não encontrámos feed oficial (`/rss.xml` e `/news/rss.xml` dão erro 404). Não copiamos a
  página. As notícias sobre a Anthropic chegam através das outras fontes.
- **CISA:** o feed de alertas passa o limite de tamanho (2 MB) e o de notícias não tinha nada nas últimas 72 horas.
- **CNCS (Portugal):** o endereço testado não respondeu.
- **ENISA:** o endereço testado deu erro 404.
- **Google Security Blog, Ars Technica Security, Troy Hunt:** sem notícias nas últimas 72 horas quando testámos.

## Juntar uma fonte

1. Confirma que o site tem um feed RSS ou Atom oficial.
2. Copia um bloco em `pipeline/sources.js` e muda os valores (`id` tem de ser único).
3. Corre `npm run update` e vê se aparece com ✔.
