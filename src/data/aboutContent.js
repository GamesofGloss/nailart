// The About page's built-in wording and photos, and "What's in the box" (which shows on the homepage).
// Anything the admin changes is saved in site settings and wins over this.
export const DEFAULT_ABOUT = {
  open1: "A Little Gloss.",
  open2: "A Lot of",
  open3: "Glam.",
  welcome:
    "Welcome to Games of Gloss, your destination for handcrafted press-on nails, statement jewellery and little luxuries. Thoughtfully curated to celebrate your individuality, elevate your everyday style and add a touch of glamour to every moment.",
  openPhoto: "/images/about/blushcrush.webp",
  bornTitle: "Born from a love for beauty & self-expression.",
  bornText:
    "Games of Gloss brings together thoughtfully curated nail essentials, stunning press-on nails and chic accessories designed to make every look feel special.",
  belief:
    "We believe beauty lies in the little details: a perfectly styled set of nails, an accessory that completes your outfit, or a little something that makes you feel confident and beautiful.",
  madePhoto: "/images/about/custom.webp",
  made1:
    "Our collection is created for the girl who loves to express herself, experiment with her style and add a touch of glamour to her everyday life.",
  made2:
    "From statement nails to everyday accessories, every piece is chosen to help you celebrate your individuality without compromising on style or affordability.",
  promiseTitle: "The Games of Gloss",
  promiseScript: "Promise",
  promise1Photo: "/images/about/coquette.webp",
  promise1Title: "The Little Details",
  promise1Text:
    "A perfectly styled set of nails and chic accessories curated to complete your outfit and make you feel confident every single time.",
  promise1Tag: "Thoughtfully curated",
  promise2Photo: "/images/about/mocha.webp",
  promise2Title: "Style & Affordability",
  promise2Text:
    "From statement nails to everyday essentials, every piece is chosen to celebrate your individuality without compromising on quality or budget.",
  promise2Tag: "Affordable glamour",
  promise3Photo: "/images/about/sugar.webp",
  promise3Title: "Fun, Personal & Accessible",
  promise3Text:
    "We believe that feeling beautiful should be fun, personal and accessible, empowering you to experiment and express your style effortlessly.",
  promise3Tag: "Effortless self-expression",
  layersTitle: "What goes into every nail",
  layer1Title: "Triple-Cured Resin",
  layer1Text:
    "We never use cheap brittle plastic. Our nails are molded from high-impact soft gel that flexes to fit your natural curve and won't crack.",
  layer2Title: "Cruelty-Free & Non-Toxic",
  layer2Text:
    "All our gel polishes and adhesives are 10-Free, vegan, and formulated without formaldehyde or harsh chemical fumes.",
  layer3Title: "Sizing Guarantee",
  layer3Text:
    "Not sure about fit? Our WhatsApp concierge guides you every step of the way, offering custom measurements for a 100% tailor-made fit.",
  boxTitle: "What's in the box?",
  boxIntro: "Every set arrives in a beautiful keepsake box, packed with all you need for salon nails at home.",
  box1Title: "10 press-on nails",
  box1Text: "Handcrafted, and yours to wear again and again",
  box2Title: "Adhesive tabs",
  box2Text: "For a secure and comfortable fit",
  box3Title: "Nail glue",
  box3Text: "For a long-lasting and strong hold",
  box4Title: "Buffer",
  box4Text: "Gently smoothens your natural nails",
  box5Title: "Nail filer",
  box5Text: "To shape and refine your nails",
  box6Title: "Cuticle pusher",
  box6Text: "To gently push back cuticles for a clean look",
  boxNote: "Plus alcohol prep pads, to wipe your nails clean before you start.",
  noteText: "At Games of Gloss, we believe that feeling beautiful should be fun, personal and accessible.",
  noteEm: "Because you deserve to feel like your most glamorous self, every single day.",
  noteLove: "With love,",
  noteSigned: "Team Games of Gloss 💌",
  faqTitle: "Frequently asked questions",
  faqIntro: "Everything you need to know about wear time, sizing, and care.",
  endTitle: "Find the set that feels like",
  endScript: "you"
};

// In an answer, a line that starts with "- " is shown as a small label
export const DEFAULT_FAQS = [
  {
    id: "1",
    question: "How long do Games of Gloss press-ons last?",
    answer:
      "With our salon liquid glue, your set will stay securely locked for 2 to 3 weeks (perfect for long vacations or events). With our jelly adhesive tabs, they last 3 to 5 days, making them ideal for weekends or photo shoots. Plus, using tabs allows you to reuse the nails up to 5 times!"
  },
  {
    id: "2",
    question: "Will press-on nails damage my natural nail beds?",
    answer:
      "No! Unlike acrylics or electric drill removals at salons that thin your natural keratin, Games of Gloss nails are removed gently with warm water, soap, and cuticle oil. Your natural nails remain 100% healthy, strong, and intact."
  },
  {
    id: "3",
    question: "Are the nails reusable?",
    answer:
      "Yes! When applied with adhesive tabs, they peel off cleanly and can be worn up to 5 times. When applied with glue, any glue buildup can be gently buffed away using the included buffer, allowing multiple re-applications."
  },
  {
    id: "4",
    question: "What if none of the standard sizes (XS, S, M, L) fit me?",
    answer:
      "We offer completely custom millimeter sizing at no extra charge! Simply measure your nail beds using our Sizing Guide and send your 5 measurements via WhatsApp when placing your order."
  },
  {
    id: "5",
    question: "What comes in each Games of Gloss package?",
    answer: `Every Games of Gloss set arrives in a beautiful keepsake box, thoughtfully packed with everything you need for your perfect nail transformation.
- 10 handcrafted press-on nails
- Professional nail glue
- Double-sided adhesive glue tabs
- 1 nail buffer
- 1 nail filer
- 1 cuticle pusher
- Alcohol prep pad(s)
Everything you need to achieve a gorgeous, salon-inspired manicure from the comfort of your home. 💅`
  }
];

export const aboutText = (settings) => {
  const text = { ...DEFAULT_ABOUT };
  for (const [key, value] of Object.entries(settings?.aboutText || {})) {
    if (value?.trim()) text[key] = value;
  }
  return text;
};

export const aboutFaqs = (settings) => settings?.faqs || DEFAULT_FAQS;
