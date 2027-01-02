import React, { Fragment } from "react";

/** The small line under a set's name, with a gold dot between its parts */
export const CardLine = ({ parts }) => parts.length > 0 && (
  <p className="product-fits">{parts.map((part) => <Fragment key={part}><span>{part}</span> </Fragment>)}</p>
);
