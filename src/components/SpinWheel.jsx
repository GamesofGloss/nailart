import React, { useEffect, useImperativeHandle, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { LOSS } from "../../server/utils/wheel.js";

const TONES = ["burgundy", "gold", "cream", "pink"];
const TONE_COLORS = { burgundy: "#7d3350", gold: "#d6b477", cream: "#fffdfb", pink: "#f3b6cb" };
const BULBS = 16;
const LINE_LETTERS = 10; // about what fits across a slice

// The last slice sits next to the first, so it can't share its colour
const toneOf = (index, count) => (index === count - 1 && index % 4 === 0 ? "cream" : TONES[index % 4]);

const SHORT_TEXT = {
  [LOSS]: ["Better luck", "next time"],
  "Free Adjustable Ring": ["Free", "ring"],
  "Mystery Gift": ["Mystery", "gift"],
  "Free Delivery": ["Free", "delivery"]
};

/** A prize's name cut into short lines for its slice */
const sliceText = (name) => {
  if (SHORT_TEXT[name]) return { lines: SHORT_TEXT[name] };
  const [, amount, rest] = name.match(/^(₹[\d,]+|\d+%) OFF ?(.*)$/) || [];
  if (amount) return amount.startsWith("₹") ? { lines: [amount, "off"], isBig: true } : { lines: [`${amount} off`, rest.toLowerCase()] };
  const lines = [];
  for (const word of name.split(" ")) {
    const last = lines.at(-1);
    if (last && (last.length + word.length < LINE_LETTERS || lines.length === 3)) lines[lines.length - 1] += ` ${word}`;
    else lines.push(word);
  }
  return { lines };
};

// Speeds in degrees per second, times in seconds
const WIND_BACK_DEG = 16;
const WIND_BACK_TIME = 0.42;
const ACCELERATION = 1900;
const CRUISE_SPEED = 900;
const WAITING_SPEED = 420; // gentler pace when the server is slow to answer
const WAITING_AFTER = 3;
const MIN_CRUISE_TIME = 0.9;
const SLOWDOWN_TIME = 3.8;
const SLOWDOWN_POWER = 2.6; // higher = longer crawl at the end
const HAPTIC_BELOW_SPEED = 420;

const mod = (value, n) => ((value % n) + n) % n;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const polar = (radius, deg) => {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [(radius * Math.cos(rad)).toFixed(2), (radius * Math.sin(rad)).toFixed(2)];
};
const slicePath = (deg) => `M0 0 L${polar(144, -deg / 2).join(" ")} A144 144 0 0 1 ${polar(144, deg / 2).join(" ")} Z`;

// A peg touches the pointer for this many degrees of turn, bending it this far before it springs back
const PEG_CONTACT_DEG = 8;
const PEG_PUSH_DEG = 26;

function celebrate(canvas, wheel) {
  const area = canvas.getBoundingClientRect();
  const box = wheel.getBoundingClientRect();
  const centre = {
    x: (box.left + box.width / 2 - area.left) / area.width,
    y: (box.top + box.height / 2 - area.top) / area.height
  };
  const fire = confetti.create(canvas, { resize: true });
  const colors = ["#D6B477", "#F3B6CB", "#64263C", "#F5E8D8", "#832C4A"];

  fire({ particleCount: 70, spread: 360, startVelocity: 26, gravity: 0.8, ticks: 130, scalar: 0.9, origin: centre, colors });
  const sides = setTimeout(() => {
    fire({ particleCount: 35, angle: 60, spread: 55, startVelocity: 42, origin: { x: 0, y: 0.75 }, colors });
    fire({ particleCount: 35, angle: 120, spread: 55, startVelocity: 42, origin: { x: 1, y: 0.75 }, colors });
  }, 260);

  return () => {
    clearTimeout(sides);
    fire.reset();
  };
}

const SliceText = ({ name }) => {
  const { lines, isBig } = sliceText(name);
  const longest = Math.max(...lines.map((line) => line.length));
  const size = Math.min(14, 158 / longest); // long words shrink to fit
  const top = lines.length > 2 ? -112 : lines.length > 1 ? -104 : -98;
  return lines.map((line, i) => (
    <text key={i} y={top + i * (lines.length > 2 ? 15 : 16)} style={isBig && !i ? { fontSize: Math.min(22, 110 / line.length) } : { fontSize: size }} className={isBig && !i ? "is-big" : undefined}>
      {line}
    </text>
  ));
};

/**
 * The prize wheel. `slices` are the names on it, clockwise, and `restIndex` is the one it waits on.
 * Drive it through the ref:
 *   start()               begins spinning straight away and keeps going
 *   land(index, { win })  slows to a stop on that segment; resolves when the moment is over
 *   abort()               coasts to a stop without a result
 */
export const SpinWheel = ({ ref, slices, restIndex = 0 }) => {
  const sliceDeg = 360 / slices.length;
  const wheelRef = useRef(null);
  const discRef = useRef(null);
  const blurRef = useRef(null);
  const pointerRef = useRef(null);
  const canvasRef = useRef(null);
  const motionRef = useRef({ angle: -restIndex * sliceDeg, phase: "idle" });
  const cleanupRef = useRef(null);
  const [initialAngle] = useState(-restIndex * sliceDeg);
  const [landedIndex, setLandedIndex] = useState(null);
  const [mood, setMood] = useState("idle"); // 'idle' | 'spinning' | 'win' | 'loss'

  useEffect(
    () => () => {
      cancelAnimationFrame(motionRef.current.frame);
      cleanupRef.current?.();
    },
    []
  );

  // The admin can change the prizes while the wheel is waiting
  useEffect(() => {
    if (mood !== "idle") return;
    motionRef.current.angle = -restIndex * sliceDeg;
    discRef.current.style.transform = `rotate(${motionRef.current.angle}deg)`;
  }, [restIndex, sliceDeg, mood]);

  // Written straight to the DOM: re-rendering React 60 times a second would drop frames on phones
  const paint = (motion, dt) => {
    const speed = Math.abs(motion.speed);
    discRef.current.style.transform = `rotate(${motion.angle}deg)`;
    blurRef.current.style.transform = `rotate(${motion.angle}deg)`;
    blurRef.current.style.opacity = Math.min(0.88, Math.max(0, (speed - 260) / 560)).toFixed(3);

    const sincePeg = mod(motion.angle + sliceDeg / 2 + PEG_CONTACT_DEG / 2, sliceDeg);
    const push = sincePeg < PEG_CONTACT_DEG ? (sincePeg / PEG_CONTACT_DEG) * PEG_PUSH_DEG : 0;
    motion.bend = Math.max(push, motion.bend * Math.exp(-dt * 16));
    pointerRef.current.style.transform = `translateX(-50%) rotate(${-motion.bend}deg)`;

    const pegsPassed = Math.floor((motion.angle + sliceDeg / 2) / sliceDeg);
    if (pegsPassed !== motion.pegsPassed) {
      if (motion.phase === "slowing" && speed < HAPTIC_BELOW_SPEED) navigator.vibrate?.(8);
      motion.pegsPassed = pegsPassed;
    }
  };

  const beginSlowdown = (motion) => {
    const { target, slowTime } = motion.landing;
    // Distance and time are matched to the current speed, so there is no visible change of pace
    const shortest = (motion.speed * slowTime) / SLOWDOWN_POWER;
    const from = motion.angle;
    const distance = shortest + mod(target - (from + shortest), 360);
    Object.assign(motion, {
      phase: "slowing",
      time: 0,
      from,
      distance,
      duration: (distance * SLOWDOWN_POWER) / motion.speed
    });
  };

  const step = (motion, dt) => {
    motion.time += dt;
    if (motion.phase === "winding") {
      const t = Math.min(1, motion.time / WIND_BACK_TIME);
      motion.angle = motion.from - WIND_BACK_DEG * Math.sin((t * Math.PI) / 2);
      if (t === 1) Object.assign(motion, { phase: "cruising", time: 0, speed: 0 });
    } else if (motion.phase === "cruising") {
      const goal = motion.time > WAITING_AFTER ? WAITING_SPEED : CRUISE_SPEED;
      motion.speed =
        motion.speed < goal
          ? Math.min(goal, motion.speed + ACCELERATION * dt)
          : Math.max(goal, motion.speed - 400 * dt);
      motion.angle += motion.speed * dt;
      if (motion.landing && motion.time >= MIN_CRUISE_TIME) beginSlowdown(motion);
    } else if (motion.phase === "slowing") {
      const left = 1 - Math.min(1, motion.time / motion.duration);
      motion.angle = motion.from + motion.distance * (1 - left ** SLOWDOWN_POWER);
      motion.speed = ((motion.distance * SLOWDOWN_POWER) / motion.duration) * left ** (SLOWDOWN_POWER - 1);
      if (left === 0) motion.phase = "stopped";
    }
  };

  const run = () => {
    const motion = motionRef.current;
    let last = performance.now();
    const tick = (now) => {
      // Capped, so returning from another tab resumes the spin instead of skipping it
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      step(motion, dt);
      paint(motion, dt);
      if (motion.phase === "stopped" && motion.bend < 0.1) {
        motion.phase = "idle";
        motion.landing.resolve();
        return;
      }
      motion.frame = requestAnimationFrame(tick);
    };
    motion.frame = requestAnimationFrame(tick);
  };

  const stopAt = (target, slowTime) => {
    const motion = motionRef.current;
    if (prefersReducedMotion()) {
      motion.angle = target;
      motion.speed = 0;
      motion.bend = 0;
      paint(motion, 0);
      motion.phase = "idle";
      return wait(300);
    }
    return new Promise((resolve) => {
      motion.landing = { target, slowTime, resolve };
    });
  };

  useImperativeHandle(ref, () => ({
    start() {
      setLandedIndex(null);
      setMood("spinning");
      const { angle } = motionRef.current;
      motionRef.current = { angle, from: angle, phase: "winding", time: 0, speed: 0, bend: 0 };
      if (!prefersReducedMotion()) run();
    },
    async land(index, { win }) {
      const offCentre = (Math.random() - 0.5) * sliceDeg * 0.5;
      await stopAt(-index * sliceDeg + offCentre, SLOWDOWN_TIME);
      setLandedIndex(index);
      setMood(win ? "win" : "loss");
      if (win) navigator.vibrate?.([40, 60, 40]);
      if (win && !prefersReducedMotion()) {
        cleanupRef.current = celebrate(canvasRef.current, wheelRef.current);
      }
      await wait(win ? 1100 : 700);
    },
    async abort() {
      await stopAt(-restIndex * sliceDeg, 0.6);
      setMood("idle");
    }
  }));

  const path = slicePath(sliceDeg);
  const colors = slices.map((_, i) => TONE_COLORS[toneOf(i, slices.length)]); // smeared together while it's fast

  return (
    <>
      <div ref={wheelRef} className={`spin-wheel is-${mood}`} aria-hidden="true">
        <svg className="spin-wheel__layer" viewBox="-160 -160 320 320">
          <circle className="spin-wheel__rim" r="158" />
          <circle className="spin-wheel__rim-line" r="146" />
        </svg>

        <svg
          ref={discRef}
          className="spin-wheel__layer spin-wheel__disc"
          viewBox="-160 -160 320 320"
          style={{ transform: `rotate(${initialAngle}deg)` }}
        >
          {slices.map((name, i) => (
            <g
              key={i}
              className={`spin-slice spin-slice--${toneOf(i, slices.length)}${
                landedIndex !== null && landedIndex !== i ? " is-dimmed" : ""
              }`}
              transform={`rotate(${i * sliceDeg})`}
            >
              <path d={path} />
              <SliceText name={name} />
            </g>
          ))}
          {landedIndex !== null && (
            <path
              className="spin-wheel__glow"
              d={path}
              transform={`rotate(${landedIndex * sliceDeg})`}
            />
          )}
          {slices.map((name, i) => {
            const [cx, cy] = polar(141, (i + 0.5) * sliceDeg);
            return <circle key={i} className="spin-wheel__peg" cx={cx} cy={cy} r="3.6" />;
          })}
        </svg>

        <div ref={blurRef} className="spin-wheel__blur" style={{ background: `conic-gradient(${colors.join(", ")}, ${colors[0]})` }} />

        <svg className="spin-wheel__layer" viewBox="-160 -160 320 320">
          {["even", "odd"].map((set, offset) => (
            <g key={set} className={`spin-wheel__bulbs is-${set}`}>
              {Array.from({ length: BULBS / 2 }, (_, i) => {
                const [cx, cy] = polar(152, ((i * 2 + offset) * 360) / BULBS);
                return <circle key={i} cx={cx} cy={cy} r="2.8" />;
              })}
            </g>
          ))}
          <circle className="spin-wheel__hub" r="37" />
          <text className="spin-wheel__hub-text" y="-3">Games</text>
          <text className="spin-wheel__hub-text" y="13">of Gloss</text>
        </svg>

        <svg ref={pointerRef} className="spin-wheel__pointer" viewBox="0 -6 32 46">
          <path d="M16 38 L4 14 A13 13 0 1 1 28 14 Z" />
          <circle cx="16" cy="9" r="4.5" />
        </svg>
      </div>
      <canvas ref={canvasRef} className="spin-confetti" aria-hidden="true" />
    </>
  );
};

export default SpinWheel;
