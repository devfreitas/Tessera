/** chamada à API do servidor: envia o cookie da sessão e transforma erro em exceção com a mensagem do servidor */
export const api = async <T>(url: string, options: RequestInit = {}): Promise<T> => {
  const response = await fetch(url, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = response.status === 204 ? null : await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error((data as { message?: string })?.message || 'Não foi possível concluir a operação.');
  }
  return data as T;
};
