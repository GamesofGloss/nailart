import React, { useState } from "react";
import { MessageCircle, Heart, ShoppingBag, Check } from "lucide-react";
import { createProductOrderUrl } from "../utils/whatsapp.js";
import { Photo } from "./Photo.jsx";
import { PageLink } from "./PageLink.jsx";
import { itemPath } from "../utils/pages.js";

export const ProductCard = ({
  product,
  onQuickView,
  onAddToCart,
  isWishlisted = false,
  onToggleWishlist
}) => {
  const [addedAnimation, setAddedAnimation] = useState(false);

  const defaultShape = product.shape || product.availableShapes?.[0] || "Almond";
  const defaultLength = product.defaultLength || product.availableLengths?.[0] || "Medium";
  const defaultSize = product.defaultSize || "M";

  const directWhatsAppUrl = createProductOrderUrl({
    product,
    selectedShape: defaultShape,
    selectedLength: defaultLength,
    selectedSize: defaultSize
  });

  const handleQuickAdd = (e) => {
    e.stopPropagation();
    if (!onAddToCart) return;
    onAddToCart({
      ...product,
      id: product.id || product.customId || product._id,
      type: "nails",
      selectedShape: defaultShape,
      selectedLength: defaultLength,
      selectedSize: defaultSize,
      quantity: 1
    });
    setAddedAnimation(true);
    setTimeout(() => setAddedAnimation(false), 1800);
  };

  const discount = product.originalPrice > product.price ? Math.round((1 - product.price / product.originalPrice) * 100) : 0;
  const openDetails = () => onQuickView?.(product);

  return (
    <article className="product-card">
      <div className="product-photo" onClick={openDetails}>
        <Photo src={product.image} alt={product.name} loading="lazy" />
        {product.badge && <span className="product-badge">{product.badge}</span>}
        <button
          type="button"
          className="love"
          aria-label={`Love ${product.name}`}
          aria-pressed={isWishlisted}
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist?.(product.id);
          }}
        >
          <Heart />
        </button>
        <span className="product-shape">{product.shape}, {product.defaultLength?.toLowerCase()}</span>
      </div>

      <div className="product-info">
        <small className="product-kind">{product.collection}</small>
        <h3><PageLink to={itemPath("shop", product)} onGo={openDetails}>{product.name}</PageLink></h3>
        <p className="product-text">{product.shortDescription || product.longDescription}</p>
        <p className="product-price">
          <b>₹{product.price}</b>
          {discount > 0 && <><s>₹{product.originalPrice}</s><span>{discount}% off</span></>}
        </p>
        <p className="product-kit">Free prep kit included</p>

        <div className="product-actions">
          {onAddToCart && (
            <button type="button" className={`glam-btn ${addedAnimation ? "is-done" : ""}`} onClick={handleQuickAdd}>
              {addedAnimation ? <><Check />Added</> : <><ShoppingBag />Add to bag</>}
            </button>
          )}
          <a href={directWhatsAppUrl} target="_blank" rel="noopener noreferrer" className="wa-btn" aria-label={`Order ${product.name} on WhatsApp`}>
            <MessageCircle />
          </a>
        </div>
        <button type="button" className="product-more" onClick={openDetails}>View details</button>
      </div>
    </article>
  );
};
