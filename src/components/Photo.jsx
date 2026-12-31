import React, { useState } from "react";
import { lightPhoto } from "../utils/lightPhoto.js";

/** A photo no bigger than its spot needs. If the light copy can't load, the original shows instead. */
export const Photo = ({ src, isLarge = false, ...props }) => {
  const [failed, setFailed] = useState("");
  const light = lightPhoto(src, isLarge ? 1080 : 640);
  const url = failed === light ? src : light;
  return <img decoding="async" {...props} src={url} onError={url === src ? undefined : () => setFailed(light)} />;
};
