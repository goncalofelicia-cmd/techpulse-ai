// @ts-check
// Nomes dos temas, como aparecem no site. Os ids são os mesmos de pipeline/dictionaries.js (há um teste que confirma).

/** @type {Record<string, { label: string, category: 'ia' | 'tecnologia' }>} */
export const TOPICS = {
  openai: { label: 'OpenAI', category: 'ia' },
  anthropic: { label: 'Anthropic', category: 'ia' },
  deepmind: { label: 'Google DeepMind', category: 'ia' },
  'microsoft-ai': { label: 'Microsoft AI', category: 'ia' },
  'meta-ai': { label: 'Meta AI', category: 'ia' },
  'nvidia-hardware': { label: 'Nvidia e hardware para IA', category: 'ia' },
  llm: { label: 'Modelos de linguagem', category: 'ia' },
  agentes: { label: 'Agentes autónomos', category: 'ia' },
  ml: { label: 'Machine Learning', category: 'ia' },
  investigacao: { label: 'Investigação científica', category: 'ia' },
  software: { label: 'Software', category: 'tecnologia' },
  hardware: { label: 'Hardware', category: 'tecnologia' },
  programacao: { label: 'Programação', category: 'tecnologia' },
  ciberseguranca: { label: 'Cibersegurança', category: 'tecnologia' },
  cloud: { label: 'Cloud', category: 'tecnologia' },
  startups: { label: 'Startups', category: 'tecnologia' },
  'big-tech': { label: 'Big Tech', category: 'tecnologia' },
  ciencia: { label: 'Ciência e inovação', category: 'tecnologia' },
};

export const CATEGORIES = { ia: 'Inteligência Artificial', tecnologia: 'Tecnologia' };
