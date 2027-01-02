import { isReadyMade } from "../../server/utils/readyMade.js";
import React, { useState } from "react";
import { MessageCircle, Heart, ShoppingBag, Check, Zap } from "lucide-react";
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
  const { availableShapes: shapes, availableSizes: sizes } = product;
  const comesIn = [
    isReady && shapes.length > 1 ? `${shapes.length} shapes` : product.shape,
    !(isReady && product.availableLengths.length > 1) && product.defaultLength?.toLowerCase(),
    isReady && (sizes.length > 1 ? `${sizes.length}\u00a0sizes` : `size\u00a0${product.defaultSize}`)
  ].filter(Boolean).join(", ");
  const openDetails = () => onQuickView?.(product);

  return (
    <article className={`product-card ${isReady ? "is-premade" : ""}`}>
      <div className="product-photo" onClick={openDetails}>
        <Photo src={product.image} alt={product.name} loading="lazy" />
        {isReady && <span className="ready-tag is-corner"><Zap />Pre-made nail set</span>}
        {product.badge && <span className="product-badge">{product.badge}</span>}
        <button
          type="button"
          className="love"
          aria-label={`Love ${product.name}`}
          aria-pressed={isWishlisted}
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist?.(product);
          }}
        >
          <Heart />
        </button>
        <div className="product-tags">
          <span className="product-shape">{comesIn}</span>
        </div>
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
