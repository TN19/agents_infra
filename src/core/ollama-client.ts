import { config } from '../config.js';

export class OllamaClient {
  private baseUrl: string;
  private model: string;

  constructor(baseUrl = config.ollama.host, model = config.ollama.model) {
    this.baseUrl = baseUrl;
    this.model = model;
  }

  async embed(text: string): Promise<Float32Array> {
    const response = await fetch(`${this.baseUrl}/api/embeddings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: this.model, prompt: text })
    });

    if (!response.ok) {
      throw new Error(`Ollama embedding failed: ${response.statusText}`);
    }

    const data = await response.json() as { embedding: number[] };
    return new Float32Array(data.embedding);
  }

  async health(): Promise<boolean> {
    try {
      return (await fetch(`${this.baseUrl}/api/tags`)).ok;
    } catch {
      return false;
    }
  }
}
