const OWN_PHOTO = /^\/images\/(\w+_nail)\.jpg$/;

/**
 * The address of a lighter copy of a photo. Width is 640 or 1080, the sizes in public/images/light.
 * ImageKit and Unsplash make the copy themselves when the address asks for a width.
 */
export const lightPhoto = (src, width) => {
  if (typeof src !== "string") return src;
  const own = src.match(OWN_PHOTO);
  if (own) return `/images/light/${own[1]}-${width}.webp`;
  if (!src.startsWith("https://")) return src;

  let url;
  try {
    url = new URL(src);
  } catch {
    return src;
  }
  if (url.hostname === "ik.imagekit.io" && !src.includes("tr:") && !url.searchParams.has("tr")) {
    return `${src}${url.search ? "&" : "?"}tr=w-${width},c-at_max,q-80`;
  }
  if (url.hostname === "images.unsplash.com") {
    url.searchParams.set("w", width);
    return url.href;
  }
  return src;
};
