// Defaults + helpers for non-course products (events, locked content, payment pages)
export const PRODUCT_DEFAULTS = {
  event: {
    title: "Your event title here",
    data: {
      coverImages: [], coverVideo: "",
      description: "Describe your event — purpose, key activities, notable speakers. Make it engaging.",
      buttonText: "Register now",
      startsAt: "", endsAt: "",
      mode: "online", venue: "", joinLink: "",
      priceMode: "fixed", price: 199, capacity: 0,
      accent: "#2E6EF7"
    }
  },
  locked: {
    title: "Untitled locked content",
    data: {
      category: "Other",
      teaser: "Unlock this content to view it.",
      message: "", images: [], files: [], videoUrl: "",
      price: 99, accent: "#2E6EF7", buttonText: "Unlock now"
    }
  },
  payment: {
    title: "Your payment page title here",
    data: {
      // A payment page is now built exactly like a course page: cover media,
      // a rich description, highlights, FAQs and a sticky buy card.
      coverImages: [], coverVideo: "",
      subtitle: "",
      description: "Describe your page so buyers know what they're paying for. Include what's included, who it's for and what happens after payment.",
      highlights: [],
      faqs: [],
      // Digital-product delivery: any number of download links (Google Drive,
      // Dropbox, direct URLs…). Shown to the buyer right after they pay.
      fileLinks: [],
      collectName: true, collectPhone: true, collectNote: false,
      noteLabel: "Anything we should know?",
      successMessage: "Payment received. Thank you!",
      priceMode: "fixed", price: 499, minPrice: 99,
      buttonText: "Get it now", accent: "#2E6EF7"
    }
  },
  // A digital product (template, video pack, music, docs…). It is stored as a
  // "payment" row with data.kind = "digital", so it needs no database change,
  // but it has its own editor, sales page and buy-once behaviour.
  digital: {
    title: "Untitled digital product",
    data: {
      kind: "digital",
      category: "Other",
      coverImages: [], coverVideo: "",
      subtitle: "",
      description: "",
      highlights: [],
      faqs: [],
      fileLinks: [],
      sampleUrl: "",
      priceMode: "fixed", price: 199, minPrice: 49,
      termsEnabled: false, terms: "", refundPolicy: "",
      successMessage: "Payment received. Thank you!",
      accessNote: "", supportContact: "",
      buttonText: "Buy now", accent: "#2E6EF7"
    }
  },
  book: {
    title: "Untitled book",
    data: {
      coverImages: [], coverVideo: "",
      author: "",
      subtitle: "",
      description: "What's this book about? Who is it for?",
      // Same shape as a course: bullet points + FAQs render on the sales page.
      highlights: [],
      faqs: [],
      pages: 0, format: "PDF",
      fileUrl: "", fileName: "",
      priceMode: "fixed", price: 199, minPrice: 49,
      buttonText: "Buy & download", accent: "#2E6EF7"
    }
  }
};

export const TYPE_META = {
  course:  { label: "Course",        publicPath: "/c" },
  event:   { label: "Event",         publicPath: "/e" },
  locked:  { label: "Locked content", publicPath: "/l" },
  payment: { label: "Payment page",  publicPath: "/p" },
  book:    { label: "Book",          publicPath: "/b" },
  booking: { label: "Booking",       publicPath: "/book" }
};

export const DIGITAL_CATEGORIES = [
  "Template", "Images / Photos", "Video", "Music / Audio", "Document / PDF", "Notes",
  "Spreadsheet", "Design assets", "Preset", "Software / Code", "Bundle", "Other"
];

/** Is this product row a digital product (rather than a plain payment page)? */
export const isDigital = (product) => product?.type === "payment" && product?.data?.kind === "digital";

/** Terms the buyer must accept before paying, or "" when there are none. */
export function requiredTerms(data) {
  return data?.termsEnabled ? String(data.terms || "").trim() : "";
}

/** Effective fixed price honouring an "Offer discounted price" toggle, exactly
 *  like a course: `price` is the original, `discountPrice` is what's charged. */
function effectivePrice(d) {
  return d.discountEnabled && Number(d.discountPrice) > 0 ? Number(d.discountPrice) : (Number(d.price) || 0);
}

/** The selling price shown/charged (before pwyw override). */
export function productPrice(type, data) {
  const d = data || {};
  if (type === "event")  return d.priceMode === "free" ? 0 : effectivePrice(d);
  if (type === "locked") return effectivePrice(d);
  if (type === "payment" && d.priceMode === "free") return 0;
  if (type === "payment") return d.priceMode === "pwyw" ? (Number(d.minPrice) || 0) : effectivePrice(d);
  if (type === "book") return d.priceMode === "pwyw" ? (Number(d.minPrice) || 0) : effectivePrice(d);
  return 0;
}

/** The struck-through original price when a discount is active, else 0. */
export function productMrp(type, data) {
  const d = data || {};
  if (d.priceMode === "pwyw" || d.priceMode === "free") return 0;
  if (d.discountEnabled && Number(d.discountPrice) > 0 && Number(d.price) > Number(d.discountPrice)) return Number(d.price);
  return 0;
}

/** Find an active coupon on a product by code (case-insensitive). */
export function findProductCoupon(data, code) {
  if (!code) return null;
  return (data?.coupons || []).find((x) => x.code === String(code).toUpperCase() && x.active) || null;
}

/** Rupees to actually charge, honouring free/pwyw/discount. Used by checkout. */
export function productChargeRupees(type, data, { pwywAmount } = {}) {
  const d = data || {};
  if (type === "event") return d.priceMode === "free" ? 0 : effectivePrice(d);
  if (type === "locked") return effectivePrice(d);
  if (type === "book" || type === "payment") {
    if (type === "payment" && d.priceMode === "free") return 0;
    if (d.priceMode === "pwyw") return Math.max(Number(d.minPrice) || 1, Number(pwywAmount) || 0);
    return effectivePrice(d);
  }
  return effectivePrice(d);
}
