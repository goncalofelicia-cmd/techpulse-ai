// @ts-check
// As palavras que o robô procura para arrumar cada notícia. Para ensinar algo novo, junta uma palavra aqui.
//
// 'texto'        → procura a palavra inteira, sem ligar a maiúsculas (aceita plural em "s")
// exact('Texto') → tem de estar escrito assim. Serve para nomes que também são palavras comuns
//                  em inglês: Apple/apple (maçã), Meta/meta, Intel/intel (informações).

/** @param {string} term */
const exact = (term) => new RegExp(`(?<![\\p{L}\\p{N}])${term}(?![\\p{L}\\p{N}-])`, 'u');

/** @typedef {string | RegExp} Term */

/** Palavras que mostram que uma notícia é sobre IA. @type {Term[]} */
export const AI_TERMS = [
  'ai', 'a.i.', 'artificial intelligence', 'generative', 'genai', 'chatbot', 'machine learning', 'deep learning',
  'neural network', 'superintelligence', 'agi', 'deepfake',
];

/**
 * needsAi: estas palavras só contam se a notícia também falar de IA.
 * @type {Record<string, { category: 'ia' | 'tecnologia' | 'ciberseguranca', terms: Term[], needsAi?: Term[] }>}
 */
export const SUBCATEGORIES = {
  // ---- Inteligência Artificial ----
  openai: { category: 'ia', terms: ['openai', 'chatgpt', 'sam altman', /\bgpt-?\d/i] },
  anthropic: { category: 'ia', terms: ['anthropic', exact('Claude'), 'dario amodei'] },
  deepmind: { category: 'ia', terms: ['deepmind', exact('Gemini'), 'alphafold', 'notebooklm', 'demis hassabis'], needsAi: ['google'] },
  'microsoft-ai': { category: 'ia', terms: ['microsoft ai', 'github copilot', 'microsoft copilot'], needsAi: ['microsoft', exact('Copilot')] },
  'meta-ai': { category: 'ia', terms: ['meta ai', exact('Llama')], needsAi: [exact('Meta'), 'zuckerberg'] },
  'nvidia-hardware': { category: 'ia', terms: ['ai chip', 'ai accelerator', 'ai data center', 'ai datacenter', 'ai infrastructure', 'cuda'], needsAi: ['nvidia', 'amd', 'tpu', 'gpu', 'data center', 'datacenter'] },
  llm: { category: 'ia', terms: ['llm', 'large language model', 'language model', 'foundation model', 'chatgpt', exact('Claude'), exact('Gemini'), exact('Llama'), 'mistral', 'deepseek', 'qwen', 'grok', /\bgpt-?\d/i, 'transformer model', 'prompt injection'] },
  agentes: { category: 'ia', terms: ['ai agent', 'agentic', 'autonomous agent', 'multi-agent', 'coding agent', 'claude code', 'model context protocol'], needsAi: ['agent'] },
  ml: { category: 'ia', terms: ['machine learning', 'deep learning', 'neural network', 'reinforcement learning', 'diffusion model', 'fine-tuning', 'computer vision'] },
  investigacao: { category: 'ia', terms: ['arxiv'], needsAi: ['researcher', 'research paper', 'benchmark'] },

  // ---- Tecnologia ----
  software: { category: 'tecnologia', terms: ['software', 'app', 'browser', 'firefox', 'chrome', 'windows', 'macos', 'ios', 'android', 'linux', 'operating system'] },
  hardware: { category: 'tecnologia', terms: ['hardware', 'chip', 'chipmaker', 'processor', 'cpu', 'gpu', 'semiconductor', 'tsmc', 'laptop', 'smartphone', 'iphone', 'macbook', 'raspberry pi', 'headset', 'wearable', 'risc-v', 'tablet', 'smart glasses', 'smart ring', 'e-reader', 'gadget'] },
  programacao: { category: 'tecnologia', terms: ['programming', 'developer', 'open source', 'open-source', 'github', 'compiler', 'javascript', 'typescript', 'python', 'rustlang', exact('Rust'), 'golang', 'c++', 'sql', 'postgres', 'postgresql', 'sqlite', 'kubernetes', 'api', 'codebase', 'debugging'] },
  ciberseguranca: { category: 'ciberseguranca', terms: ['cybersecurity', 'security flaw', 'security researcher', 'vulnerability', 'vulnerabilities', 'malware', 'ransomware', 'phishing', 'hacker', 'hacked', 'hacking', 'data breach', 'zero-day', 'spyware', 'botnet', 'exploit', 'encryption', 'infosec', 'cve', 'cyberattack', 'cyber', 'attacker', 'unpatched', 'backdoor', 'root access', 'security bug', 'security threat', 'infostealer', 'cisa', 'data leak'] },
  cloud: { category: 'tecnologia', terms: ['cloud computing', exact('Cloud'), 'aws', 'azure', 'cloudflare', 'serverless', 'data center', 'datacenter'] },
  startups: { category: 'tecnologia', terms: ['startup', 'venture capital', 'seed round', 'series a', 'series b', 'series c', 'y combinator', 'unicorn', 'valuation'] },
  'big-tech': { category: 'tecnologia', terms: [exact('Apple'), 'google', 'microsoft', exact('Amazon'), exact('Meta'), 'alphabet', 'big tech'] },
  ciencia: { category: 'tecnologia', terms: ['scientist', 'quantum', 'nasa', 'spacex', 'satellite', 'physics', 'biotech', 'crispr', 'genome', 'fusion', 'telescope', 'astronomer', 'climate', 'battery', 'batteries', 'spacecraft', 'spaceflight', 'starship', 'space station', 'rover', 'exoplanet', 'astrophysicist', 'deep space', 'clinical trial', 'biologist', 'biology', 'scientific'] },
};

/** Subtemas de cibersegurança. Só contam em notícias de cibersegurança: "breach" também é quebrar um contrato. @type {Record<string, Term[]>} */
export const SECURITY_KINDS = {
  falhas: ['vulnerability', 'vulnerabilities', 'zero-day', 'cve', 'flaw', 'patch', 'patches', 'patched', 'patching', 'unpatched', 'exploit', 'exploited', 'security update', 'security bug', 'remote code execution', 'rce', 'mitigation'],
  'fugas-dados': ['breach', 'breaches', 'breached', 'data leak', 'leaked', 'data theft', 'stolen data', 'stolen credentials', 'customer data', 'customer record', 'million records'],
  malware: ['ransomware', 'ransom', 'extortion', 'malware', 'botnet', 'spyware', 'trojan', 'infostealer', 'stealer', 'backdoor', 'wiper', 'rootkit', 'card-skimming', 'skimmer'],
  burlas: ['phishing', 'smishing', 'vishing', 'scam', 'scammer', 'fraud', 'social engineering', 'sweet-talking', 'fake interview', 'pig butchering', 'deepfake', 'impersonate', 'impersonating'],
  estados: ['nation-state', 'state-sponsored', 'state-backed', 'espionage', 'spies', 'cyberwar', 'cyber-conflict', 'cyber strategy', 'pentagon', 'beijing', 'kremlin', 'china-linked', 'chinese hacker', 'russian hacker', 'russia-linked', 'north korea', 'north korean', 'iranian hacker', 'iran-linked', 'lazarus', /\bapt-?\d+/i],
  crime: ['indicted', 'indictment', 'arrested', 'arrest', 'pleads guilty', 'pleaded guilty', 'sentenced', 'extradited', 'charged with', 'prosecutor', 'fbi', 'europol', 'interpol', 'laundering', 'lawsuit', 'settlement'],
};

/** Nome a mostrar no site → palavras que o identificam. @type {Record<string, Term[]>} */
export const COMPANIES = {
  OpenAI: ['openai', 'chatgpt'],
  Anthropic: ['anthropic', exact('Claude')],
  Google: ['google', 'alphabet', 'deepmind', 'youtube', 'waymo'],
  Microsoft: ['microsoft', 'github', 'linkedin'],
  Meta: [exact('Meta'), 'facebook', 'instagram', 'whatsapp'],
  Apple: [exact('Apple'), 'iphone', 'macbook'],
  Amazon: [exact('Amazon'), 'aws'],
  Nvidia: ['nvidia'],
  AMD: ['amd'],
  Intel: [exact('Intel')],
  Qualcomm: ['qualcomm'],
  TSMC: ['tsmc'],
  Samsung: ['samsung'],
  Tesla: [exact('Tesla')],
  SpaceX: ['spacex', 'starlink'],
  xAI: [exact('xAI'), 'grok'],
  Mistral: ['mistral ai', exact('Mistral')],
  DeepSeek: ['deepseek'],
  'Hugging Face': ['hugging face'],
  Oracle: [exact('Oracle')],
  IBM: ['ibm'],
  Salesforce: ['salesforce'],
  Cloudflare: ['cloudflare'],
  Netflix: ['netflix'],
  TikTok: ['tiktok', 'bytedance'],
  Uber: [exact('Uber')],
};

/** @type {Record<string, Term[]>} */
export const TECHNOLOGIES = {
  'Modelos de linguagem': ['llm', 'large language model', 'language model'],
  'Agentes de IA': ['ai agent', 'agentic', 'coding agent', 'autonomous agent'],
  'Robótica': ['robot', 'robotic', 'humanoid', 'drone'],
  'Condução autónoma': ['self-driving', 'robotaxi', 'autonomous vehicle', 'driverless'],
  'Computação quântica': ['quantum computing', 'quantum computer', 'qubit'],
  'Realidade virtual': ['virtual reality', 'augmented reality', 'smart glasses', 'vision pro', 'mixed reality'],
  GPU: ['gpu'],
  'Centros de dados': ['data center', 'datacenter'],
  'Código aberto': ['open source', 'open-source'],
  'Bases de dados': ['database', 'sql', 'postgres', 'postgresql', 'sqlite', 'data engineering'],
  Kubernetes: ['kubernetes'],
  Python: ['python'],
  JavaScript: ['javascript', 'typescript', 'node.js'],
  Rust: [exact('Rust')],
  Linux: ['linux'],
  Windows: ['windows'],
  Android: ['android'],
  iOS: ['ios'],
  Criptomoedas: ['bitcoin', 'cryptocurrency', 'blockchain', 'ethereum', 'stablecoin'],
};
