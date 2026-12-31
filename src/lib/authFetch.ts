import { API_URL } from '../config';

/** Envia o token em toda chamada à API e encerra a sessão quando ele deixa de valer. */
export function installAuthFetch() {
  const nativeFetch = window.fetch.bind(window);

  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const isApiCall = url === API_URL || url.startsWith(`${API_URL}/`);
    if (!isApiCall) return nativeFetch(input, init);

    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    const token = localStorage.getItem('pdv_token');
    if (token) headers.set('Authorization', `Bearer ${token}`);

    const response = await nativeFetch(input, { ...init, headers });

    if (response.status === 401 && token && !url.startsWith(`${API_URL}/login`)) {
      localStorage.removeItem('pdv_token');
      localStorage.removeItem('pdv_user');
      window.location.reload();
    }
    // Assinatura vencida: o SubscriptionGate troca a tela pela de pagamento.
    if (response.status === 402) window.dispatchEvent(new Event('pdv-subscription-blocked'));
    return response;
  };
}
