// A little burst of sparkles where the person just tapped
let lastTap = null;
window.addEventListener("pointerdown", (e) => { lastTap = [e.clientX, e.clientY]; }, { capture: true, passive: true });

const COLORS = ["#D6B477", "#F3B6CB", "#FFFFFF", "#E88BAA"];

export const sparkle = () => {
  if (!lastTap || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const [x, y] = lastTap;
  for (let i = 0; i < 14; i += 1) {
    const star = document.createElement("i");
    const size = 8 + Math.random() * 12;
    const angle = (i / 14) * Math.PI * 2 + Math.random() * 0.4;
    const reach = 40 + Math.random() * 60;
    star.className = "tap-star";
    star.style.cssText = `left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;background:${COLORS[i % COLORS.length]}`;
    document.body.append(star);
    star.animate(
      [
        { transform: "scale(0)", opacity: 1 },
        { transform: `translate(${Math.cos(angle) * reach}px, ${Math.sin(angle) * reach - 20}px) scale(1) rotate(90deg)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${Math.cos(angle) * reach * 1.2}px, ${Math.sin(angle) * reach + 24}px) scale(0) rotate(180deg)`, opacity: 0 }
      ],
      { duration: 750 + Math.random() * 250, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" }
    ).finished.finally(() => star.remove());
  }
};
