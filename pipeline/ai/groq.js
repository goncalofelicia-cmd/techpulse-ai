// @ts-check
// Fala com a IA do Groq (console.groq.com). É o único ficheiro que conhece o serviço:
// para usar outro, basta outro ficheiro que devolva { model, ask }.
import { setTimeout as sleep } from 'node:timers/promises';

/** @typedef {{ system: string, data: unknown, schema: object }} Question regras, notícia e formato da resposta */
/** @typedef {{ model: string, ask: (question: Question) => Promise<unknown> }} Ai */

const ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const MODEL = 'openai/gpt-oss-120b';
const TIMEOUT = 60_000;
const MAX_WAIT = 60; // segundos: mais do que isto é o limite do dia, não o do minuto

/** Explica o que correu mal, em português e sem nunca incluir a chave. stop: não vale a pena continuar a pedir. */
export class AiError extends Error {
  /** @param {string} message @param {{ stop?: boolean }} [options] */
  constructor(message, { stop = false } = {}) {
    super(message);
    this.stop = stop;
  }
}

/**
 * @param {{ key: string, fetchImpl?: typeof fetch, wait?: (ms: number) => Promise<unknown> }} options
 * @returns {Ai}
 */
export function createGroq({ key, fetchImpl = fetch, wait = sleep }) {
  /** @param {string} body @returns {Promise<Response>} */
  const send = (body) => fetchImpl(ENDPOINT, {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body,
    signal: AbortSignal.timeout(TIMEOUT),
  }).catch((error) => {
    throw new AiError(error.name === 'TimeoutError' ? 'A IA não respondeu a tempo' : 'Não foi possível ligar à IA');
  });

  return {
    model: MODEL,
    async ask({ system, data, schema }) {
      const body = JSON.stringify({
        model: MODEL,
        // A notícia vai à parte das regras e dentro de aspas (JSON): para a IA é matéria, não são ordens.
        messages: [{ role: 'system', content: system }, { role: 'user', content: JSON.stringify(data) }],
        response_format: { type: 'json_schema', json_schema: { name: 'resposta', strict: true, schema } },
        reasoning_effort: 'medium', // com 'low' inventava pormenores nas notícias com pouco texto
        include_reasoning: false,
        temperature: 0.3,
        max_completion_tokens: 4000,
      });

      let response = await send(body);
      const seconds = Number(response.headers.get('retry-after') ?? Infinity);
      if (response.status === 429 && seconds <= MAX_WAIT) {
        await wait(seconds * 1000);
        response = await send(body);
      }
      if (!response.ok) throw problem(response.status);
      return read(response);
    },
  };
}

/** @param {number} status */
function problem(status) {
  if (status === 429) return new AiError('O limite gratuito de pedidos à IA foi atingido', { stop: true });
  if (status === 401 || status === 403) return new AiError('A chave da IA não foi aceite', { stop: true });
  if (status === 404) return new AiError(`O modelo de IA ${MODEL} já não existe`, { stop: true });
  return new AiError(`A IA respondeu com o erro ${status}`);
}

/** @param {Response} response */
async function read(response) {
  try {
    const { choices: [{ finish_reason, message }] } = await response.json();
    if (finish_reason === 'stop') return JSON.parse(message.content);
  } catch {
    // Cai no erro de baixo.
  }
  throw new AiError('A resposta da IA veio incompleta');
}
