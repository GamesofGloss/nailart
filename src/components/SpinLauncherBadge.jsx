import React from "react";

// Laptops only: phones and iPads have the wheel in the bottom bar
export const SpinLauncherBadge = ({ onClick }) => (
  <button type="button" className="spin-badge" onClick={onClick}>
    <span className="mini-wheel" />
    Spin &amp; win
  </button>
);

export default SpinLauncherBadge;
