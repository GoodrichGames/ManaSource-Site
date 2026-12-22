import { useEffect, useState } from 'react';

// Shown only in browsers that offer to install the site, which hand over the prompt to open.
export default function AddToHomeScreen() {
  const [installPrompt, setInstallPrompt] = useState(null);

  useEffect(() => {
    const onInstallOffered = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    window.addEventListener('beforeinstallprompt', onInstallOffered);
    return () => window.removeEventListener('beforeinstallprompt', onInstallOffered);
  }, []);

  const install = async () => {
    installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  if (!installPrompt) return null;

  return (
    <div style={{ position: 'fixed', right: 20, bottom: 60, zIndex: 9999 }}>
      <button onClick={install}>Add Site to Home Screen</button>
    </div>
  );
}
