// @ts-check
// As fontes de notícias. Só feeds e APIs oficiais, feitos para serem lidos por programas.
// Para juntar uma fonte nova, copia um bloco e muda os valores. Ver docs/fontes.md.

/** @type {import('./types.js').Source[]} */
export const SOURCES = [
  // ---- Jornalismo de tecnologia ----
  { id: 'techcrunch', name: 'TechCrunch', url: 'https://techcrunch.com/feed/', type: 'rss', homepage: 'https://techcrunch.com/', tier: 1, defaultCategory: 'tecnologia' },
  { id: 'verge', name: 'The Verge', url: 'https://www.theverge.com/rss/index.xml', type: 'atom', homepage: 'https://www.theverge.com/', tier: 1, defaultCategory: 'tecnologia' },
  { id: 'arstechnica', name: 'Ars Technica', url: 'https://feeds.arstechnica.com/arstechnica/index', type: 'rss', homepage: 'https://arstechnica.com/', tier: 1, defaultCategory: 'tecnologia' },
  { id: 'mittr', name: 'MIT Technology Review', url: 'https://www.technologyreview.com/feed/', type: 'rss', homepage: 'https://www.technologyreview.com/', tier: 1, defaultCategory: 'tecnologia' },
  { id: 'wired', name: 'Wired', url: 'https://www.wired.com/feed/rss', type: 'rss', homepage: 'https://www.wired.com/', tier: 2, defaultCategory: 'tecnologia' },
  { id: 'theregister', name: 'The Register', url: 'https://www.theregister.com/headlines.atom', type: 'atom', homepage: 'https://www.theregister.com/', tier: 2, defaultCategory: 'tecnologia' },

  // ---- Cibersegurança ----
  { id: 'bleepingcomputer', name: 'BleepingComputer', url: 'https://www.bleepingcomputer.com/feed/', type: 'rss', homepage: 'https://www.bleepingcomputer.com/', tier: 2, defaultCategory: 'tecnologia', subcategories: ['ciberseguranca'] },
  { id: 'krebs', name: 'Krebs on Security', url: 'https://krebsonsecurity.com/feed/', type: 'rss', homepage: 'https://krebsonsecurity.com/', tier: 1, defaultCategory: 'tecnologia', subcategories: ['ciberseguranca'] },
  { id: 'therecord', name: 'The Record', url: 'https://therecord.media/feed', type: 'rss', homepage: 'https://therecord.media/', tier: 2, defaultCategory: 'tecnologia', subcategories: ['ciberseguranca'] },
  { id: 'securityweek', name: 'SecurityWeek', url: 'https://www.securityweek.com/feed/', type: 'rss', homepage: 'https://www.securityweek.com/', tier: 2, defaultCategory: 'tecnologia', subcategories: ['ciberseguranca'] },
  { id: 'darkreading', name: 'Dark Reading', url: 'https://www.darkreading.com/rss.xml', type: 'rss', homepage: 'https://www.darkreading.com/', tier: 2, defaultCategory: 'tecnologia', subcategories: ['ciberseguranca'] },
  { id: 'thehackernews', name: 'The Hacker News (segurança)', url: 'https://feeds.feedburner.com/TheHackersNews', type: 'rss', homepage: 'https://thehackernews.com/', tier: 2, defaultCategory: 'tecnologia', subcategories: ['ciberseguranca'] },
  // O feed da CyberScoop traz também política tecnológica: o tema decide-se pelas palavras de cada notícia.
  { id: 'cyberscoop', name: 'CyberScoop', url: 'https://cyberscoop.com/feed/', type: 'rss', homepage: 'https://cyberscoop.com/', tier: 2, defaultCategory: 'tecnologia' },

  // ---- Blogs oficiais ----
  { id: 'openai', name: 'OpenAI', url: 'https://openai.com/news/rss.xml', type: 'rss', homepage: 'https://openai.com/news/', tier: 1, defaultCategory: 'ia', subcategories: ['openai'], companies: ['OpenAI'] },
  { id: 'deepmind', name: 'Google DeepMind', url: 'https://deepmind.google/blog/rss.xml', type: 'rss', homepage: 'https://deepmind.google/blog/', tier: 1, defaultCategory: 'ia', subcategories: ['deepmind'], companies: ['Google'] },
  { id: 'googleai', name: 'Google AI Blog', url: 'https://blog.google/innovation-and-ai/technology/ai/rss/', type: 'rss', homepage: 'https://blog.google/innovation-and-ai/technology/ai/', tier: 2, defaultCategory: 'ia', companies: ['Google'] },
  { id: 'googleresearch', name: 'Google Research', url: 'https://research.google/blog/rss/', type: 'rss', homepage: 'https://research.google/blog/', tier: 2, defaultCategory: 'ia', subcategories: ['investigacao'], companies: ['Google'] },
  { id: 'msresearch', name: 'Microsoft Research', url: 'https://www.microsoft.com/en-us/research/feed/', type: 'rss', homepage: 'https://www.microsoft.com/en-us/research/blog/', tier: 2, defaultCategory: 'ia', subcategories: ['microsoft-ai', 'investigacao'], companies: ['Microsoft'] },
  { id: 'nvidianews', name: 'NVIDIA Newsroom', url: 'https://nvidianews.nvidia.com/releases.xml', type: 'rss', homepage: 'https://nvidianews.nvidia.com/', tier: 2, defaultCategory: 'tecnologia', companies: ['Nvidia'] },
  { id: 'nvidiablog', name: 'NVIDIA Blog', url: 'https://blogs.nvidia.com/feed/', type: 'rss', homepage: 'https://blogs.nvidia.com/', tier: 2, defaultCategory: 'tecnologia', companies: ['Nvidia'] },

  // ---- Comunidade e ciência ----
  { id: 'hackernews', name: 'Hacker News', url: 'https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=50', type: 'hn', homepage: 'https://news.ycombinator.com/', tier: 3, defaultCategory: 'tecnologia' },
  { id: 'arxiv', name: 'arXiv', url: 'https://export.arxiv.org/api/query?search_query=cat:cs.AI+OR+cat:cs.LG+OR+cat:cs.CL&sortBy=submittedDate&sortOrder=descending&max_results=30', type: 'arxiv', homepage: 'https://arxiv.org/', tier: 3, defaultCategory: 'ia', subcategories: ['investigacao'] },
];
