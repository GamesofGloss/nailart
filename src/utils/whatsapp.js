// ============================================================================
// GAMES OF GLOSS — WHATSAPP ORDER & ENQUIRY INTEGRATION
// Formats direct click-to-chat links with prefilled styling and order details
// ============================================================================

import { BRAND_CONFIG } from "../config/brandConfig.js";
import { ART_LEVELS, COLORS, LOOKS, OCCASIONS, answerLabel } from "./quizMatch.js";

/**
 * Opens a WhatsApp chat with the message typed in, with the shop unless another number is given.
 * Don't shorten this to wa.me: its redirect replaces every emoji with "\uFFFD".
 */
export const createWhatsAppUrl = (message, phone = BRAND_CONFIG.whatsappNumber) =>
  `https://api.whatsapp.com/send?phone=${phone.replace(/\D/g, "")}&text=${encodeURIComponent(message)}`;

/**
 * 1. Single Product Direct Order Link
 */
export const createProductOrderUrl = ({ product, selectedShape, selectedLength, selectedSize = "M" }) => {
  const shape = selectedShape || product.shape;
  const length = selectedLength || product.defaultLength;
  const size = selectedSize || "M";

  const message = `Hi Games of Gloss! 💅🏻✨

I would love to order the *${product.name}* press-on nail set!

🛍️ *Order Summary:*
• Item: ${product.name} (${product.finish})
• Price: ₹${product.price} (MRP: ₹${product.originalPrice})
• Shape: ${shape}
• Length: ${length}
• Size: ${size}
• Includes: Complete Luxury Application Prep Kit

Please confirm availability and share payment & delivery details. Thank you! 💌`;

  return createWhatsAppUrl(message);
};

/**
 * 2. Quiz Consultation & Recommendation Order Link
 */
export const createQuizResultsOrderUrl = ({ vibe, answers, sets }) => {
  const names = (list, ids) => (ids || []).map((id) => answerLabel(list, id)).join(", ");
  const lines = [
    ["Look", names(LOOKS, answers.looks)],
    ["Colours", names(COLORS, answers.colors)],
    ["Nail art", answerLabel(ART_LEVELS, answers.art)],
    ["For", answerLabel(OCCASIONS, answers.occasion)],
    ["Length", answers.length],
    ["Shape", answers.shape],
    ["Budget", answers.budget && `up to ₹${answers.budget}`]
  ].filter(([, value]) => value);

  const message = `Hi Games of Gloss! 💅🏻✨

I took the nail vibe quiz and I'm *${vibe}*
${lines.map(([label, value]) => `• ${label}: ${value}`).join("\n") || "• I'm open to anything"}

💖 *My matches:*
${sets.map(({ product }, i) => `${i + 1}. ${product.name} (₹${product.price})`).join("\n") || "None yet"}

Can you help me choose and find my size? 💌`;

  return createWhatsAppUrl(message);
};

/**
 * 3. Custom Bespoke Order Enquiry Link
 */
export const createCustomOrderUrl = ({ shape, length, size, aesthetic, inspirationNote, budget }) => {
  const message = `Hi Games of Gloss Atelier! 💅🏻🎨

I would love to commission a *1-on-1 Bespoke Custom Press-On Nail Set*!

📋 *My Custom Requirements:*
• Preferred Shape: ${shape || "Almond"}
• Preferred Length: ${length || "Medium"}
• My Nail Size: ${size || "M (or Custom mm)"}
• Desired Aesthetic: ${aesthetic || "Custom Art / Pinterest Inspo"}
• Approximate Budget: ${budget || "Flexible"}
• Inspo Notes: ${inspirationNote || "I will share reference photos & screenshots here!"}

I am attaching my reference photos in this chat. Please let me know the quote and timeline! ✨`;

  return createWhatsAppUrl(message);
};

/**
 * 4. General Support / Sizing Consultation Link
 */
export const createSupportUrl = (topic = "General Inquiry") => {
  const message = `Hi Games of Gloss! 💌

I have a question regarding: *${topic}*.

Could you please guide me? Thank you! 💅🏻`;

  return createWhatsAppUrl(message);
};

/**
 * 5. Full Bag / Cart Checkout Link
 */
export const createCartCheckoutUrl = (cartItems, totalAmount) => {
  const itemsList = cartItems
    .map((item, idx) => {
      const qty = Number(item.quantity) || 1;
      const lineTotal = (Number(item.price) || 0) * qty;
      const details =
        item.type === "jewellery" || (!item.selectedShape && !item.shape)
          ? `Category: ${item.category || "Jewellery"} | Material: ${item.material || "Free Size"}`
          : `Shape: ${item.selectedShape || item.shape || "Almond"} | Length: ${item.selectedLength || item.defaultLength || "Medium"} | Size: ${item.selectedSize || "M"}`;
      return `${idx + 1}. *${item.name}* (Qty: ${qty})
   • ${details}
   • Price: ₹${lineTotal}`;
    })
    .join("\n\n");

  const message = `Hi Games of Gloss! 🛍️💅🏻

I'd like to place an order for my shopping bag:

${itemsList}

💵 *Total Order Value:* ₹${totalAmount}
📦 *Delivery Address:* (I will provide my full address and pin code below)

Please share UPI / payment details to confirm my order! ✨`;

  return createWhatsAppUrl(message);
};
