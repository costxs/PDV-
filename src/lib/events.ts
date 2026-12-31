import { API_URL } from '../config';

/** Eventos do backend, já filtrados para o restaurante do usuário logado. */
export type ServerEvent =
  | { type: 'order'; orderId: number | null }
  | {
      type: 'print';
      id: number;
      orderId: number;
      status: string;
      // Dados para imprimir direto, sem nova chamada à API.
      tableNum?: number;
      waiterName?: string;
      createdAt?: string;
      items?: { name: string; quantity: number; price: number }[];
      discount?: number;
    };

type Listener = (event: ServerEvent) => void;

const listeners = new Set<Listener>();
// Avisados a cada (re)conexão: o que saiu enquanto o canal estava fora precisa ser buscado.
const connectedListeners = new Set<() => void>();
let controller: AbortController | null = null;

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => { clearTimeout(timer); resolve(); }, { once: true });
  });

function dispatch(block: string) {
  const data = block
    .split('\n')
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).trim())
    .join('');
  if (!data) return;
  try {
    const event = JSON.parse(data) as ServerEvent;
    listeners.forEach((listener) => listener(event));
  } catch {
    // Mensagem malformada: ignora.
  }
}

// Usa fetch em vez de EventSource para enviar o token no cabeçalho, e não na URL.
async function run(signal: AbortSignal) {
  let delay = 1000;
  while (!signal.aborted) {
    if (!localStorage.getItem('pdv_token')) {
      await wait(5000, signal);
      continue;
    }
    try {
      const response = await fetch(`${API_URL}/events`, { headers: { Accept: 'text/event-stream' }, signal });
      if (response.status === 401) return; // authFetch já encerra a sessão.
      if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);

      delay = 1000;
      connectedListeners.forEach((listener) => listener());
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
        let end: number;
        while ((end = buffer.indexOf('\n\n')) >= 0) {
          dispatch(buffer.slice(0, end));
          buffer = buffer.slice(end + 2);
        }
      }
    } catch {
      if (signal.aborted) return;
    }
    await wait(delay, signal);
    delay = Math.min(delay * 2, 30000);
  }
}

/** Chamado sempre que o canal conecta ou reconecta. */
export function onServerConnected(listener: () => void): () => void {
  connectedListeners.add(listener);
  return () => connectedListeners.delete(listener);
}

/** Assina os eventos. Uma única conexão é compartilhada por todas as telas. */
export function onServerEvent(listener: Listener): () => void {
  listeners.add(listener);
  if (!controller) {
    controller = new AbortController();
    void run(controller.signal);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && controller) {
      controller.abort();
      controller = null;
    }
  };
}
