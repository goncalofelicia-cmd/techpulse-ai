// @ts-check
// Nomes dos temas, como aparecem no site. Os ids são os mesmos de pipeline/dictionaries.js (há um teste que confirma).

/** As três secções do site. @typedef {'ia' | 'tecnologia' | 'ciberseguranca'} Section */

/** @type {Record<string, { label: string, category: Section }>} */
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
  ciberseguranca: { label: 'Cibersegurança', category: 'ciberseguranca' },
  cloud: { label: 'Cloud', category: 'tecnologia' },
  startups: { label: 'Startups', category: 'tecnologia' },
  'big-tech': { label: 'Big Tech', category: 'tecnologia' },
  ciencia: { label: 'Ciência e inovação', category: 'tecnologia' },
  falhas: { label: 'Falhas e correções', category: 'ciberseguranca' },
  'fugas-dados': { label: 'Fugas de dados', category: 'ciberseguranca' },
  malware: { label: 'Ransomware e malware', category: 'ciberseguranca' },
  burlas: { label: 'Phishing e burlas', category: 'ciberseguranca' },
  estados: { label: 'Estados e espionagem', category: 'ciberseguranca' },
  crime: { label: 'Crime e justiça', category: 'ciberseguranca' },
};

/** Nome de uma tendência: os temas têm id, as empresas e tecnologias já vêm com o nome. @param {{ kind: string, name: string }} trend */
export const trendLabel = ({ kind, name }) => (kind === 'tema' ? (TOPICS[name]?.label ?? name) : name);

/** @type {Record<Section, string>} */
export const CATEGORIES = { ia: 'Inteligência Artificial', tecnologia: 'Tecnologia', ciberseguranca: 'Cibersegurança' };
