import { useEffect, useState } from 'react';
import { subscribeToPush } from '../../utils/push';
import InfoBox from '../content/InfoBox/InfoBox';

const APPEAR_DELAY_MS = 1200;

const topics = [
  { id: 'patchnotes', label: 'Patchnotes (balance changes)' },
  { id: 'announcements', label: 'Announcements' }
];

export default function PushSignup() {
  const [visible, setVisible] = useState(false);
  const [selected, setSelected] = useState(['patchnotes']);
  const [hasFailed, setHasFailed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), APPEAR_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  const toggle = (topicId) => {
    setSelected(previousSelected => previousSelected.includes(topicId) ? previousSelected.filter(x => x !== topicId) : [...previousSelected, topicId]);
  }

  const handleSubscribe = async () => {
    setHasFailed(false);
    try {
      if (await Notification.requestPermission() !== 'granted') return;
      await subscribeToPush(selected);
      setVisible(false);
    } catch (error) {
      console.error('Notification signup failed', error);
      setHasFailed(true);
    }
  }

  if (!visible) return null;

  return (
    <div style={{ position: 'fixed', left: 12, bottom: 12, border: '2px solid #ccc', borderRadius: 6, zIndex: 9999 }}>
      <InfoBox>
        <div style={{ fontWeight: 'bold', marginBottom: 8 }}>Be the first to read the Patch Notes!</div>
        <div style={{ marginBottom: 8, fontSize: 13 }}>Choose which updates you&apos;d like to receive:</div>
        <div style={{ marginBottom: 8 }}>
          {topics.map(topic => (
            <label key={topic.id} style={{ display: 'block', fontSize: 13 }}>
              <input type="checkbox" checked={selected.includes(topic.id)} onChange={() => toggle(topic.id)} /> {topic.label}
            </label>
          ))}
        </div>
        {hasFailed && (
          <div role="alert" style={{ marginBottom: 8, fontSize: 13 }}>Notifications could not be turned on. Please try again later.</div>
        )}
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={handleSubscribe}>Subscribe</button>
          <button onClick={() => setVisible(false)}>Dismiss</button>
        </div>
      </InfoBox>
    </div>
  )
}
