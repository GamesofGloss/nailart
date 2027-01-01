const LISTS = ["availableShapes", "availableLengths", "availableSizes"];

/** A set that's already made: one shape, one length, one size, and nothing for the customer to pick */
export const isReadyMade = (product) => LISTS.every((list) => product[list]?.length === 1);
