import React, { useState } from "react";
import { Sparkles, ArrowRight } from "lucide-react";
import { PRODUCTS } from "../data/products.js";
import { ProductCard } from "./ProductCard.jsx";
import { PageLink } from "./PageLink.jsx";
import { PAGES } from "../utils/pages.js";

export const BestsellersSection = ({
  products = PRODUCTS,
  onQuickView,
  onAddToCart,
  wishlist = [],
  onToggleWishlist,
  onExploreShop,
  onOpenAdmin
}) => {
  const [activeTab, setActiveTab] = useState("all");

  const tabs = [
    { id: "all", label: "All Bestsellers 🔥" },
    { id: "cateye", label: "Cat Eye 🔮" },
    { id: "coquette", label: "Coquette 🎀" },
    { id: "clean", label: "Clean Girl 🤍" },
    { id: "chrome", label: "Chrome & Glazed ✨" },
    { id: "baddie", label: "Baddie Energy 🖤" }
  ];

  const activeProducts = (products || []).filter((p) => p.isAvailable !== false);

  const inTab = (p, activeTab) => {
    if (activeTab === "all") {
      return (
        p.rating >= 4.9 ||
        p.badge?.includes("Bestseller") ||
        p.badge?.includes("Viral") ||
        activeProducts.length <= 6
      );
    }
    if (activeTab === "cateye") {
      return (
        p.collection?.toLowerCase().includes("cat eye") ||
        p.aestheticTags?.some((t) => t.toLowerCase().includes("cat eye"))
      );
    }
    if (activeTab === "coquette") return p.collection?.includes("Coquette");
    if (activeTab === "clean") return p.collection?.includes("Clean Girl");
    if (activeTab === "chrome") return p.collection?.includes("Chrome");
    if (activeTab === "baddie") return p.collection?.includes("Baddie");
    return true;
  };
  const filteredBestsellers = activeProducts.filter((p) => inTab(p, activeTab)).slice(0, 6);
  const shownTabs = tabs.filter((tab) => activeProducts.some((p) => inTab(p, tab.id))); // no tabs that lead to nothing

  // If no products at all in store
  if (activeProducts.length === 0) {
    return (
      <section className="py-12 bg-gradient-to-b from-[#FFF9F5] via-[#F8DCE5]/20 to-[#FFF9F5] border-t border-pink-100">
        <div className="container-custom text-center">
          <div className="p-8 rounded-3xl bg-white border border-pink-200 shadow-sm max-w-lg mx-auto">
            <span className="text-2xl mb-2 block">💅🏻</span>
            <h3 className="font-serif font-bold text-xl text-[#64263C] mb-2">
              Signature Sets Dropping Soon
            </h3>
            <p className="text-xs text-[#5A5255] mb-4">
              Explore our complete bespoke press-on catalog or order a custom sizing set tailored to your exact nail beds!
            </p>
            <button
              onClick={onExploreShop}
              className="px-5 py-2.5 rounded-full bg-[#64263C] text-white text-xs font-bold hover:bg-[#4E1C2E] inline-flex items-center gap-1.5 shadow-sm"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#D6B477]" />
              <span>Explore Boutique 💅🏻</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="glam-section bestsellers">
      <div className="container-custom">
        <div className="glam-head">
          <h2>Bestselling press-ons</h2>
          <p>The sets our customers keep coming back for.</p>
        </div>

        {shownTabs.length > 2 && (
          <div className="glam-tabs scrollbar-none">
            {shownTabs.map((tab) => (
              <button key={tab.id} type="button" aria-pressed={activeTab === tab.id} onClick={() => setActiveTab(tab.id)}>
                {tab.label}
              </button>
            ))}
          </div>
        )}

        <div className={`product-row ${filteredBestsellers.length === 1 ? "is-single" : ""}`}>
          {filteredBestsellers.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onQuickView={onQuickView}
              onAddToCart={onAddToCart}
              isWishlisted={wishlist.includes(product.id)}
              onToggleWishlist={onToggleWishlist}
            />
          ))}
        </div>

        <PageLink to={PAGES.shop.path} className="glam-btn is-light is-center" onGo={onExploreShop}>
          See all nail sets ({activeProducts.length})<ArrowRight />
        </PageLink>
      </div>
    </section>
  );
};
