import React from "react";

/** A real link that moves without reloading. Opening it in a new tab still works. */
export const PageLink = ({ to, onGo, children, ...props }) => (
  <a
    {...props}
    href={to}
    onClick={(e) => {
      e.stopPropagation();
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      onGo();
    }}
  >
    {children}
  </a>
);
