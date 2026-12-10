const SEEN_STORAGE_KEY = 'senseidesk_seen_notifications_v1';

export function isNotificationSupported() {
  return (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    window.isSecureContext
  );
}

export function getNotificationPermission() {
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestNotificationPermission() {
  if (!isNotificationSupported()) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

async function showBrowserNotification(title, body, tag, url = '/notices') {
  if (!isNotificationSupported() || Notification.permission !== 'granted') return;

  const options = {
    body,
    icon: '/pwa-192.png',
    badge: '/pwa-192.png',
    tag,
    data: { url },
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg?.showNotification) {
        await reg.showNotification(title, options);
        return;
      }
    }
    new Notification(title, options);
  } catch {
    // Ignore notification display errors if blocked by OS/browser policy.
  }
}

function getSeenSet() {
  try {
    const raw = localStorage.getItem(SEEN_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function saveSeenSet(set) {
  try {
    const trimmed = Array.from(set).slice(-100);
    localStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors.
  }
}

export async function notifyUnseenItems(notices = [], alerts = []) {
  if (!isNotificationSupported() || Notification.permission !== 'granted') return;

  const seen = getSeenSet();
  let changed = false;

  for (const alert of alerts) {
    const key = `alert:${alert.id}:${alert.title}`;
    if (!seen.has(key)) {
      seen.add(key);
      changed = true;
      await showBrowserNotification(alert.title, alert.message, key, '/portal');
    }
  }

  for (const notice of notices.slice(0, 5)) {
    const key = `notice:${notice.id}`;
    if (!seen.has(key)) {
      seen.add(key);
      changed = true;
      await showBrowserNotification(
        `[${notice.category}] ${notice.title}`,
        notice.content,
        key,
        '/notices'
      );
    }
  }

  if (changed) {
    saveSeenSet(seen);
  }
}
