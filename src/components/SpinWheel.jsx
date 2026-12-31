import React, { useEffect, useImperativeHandle, useRef, useState } from "react";
import confetti from "canvas-confetti";

// `result` must match the result text the server sends back: the wheel lands wherever the server says
export const SEGMENTS = [
  { result: "Better Luck Next Time!", lines: ["Better luck", "next time"], tone: "burgundy" },
  { result: "₹500 OFF", lines: ["₹500", "off"], tone: "gold", big: true },
  { result: "Free Adjustable Ring", lines: ["Free", "ring"], tone: "cream" },
  { result: "₹100 OFF", lines: ["₹100", "off"], tone: "pink", big: true },
  { result: "Mystery Gift", lines: ["Mystery", "gift"], tone: "burgundy" },
  { result: "Free Delivery", lines: ["Free", "delivery"], tone: "gold" },
  { result: "20% OFF Jewellery", lines: ["20% off", "jewellery"], tone: "cream" },
  { result: "10% OFF Nail Sets", lines: ["10% off", "nail sets"], tone: "pink" }
];

const SEGMENT_DEG = 360 / SEGMENTS.length;
const BULBS = SEGMENTS.length * 2;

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
const SLICE_PATH =
  `M0 0 L${polar(144, -SEGMENT_DEG / 2).join(" ")} ` +
  `A144 144 0 0 1 ${polar(144, SEGMENT_DEG / 2).join(" ")} Z`;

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

/**
 * The prize wheel. Drive it through the ref:
 *   start()               begins spinning straight away and keeps going
 *   land(index, { win })  slows to a stop on that segment; resolves when the moment is over
 *   abort()               coasts to a stop without a result
 */
export const SpinWheel = ({ ref, restIndex }) => {
  const wheelRef = useRef(null);
  const discRef = useRef(null);
  const blurRef = useRef(null);
  const pointerRef = useRef(null);
  const canvasRef = useRef(null);
  const motionRef = useRef({ angle: -restIndex * SEGMENT_DEG, phase: "idle" });
  const cleanupRef = useRef(null);
  const [initialAngle] = useState(-restIndex * SEGMENT_DEG);
  const [landedIndex, setLandedIndex] = useState(null);
  const [mood, setMood] = useState("idle"); // 'idle' | 'spinning' | 'win' | 'loss'

  useEffect(
    () => () => {
      cancelAnimationFrame(motionRef.current.frame);
      cleanupRef.current?.();
    },
    []
  );

  // Written straight to the DOM: re-rendering React 60 times a second would drop frames on phones
  const paint = (motion, dt) => {
    const speed = Math.abs(motion.speed);
    discRef.current.style.transform = `rotate(${motion.angle}deg)`;
    blurRef.current.style.transform = `rotate(${motion.angle}deg)`;
    blurRef.current.style.opacity = Math.min(0.88, Math.max(0, (speed - 260) / 560)).toFixed(3);

    const sincePeg = mod(motion.angle + SEGMENT_DEG / 2 + PEG_CONTACT_DEG / 2, SEGMENT_DEG);
    const push = sincePeg < PEG_CONTACT_DEG ? (sincePeg / PEG_CONTACT_DEG) * PEG_PUSH_DEG : 0;
    motion.bend = Math.max(push, motion.bend * Math.exp(-dt * 16));
    pointerRef.current.style.transform = `translateX(-50%) rotate(${-motion.bend}deg)`;

    const pegsPassed = Math.floor((motion.angle + SEGMENT_DEG / 2) / SEGMENT_DEG);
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
      const offCentre = (Math.random() - 0.5) * SEGMENT_DEG * 0.5;
      await stopAt(-index * SEGMENT_DEG + offCentre, SLOWDOWN_TIME);
      setLandedIndex(index);
      setMood(win ? "win" : "loss");
      if (win) navigator.vibrate?.([40, 60, 40]);
      if (win && !prefersReducedMotion()) {
        cleanupRef.current = celebrate(canvasRef.current, wheelRef.current);
      }
      await wait(win ? 1100 : 700);
    },
    async abort() {
      await stopAt(0, 0.6);
      setMood("idle");
    }
  }));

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
          {SEGMENTS.map((segment, i) => (
            <g
              key={segment.result}
              className={`spin-slice spin-slice--${segment.tone}${
                landedIndex !== null && landedIndex !== i ? " is-dimmed" : ""
              }`}
              transform={`rotate(${i * SEGMENT_DEG})`}
            >
              <path d={SLICE_PATH} />
              <text y="-104" className={segment.big ? "is-big" : undefined}>
                {segment.lines[0]}
              </text>
              <text y="-88">{segment.lines[1]}</text>
            </g>
          ))}
          {landedIndex !== null && (
            <path
              className="spin-wheel__glow"
              d={SLICE_PATH}
              transform={`rotate(${landedIndex * SEGMENT_DEG})`}
            />
          )}
          {SEGMENTS.map((segment, i) => {
            const [cx, cy] = polar(141, (i + 0.5) * SEGMENT_DEG);
            return <circle key={segment.result} className="spin-wheel__peg" cx={cx} cy={cy} r="3.6" />;
          })}
        </svg>

        <div ref={blurRef} className="spin-wheel__blur" />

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
