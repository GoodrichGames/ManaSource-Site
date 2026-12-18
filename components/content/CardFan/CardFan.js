import { useRef, useState } from 'react';
import LazyImage from '../LazyImage/LazyImage';
import RowArrow, { useScrollEnds } from '../RowArrow/RowArrow';
import styles from './CardFan.module.scss';
import useTilt from '../Tilt/useTilt';

const FAN_DEGREES = 6;
const FAN_DROP_PX = 8;

const DEFAULT_SIZES = "(max-width: 768px) 180px, 220px";

const FanCard = ({ card, offset, backImage, onSelect, hasShine, sizes }) => {
  const [isFlipped, setIsFlipped] = useState(false);
  const tilt = useTilt(10);
  const canFlip = Boolean(backImage) && !onSelect;
  const isClickable = canFlip || Boolean(onSelect);

  const activate = (event) => {
    if (onSelect) onSelect(card, event.currentTarget);
    else setIsFlipped(value => !value);
  };
  const onKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      activate(event);
    }
  };
  const clickProps = isClickable ? {
    role: "button",
    tabIndex: 0,
    "aria-label": onSelect ? `${card.alt}, view larger` : `${card.alt}, flip over`,
    ...(onSelect ? {} : { "aria-pressed": isFlipped }),
    onClick: activate,
    onKeyDown,
  } : {};

  return (
    <div
      className={styles.slot}
      style={{ "--fan-angle": `${offset * FAN_DEGREES}deg`, "--fan-drop": `${Math.abs(offset) * Math.abs(offset) * FAN_DROP_PX}px` }}>
      <div
        className={styles.card + (isFlipped ? " " + styles.flipped : "")}
        {...clickProps}
        {...tilt}>
        <div className={styles.inner}>
          <div className={styles.front}>
            <LazyImage src={card.image} alt={card.alt} sizes={sizes} className={styles.art} />
            {hasShine && <div className={styles.shine} aria-hidden="true" />}
          </div>
          {canFlip && (
            <div className={styles.back} aria-hidden="true">
              <LazyImage src={backImage} alt="" sizes={sizes} className={styles.art} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// layout "fan" spreads the cards in an arc. layout "row" lines them up straight inside the parent's own
// scrolling row (see .row in CardFan.module.scss for the sizes the parent provides).
const CardFan = ({ cards, shape = "action", layout = "fan", backImage, onSelect, hasShine = true, hasArrows = false, sizes = DEFAULT_SIZES }) => {
  const fanRef = useRef(null);
  const { atStart, atEnd } = useScrollEnds(fanRef, hasArrows);

  const step = (direction) => {
    const fan = fanRef.current;
    const slots = [...fan.children];
    const centreOf = slot => slot.offsetLeft + slot.offsetWidth / 2 - fan.offsetLeft;
    const middle = fan.scrollLeft + fan.clientWidth / 2;
    const current = slots.reduce((best, slot, i) =>
      Math.abs(centreOf(slot) - middle) < Math.abs(centreOf(slots[best]) - middle) ? i : best, 0);
    const target = slots[Math.min(Math.max(current + direction, 0), slots.length - 1)];
    fan.scrollTo({ left: centreOf(target) - fan.clientWidth / 2, behavior: 'smooth' });
  };

  const fan = (
    <div
      ref={fanRef}
      className={styles.fan + " " + styles[shape] + (layout === "row" ? " " + styles.row : "") + (hasArrows ? " " + styles.withArrows : "")}
      style={{ "--fan-count": cards.length, "--fan-outer-angle": `${(cards.length - 1) / 2 * FAN_DEGREES}deg` }}>
      {cards.map((card, i) => (
        <FanCard key={card.alt} card={card} offset={i - (cards.length - 1) / 2} backImage={backImage} onSelect={onSelect} hasShine={hasShine} sizes={sizes} />
      ))}
    </div>
  );

  if (!hasArrows) return fan;
  return (
    <div className={styles.fanWrap}>
      <RowArrow direction={-1} disabled={atStart} onClick={() => step(-1)} className={styles.rowArrow + " " + styles.rowArrowLeft} />
      {fan}
      <RowArrow direction={1} disabled={atEnd} onClick={() => step(1)} className={styles.rowArrow + " " + styles.rowArrowRight} />
    </div>
  );
};

export default CardFan;
