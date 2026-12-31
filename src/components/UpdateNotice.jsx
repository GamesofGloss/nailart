import React, { useEffect, useState } from "react";
import { X } from "lucide-react";

const CHECK_EVERY_MS = 10 * 60 * 1000;

// Built files have a new name in every version, so a name this page didn't load means a newer one is live
const isNewVersionLive = async () => {
  const loaded = document.head.innerHTML;
  if (!loaded.includes("/assets/")) return false; // local development
  const response = await fetch("/", { cache: "no-store" });
  if (!response.ok) return false;
  const files = (await response.text()).match(/\/assets\/[\w.-]+/g) || [];
  return files.some((file) => !loaded.includes(file));
};

/** Offers a refresh when a new version is live. Never refreshes by itself: people may be in the middle of something. */
export const UpdateNotice = ({ isAdmin }) => {
  const [isShown, setIsShown] = useState(false);

  useEffect(() => {
    const check = () => {
      if (document.visibilityState !== "visible") return;
      isNewVersionLive()
        .then((isNew) => isNew && setIsShown(true))
        .catch(() => {}); // offline: the next check will tell
    };
    const timer = setInterval(check, CHECK_EVERY_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);

  if (!isShown) return null;

  return (
    <div
      role="status"
      className="fixed left-1/2 -translate-x-1/2 bg-[#64263C] text-white rounded-2xl shadow-2xl border border-pink-300 flex items-center gap-3 text-sm"
      style={{ zIndex: 9998, bottom: isAdmin ? 96 : 24, width: "min(92vw, 420px)", padding: "10px 10px 10px 16px" }}
    >
      <span className="flex-1">
        {isAdmin ? "The admin was updated. Save your work, then refresh." : "Our shop was just updated."}
      </span>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="rounded-full bg-white text-[#64263C] font-bold"
        style={{ padding: "0 16px", minHeight: 44 }}
      >
        Refresh
      </button>
      <button type="button" onClick={() => setIsShown(false)} aria-label="Not now" style={{ padding: 12 }}>
        <X className="w-5 h-5" />
      </button>
    </div>
  );
};
