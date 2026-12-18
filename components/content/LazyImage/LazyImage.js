import { useEffect, useRef, useState } from 'react';
import ExportedImage from 'next-image-export-optimizer';
import { NEAR_VIEWPORT_MARGIN } from '../../../utils/nearViewport';

const LazyImage = (props) => {
  const frameRef = useRef(null);
  const [isNear, setIsNear] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      setIsNear(true);
    }, { rootMargin: NEAR_VIEWPORT_MARGIN });
    observer.observe(frameRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <span ref={frameRef} style={{ position: 'absolute', inset: 0 }}>
      {isNear && <ExportedImage fill {...props} />}
    </span>
  );
};

export default LazyImage;
