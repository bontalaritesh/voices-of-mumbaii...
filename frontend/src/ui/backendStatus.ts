type Health = { status: string; service: string; database: string };

export async function checkBackend(): Promise<void> {
  const label = document.querySelector<HTMLElement>('#backend-status')!;
  const base = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');
  try {
    const response = await fetch(`${base}/health`, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error('Health request failed');
    const data = await response.json() as Health;
    if (data.status !== 'ok' || data.database !== 'ready') throw new Error('Service not ready');
    label.textContent = 'Backend connected';
    label.dataset.state = 'connected';
  } catch {
    label.textContent = 'Backend offline';
    label.dataset.state = 'offline';
  }
}
