import React, { useState } from "react";
import {
  X,
  Check,
  MessageCircle,
  ShoppingBag,
  Ruler,
  Package,
  ChevronRight,
  Zap
} from "lucide-react";
import { BRAND_CONFIG } from "../config/brandConfig.js";
import { SizingPhotos } from "./SizingPhotos.jsx";
import { closestSet, readySets } from "../../server/utils/readyMade.js";
import { NailShapeIcon } from "./NailShapeIcon.jsx";
import { ProductReviews } from "./ProductReviews.jsx";
import { Photo } from "./Photo.jsx";

export const ProductDetailModal = ({
  product,
  onClose,
  onAddToCart,
  onOpenCart,
  onOpenSizing,
  onOpenCustomOrder
}) => {
  const displayedShapes = product?.availableShapes?.length
    ? BRAND_CONFIG.shapes.filter((s) => product.availableShapes.includes(s.id))
    : BRAND_CONFIG.shapes;

  const displayedLengths = product?.availableLengths?.length
    ? product.availableLengths
    : ["Short", "Medium", "Long", "Extra Long"];

  const displayedSizes = product?.availableSizes?.length
    ? product.availableSizes
    : ["XS", "S", "M", "L", "Custom"];

  const [selectedImage, setSelectedImage] = useState(product?.image || "");
  const [selectedShape, setSelectedShape] = useState(
    product?.shape || displayedShapes[0]?.id || "Almond"
  );
  const [selectedLength, setSelectedLength] = useState(
    product?.defaultLength || displayedLengths[0] || "Medium"
  );
  const [selectedSize, setSelectedSize] = useState(
    product?.defaultSize || displayedSizes[0] || "M"
  );
  const [activeTab, setActiveTab] = useState("application"); // 'application' | 'details' | 'removal'
  const [changed, setChanged] = useState(""); // what moved by itself after her last tap
  const [addedAnimation, setAddedAnimation] = useState(false);

  if (!product) return null;

  const options = [
    { id: "shape", label: "Shape", value: selectedShape, isFixed: displayedShapes.length === 1 },
    { id: "length", label: "Length", value: selectedLength, isFixed: displayedLengths.length === 1 },
    { id: "size", label: "Size", value: selectedSize, isFixed: displayedSizes.length === 1 }
  ];
  const fixed = options.filter((option) => option.isFixed);
  const stepOf = (id) => options.filter((option) => !option.isFixed).findIndex((option) => option.id === id) + 1;

  // Ready-made sets: only mixes that exist can be picked. Shape decides the lengths, and both decide the sizes.
  const made = readySets(product);
  const isReady = made.length > 0;
  const canPick = (wanted) => !isReady || made.some((set) => Object.entries(wanted).every(([part, value]) => set[part] === value));
  const pick = (part, value) => {
    const now = { shape: selectedShape, length: selectedLength, size: selectedSize };
    const wanted = { ...now, [part]: value };
    // A new shape keeps her size before her length; a new length never changes the shape
    const order = { shape: ["shape", "size", "length"], length: ["length", "shape", "size"], size: ["size", "shape", "length"] }[part];
    const next = isReady ? closestSet(made, Object.fromEntries(order.map((key) => [key, wanted[key]]))) : wanted;
    const moved = ["length", "size"].filter((key) => key !== part && next[key] !== now[key]);
    setChanged(moved.map((key) => `${key} is now ${next[key]}`).join(" and "));
    setSelectedShape(next.shape);
    setSelectedLength(next.length);
    setSelectedSize(next.size);
  };
  const hasGaps = displayedLengths.some((length) => !canPick({ shape: selectedShape, length })) ||
    displayedSizes.some((size) => !canPick({ shape: selectedShape, length: selectedLength, size }));

  const images = product.gallery || [product.image];

  const handleAddToCart = (openBag = false) => {
    if (!onAddToCart) return;
    onAddToCart({
      ...product,
      id: product.id || product.customId || product._id,
      type: "nails",
      selectedShape,
      selectedLength,
      selectedSize,
      quantity: 1
    }, openBag);
    setAddedAnimation(true);
    setTimeout(() => setAddedAnimation(false), 2200);
  };

  const discountAmount =
    product.originalPrice && product.originalPrice > product.price
      ? product.originalPrice - product.price
      : 0;

  return (
    <div className="modal-backdrop">
      <div className="modal-content modal-content-lg bg-[#FFF9F5] border border-pink-200 overflow-hidden flex flex-col">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="modal-close-btn"
          aria-label="Close modal"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="overflow-y-auto p-6 sm:p-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
            {/* Left: Gallery & Zoom Preview */}
            <div>
              <div className="relative h-80 sm:h-96 w-full rounded-2xl overflow-hidden bg-pink-100/40 border border-pink-200 mb-4 shadow-sm">
                <Photo
                  isLarge
                  src={selectedImage}
                  alt={product.name}
                  className="w-full h-full object-cover transition-all duration-300"
                />
                <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#64263C] text-white text-[11px] font-bold uppercase tracking-wider shadow">
                  {product.badge || "Handcrafted Luxury"}
                </span>
              </div>

              {/* Thumbnail selector */}
              {images.length > 1 && (
                <div className="flex items-center gap-3 overflow-x-auto pb-2">
                  {images.map((img, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSelectedImage(img)}
                      className={`w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 transition-all ${selectedImage === img
                        ? "border-[#64263C] ring-2 ring-pink-300 scale-105"
                        : "border-pink-200 opacity-70 hover:opacity-100"
                        }`}
                    >
                      <Photo src={img} alt={`${product.name} thumb ${idx}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}

              {/* Inclusions Card */}
              <div className="mt-6 p-4 rounded-2xl bg-white/80 border border-pink-200 text-xs">
                <div className="font-serif font-bold text-[#64263C] mb-2 flex items-center gap-1.5">
                  <Package className="w-4 h-4 text-[#D6B477]" />
                  <span>Complimentary Salon Prep Kit Included</span>
                </div>
                <p className="text-[#5A5255] leading-relaxed mb-2">
                  {product.inclusions}
                </p>
                <div className="flex items-center gap-2 text-[11px] text-emerald-800 font-semibold">
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Reusable up to 5x with included jelly adhesive tabs</span>
                </div>
              </div>
            </div>

            {/* Right: Product Details & Customization Options */}
            <div className="flex flex-col justify-between">
              <div>
                {/* Collection */}
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-widest text-[#D6B477]">
                    {product.collection}
                  </span>
                </div>

                {/* Title */}
                <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#64263C] mb-2">
                  {product.name}
                </h2>

                {/* Price */}
                <div className="flex items-baseline gap-3 mb-4">
                  <span className="text-2xl sm:text-3xl font-extrabold text-[#64263C]">₹{product.price}</span>
                  {product.originalPrice && (
                    <span className="text-base text-gray-400 line-through">₹{product.originalPrice}</span>
                  )}
                  {discountAmount > 0 && (
                    <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                      Save ₹{discountAmount}
                    </span>
                  )}
                </div>

                {/* Description */}
                <p className="text-xs sm:text-sm text-[#5A5255] leading-relaxed mb-6">
                  {product.longDescription || product.shortDescription}
                </p>

                {/* What this set comes in, when there's nothing to pick */}
                {(isReady || fixed.length > 0) && (
                  <div className="fixed-options">
                    {isReady && (
                      <p><b className="ready-tag"><Zap />Pre-made nail set</b>{fixed.length === options.length ? "Already made, so it comes exactly like this." : "Already made. Pick from the ones we have."}</p>
                    )}
                    {fixed.length > 0 && <dl>
                      {fixed.map(({ id, label, value }) => (
                        <div key={id}>
                          <dt>{label}</dt>
                          <dd>{value.split(" / ")[0]}</dd>
                        </div>
                      ))}
                    </dl>}
                    {displayedSizes.length === 1 && (
                      <button type="button" onClick={onOpenSizing}><Ruler />Check if size {selectedSize} fits you</button>
                    )}
                  </div>
                )}

                {/* 1. Shape Selection */}
                {displayedShapes.length > 1 && (
                  <div className="mb-5">
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-bold text-[#242124] uppercase tracking-wider">
                        {stepOf("shape")}. Select Shape: <span className="text-[#64263C] font-serif">{selectedShape}</span>
                      </label>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                      {displayedShapes.map((s) => (
                        <button
                          key={s.id}
                          onClick={() => pick("shape", s.id)}
                          className={`p-2 rounded-xl border text-center transition-all flex flex-col items-center justify-center ${selectedShape === s.id
                            ? "border-[#64263C] bg-white ring-2 ring-pink-300 font-bold"
                            : "border-pink-200 bg-white/60 hover:bg-white text-[#5A5255]"
                            }`}
                        >
                          <NailShapeIcon
                            shape={s.id}
                            className="w-5 h-8 mb-1"
                            color={selectedShape === s.id ? "#64263C" : "#D6B477"}
                          />
                          <span className="text-[10px] truncate max-w-full">{s.name.split("/")[0]}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* 2. Length Selection */}
                {displayedLengths.length > 1 && (
                  <div className="mb-5">
                    <label className="text-xs font-bold text-[#242124] uppercase tracking-wider block mb-2">
                      {stepOf("length")}. Select Length: <span className="text-[#64263C] font-serif">{selectedLength}</span>
                    </label>
                    <div className="grid grid-cols-2 min-[375px]:grid-cols-4 gap-2">
                      {displayedLengths.map((len) => (
                        <button
                          key={len}
                          disabled={!canPick({ shape: selectedShape, length: len })}
                          onClick={() => pick("length", len)}
                          className={`nail-option py-2 px-1 rounded-xl border text-xs font-semibold transition-all ${selectedLength === len
                            ? "border-[#64263C] bg-[#64263C] text-white shadow-sm"
                            : "border-pink-200 bg-white hover:bg-pink-50 text-[#5A5255]"
                            }`}
                        >
                          {len}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* 3. Nail Bed Size Selection */}
                {displayedSizes.length > 1 && (
                  <div className="mb-6">
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-bold text-[#242124] uppercase tracking-wider">
                        {stepOf("size")}. Select Size: <span className="text-[#64263C] font-serif">{selectedSize}</span>
                      </label>
                      <button
                        onClick={onOpenSizing}
                        className="text-xs text-[#64263C] font-bold underline hover:text-[#D6B477] flex items-center gap-1"
                      >
                        <Ruler className="w-3.5 h-3.5" />
                        <span>Size Guide (mm)</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-5 gap-2">
                      {displayedSizes.map((sz) => (
                        <button
                          key={sz}
                          disabled={!canPick({ shape: selectedShape, length: selectedLength, size: sz })}
                          onClick={() => pick("size", sz)}
                          className={`nail-option py-2 rounded-xl border text-xs font-bold transition-all ${selectedSize === sz
                            ? "border-[#64263C] bg-[#64263C] text-white shadow-sm"
                            : "border-pink-200 bg-white hover:bg-pink-50 text-[#5A5255]"
                            }`}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                    {selectedSize === "Custom" && (
                      <SizingPhotos>
                        <b>Send both photos on WhatsApp.</b> When you tap checkout, WhatsApp opens with your order. Add the photos in that chat. They are not uploaded to this website.
                      </SizingPhotos>
                    )}
                  </div>
                )}

                <p className="option-changed" aria-live="polite">{changed && `We don't have that one in your earlier choice, so the ${changed}.`}</p>
                {hasGaps && <p className="option-gaps">Crossed-out ones aren't made in the shape or length you picked.</p>}

                {/* CTAs: WhatsApp Order & Add to Bag */}
                <div className="space-y-3 mb-6">
                  <button
                    type="button"
                    onClick={() => handleAddToCart(true)}
                    className="btn-whatsapp w-full py-3.5 text-sm font-bold shadow-md flex items-center justify-center gap-2"
                  >
                    <MessageCircle className="w-5 h-5" />
                    <span>Continue to WhatsApp checkout</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleAddToCart}
                    className={`w-full py-3 px-6 rounded-full border-2 font-bold text-sm transition-all flex items-center justify-center gap-2 shadow-sm ${addedAnimation
                      ? "bg-emerald-600 text-white"
                      : "text-[#64263C] border-[#64263C] hover:bg-[#64263C] hover:text-white"
                      }`}
                    style={
                      addedAnimation
                        ? { backgroundColor: "#059669", borderColor: "#059669", color: "#FFFFFF" }
                        : undefined
                    }
                  >
                    {addedAnimation ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Added to Shopping Bag!</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="w-4 h-4" />
                        <span>Add to Shopping Bag</span>
                      </>
                    )}
                  </button>

                  {addedAnimation && onOpenCart && (
                    <button
                      type="button"
                      onClick={onOpenCart}
                      className="w-full py-2.5 px-6 rounded-full bg-[#64263C] hover:bg-[#4E1C2E] text-white font-bold text-xs transition-all flex items-center justify-center gap-1.5 shadow-sm"
                    >
                      <span>View Shopping Bag</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="text-center text-[11px] text-[#5A5255] mb-6">
                  💌 Have a special design idea?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      if (onOpenCustomOrder) onOpenCustomOrder();
                    }}
                    className="text-[#64263C] font-bold underline"
                  >
                    Request Custom Atelier Order
                  </button>
                </div>
              </div>

              {/* Informational Tabs (Application, Removal, Care) */}
              <div className="border-t border-pink-200 pt-5">
                <div className="flex items-center gap-2 mb-3">
                  <button
                    onClick={() => setActiveTab("application")}
                    className={`text-xs font-bold pb-1 border-b-2 transition-all ${activeTab === "application"
                      ? "border-[#64263C] text-[#64263C]"
                      : "border-transparent text-[#5A5255] hover:text-[#242124]"
                      }`}
                  >
                    10-Min Application
                  </button>
                  <span className="text-gray-300">•</span>
                  <button
                    onClick={() => setActiveTab("removal")}
                    className={`text-xs font-bold pb-1 border-b-2 transition-all ${activeTab === "removal"
                      ? "border-[#64263C] text-[#64263C]"
                      : "border-transparent text-[#5A5255] hover:text-[#242124]"
                      }`}
                  >
                    Safe Gentle Removal
                  </button>
                  <span className="text-gray-300">•</span>
                  <button
                    type="button"
                    onClick={() => setActiveTab("wearTime")}
                    className={`text-xs font-bold pb-1 border-b-2 transition-all ${activeTab === "wearTime"
                      ? "border-[#64263C] text-[#64263C]"
                      : "border-transparent text-[#5A5255] hover:text-[#242124]"
                      }`}
                  >

                    Glue vs. Tabs
                  </button>
                </div>

                <div className="text-xs text-[#5A5255] leading-relaxed bg-pink-50/50 p-3.5 rounded-xl border border-pink-100">
                  {activeTab === "application" && (
                    <ol className="list-decimal list-inside space-y-1">
                      <li><strong>Prep:</strong> Push cuticles back gently & buff natural nail shine with mini buffer.</li>
                      <li><strong>Cleanse:</strong> Wipe each nail thoroughly with the alcohol prep pad to dehydrate oils.</li>
                      <li><strong>Apply:</strong> Apply liquid glue or adhesive tab. Press firmly from cuticle at 45° angle for 20 seconds. Slay! ✨</li>
                    </ol>
                  )}
                  {activeTab === "removal" && (
                    <p>
                      Soak hands in warm soapy water with a few drops of cuticle oil or baby oil for 10–15 minutes. Gently rock nails side to side with the cuticle stick. Never force or rip them off!
                    </p>
                  )}
                  {activeTab === "wearTime" && (
                    <p>
                      <strong>Liquid Glue:</strong> Holds strong for 2–3 weeks (ideal for long trips & vacations).<br />
                      <strong>Adhesive Jelly Tabs:</strong> Holds for 3–5 days, zero natural nail damage, allows reusing nails up to 5 times!
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
          <ProductReviews product={product} />
        </div>
      </div>
    </div>
  );
};
