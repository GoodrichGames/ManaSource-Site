// Set both of these at build time to switch notifications on: NEXT_PUBLIC_SUBSCRIBE_URL is where
// subscriptions are stored, and NEXT_PUBLIC_VAPID_PUBLIC_KEY is the delivery service's public key, which
// Chrome refuses to subscribe without. While either is unset, the patch notes page does not offer
// notifications and the privacy policy does not describe them.
const SUBSCRIBE_URL = process.env.NEXT_PUBLIC_SUBSCRIBE_URL;
const SERVER_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

export const isPushConfigured = Boolean(SUBSCRIBE_URL && SERVER_KEY);

/** Subscribes this browser and stores the subscription. Throws unless both succeed. */
export async function subscribeToPush(topics) {
  await navigator.serviceWorker.register('/sw.js');
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: SERVER_KEY,
  });

  const response = await fetch(SUBSCRIBE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subscription, topics }),
  });
  if (!response.ok) throw new Error(`Storing the subscription failed with status ${response.status}`);
}
