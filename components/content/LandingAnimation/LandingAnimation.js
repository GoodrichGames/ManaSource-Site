import { useEffect, useRef, useState } from 'react';
import CaveScene, { loadCaveImages } from './CaveScene';

export default function LandingAnimation() {
  const canvasRef = useRef(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let isUnmounted = false;
    let scene = null;
    let visibilityObserver = null;

    const start = async () => {
      const images = await loadCaveImages(document.querySelector('img[data-cave-art]')).catch(() => null);
      if (isUnmounted || !images) return;
      scene = CaveScene.create(canvasRef.current, images);
      if (!scene) return;
      setIsReady(true);
      visibilityObserver = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) scene.resume();
        else scene.pause();
      });
      visibilityObserver.observe(canvasRef.current);
    };
    start();

    return () => {
      isUnmounted = true;
      visibilityObserver?.disconnect();
      scene?.destroy();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: "absolute",
        left: 0,
        display: "block",
        width: "100%",
        height: "100vh",
        zIndex: 1,
        visibility: isReady ? 'visible' : 'hidden',
        opacity: isReady ? 1 : 0,
        transition: 'opacity 0.6s ease-in',
      }}
    />
  );
}
