import { auth } from '../firebase';

export async function withdrawalAction(action, data) {
  const token = await auth.currentUser.getIdToken();
  const response = await fetch('/api/withdrawals/' + action, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || result?.id !== data.id) {
    throw Error(result?.error || 'Wallet service unavailable. Check the server configuration.');
  }
}
