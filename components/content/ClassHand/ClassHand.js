import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import ExportedImage from "next-image-export-optimizer";
import styles from './ClassHand.module.scss';
import CardFan from '../CardFan/CardFan';
import RowArrow, { useScrollEnds } from '../RowArrow/RowArrow';
import knightClassPic from '../../../public/images/cards/class-knight.webp';
import wardenClassPic from '../../../public/images/cards/class-warden.webp';
import illusionistClassPic from '../../../public/images/cards/class-illusionist.webp';
import reagentClassPic from '../../../public/images/cards/class-reagent.webp';
import doctorClassPic from '../../../public/images/cards/class-doctor.webp';
import solarshaperClassPic from '../../../public/images/cards/class-solarshaper.webp';
import bladestormPic from '../../../public/images/cards/action-bladestorm.webp';
import parryPic from '../../../public/images/cards/action-parry.webp';
import destructiveSmashPic from '../../../public/images/cards/action-destructive-smash.webp';
import leafstormPic from '../../../public/images/cards/action-leafstorm.webp';
import hummingbearPic from '../../../public/images/cards/action-hummingbear.webp';
import explosiveFirelotusPic from '../../../public/images/cards/action-explosive-firelotus.webp';
import bodyDoublePic from '../../../public/images/cards/action-body-double.webp';
import deadlyInterjectionPic from '../../../public/images/cards/action-deadly-interjection.webp';
import wearDownPic from '../../../public/images/cards/action-wear-down.webp';
import chainLightningPic from '../../../public/images/cards/action-chain-lightning.webp';
import meteorPic from '../../../public/images/cards/action-meteor.webp';
import earthquakePic from '../../../public/images/cards/action-earthquake.webp';
import contagionPic from '../../../public/images/cards/action-contagion.webp';
import manaJackalopePic from '../../../public/images/cards/action-mana-jackalope.webp';
import anesthesiaPic from '../../../public/images/cards/action-anesthesia.webp';
import wallOfLightPic from '../../../public/images/cards/action-wall-of-light.webp';
import stellarStrikesPic from '../../../public/images/cards/action-stellar-strikes.webp';
import holyFirePic from '../../../public/images/cards/action-holy-fire.webp';
import cardBackPic from '../../../public/images/cards/card-back.webp';

const CLASSES = [
  {
    name: 'Knight', image: knightClassPic, alt: 'Knight class card',
    actions: [
      { image: bladestormPic, alt: 'Bladestorm action card' },
      { image: parryPic, alt: 'Parry action card' },
      { image: destructiveSmashPic, alt: 'Destructive Smash action card' },
    ],
  },
  {
    name: 'Warden', image: wardenClassPic, alt: 'Warden class card',
    actions: [
      { image: leafstormPic, alt: 'Leafstorm action card' },
      { image: hummingbearPic, alt: 'Hummingbear action card' },
      { image: explosiveFirelotusPic, alt: 'Explosive Firelotus action card' },
    ],
  },
  {
    name: 'Illusionist', image: illusionistClassPic, alt: 'Illusionist class card',
    actions: [
      { image: bodyDoublePic, alt: 'Body Double action card' },
      { image: deadlyInterjectionPic, alt: 'Deadly Interjection action card' },
      { image: wearDownPic, alt: 'Wear Down action card' },
    ],
  },
  {
    name: 'Reagent', image: reagentClassPic, alt: 'Reagent class card',
    actions: [
      { image: chainLightningPic, alt: 'Chain Lightning action card' },
      { image: meteorPic, alt: 'Meteor action card' },
      { image: earthquakePic, alt: 'Earthquake action card' },
    ],
  },
  {
    name: 'Doctor', image: doctorClassPic, alt: 'Doctor class card',
    actions: [
      { image: contagionPic, alt: 'Contagion action card' },
      { image: manaJackalopePic, alt: 'Mana Jackalope action card' },
      { image: anesthesiaPic, alt: 'Anesthesia action card' },
    ],
  },
  {
    name: 'Solarshaper', image: solarshaperClassPic, alt: 'Solarshaper class card',
    actions: [
      { image: wallOfLightPic, alt: 'Wall of Light action card' },
      { image: stellarStrikesPic, alt: 'Stellar Strikes action card' },
      { image: holyFirePic, alt: 'Holy Fire action card' },
    ],
  },
];

// Touch screens at least 600px both ways (tablets) show the close-up as a row of cards, two to a screen,
// that the visitor swipes through. 600px matches $breakpoint-tablet-min in breakpoints.scss.
const SWIPE_QUERY = '(pointer: coarse) and (min-width: 600px) and (min-height: 600px)';
const CLASS_CARD_SIZES = `${SWIPE_QUERY} 50vw, (orientation: portrait) min(92vw, 560px), min(52vh, 626px)`;
const ACTION_CARD_SIZES = `${SWIPE_QUERY} 50vw, (max-width: 768px) 180px, 220px`;

const useMediaQuery = (query) => {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  }, [query]);
  return matches;
};

const ClassCloseUp = ({ chosen, onClose }) => {
  const isSwipe = useMediaQuery(SWIPE_QUERY);
  const closeRef = useRef(null);
  const stageRef = useRef(null);
  const examplesRef = useRef(null);
  const { atStart, atEnd } = useScrollEnds(stageRef, isSwipe);

  // Each card takes half the screen, so half a screen along lands on the next card's snap point.
  const step = (direction) => {
    const stage = stageRef.current;
    stage.scrollBy({ left: direction * stage.clientWidth / 2, behavior: 'smooth' });
  };

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      stageRef.current.style.setProperty('--examples-height', `${entry.borderBoxSize[0].blockSize}px`);
    });
    observer.observe(examplesRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event) => { if (event.key === 'Escape') onClose(); };
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    root.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      root.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <motion.div
      className={styles.backdrop}
      role="dialog"
      aria-modal="true"
      aria-label={`${chosen.name} class`}
      onClick={event => { if (event.target === event.currentTarget || event.target === stageRef.current) onClose(); }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}>
      <button ref={closeRef} type="button" className={styles.close} onClick={onClose} aria-label="Close">×</button>
      <div ref={stageRef} className={styles.stage + (isSwipe ? " " + styles.swipe : "") + (isSwipe && atStart ? " " + styles.atStart : "")}>
        <motion.div
          className={styles.bigCard}
          initial={{ opacity: 0, scale: 0.6, y: 60 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.8, y: 30 }}
          transition={{ type: "spring", stiffness: 260, damping: 26 }}>
          <ExportedImage src={chosen.image} alt={chosen.alt} fill sizes={CLASS_CARD_SIZES} className={styles.art} />
        </motion.div>
        <motion.div
          ref={examplesRef}
          className={styles.examples}
          initial={{ opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0 }}
          transition={{ delay: 0.15, duration: 0.35 }}>
          <CardFan cards={chosen.actions} shape="action" layout={isSwipe ? "row" : "fan"} backImage={cardBackPic} hasShine={false} sizes={ACTION_CARD_SIZES} />
        </motion.div>
      </div>
      {isSwipe && (
        <>
          <RowArrow direction={-1} disabled={atStart} onClick={() => step(-1)} className={styles.swipeArrow + " " + styles.swipePrevious} />
          <RowArrow direction={1} disabled={atEnd} onClick={() => step(1)} className={styles.swipeArrow + " " + styles.swipeNext} />
        </>
      )}
    </motion.div>
  );
};

const ClassHand = () => {
  const [chosen, setChosen] = useState(null);
  const [hasOpened, setHasOpened] = useState(false);
  const openerRef = useRef(null);

  const open = (card, element) => {
    openerRef.current = element;
    setHasOpened(true);
    setChosen(card);
  };
  const close = useCallback(() => setChosen(null), []);

  // The close-up is drawn outside #__next, so making #__next inert keeps the keyboard and screen readers
  // in the close-up. An inert page can't take focus, so the opener is focused only once it is lifted.
  useEffect(() => {
    if (!chosen) return;
    const page = document.getElementById('__next');
    page.inert = true;
    return () => {
      page.inert = false;
      openerRef.current.focus();
    };
  }, [chosen]);

  return (
    <>
      <CardFan cards={CLASSES} shape="class" onSelect={open} hasShine={false} hasArrows={true} />
      {hasOpened && createPortal(
        <AnimatePresence>
          {chosen && <ClassCloseUp key={chosen.name} chosen={chosen} onClose={close} />}
        </AnimatePresence>,
        document.body)}
    </>
  );
};

export default ClassHand;
