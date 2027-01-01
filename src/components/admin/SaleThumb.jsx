import { useState } from "react";
import { Gem, Sparkles } from "lucide-react";

/** A press-on nail, drawn to match the lucide icons around it */
export function NailIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M6.5 20.5V11C6.5 6.2 9 2.5 12 2.5s5.500 3.700 5.500 8.500v9.500c-3.300 1.300-7.700 1.300-11 0Z" />
      <path d="M6.500 16.800c3.300-1.700 7.700-1.700 11 0M10 10.500c.1-2 .700-3.600 1.700-4.700" />
    </svg>
  );
}

export const saleIcons = { premade: NailIcon, custom: Sparkles, jewellery: Gem };

/** The product's photo, or a coloured icon for the kind of sale */
export function SaleThumb({ photo, type = "premade" }) {
  const [broken, setBroken] = useState(false);
  const Icon = saleIcons[type];
  return <span className="sale-thumb" data-type={type}>{photo && !broken ? <img src={photo} alt="" loading="lazy" onError={() => setBroken(true)} /> : <Icon />}</span>;
}
