import { useState } from "react";

const key = "gog_nail_widths";
export function useSavedNailSizes() {
  const [value, setValue] = useState(() => {
    try {
      const widths = JSON.parse(localStorage.getItem(key));
      return widths?.length === 10 && widths.every((mm) => typeof mm === "number" && mm >= 3 && mm <= 35) ? widths : null;
    } catch {
      return null;
    }
  });
  return [value, (widths) => {
    setValue(widths);
    try {
      if (widths) localStorage.setItem(key, JSON.stringify(widths));
      else localStorage.removeItem(key);
    } catch {
      // The measurements still apply to the current checkout.
    }
  }];
}
