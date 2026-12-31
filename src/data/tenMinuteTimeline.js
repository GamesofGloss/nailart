// The "Salon nails in 10 minutes" film. Times are milliseconds into the loop,
// places are hundredths of the picture's width, measured from the hand photo's top left corner.
export const LOOP = 16000;
export const STEP_STARTS = [0, 5000, 9900];
export const MINUTES = [[0, 0], [5000, 3], [9900, 6], [12900, 10]];

const OUT = "cubic-bezier(0.2, 0.8, 0.2, 1)";
const DROP = "cubic-bezier(0.6, 0, 0.9, 0.5)";
const POP = "cubic-bezier(0.3, 1.6, 0.5, 1)";

// Where each finger's cuticle and nail middle are
const FINGERS = [
  { cuticle: [24.5, 40.5], middle: [21, 48], home: 14, first: 62 },
  { cuticle: [31.5, 62], middle: [28, 69.5], home: 38, first: 14 },
  { cuticle: [47, 72.5], middle: [43.5, 80], home: 62, first: 86 },
  { cuticle: [71, 73], middle: [68, 78.5], home: 86, first: 38 }
];
const TRAY = 106; // the line the loose nails float on

/** Every moving part and its key moments, for a picture where one hundredth is u pixels wide */
export const tracks = (u) => {
  const move = (x, y, turn = 0, size = 1) => ({ transform: `translate(${x * u}px, ${y * u}px) rotate(${turn}deg) scale(${size})` });
  const all = {};

  // 1. The stick pushes back each cuticle, then the buffer goes over each nail
  const stick = [[0, { ...move(-12, 118, 205), opacity: 0 }, OUT], [250, { ...move(-2, 100, 205), opacity: 1 }, OUT]];
  const buffer = [[0, { ...move(105, 70, 20), opacity: 0 }], [2350, { ...move(105, 70, 20), opacity: 0 }, OUT]];
  FINGERS.forEach(({ cuticle: [cx, cy] }, i) => {
    const t = 550 + i * 440;
    stick.push([t, move(cx - 2.6, cy + 5, 208)], [t + 130, move(cx, cy + 0.5, 212)], [t + 220, move(cx - 1.4, cy + 3, 209)], [t + 310, move(cx, cy + 0.5, 212)]);
    const finger = 3 - i; // back the other way
    const [bx, by] = FINGERS[finger].middle;
    const b = 2700 + i * 520;
    buffer.push([b, { ...move(bx + 2.6, by - 4.5, 24), opacity: 1 }], [b + 110, move(bx - 2.6, by + 4, 20)], [b + 220, move(bx + 2.6, by - 4.5, 24)], [b + 330, move(bx - 2.6, by + 4, 20)]);
    all[`.ten-spark.is-${finger + 1}`] = [
      [0, { transform: "scale(0) rotate(0deg)", opacity: 0 }], [b + 330, { transform: "scale(0) rotate(0deg)", opacity: 1 }, OUT],
      [b + 620, { transform: "scale(1) rotate(60deg)", opacity: 1 }], [b + 1000, { transform: "scale(0) rotate(120deg)", opacity: 0 }]
    ];
  });
  stick.push([2500, { ...move(82, 92, 230), opacity: 1 }], [2750, { ...move(100, 120, 240), opacity: 0 }], [LOOP, { ...move(-12, 118, 205), opacity: 0 }]);
  buffer.push([4850, { ...move(-16, 66, 0), opacity: 1 }], [5000, { ...move(-24, 72, 0), opacity: 0 }], [LOOP, { ...move(105, 70, 20), opacity: 0 }]);
  all[".ten-pusher"] = stick;
  all[".ten-buffer"] = buffer;

  // 2. The loose nails rise, swap until each is under its finger, turn over, and get a drop of glue on the back
  const glue = [[0, { ...move(110, 60, 14), opacity: 0 }], [7000, { ...move(110, 60, 14), opacity: 0 }, OUT]];
  FINGERS.forEach(({ middle: [mx, my], home, first }, i) => {
    const n = i + 1;
    const nail = (x, y, turn, tilt, size) => ({
      transform: `translate(${(x - mx) * u}px, ${(y - my) * u}px) perspective(${70 * u}px) rotate3d(0.86, 0.5, 0, ${tilt}deg) rotate(${turn}deg) scale(${size})`
    });
    const loose = (x, y, size = 1) => nail(x - 4.5, y, -30, 0, size);
    const drip = 7450 + i * 560;
    const press = 9950 + i * 620;
    const contact = press + 700;
    all[`.ten-nail.is-${n}`] = [
      [0, { ...loose(first, TRAY + 12), opacity: 0 }],
      [4900 + i * 70, { ...loose(first, TRAY + 12), opacity: 0 }, OUT],
      [5500 + i * 70, { ...loose(first, TRAY), opacity: 1 }],
      [5900, { ...loose(first, TRAY - 1), opacity: 1 }],
      [6150, { ...loose((first + home) / 2, TRAY + (home > first ? 3 : -10), home > first ? 1.12 : 0.9), opacity: 1 }],
      [6400, { ...loose(home, TRAY), opacity: 1 }],
      [drip + 330, { ...loose(home, TRAY - 1), opacity: 1 }, OUT],
      [drip + 400, { ...loose(home, TRAY + 1.4), opacity: 1 }, OUT],
      [drip + 620, { ...loose(home, TRAY), opacity: 1 }],
      [press, { ...loose(home, TRAY - 1), opacity: 1 }],
      [press + 480, { ...nail(mx - 2, my + 1, 4, 48, 1.3), opacity: 1 }, "ease-out"], // held at 45 degrees over the cuticle
      [press + 590, { ...nail(mx, my, 0, 45, 1.08), opacity: 1 }, DROP],
      [contact, { ...nail(mx, my, 0, 0, 0.95), opacity: 1 }, POP],
      [contact + 220, { ...nail(mx, my, 0, 0, 1), opacity: 1 }],
      [LOOP - 450, { ...nail(mx, my, 0, 0, 1), opacity: 1 }],
      [LOOP, { ...nail(mx, my, 0, 0, 1), opacity: 0 }]
    ];
    glue.push([drip - 40, { ...move(home, TRAY - 24, 8), opacity: 1 }], [drip + 90, move(home, TRAY - 22, 4)], [drip + 230, move(home, TRAY - 24, 8)]);
    all[`.ten-drop.is-${n}`] = [
      [0, { ...move(home, TRAY - 22, 0, 0), opacity: 0 }], [drip, { ...move(home, TRAY - 22, 0, 0), opacity: 1 }],
      [drip + 120, { ...move(home, TRAY - 20, 0, 1), opacity: 1 }, DROP], [drip + 330, { ...move(home, TRAY - 4, 0, 0.9), opacity: 1 }],
      [drip + 340, { ...move(home, TRAY - 4, 0, 0.9), opacity: 0 }], [LOOP, { ...move(home, TRAY - 22, 0, 0), opacity: 0 }]
    ];
    all[`.ten-nail.is-${n} .ten-bead`] = [
      [0, { transform: "scale(0)", opacity: 0 }], [drip + 329, { transform: "scale(0)", opacity: 0 }], [drip + 330, { transform: "scale(0.2)", opacity: 1 }, POP], [drip + 560, { transform: "scale(1)", opacity: 1 }],
      [contact, { transform: "scale(1)", opacity: 1 }], [contact + 1, { transform: "scale(0)", opacity: 0 }], [LOOP, { transform: "scale(0)", opacity: 0 }]
    ];
    const face = (angle) => ({ transform: `perspective(${70 * u}px) rotate3d(-0.5, 0.86, 0, ${angle}deg)` });
    all[`.ten-nail.is-${n} .ten-flip`] = [[0, face(0)], [6420 + i * 90, face(0)], [6980 + i * 90, face(180)], [press, face(180)], [press + 440, face(360)], [LOOP, face(360)]];
    // 3. Pressed on: a ring of light, a gleam, and gold stars
    all[`.ten-pulse.is-${n}`] = [
      [0, { transform: "scale(0.5)", opacity: 0 }], [contact - 1, { transform: "scale(0.5)", opacity: 0 }], [contact, { transform: "scale(0.5)", opacity: 0.9 }, OUT], [contact + 520, { transform: "scale(1.4)", opacity: 0 }], [LOOP, { transform: "scale(0.5)", opacity: 0 }]
    ];
    all[`.ten-nail.is-${n} .ten-gleam b`] = [
      [0, { transform: "translateX(-130%) rotate(24deg)" }], [contact + 60, { transform: "translateX(-130%) rotate(24deg)" }], [contact + 700, { transform: "translateX(230%) rotate(24deg)" }],
      [contact + 701, { transform: "translateX(-130%) rotate(24deg)" }], [13500 + i * 130, { transform: "translateX(-130%) rotate(24deg)" }], [14300 + i * 130, { transform: "translateX(230%) rotate(24deg)" }], [LOOP, { transform: "translateX(230%) rotate(24deg)" }]
    ];
    all[`.ten-spark.is-${n + 4}`] = [
      [0, { transform: "scale(0) rotate(0deg)", opacity: 0 }], [contact + 120, { transform: "scale(0) rotate(0deg)", opacity: 1 }, OUT],
      [contact + 420, { transform: "scale(1.5) rotate(70deg)", opacity: 1 }], [contact + 900, { transform: "scale(0.3) rotate(120deg)", opacity: 1 }],
      [13300 + i * 160, { transform: "scale(0.3) rotate(120deg)", opacity: 1 }, OUT], [13800 + i * 160, { transform: "scale(1.8) rotate(200deg)", opacity: 1 }],
      [14700 + i * 160, { transform: "scale(0) rotate(260deg)", opacity: 0 }], [LOOP, { transform: "scale(0) rotate(260deg)", opacity: 0 }]
    ];
  });
  glue.push([9750, { ...move(108, 66, 24), opacity: 1 }], [9900, { ...move(116, 60, 24), opacity: 0 }], [LOOP, { ...move(110, 60, 14), opacity: 0 }]);
  all[".ten-glue"] = glue;

  [[0, 4900], [4950, 6350], [6400, 9850], [9900, LOOP - 100]].forEach(([from, to], i) => {
    const hidden = { opacity: 0, transform: `translateY(${1.5 * u}px)` };
    const shown = { opacity: 1, transform: "translateY(0px)" };
    all[`.ten-captions .is-${i + 1}`] = [...(from ? [[0, hidden], [from, hidden, OUT]] : [[0, hidden, OUT]]), [from + 250, shown], [to - 150, shown], [to, hidden], [LOOP, hidden]];
  });

  // The clock, and the numbers that fill up like polish
  all[".ten-clock"] = [[0, { transform: "scale(1)" }], [12800, { transform: "scale(1)" }, OUT], [13000, { transform: "scale(1.14)" }], [13400, { transform: "scale(1)" }], [LOOP, { transform: "scale(1)" }]];
  STEP_STARTS.forEach((start, i) => {
    const end = STEP_STARTS[i + 1] ?? 12900;
    all[`.ten-fill.is-${i + 1}`] = [[0, { transform: "scaleY(0)" }], ...(start ? [[start, { transform: "scaleY(0)" }, "linear"]] : []), [end, { transform: "scaleY(1)" }], [LOOP - 450, { transform: "scaleY(1)" }], [LOOP, { transform: "scaleY(0)" }]];
  });
  return all;
};
