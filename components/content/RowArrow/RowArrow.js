import { useCallback, useEffect, useState } from 'react';
import ExportedImage from "next-image-export-optimizer";
import styles from './RowArrow.module.scss';
import baseStyles from '../../Templates/BaseTemplate.module.scss';
import arrowPic from '../../../public/icons/Arrow.webp';

// A previous or next button for a sideways-scrolling row of cards. The parent places it (className) and
// decides what a step is (onClick); the button fades out when disabled, at that end of the row.
const RowArrow = ({ direction, disabled, onClick, className = "" }) => (
  <button
    type="button"
    className={`${styles.arrow} ${direction < 0 ? styles.previous : styles.next} ${className}`}
    aria-label={direction < 0 ? "Previous card" : "Next card"}
    disabled={disabled}
    onClick={onClick}>
    <ExportedImage src={arrowPic} alt="" width="1" height="1" unoptimized={true} sizes="20px" className={baseStyles.glow} />
  </button>
);

// Whether a sideways-scrolling element is at its first or last position, kept current while isActive.
export const useScrollEnds = (scrollerRef, isActive) => {
  const [ends, setEnds] = useState({ atStart: true, atEnd: false });

  const update = useCallback(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    setEnds({
      atStart: scroller.scrollLeft <= 1,
      atEnd: scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 1,
    });
  }, [scrollerRef]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!isActive || !scroller) return;
    update();
    scroller.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      scroller.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [isActive, scrollerRef, update]);

  return ends;
};

export default RowArrow;
