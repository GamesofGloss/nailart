// Edited from both the homepage and the About page editors
export const LAYERS_SHEET = {
  title: "What goes into every nail",
  savedIn: "aboutText", // where the site settings keep these words
  hint: "It shows on the homepage and the About page. Customers rely on these, so only say what's true of your nails.",
  fields: [["layersTitle", "Title", 60], ...[1, 2, 3].flatMap((n) => [[`layer${n}Title`, `Layer ${n}`, 60], [`layer${n}Text`, `About layer ${n}`, 300]])]
};
