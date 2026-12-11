export function isWebPushSupported() {
  if (typeof window === 'undefined') return false;
  const hasApis =
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window;
  if (!hasApis) return false;

  const isLocal =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';
  return Boolean(window.isSecureContext || isLocal);
}

export function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function getCurrentPushSubscription() {
  if (!isWebPushSupported()) return null;
  const registration = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  return registration.pushManager.getSubscription();
}

function keysEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export async function subscribeToWebPush(api) {
  if (!isWebPushSupported()) {
    throw new Error('Web Push requires HTTPS (or localhost) and a modern browser.');
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return { status: permission, subscription: null };
  }

  const registration = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;

  const { data } = await api.get('/api/notifications/vapid-public-key');
  if (!data?.publicKey) {
    throw new Error('VAPID public key is not configured on the server.');
  }

  const expectedKey = urlBase64ToUint8Array(data.publicKey);
  let subscription = await registration.pushManager.getSubscription();

  if (subscription) {
    const existingRaw = subscription.options?.applicationServerKey;
    const existingKey = existingRaw ? new Uint8Array(existingRaw) : null;
    if (!keysEqual(existingKey, expectedKey)) {
      await subscription.unsubscribe().catch(() => {});
      subscription = null;
    }
  }

  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: expectedKey,
    });
  }

  const json = subscription.toJSON();
  await api.post('/api/notifications/push/subscribe', {
    endpoint: json.endpoint,
    keys: {
      p256dh: json.keys?.p256dh || '',
      auth: json.keys?.auth || '',
    },
  });

  return { status: 'subscribed', subscription };
}

export async function unsubscribeFromWebPush(api) {
  if (!isWebPushSupported()) return;
  const registration = await navigator.serviceWorker.getRegistration('/sw.js');
  if (!registration) return;

  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return;

  try {
    await api.post('/api/notifications/push/unsubscribe', {
      endpoint: subscription.endpoint,
    });
  } finally {
    await subscription.unsubscribe();
  }
}
