/**
 * Assistente de escrita com IA gratuita e local — o texto NÃO é enviado para a internet.
 * Opções:
 *  - "browser": IA embutida do Google Chrome (Gemini Nano, roda no próprio computador);
 *  - "ollama": Ollama instalado no computador (http://localhost:11434), com o modelo que você escolher.
 * O uso dentro do editor de e-mails chega na Etapa 4; aqui ficam a detecção e o teste.
 */

export type BrowserAiAvailability =
  'unsupported' | 'unavailable' | 'downloadable' | 'downloading' | 'available';

interface LanguageModelSession {
  prompt: (input: string) => Promise<string>;
  destroy?: () => void;
}
interface LanguageModelApi {
  availability: (options?: unknown) => Promise<Exclude<BrowserAiAvailability, 'unsupported'>>;
  create: (options?: unknown) => Promise<LanguageModelSession>;
}

function languageModel(): LanguageModelApi | undefined {
  return (globalThis as { LanguageModel?: LanguageModelApi }).LanguageModel;
}

const LM_OPTIONS = {
  expectedInputs: [{ type: 'text', languages: ['pt', 'en'] }],
  expectedOutputs: [{ type: 'text', languages: ['pt'] }],
};

export async function browserAiAvailability(): Promise<BrowserAiAvailability> {
  const lm = languageModel();
  if (!lm) return 'unsupported';
  try {
    return await lm.availability(LM_OPTIONS);
  } catch {
    try {
      return await lm.availability();
    } catch {
      return 'unavailable';
    }
  }
}

export const REVIEW_INSTRUCTION =
  'Revise o texto a seguir em português do Brasil: corrija ortografia, gramática e pontuação, mantenha o sentido e o tom, e devolva apenas o texto revisado.';

export async function browserAiReview(text: string): Promise<string> {
  const lm = languageModel();
  if (!lm) throw new Error('Este navegador não oferece IA embutida.');
  const session = await lm.create(LM_OPTIONS);
  try {
    return (await session.prompt(`${REVIEW_INSTRUCTION}\n\n${text}`)).trim();
  } finally {
    session.destroy?.();
  }
}

/** Endereços aceitos para o Ollama: somente o próprio computador. */
export function isLocalOllamaUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname);
  } catch {
    return false;
  }
}

export async function ollamaListModels(baseUrl: string, signal?: AbortSignal): Promise<string[]> {
  if (!isLocalOllamaUrl(baseUrl))
    throw new Error('Use um endereço local, como http://localhost:11434.');
  let res: Response;
  try {
    res = await fetch(`${baseUrl}/api/tags`, signal ? { signal } : {});
  } catch {
    throw new Error(
      'Não foi possível falar com o Ollama. Verifique se ele está aberto e se permite este site (variável OLLAMA_ORIGINS).',
    );
  }
  if (!res.ok) throw new Error(`O Ollama respondeu com erro ${res.status}.`);
  const data = (await res.json()) as { models?: { name?: unknown }[] };
  return (data.models ?? []).map((m) => m.name).filter((n): n is string => typeof n === 'string');
}

export async function ollamaReview(baseUrl: string, model: string, text: string): Promise<string> {
  if (!isLocalOllamaUrl(baseUrl))
    throw new Error('Use um endereço local, como http://localhost:11434.');
  if (!model) throw new Error('Escolha um modelo do Ollama.');
  const res = await fetch(`${baseUrl}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, prompt: `${REVIEW_INSTRUCTION}\n\n${text}`, stream: false }),
  });
  if (!res.ok) throw new Error(`O Ollama respondeu com erro ${res.status}.`);
  const data = (await res.json()) as { response?: unknown };
  if (typeof data.response !== 'string') throw new Error('Resposta inesperada do Ollama.');
  return data.response.trim();
}
