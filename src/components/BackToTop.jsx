import React, { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";

/** Keeps its own state, so appearing doesn't redraw the whole shop mid-scroll */
export const BackToTop = () => {
  const [isShown, setIsShown] = useState(false);

  useEffect(() => {
    const check = () => setIsShown(window.scrollY > 400);
    check();
    window.addEventListener("scroll", check, { passive: true });
    return () => window.removeEventListener("scroll", check);
  }, []);

  if (!isShown) return null;
  return (
    <button
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className="above-tabs fixed bottom-6 right-6 z-40 p-3 rounded-full bg-white/90 text-[#64263C] border border-pink-200 shadow-xl hover:bg-[#64263C] hover:text-white transition-all duration-300"
      aria-label="Scroll to top"
    >
      <ArrowUp className="w-5 h-5" />
    </button>
  );
};
