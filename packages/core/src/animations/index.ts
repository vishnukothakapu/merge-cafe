import type { AnimationIntensity } from '../types.js';

/**
 * Generates pure CSS @keyframes embedded directly inside the SVG <style> block.
 * Zero JavaScript, fully compatible with GitHub README image sanitization,
 * and respects prefers-reduced-motion as well as explicit static output mode.
 */
export function buildAnimationStyles(
  intensity: AnimationIntensity,
  reducedMotion: boolean
): string {
  const staticCss = `
    .owner-f { opacity: 0; }
    .owner-f1 { opacity: 1; }
    .pet-frame { opacity: 0; }
    .pet-f1 { opacity: 1; }
    .pet-pair { opacity: 0; }
    .pet-p1 { opacity: 1; }
    .visitor-seated { opacity: 1; }
    .visitor-walk { opacity: 0; }
    .visitor-bubble { opacity: 0.96; }
    .steam-wisp { opacity: 0.55; }
    .cursor-blink { opacity: 1; }
    .rain-drop, .rain-drop-slow { opacity: 0.52; }
    .splash { opacity: 0.35; }
    .shooting-star { opacity: 0; }
    .car-light-a, .car-light-b { opacity: 0; }
    .confetti { opacity: 0.9; }
    .plant-sway { transform-box: fill-box; transform-origin: 50% 0%; }
  `;

  if (intensity === 'static' || reducedMotion) {
    return staticCss;
  }

  const speed = intensity === 'subtle' ? 1.45 : 1;
  const s = (sec: number) => `${(sec * speed).toFixed(2)}s`;

  return `
    ${staticCss}

    /* Rain (multi-depth asynchronous fall) */
    .rain-drop { animation: mc-rain ${s(0.85)} linear infinite; }
    .rain-drop-slow { animation: mc-rain-slow ${s(1.35)} linear infinite; }
    @keyframes mc-rain {
      0% { transform: translate(2px, -8px); opacity: 0; }
      15% { opacity: 0.72; }
      85% { opacity: 0.68; }
      100% { transform: translate(-4px, 16px); opacity: 0; }
    }
    @keyframes mc-rain-slow {
      0% { transform: translate(1px, -6px); opacity: 0; }
      20% { opacity: 0.48; }
      80% { opacity: 0.45; }
      100% { transform: translate(-2px, 12px); opacity: 0; }
    }

    /* Rain splashes */
    .splash { animation: mc-splash ${s(1.2)} steps(2, end) infinite; }
    @keyframes mc-splash {
      0%, 60%, 100% { opacity: 0; transform: translateY(0); }
      72% { opacity: 0.75; transform: translateY(-1px); }
      84% { opacity: 0.35; transform: translateY(0); }
    }

    /* Sakura petals gentle drift */
    .petal-drift { animation: mc-petal ${s(7.5)} ease-in-out infinite; }
    @keyframes mc-petal {
      0% { transform: translate(0, -4px); opacity: 0; }
      12% { opacity: 0.92; }
      50% { transform: translate(-10px, 12px); opacity: 0.85; }
      88% { opacity: 0.8; }
      100% { transform: translate(-20px, 28px); opacity: 0; }
    }

    /* Forest fireflies */
    .firefly { animation: mc-firefly ${s(4.6)} ease-in-out infinite; }
    @keyframes mc-firefly {
      0%, 100% { opacity: 0.15; transform: translate(0, 0); }
      35% { opacity: 0.95; transform: translate(2px, -3px); }
      70% { opacity: 0.55; transform: translate(-2px, -1px); }
    }

    /* Rare shooting star */
    .shooting-star { animation: mc-star ${s(16)} linear infinite; }
    @keyframes mc-star {
      0%, 88% { opacity: 0; transform: translate(0, 0); }
      90% { opacity: 0.95; transform: translate(0, 0); }
      96% { opacity: 0; transform: translate(38px, 10px); }
      100% { opacity: 0; transform: translate(38px, 10px); }
    }

    /* Coffee and espresso steam wisps */
    .steam-wisp { animation: mc-steam ${s(2.8)} ease-in-out infinite; }
    .steam-b { animation-delay: -1.1s; animation-duration: ${s(3.2)}; }
    .steam-c { animation-delay: -2.0s; animation-duration: ${s(2.5)}; }
    @keyframes mc-steam {
      0% { opacity: 0; transform: translate(0, 1px); }
      25% { opacity: 0.62; transform: translate(0, -1px); }
      55% { opacity: 0.45; transform: translate(1px, -3px); }
      85% { opacity: 0.18; transform: translate(0, -5px); }
      100% { opacity: 0; transform: translate(1px, -6px); }
    }

    /* Laptop cursor and gentle screen flicker */
    .cursor-blink { animation: mc-blink-cur ${s(1.1)} steps(1, end) infinite; }
    @keyframes mc-blink-cur {
      0%, 49% { opacity: 1; }
      50%, 100% { opacity: 0; }
    }
    .screen-glow { animation: mc-screen ${s(5.4)} ease-in-out infinite; }
    @keyframes mc-screen {
      0%, 100% { opacity: 0.22; }
      50% { opacity: 0.34; }
    }

    /* Warm pendant lamp breathing glow */
    .lamp-glow { animation: mc-lamp ${s(4.8)} ease-in-out infinite; }
    .lamp-glow-alt { animation: mc-lamp ${s(6.2)} ease-in-out infinite; animation-delay: -2.4s; }
    @keyframes mc-lamp {
      0%, 100% { opacity: 0.72; }
      50% { opacity: 1; }
    }

    /* String lights gentle twinkle */
    .fairy-a { animation: mc-fairy ${s(3.8)} ease-in-out infinite; }
    .fairy-b { animation: mc-fairy ${s(4.9)} ease-in-out infinite; animation-delay: -1.7s; }
    @keyframes mc-fairy {
      0%, 100% { opacity: 0.8; }
      50% { opacity: 1; }
    }

    /* Distant city window lights changing slowly */
    .city-win-a { animation: mc-win ${s(11)} steps(1, end) infinite; }
    .city-win-b { animation: mc-win ${s(15)} steps(1, end) infinite; animation-delay: -6.2s; }
    @keyframes mc-win {
      0%, 62%, 100% { opacity: 1; }
      63%, 82% { opacity: 0.15; }
    }

    /* Distant aviation beacon blink */
    .beacon { animation: mc-beacon ${s(2.4)} steps(1, end) infinite; }
    @keyframes mc-beacon {
      0%, 65% { opacity: 0.15; }
      66%, 100% { opacity: 1; }
    }

    /* Passing distant vehicle lights on wet street */
    .car-light-a { animation: mc-car-r ${s(18)} linear infinite; animation-delay: -4s; }
    .car-light-b { animation: mc-car-l ${s(24)} linear infinite; animation-delay: -11s; }
    @keyframes mc-car-r {
      0%, 72% { opacity: 0; transform: translateX(-40px); }
      76% { opacity: 0.72; }
      94% { opacity: 0.72; }
      99%, 100% { opacity: 0; transform: translateX(350px); }
    }
    @keyframes mc-car-l {
      0%, 76% { opacity: 0; transform: translateX(350px); }
      80% { opacity: 0.58; }
      95% { opacity: 0.58; }
      99%, 100% { opacity: 0; transform: translateX(-50px); }
    }

    /* Hanging plant subtle sway */
    .plant-sway {
      transform-box: fill-box;
      transform-origin: 50% 0%;
      animation: mc-sway ${s(6.5)} ease-in-out infinite;
    }
    .plant-sway-b { animation-delay: -2.8s; animation-duration: ${s(7.8)}; }
    @keyframes mc-sway {
      0%, 100% { transform: rotate(0deg); }
      50% { transform: rotate(1.6deg); }
    }

    /* Clock hands */
    .clock-min {
      transform-box: fill-box;
      transform-origin: 50% 100%;
      animation: mc-clock ${s(60)} linear infinite;
    }
    @keyframes mc-clock {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }

    /* Owner Bean 4-frame sprite sequence (true frame-by-frame!) */
    .owner-f { animation: mc-f1 ${s(4.8)} steps(1, end) infinite; }
    .owner-f1 { animation-name: mc-f1; }
    .owner-f2 { animation-name: mc-f2; }
    .owner-f3 { animation-name: mc-f3; }
    .owner-f4 { animation-name: mc-f4; }
    @keyframes mc-f1 {
      0%, 28% { opacity: 1; }
      29%, 100% { opacity: 0; }
    }
    @keyframes mc-f2 {
      0%, 28% { opacity: 0; }
      29%, 56% { opacity: 1; }
      57%, 100% { opacity: 0; }
    }
    @keyframes mc-f3 {
      0%, 56% { opacity: 0; }
      57%, 78% { opacity: 1; }
      79%, 100% { opacity: 0; }
    }
    @keyframes mc-f4 {
      0%, 78% { opacity: 0; }
      79%, 100% { opacity: 1; }
    }

    /* Companion Cat 4-frame sequence (breathing, tail curl, ear twitch, peek!) */
    .pet-frame { animation: mc-cat1 ${s(7.2)} steps(1, end) infinite; }
    .pet-f1 { animation-name: mc-cat1; }
    .pet-f2 { animation-name: mc-cat2; }
    .pet-f3 { animation-name: mc-cat3; }
    .pet-f4 { animation-name: mc-cat4; }
    @keyframes mc-cat1 {
      0%, 34% { opacity: 1; }
      35%, 100% { opacity: 0; }
    }
    @keyframes mc-cat2 {
      0%, 34% { opacity: 0; }
      35%, 64% { opacity: 1; }
      65%, 100% { opacity: 0; }
    }
    @keyframes mc-cat3 {
      0%, 64% { opacity: 0; }
      65%, 84% { opacity: 1; }
      85%, 100% { opacity: 0; }
    }
    @keyframes mc-cat4 {
      0%, 84% { opacity: 0; }
      85%, 100% { opacity: 1; }
    }

    /* Companion Dog / Rabbit 2-frame breathing */
    .pet-pair { animation: mc-pair1 ${s(3.4)} steps(1, end) infinite; }
    .pet-p1 { animation-name: mc-pair1; }
    .pet-p2 { animation-name: mc-pair2; }
    @keyframes mc-pair1 {
      0%, 55% { opacity: 1; }
      56%, 100% { opacity: 0; }
    }
    @keyframes mc-pair2 {
      0%, 55% { opacity: 0; }
      56%, 100% { opacity: 1; }
    }

    /* Entrance bell sway and door glint */
    .bell-sway {
      transform-box: fill-box;
      transform-origin: 50% 0%;
      animation: mc-bell ${s(14)} ease-in-out infinite;
    }
    @keyframes mc-bell {
      0%, 82%, 100% { transform: rotate(0deg); }
      85% { transform: rotate(16deg); }
      89% { transform: rotate(-12deg); }
      93% { transform: rotate(7deg); }
      96% { transform: rotate(-3deg); }
    }

    /* Visitor speech bubbles cycle strictly one at a time (zero overlap!) */
    .visitor-bubble { opacity: 0; animation-duration: ${s(12)}; animation-timing-function: ease-in-out; animation-iteration-count: infinite; }
    .visitor-bubble-1 { animation-name: mc-bubble-1; }
    .visitor-bubble-2 { animation-name: mc-bubble-2; }
    .visitor-bubble-3 { animation-name: mc-bubble-3; }
    @keyframes mc-bubble-1 {
      0%, 2% { opacity: 0; transform: translateY(2px); }
      5%, 26% { opacity: 0.98; transform: translateY(0); }
      30%, 100% { opacity: 0; transform: translateY(-1px); }
    }
    @keyframes mc-bubble-2 {
      0%, 34% { opacity: 0; transform: translateY(2px); }
      38%, 59% { opacity: 0.98; transform: translateY(0); }
      63%, 100% { opacity: 0; transform: translateY(-1px); }
    }
    @keyframes mc-bubble-3 {
      0%, 67% { opacity: 0; transform: translateY(2px); }
      71%, 92% { opacity: 0.98; transform: translateY(0); }
      96%, 100% { opacity: 0; transform: translateY(-1px); }
    }

    /* Subtle visitor breathing */
    .visitor-breathe { animation: mc-vbreath ${s(3.6)} ease-in-out infinite; }
    .visitor-breathe-2 { animation-delay: -1.3s; }
    .visitor-breathe-3 { animation-delay: -2.4s; }
    @keyframes mc-vbreath {
      0%, 100% { transform: translateY(0); }
      50% { transform: translateY(-0.5px); }
    }

    /* Celebration sparkles / confetti */
    .confetti { animation: mc-confetti ${s(3.2)} ease-in-out infinite; }
    @keyframes mc-confetti {
      0% { opacity: 0; transform: translateY(-4px); }
      20% { opacity: 1; }
      85% { opacity: 0.85; }
      100% { opacity: 0; transform: translateY(10px); }
    }

    /* Reduced motion media query respected inside SVG */
    @media (prefers-reduced-motion: reduce) {
      * { animation: none !important; transition: none !important; }
      .owner-f, .pet-frame, .pet-pair { opacity: 0; }
      .owner-f1, .pet-f1, .pet-p1 { opacity: 1; }
      .shooting-star, .car-light-a, .car-light-b { opacity: 0; }
      .visitor-bubble { opacity: 0; }
      .visitor-bubble-1 { opacity: 0.95; }
    }
  `;
}
