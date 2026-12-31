import React, { useEffect, useState } from "react";
import { getStoredProducts, syncProductsWithDb } from "../data/productStore.js";
import { Footer } from "./Footer.jsx";
import { AboutSection } from "./AboutSection.jsx";
import { HomePage } from "./HomePage.jsx";
import { Navbar } from "./Navbar.jsx";
import "./HomePreview.css";

const nothing = () => {};
const tellAdmin = (message) => window.parent.postMessage(message, window.location.origin);
const edit = (id) => tellAdmin({ type: "gog-edit", id });

const isAbout = new URLSearchParams(window.location.search).get("page") === "about";

// The real homepage or About page, shown in a frame inside the admin. Only the edit buttons work.
export const HomePreview = () => {
  const [settings, setSettings] = useState(null);
  const [showing, setShowing] = useState(null); // the part being edited
  const [products, setProducts] = useState(getStoredProducts);

  useEffect(() => {
    const onMessage = (e) => {
      if (e.origin !== window.location.origin || e.source !== window.parent) return;
      if (e.data?.type === "gog-settings") setSettings(e.data.settings);
      if (e.data?.type === "gog-show") setShowing({ id: e.data.id });
    };
    window.addEventListener("message", onMessage);
    tellAdmin({ type: "gog-preview-ready" });
    syncProductsWithDb().then((list) => Array.isArray(list) && setProducts(list)).catch(nothing);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    if (showing?.id) {
      document.querySelector(`[data-edit="${showing.id}"]`)?.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }, [showing]);

  if (!settings) return null;

  return (
    <div
      className="home-preview min-h-screen flex flex-col bg-[#FFF9F5] text-[#242124]"
      style={{ paddingBottom: showing?.id ? "70vh" : 0 }} // so the last parts can scroll clear of the edit panel
      onClickCapture={(e) => {
        if (e.target.closest(".edit-spot, .add-review")) return;
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <Navbar activeTab={isAbout ? "about" : "home"} setActiveTab={nothing} cartCount={0} onOpenCart={nothing} onOpenQuiz={nothing} onOpenSizing={nothing} />
      <main className="flex-1">
        {isAbout ? (
          <AboutSection siteSettings={settings} setActiveTab={nothing} onOpenQuiz={nothing} onOpenCustomOrder={nothing} onEdit={edit} />
        ) : (
          <HomePage
            siteSettings={settings}
            products={products}
            wishlist={[]}
            onOpenQuiz={nothing}
            onOpenCustomOrder={nothing}
            onExploreShop={nothing}
            onSelectCollection={nothing}
            onQuickView={nothing}
            onAddToCart={nothing}
            onToggleWishlist={nothing}
            onEdit={edit}
          />
        )}
      </main>
      <Footer setActiveTab={nothing} onOpenQuiz={nothing} onOpenSizing={nothing} onOpenCustomOrder={nothing} />
    </div>
  );
};

export default HomePreview;
