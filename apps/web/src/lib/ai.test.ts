import { afterEach, describe, expect, it, vi } from 'vitest';
import { browserAiAvailability, isLocalOllamaUrl, ollamaListModels, ollamaReview } from './ai';

afterEach(() => vi.unstubAllGlobals());

describe('IA local', () => {
  it('aceita apenas endereços locais para o Ollama', () => {
    expect(isLocalOllamaUrl('http://localhost:11434')).toBe(true);
    expect(isLocalOllamaUrl('http://127.0.0.1:11434')).toBe(true);
    expect(isLocalOllamaUrl('https://api.exemplo.com')).toBe(false);
    expect(isLocalOllamaUrl('lixo')).toBe(false);
  });

  it('informa quando o navegador não tem IA embutida', async () => {
    expect(await browserAiAvailability()).toBe('unsupported');
  });

  it('lista modelos e revisa texto pelo Ollama', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith('/api/tags'))
        return new Response(JSON.stringify({ models: [{ name: 'llama3.2' }] }));
      return new Response(JSON.stringify({ response: ' Texto revisado. ' }));
    });
    vi.stubGlobal('fetch', fetchMock);
    expect(await ollamaListModels('http://localhost:11434')).toEqual(['llama3.2']);
    expect(await ollamaReview('http://localhost:11434', 'llama3.2', 'texto')).toBe(
      'Texto revisado.',
    );
    await expect(ollamaListModels('https://remoto.exemplo.com')).rejects.toThrow(/local/);
  });

  it('explica o erro quando o Ollama não está acessível', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(ollamaListModels('http://localhost:11434')).rejects.toThrow(/OLLAMA_ORIGINS/);
  });
});
