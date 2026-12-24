export function notify(message, type = 'success') {
  window.dispatchEvent(new CustomEvent('portal-notice', { detail: { message, type } }));
}

export function saveError(error, action) {
  if (error?.code === 'permission-denied') return 'You do not have permission to ' + action + '. Contact your administrator.';
  if (error?.code === 'unavailable' || error?.code === 'auth/network-request-failed') {
    return 'Could not confirm the change. Check your connection and refresh before retrying.';
  }
  return 'Unable to ' + action + '. Check your entries and try again.';
}

// Keep the lock until the write settles, even when the network is slow.
export async function confirmedWrite(pending, key, write, message, action, report = notify) {
  if (pending.has(key)) return false;
  pending.add(key);
  const slow = setTimeout(() => report('Still saving. Check your connection and keep this page open.', 'pending'), 6000);
  try {
    await write();
  } catch (error) {
    report(saveError(error, action), 'error');
    return false;
  } finally {
    clearTimeout(slow);
    pending.delete(key);
  }
  report(message);
  return true;
}
