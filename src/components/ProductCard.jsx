import { cardLineOf, isReadyMade } from "../../server/utils/readyMade.js";
import React, { useState } from "react";
import { MessageCircle, Heart, ShoppingBag, Check } from "lucide-react";
import { CardLine } from "./CardLine.jsx";
import { Photo } from "./Photo.jsx";
import { PageLink } from "./PageLink.jsx";
import { itemPath } from "../utils/pages.js";

export const ProductCard = ({
  product,
  badge = product.badge,
  isTopPick = false,
  onQuickView,
  onAddToCart,
  isWishlisted = false,
  onToggleWishlist
}) => {
  const [addedAnimation, setAddedAnimation] = useState(false);

  const defaultShape = product.shape || product.availableShapes?.[0] || "Almond";
  const defaultLength = product.defaultLength || product.availableLengths?.[0] || "Medium";
  const defaultSize = product.defaultSize || "M";

  const handleQuickAdd = (e, openBag = false) => {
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
    }, openBag);
    setAddedAnimation(true);
    setTimeout(() => setAddedAnimation(false), 1800);
  };

  const discount = product.originalPrice > product.price ? Math.round((1 - product.price / product.originalPrice) * 100) : 0;
  const isReady = isReadyMade(product);
  const openDetails = () => onQuickView?.(product);

  return (
    <article className={`product-card ${isTopPick ? "is-top-pick" : ""}`}>
      <div className="product-photo" onClick={openDetails}>
        <Photo src={product.image} alt={product.name} loading="lazy" />
        {isReady && <span className="ready-tag is-corner">Pre-made nail set</span>}
      </div>
      {badge && <span className="product-badge">{badge}</span>}

      <div className="product-info">
        <button type="button" className="love" aria-label={`Love ${product.name}`} aria-pressed={isWishlisted} onClick={() => onToggleWishlist?.(product)}>
          <Heart />
        </button>
        <small className="product-kind">{product.collection}</small>
        <h3><PageLink to={itemPath("shop", product)} onGo={openDetails}>{product.name}</PageLink></h3>
        <CardLine parts={cardLineOf(product)} />
        <p className="product-text">{(!isTopPick && product.shortDescription) || product.longDescription || product.shortDescription}</p>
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
          <button type="button" className="wa-btn" aria-label={`Start WhatsApp checkout for ${product.name}`}
            onClick={(event) => onAddToCart ? handleQuickAdd(event, true) : openDetails()}>
            <MessageCircle />
          </button>
        </div>
        <button type="button" className="product-more" onClick={openDetails}>View details</button>
      </div>
    </article>
  );
};
