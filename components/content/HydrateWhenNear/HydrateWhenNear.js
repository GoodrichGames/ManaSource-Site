import { startTransition, useEffect, useRef, useState } from 'react';
import { NEAR_VIEWPORT_MARGIN } from '../../../utils/nearViewport';

// On a fresh page load, keeps the section's pre-built HTML on screen and skips React's start-up work
// for it. Once the section comes within NEAR_VIEWPORT_MARGIN of the screen, React builds it for real
// (in small slices, so scrolling stays smooth) and it starts responding to input. Pages reached by an
// in-site link render the section straight away, since there is no pre-built HTML to keep.

let hasPageStarted = false;

export default function HydrateWhenNear({ children }) {
  const frameRef = useRef(null);
  const [isLive, setIsLive] = useState(() => typeof window === 'undefined' || hasPageStarted);

  useEffect(() => {
    hasPageStarted = true;
    if (isLive) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      startTransition(() => setIsLive(true));
    }, { rootMargin: NEAR_VIEWPORT_MARGIN });
    observer.observe(frameRef.current);
    return () => observer.disconnect();
  }, [isLive]);

  if (isLive) return <div key="live" ref={frameRef} data-deferred>{children}</div>;
  // React leaves an element's contents alone when it starts up on HTML set this way, so the
  // pre-built section stays exactly as the browser painted it.
  return <div key="prebuilt" ref={frameRef} data-deferred suppressHydrationWarning dangerouslySetInnerHTML={{ __html: '' }} />;
}
