import React, { useState, useEffect, useRef } from "react";
import {
  Sparkles,
  Upload,
  Save,
  RotateCcw,
  RefreshCw,
  AlertCircle,
  Image as ImageIcon,
  Check
} from "lucide-react";
import { FEATURED_COLLECTIONS } from "../../data/products.js";
import { uploadImagesToImageKit, updateSiteSettings } from "../../services/api.js";

const DEFAULT_FEATURED = {
  label: "Featured Signature Set",
  title: "Glazed Goddess Almond",
  image: "/images/hero_nail.jpg"
};

export const AdminHomepageManager = ({
  products = [],
  siteSettings,
  onUpdateSiteSettings,
  notify
}) => {
  const [featuredSet, setFeaturedSet] = useState({
    ...DEFAULT_FEATURED,
    ...(siteSettings?.featuredSet || {})
  });
  const [collectionCovers, setCollectionCovers] = useState({
    ...(siteSettings?.collectionCovers || {})
  });
  const [isSaving, setIsSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState(null); // 'hero' | collectionId
  const [uploadError, setUploadError] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);

  const heroFileRef = useRef(null);

  useEffect(() => {
    if (siteSettings) {
      setFeaturedSet({
        ...DEFAULT_FEATURED,
        ...(siteSettings.featuredSet || {})
      });
      setCollectionCovers({
        ...(siteSettings.collectionCovers || {})
      });
    }
  }, [siteSettings]);

  const handleUploadHeroImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError("");
    setUploadingKey("hero");
    if (notify) notify("Uploading featured set cover to ImageKit CDN...", "info");

    try {
      const urls = await uploadImagesToImageKit([file]);
      if (urls.length > 0) {
        setFeaturedSet((prev) => ({ ...prev, image: urls[0] }));
        if (notify) notify("Featured set image uploaded! Click Save Changes to publish.");
      }
    } catch (err) {
      const msg = err.message || "Failed to upload featured set photo.";
      setUploadError(msg);
      if (notify) notify(msg, "error");
    } finally {
      setUploadingKey(null);
      if (heroFileRef.current) heroFileRef.current.value = "";
    }
  };

  const handleUploadCollectionCover = async (collId, e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError("");
    setUploadingKey(collId);
    if (notify) notify("Uploading collection cover to ImageKit CDN...", "info");

    try {
      const urls = await uploadImagesToImageKit([file]);
      if (urls.length > 0) {
        setCollectionCovers((prev) => ({ ...prev, [collId]: urls[0] }));
        if (notify) notify("Collection cover uploaded! Click Save Changes to publish.");
      }
    } catch (err) {
      const msg = err.message || "Failed to upload collection cover.";
      setUploadError(msg);
      if (notify) notify(msg, "error");
    } finally {
      setUploadingKey(null);
      e.target.value = "";
    }
  };

  const handlePickProduct = (product) => {
    setFeaturedSet((prev) => ({
      ...prev,
      title: product.name,
      image: product.image || prev.image
    }));
    if (notify) notify(`Selected "${product.name}" — click Save Changes to publish!`);
  };

  const handleResetHero = () => {
    setFeaturedSet({ ...DEFAULT_FEATURED });
    if (notify) notify("Reset Featured Set preview to default. Click Save Changes to apply.", "info");
  };

  const handleResetCollectionCover = (collId) => {
    setCollectionCovers((prev) => {
      const next = { ...prev };
      delete next[collId];
      return next;
    });
  };

  const handleSaveAll = async (e) => {
    if (e) e.preventDefault();
    setIsSaving(true);
    setUploadError("");

    const payload = {
      featuredSet: {
        label: (featuredSet.label || "").trim() || DEFAULT_FEATURED.label,
        title: (featuredSet.title || "").trim() || DEFAULT_FEATURED.title,
        image: (featuredSet.image || "").trim() || DEFAULT_FEATURED.image
      },
      collectionCovers
    };

    try {
      const saved = await updateSiteSettings(payload);
      if (onUpdateSiteSettings) {
        onUpdateSiteSettings(saved || payload);
      }
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
      if (notify) notify("Homepage Featured Set & covers updated live! ✨");
    } catch (err) {
      console.error("Save homepage settings error:", err);
      const msg = err.message || "Could not save to server. Please check your login and try again.";
      setUploadError(msg);
      if (notify) notify(msg, "error");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 sm:p-6 rounded-3xl border border-pink-200 shadow-sm">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-[#D6B477] block">
            Storefront Customizer (MongoDB + ImageKit)
          </span>
          <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#64263C]">
            Homepage Featured Set & Covers
          </h2>
          <p className="text-xs text-[#5A5255] mt-1">
            Change the Hero Featured Signature Set and Featured Collection cover images directly without editing code.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSaveAll}
          disabled={isSaving || uploadingKey !== null}
          className="px-6 py-3 rounded-full text-xs font-bold shadow-lg flex items-center justify-center gap-2 transition-all shrink-0"
          style={{
            backgroundColor: savedNotice ? "#059669" : "#64263C",
            color: "#FFFFFF",
            opacity: isSaving || uploadingKey !== null ? 0.7 : 1
          }}
        >
          {isSaving ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>Saving...</span>
            </>
          ) : savedNotice ? (
            <>
              <Check className="w-4 h-4" />
              <span>Saved Live!</span>
            </>
          ) : (
            <>
              <Save className="w-4 h-4 text-[#D6B477]" />
              <span>Save Changes</span>
            </>
          )}
        </button>
      </div>

      {uploadError && (
        <div
          className="p-3.5 rounded-2xl border text-xs font-semibold flex items-center gap-2"
          style={{ backgroundColor: "#FFF1F2", borderColor: "#FDA4AF", color: "#9F1239" }}
        >
          <AlertCircle className="w-4 h-4 shrink-0" style={{ color: "#E11D48" }} />
          <span>{uploadError}</span>
        </div>
      )}

      {/* SECTION 1: HERO FEATURED SIGNATURE SET */}
      <div className="bg-white p-5 sm:p-8 rounded-3xl border border-pink-200 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div>
            <h3 className="font-serif font-bold text-xl text-[#64263C] flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#D6B477]" />
              <span>1. Hero Featured Signature Set</span>
            </h3>
            <p className="text-xs text-[#5A5255] mt-0.5">
              This is the large rounded nail photo displayed at the top of your Home page.
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetHero}
            className="text-xs font-bold text-[#64263C] hover:bg-pink-50 px-3.5 py-2 rounded-full border border-pink-200 flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Default</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Live Preview Card */}
          <div className="lg:col-span-5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#5A5255] block mb-2">
              Live Home Page Preview
            </span>
            <div className="relative rounded-[32px] overflow-hidden shadow-xl border-4 border-white aspect-[4/5] bg-pink-100 max-w-sm mx-auto lg:mx-0">
              {featuredSet.image ? (
                <img
                  src={featuredSet.image}
                  alt={featuredSet.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[#64263C]">
                  <ImageIcon className="w-10 h-10 opacity-40" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 text-white">
                <span className="text-[10px] uppercase font-bold tracking-widest text-[#D6B477] block">
                  {featuredSet.label || DEFAULT_FEATURED.label}
                </span>
                <div className="font-serif font-bold text-xl sm:text-2xl drop-shadow-sm">
                  {featuredSet.title || DEFAULT_FEATURED.title}
                </div>
              </div>
            </div>
          </div>

          {/* Controls */}
          <div className="lg:col-span-7 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#242124] uppercase tracking-wider mb-1">
                  Top Small Label
                </label>
                <input
                  type="text"
                  value={featuredSet.label}
                  placeholder="Featured Signature Set"
                  onChange={(e) => setFeaturedSet((prev) => ({ ...prev, label: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl border border-pink-200 text-sm text-[#242124] focus:outline-none focus:ring-2 focus:ring-[#64263C]/30"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#242124] uppercase tracking-wider mb-1">
                  Set Title
                </label>
                <input
                  type="text"
                  value={featuredSet.title}
                  placeholder="Glazed Goddess Almond"
                  onChange={(e) => setFeaturedSet((prev) => ({ ...prev, title: e.target.value }))}
                  className="w-full px-4 py-2.5 rounded-xl border border-pink-200 text-sm text-[#242124] focus:outline-none focus:ring-2 focus:ring-[#64263C]/30"
                />
              </div>
            </div>

            {/* Upload or Paste URL */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label
                className="p-4 rounded-2xl flex flex-col items-center justify-center cursor-pointer transition-all text-center"
                style={{
                  border: "2px dashed #C084FC",
                  backgroundColor: "#FAF5FF",
                  color: "#581C87"
                }}
              >
                {uploadingKey === "hero" ? (
                  <>
                    <RefreshCw className="w-6 h-6 mb-1" style={{ color: "#7E22CE" }} />
                    <span className="text-xs font-bold" style={{ color: "#581C87" }}>Uploading...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-6 h-6 mb-1" style={{ color: "#7E22CE" }} />
                    <span className="text-xs font-bold" style={{ color: "#581C87" }}>Upload Photo to ImageKit</span>
                    <span className="text-[10px] text-gray-500 mt-0.5">Select from PC or Phone</span>
                  </>
                )}
                <input
                  ref={heroFileRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadHeroImage}
                  disabled={uploadingKey !== null}
                  className="hidden"
                />
              </label>

              <div className="p-4 rounded-2xl bg-pink-50/30 border border-pink-200 flex flex-col justify-center">
                <label className="text-xs font-bold text-[#242124] mb-1.5">
                  Or Paste Image URL / Path:
                </label>
                <input
                  type="text"
                  value={featuredSet.image}
                  placeholder="https://ik.imagekit.io/... or /images/hero_nail.jpg"
                  onChange={(e) => setFeaturedSet((prev) => ({ ...prev, image: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-pink-200 text-xs text-[#242124] focus:outline-none focus:ring-2 focus:ring-[#64263C]/30 bg-white"
                />
              </div>
            </div>

            {/* Quick Pick from Existing Nail Sets */}
            {products.length > 0 && (
              <div>
                <span className="text-xs font-bold text-[#242124] uppercase tracking-wider block mb-2">
                  Or Quick-Pick an Existing Nail Set:
                </span>
                <div className="flex flex-wrap gap-2">
                  {products.map((prod) => {
                    const isSelected = featuredSet.image === prod.image && featuredSet.title === prod.name;
                    return (
                      <button
                        key={prod.id || prod.customId}
                        type="button"
                        onClick={() => handlePickProduct(prod)}
                        className={`flex items-center gap-2 pr-3 p-1 rounded-full border text-xs font-semibold transition-all ${
                          isSelected
                            ? "border-[#64263C] bg-[#64263C] text-white shadow-sm"
                            : "border-pink-200 bg-[#FFF9F5] text-[#64263C] hover:bg-pink-100"
                        }`}
                      >
                        <img
                          src={prod.image}
                          alt={prod.name}
                          className="w-7 h-7 rounded-full object-cover shrink-0 border border-white"
                        />
                        <span className="truncate" style={{ maxWidth: "160px" }}>{prod.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SECTION 2: FEATURED COLLECTIONS COVER PHOTOS */}
      <div className="bg-white p-5 sm:p-8 rounded-3xl border border-pink-200 shadow-sm">
        <div className="mb-6">
          <h3 className="font-serif font-bold text-xl text-[#64263C] flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-[#D6B477]" />
            <span>2. Featured Collections Cover Photos</span>
          </h3>
          <p className="text-xs text-[#5A5255] mt-0.5">
            Upload a new cover photo or paste a URL for any collection card on the Home page.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURED_COLLECTIONS.map((coll) => {
            const currentUrl = collectionCovers[coll.id] || coll.image;
            const isCustom = Boolean(collectionCovers[coll.id]);
            const isUploadingThis = uploadingKey === coll.id;

            return (
              <div
                key={coll.id}
                className="rounded-2xl border border-pink-200 overflow-hidden bg-[#FFF9F5] flex flex-col"
              >
                <div className="relative h-40 bg-pink-50 overflow-hidden">
                  <img
                    src={currentUrl}
                    alt={coll.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3 text-white">
                    <div className="font-serif font-bold text-base leading-tight">
                      {coll.title}
                    </div>
                  </div>
                  {isCustom && (
                    <button
                      type="button"
                      onClick={() => handleResetCollectionCover(coll.id)}
                      className="absolute top-2 right-2 px-2 py-1 rounded-full bg-white/90 text-[#64263C] text-[10px] font-bold shadow flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset</span>
                    </button>
                  )}
                </div>

                <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                  <input
                    type="text"
                    value={collectionCovers[coll.id] || ""}
                    placeholder={coll.image}
                    onChange={(e) =>
                      setCollectionCovers((prev) => ({ ...prev, [coll.id]: e.target.value }))
                    }
                    className="w-full px-3 py-1.5 rounded-xl border border-pink-200 text-[11px] text-[#242124] bg-white focus:outline-none focus:ring-1 focus:ring-[#64263C]"
                  />

                  <label
                    className="w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    style={{
                      border: "1px solid #D8B4FE",
                      backgroundColor: "#FAF5FF",
                      color: "#581C87"
                    }}
                  >
                    {isUploadingThis ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Uploading...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload Cover Photo</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleUploadCollectionCover(coll.id, e)}
                      disabled={uploadingKey !== null}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default AdminHomepageManager;
