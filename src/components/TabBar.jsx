import React from "react";
import { Gem, Home, ShoppingBag } from "lucide-react";
import { PageLink } from "./PageLink.jsx";
import { PAGES } from "../utils/pages.js";

const NailIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6.5 19V11C6.5 6 9.5 2.5 12 2.5S17.5 6 17.5 11v8c0 1.400-2.500 2.500-5.500 2.500S6.500 20.400 6.500 19Z" />
    <path d="M10 10.500c0-1.800.700-3.300 1.600-4.200" />
  </svg>
);

/** The shop's main places, in thumb reach on phones and iPads. Laptops use the menu at the top. */
export const TabBar = ({ activeTab, bagCount, onGo, onSpin, onOpenBag }) => {
  const tab = (id, label, Icon) => (
    <PageLink to={PAGES[id].path} aria-current={activeTab === id ? "page" : undefined} onGo={() => onGo(id)}>
      <Icon />
      {label}
    </PageLink>
  );

  return (
    <nav className="tab-bar" aria-label="Shop">
      {tab("home", "Home", Home)}
      {tab("shop", "Nails", NailIcon)}
      <button type="button" className="tab-spin" onClick={onSpin}>
        <span className="mini-wheel" />
        Spin &amp; win
      </button>
      {tab("jewellery", "Jewellery", Gem)}
      <button type="button" onClick={onOpenBag} aria-label={`Bag, ${bagCount} ${bagCount === 1 ? "item" : "items"}`}>
        <ShoppingBag />
        Bag
        {bagCount > 0 && <b key={bagCount}>{bagCount}</b>}
      </button>
    </nav>
  );
};
