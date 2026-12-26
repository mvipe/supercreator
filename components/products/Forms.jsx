"use client";
import { useRef, useState } from "react";
import { Field, RadioCard, Switch } from "@/components/ui";
import { slugify, uploadImage } from "@/lib/courseModel";
import LinkAdd from "@/components/LinkAdd";
import { linkLabel } from "@/lib/driveLink";
import { useAuth } from "@/components/AuthProvider";
import { DIGITAL_CATEGORIES, isDigital } from "@/lib/products";

function SlugField({ product, patch, prefix }) {
  return (
    <Field label="Page URL" required hint="Required before publishing">
      <div className="flex overflow-hidden rounded-[10px] border border-line focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20">
        <span className="flex items-center border-r border-line bg-paper px-3 text-sm text-inkmuted">{prefix}</span>
        <input className="w-full px-3.5 py-2.5 text-sm outline-none" value={product.slug || ""}
          onChange={(e) => patch({ slug: slugify(e.target.value) || null })} />
      </div>
    </Field>
  );
}

function ImagesField({ label, images = [], onChange }) {
  const { user } = useAuth();
  const [up, setUp] = useState(false);
  async function onFiles(files) {
    if (!files?.length) return;
    setUp(true);
    try {
      const urls = [...images];
      for (const f of Array.from(files)) urls.push(await uploadImage(user.id, f));
      onChange(urls);
    } finally { setUp(false); }
  }
  return (
    <Field label={label} hint="1280 × 720 recommended · up to 10 MB each">
      <div className="flex flex-wrap items-center gap-2">
        {images.map((u, i) => (
          <div key={u} className="group relative h-16 w-24 overflow-hidden rounded-lg border border-line">
            <img src={u} alt="" className="h-full w-full object-cover" />
            <button type="button" onClick={() => onChange(images.filter((_, j) => j !== i))}
              className="absolute right-1 top-1 hidden rounded bg-black/60 px-1.5 text-xs text-white group-hover:block">✕</button>
          </div>
        ))}
        <label className="flex h-16 w-24 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-line text-xs text-inkmuted hover:border-brand hover:text-brand">
          {up ? "…" : "+ Upload"}
          <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => onFiles(e.target.files)} />
        </label>
        <LinkAdd kind="image" label="🔗 Drive link" onAdd={(url) => onChange([...images, url])} />
      </div>
    </Field>
  );
}

/** "Offer discounted price" toggle — identical UX to the course pricing tab.
 *  The main price field is the ORIGINAL; the discounted price is what's charged
 *  and the original shows struck-through with a % off badge. */
function DiscountFields({ d, patchData }) {
  return (
    <>
      <label className="flex cursor-pointer items-center gap-3">
        <input type="checkbox" className="h-4 w-4 accent-brand" checked={!!d.discountEnabled}
          onChange={(e) => patchData({ discountEnabled: e.target.checked })} />
        <span className="text-sm font-semibold">Offer discounted price</span>
      </label>
      {d.discountEnabled && (
        <Field label="Discounted price (₹)" hint="Shown with the original price struck through">
          <input className="input" type="number" min="0" value={d.discountPrice || 0}
            onChange={(e) => patchData({ discountPrice: Number(e.target.value) })} />
        </Field>
      )}
    </>
  );
}

/** Discount coupons, same as the course pricing tab. Stored on product.data.coupons.
 *  Buyers enter a code at checkout for a % off. */
function CouponsField({ d, patchData }) {
  const [draft, setDraft] = useState({ code: "", percentOff: 10 });
  const coupons = d.coupons || [];
  function add() {
    const code = draft.code.trim().toUpperCase();
    if (!code) return;
    if (coupons.some((c) => c.code === code)) { alert("That code already exists."); return; }
    patchData({ coupons: [...coupons, { code, percentOff: Math.min(100, Math.max(1, Number(draft.percentOff))), active: true }] });
    setDraft({ code: "", percentOff: 10 });
  }
  return (
    <Field label="Discount coupons" hint="Buyers enter these at checkout for a % off">
      <div className="space-y-2">
        {coupons.map((c, i) => (
          <div key={c.code} className="flex items-center gap-3 rounded-lg bg-paper px-3 py-2">
            <span className="rounded bg-brand-soft px-2 py-1 font-mono text-sm font-bold text-brand-dark">{c.code}</span>
            <span className="text-sm">{c.percentOff}% off</span>
            <label className="ml-auto flex items-center gap-2 text-xs font-semibold">
              Active
              <Switch on={c.active} onChange={(v) => patchData({ coupons: coupons.map((x, j) => j === i ? { ...x, active: v } : x) })} />
            </label>
            <button type="button" className="text-xs font-semibold text-danger"
              onClick={() => patchData({ coupons: coupons.filter((_, j) => j !== i) })}>✕</button>
          </div>
        ))}
        <div className="flex gap-2">
          <input className="input uppercase" placeholder="CODE" value={draft.code} onChange={(e) => setDraft({ ...draft, code: e.target.value })} />
          <input className="input w-24 shrink-0" type="number" min="1" max="100" value={draft.percentOff} onChange={(e) => setDraft({ ...draft, percentOff: e.target.value })} />
          <span className="flex items-center text-sm text-inkmuted">%</span>
          <button type="button" className="btn-ghost shrink-0" onClick={add}>+ Add</button>
        </div>
      </div>
    </Field>
  );
}

/** Bullet-point highlights — the "What's included" list a course page has. */
function HighlightsField({ d, patchData, label = "What's included", hint = "One bullet per line — shown as a checklist on the page" }) {
  const list = d.highlights || [];
  return (
    <Field label={label} hint={hint}>
      <div className="space-y-2">
        {list.map((h, i) => (
          <div key={i} className="flex gap-2">
            <input className="input" value={h}
              onChange={(e) => patchData({ highlights: list.map((x, j) => (j === i ? e.target.value : x)) })} />
            <button type="button" className="shrink-0 px-2 text-sm font-semibold text-danger"
              onClick={() => patchData({ highlights: list.filter((_, j) => j !== i) })}>✕</button>
          </div>
        ))}
        <button type="button" className="btn-ghost" onClick={() => patchData({ highlights: [...list, ""] })}>+ Add point</button>
      </div>
    </Field>
  );
}

/** FAQ accordion, same as the course sales page. */
function FaqField({ d, patchData }) {
  const list = d.faqs || [];
  const set = (i, patch) => patchData({ faqs: list.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  return (
    <Field label="FAQs" hint="Answer the questions buyers ask before paying">
      <div className="space-y-3">
        {list.map((f, i) => (
          <div key={i} className="space-y-2 rounded-lg border border-line p-3">
            <div className="flex gap-2">
              <input className="input" placeholder="Question" value={f.q || ""} onChange={(e) => set(i, { q: e.target.value })} />
              <button type="button" className="shrink-0 px-2 text-sm font-semibold text-danger"
                onClick={() => patchData({ faqs: list.filter((_, j) => j !== i) })}>✕</button>
            </div>
            <textarea className="input min-h-[60px]" placeholder="Answer" value={f.a || ""} onChange={(e) => set(i, { a: e.target.value })} />
          </div>
        ))}
        <button type="button" className="btn-ghost" onClick={() => patchData({ faqs: [...list, { q: "", a: "" }] })}>+ Add FAQ</button>
      </div>
    </Field>
  );
}

/**
 * Digital-product delivery links. A creator can add as many as they like
 * (Google Drive, Dropbox, a direct URL…). Buyers see them right after paying.
 * Stored on product.data.fileLinks as [{ label, url }].
 */
function FileLinksField({ d, patchData, allowUpload = false }) {
  const list = d.fileLinks || [];
  const { user } = useAuth();
  const [up, setUp] = useState(false);
  // Always append to the latest list, even if it was edited during an upload.
  const latest = useRef(list);
  latest.current = list;
  async function onFiles(e) {
    const files = Array.from(e.target.files || []);
    e.target.value = ""; // lets the same file be picked again
    if (!files.length) return;
    setUp(true);
    try {
      for (const f of files) {
        if (f.size > 100 * 1024 * 1024) {
          alert(`"${f.name}" is over 100 MB. Add it as a Google Drive / download link instead.`);
          continue;
        }
        const url = await uploadImage(user.id, f); // storage accepts any file type
        latest.current = [...latest.current, { label: f.name, url }];
        patchData({ fileLinks: latest.current });
      }
    } catch (ex) {
      alert("Upload failed: " + ex.message);
    } finally { setUp(false); }
  }
  const set = (i, patch) => patchData({ fileLinks: list.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  return (
    <Field label="Files to deliver" required={allowUpload}
      hint={allowUpload
        ? "Images, videos, music, docs, zips — upload up to 100 MB each, or add links. Buyers get them right after payment."
        : "Add unlimited download links — buyers get them right after payment"}>
      <div className="space-y-2">
        {list.map((f, i) => (
          <div key={i} className="space-y-2 rounded-lg border border-line p-3">
            <div className="flex gap-2">
              <input className="input" placeholder="File name (e.g. Chapter 1.pdf)" value={f.label || ""}
                onChange={(e) => set(i, { label: e.target.value })} />
              <button type="button" className="shrink-0 px-2 text-sm font-semibold text-danger"
                onClick={() => patchData({ fileLinks: list.filter((_, j) => j !== i) })}>✕</button>
            </div>
            <input className="input" type="url" placeholder="https://drive.google.com/…  or any download link"
              value={f.url || ""} onChange={(e) => set(i, { url: e.target.value })} />
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          {allowUpload && (
            <label className={`btn-ghost cursor-pointer ${up ? "pointer-events-none opacity-60" : ""}`}>
              {up ? "Uploading…" : "+ Upload files"}
              <input type="file" multiple className="hidden" disabled={up} onChange={onFiles} />
            </label>
          )}
          <button type="button" className="btn-ghost" onClick={() => patchData({ fileLinks: [...list, { label: "", url: "" }] })}>
            + Add file link
          </button>
        </div>
        <p className="text-[11px] text-inkmuted">For Google Drive, set sharing to “Anyone with the link”.</p>
      </div>
    </Field>
  );
}

const SAMPLE_TERMS = `1. This product is for your personal use. You may not resell, share or redistribute the files.
2. Files are delivered digitally, right after payment. Nothing is shipped.
3. Please check the description and system requirements before you buy.
4. All content remains the property of the creator.`;

/** Optional terms the buyer must tick at checkout, plus a refund policy. */
function TermsField({ d, patchData }) {
  return (
    <div className="space-y-4 rounded-card border border-line p-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="text-sm font-bold">Terms &amp; conditions</div>
          <p className="mt-0.5 text-xs text-inkmuted">Buyers must accept these before they can pay</p>
        </div>
        <Switch on={d.termsEnabled} onChange={(termsEnabled) => patchData({ termsEnabled })} />
      </div>
      {d.termsEnabled && (
        <Field label="Your terms" required>
          <textarea className="input min-h-[150px]" placeholder="Usage rights, delivery, restrictions…"
            value={d.terms || ""} onChange={(e) => patchData({ terms: e.target.value })} />
          {!String(d.terms || "").trim() && (
            <button type="button" className="btn-ghost mt-2" onClick={() => patchData({ terms: SAMPLE_TERMS })}>Start from a sample</button>
          )}
        </Field>
      )}
      <Field label="Refund policy" hint="Optional — shown on the page">
        <textarea className="input min-h-[70px]" placeholder="e.g. No refunds once the files are downloaded."
          value={d.refundPolicy || ""} onChange={(e) => patchData({ refundPolicy: e.target.value })} />
      </Field>
    </div>
  );
}

/* ---------------- DIGITAL PRODUCT FORM ---------------- */
function DigitalForm({ product, patch, patchData }) {
  const d = product.data;
  return (
    <div className="space-y-6">
      <h2 className="font-display text-xl font-bold">Sell your digital product</h2>
      <Field label="Product title" required counter={`${product.title.length}/75`}>
        <input className="input" maxLength={75} value={product.title} onChange={(e) => patch({ title: e.target.value })} />
      </Field>
      <Field label="Product type">
        <select className="input" value={d.category || "Other"} onChange={(e) => patchData({ category: e.target.value })}>
          {DIGITAL_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </Field>
      <Field label="Subtitle" hint="One short line under the title (optional)">
        <input className="input" maxLength={120} value={d.subtitle || ""} onChange={(e) => patchData({ subtitle: e.target.value })} />
      </Field>
      <ImagesField label="Cover images" images={d.coverImages || []} onChange={(coverImages) => patchData({ coverImages })} />
      <Field label="Or add a video link" hint="YouTube or Vimeo — shown before the images">
        <input className="input" placeholder="https://youtu.be/…" value={d.coverVideo || ""} onChange={(e) => patchData({ coverVideo: e.target.value })} />
      </Field>
      <Field label="Description" required>
        <textarea className="input min-h-[130px]" placeholder="What is it, who is it for, and what does the buyer get?"
          value={d.description || ""} onChange={(e) => patchData({ description: e.target.value })} />
      </Field>
      <HighlightsField d={d} patchData={patchData} />

      <FileLinksField d={d} patchData={patchData} allowUpload />
      <Field label="Free sample link" hint="Optional — anyone can open this before buying">
        <input className="input" type="url" placeholder="https://…" value={d.sampleUrl || ""} onChange={(e) => patchData({ sampleUrl: e.target.value.trim() })} />
      </Field>

      <div className="flex gap-3">
        <RadioCard checked={d.priceMode === "fixed"} title="Fixed price" onClick={() => patchData({ priceMode: "fixed" })} />
        <RadioCard checked={d.priceMode === "pwyw"} title="Customer decides" onClick={() => patchData({ priceMode: "pwyw" })} />
        <RadioCard checked={d.priceMode === "free"} title="Free" onClick={() => patchData({ priceMode: "free" })} />
      </div>
      {d.priceMode === "fixed" && (
        <>
          <Field label="Price (₹)" required><input className="input" type="number" min="1" value={d.price} onChange={(e) => patchData({ price: Number(e.target.value) })} /></Field>
          <DiscountFields d={d} patchData={patchData} />
        </>
      )}
      {d.priceMode === "pwyw" && (
        <Field label="Minimum price (₹)" required><input className="input" type="number" min="1" value={d.minPrice} onChange={(e) => patchData({ minPrice: Number(e.target.value) })} /></Field>
      )}
      {d.priceMode !== "free" && <CouponsField d={d} patchData={patchData} />}

      <TermsField d={d} patchData={patchData} />
      <FaqField d={d} patchData={patchData} />

      <Field label="Thank-you message" hint="Shown right after a successful payment">
        <input className="input" value={d.successMessage || ""} onChange={(e) => patchData({ successMessage: e.target.value })} />
      </Field>
      <Field label="Instructions after purchase" hint="Shown with the files — how to open, install or use them (optional)">
        <textarea className="input min-h-[70px]" value={d.accessNote || ""} onChange={(e) => patchData({ accessNote: e.target.value })} />
      </Field>
      <Field label="Support contact" hint="Email or WhatsApp number buyers can reach (optional, shown publicly)">
        <input className="input" value={d.supportContact || ""} onChange={(e) => patchData({ supportContact: e.target.value })} />
      </Field>
      <Field label="Button text" counter={`${(d.buttonText || "").length}/25`}>
        <input className="input" maxLength={25} value={d.buttonText || ""} onChange={(e) => patchData({ buttonText: e.target.value })} />
      </Field>
      <SlugField product={product} patch={patch} prefix="/p/" />
    </div>
  );
}

/* ---------------- EVENT FORM ---------------- */
export function EventForm({ product, patch, patchData }) {
  const d = product.data;
  return (
    <div className="space-y-6">
      <h2 className="font-display text-xl font-bold">Tell us about your event</h2>
      <Field label="Event title" required counter={`${product.title.length}/75`}>
        <input className="input" maxLength={75} value={product.title} onChange={(e) => patch({ title: e.target.value })} />
      </Field>
      <ImagesField label="Cover images" images={d.coverImages} onChange={(coverImages) => patchData({ coverImages })} />
      <Field label="Or a video link"><input className="input" placeholder="https://youtu.be/…" value={d.coverVideo} onChange={(e) => patchData({ coverVideo: e.target.value })} /></Field>
      <Field label="Description" required>
        <textarea className="input min-h-[130px]" value={d.description} onChange={(e) => patchData({ description: e.target.value })} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Starts at" required><input className="input" type="datetime-local" value={d.startsAt} onChange={(e) => patchData({ startsAt: e.target.value })} /></Field>
        <Field label="Ends at"><input className="input" type="datetime-local" value={d.endsAt} onChange={(e) => patchData({ endsAt: e.target.value })} /></Field>
      </div>
      <div className="flex gap-3">
        <RadioCard checked={d.mode === "online"} title="Online" desc="Join link shared after registration" onClick={() => patchData({ mode: "online" })} />
        <RadioCard checked={d.mode === "offline"} title="In person" desc="Venue shown on the page" onClick={() => patchData({ mode: "offline" })} />
      </div>
      {d.mode === "online"
        ? <Field label="Join link (shared with attendees)"><input className="input" placeholder="https://meet.google.com/…" value={d.joinLink} onChange={(e) => patchData({ joinLink: e.target.value })} /></Field>
        : <Field label="Venue"><input className="input" placeholder="Venue address" value={d.venue} onChange={(e) => patchData({ venue: e.target.value })} /></Field>}
      <div className="flex gap-3">
        <RadioCard checked={d.priceMode === "fixed"} title="Paid" onClick={() => patchData({ priceMode: "fixed" })} />
        <RadioCard checked={d.priceMode === "free"} title="Free" onClick={() => patchData({ priceMode: "free" })} />
      </div>
      {d.priceMode === "fixed" && (
        <>
          <Field label="Ticket price (₹)" required><input className="input" type="number" min="1" value={d.price} onChange={(e) => patchData({ price: Number(e.target.value) })} /></Field>
          <DiscountFields d={d} patchData={patchData} />
          <CouponsField d={d} patchData={patchData} />
        </>
      )}
      <Field label="Button text" counter={`${(d.buttonText || "").length}/25`}>
        <input className="input" maxLength={25} value={d.buttonText} onChange={(e) => patchData({ buttonText: e.target.value })} />
      </Field>
      <SlugField product={product} patch={patch} prefix="/e/" />
    </div>
  );
}

/* ---------------- LOCKED FORM ---------------- */
export function LockedForm({ product, patch, patchData }) {
  const d = product.data;
  const { user } = useAuth();
  const [up, setUp] = useState(false);
  async function onFiles(files) {
    if (!files?.length) return;
    setUp(true);
    try {
      const list = [...(d.files || [])];
      for (const f of Array.from(files)) {
        const url = await uploadImage(user.id, f); // storage accepts any file type
        list.push({ name: f.name, url });
      }
      patchData({ files: list });
    } finally { setUp(false); }
  }
  return (
    <div className="space-y-6">
      <h2 className="font-display text-xl font-bold">Write or upload content you'd like to sell</h2>
      <Field label="Title" required counter={`${product.title.length}/75`}>
        <input className="input" maxLength={75} value={product.title} onChange={(e) => patch({ title: e.target.value })} />
      </Field>
      <Field label="Category">
        <select className="input" value={d.category} onChange={(e) => patchData({ category: e.target.value })}>
          {["Guide", "Template", "Video", "Notes", "Preset", "E-book", "Other"].map((c) => <option key={c}>{c}</option>)}
        </select>
      </Field>
      <Field label="Public teaser" hint="Shown to everyone before they pay">
        <textarea className="input min-h-[70px]" value={d.teaser} onChange={(e) => patchData({ teaser: e.target.value })} />
      </Field>
      <Field label="Hidden message" hint="Only visible after payment">
        <textarea className="input min-h-[120px]" placeholder="Type your hidden message here…" value={d.message} onChange={(e) => patchData({ message: e.target.value })} />
      </Field>
      <ImagesField label="Hidden images" images={d.images} onChange={(images) => patchData({ images })} />
      <Field label="Hidden video link"><input className="input" placeholder="https://youtu.be/…" value={d.videoUrl} onChange={(e) => patchData({ videoUrl: e.target.value })} /></Field>
      <Field label="Hidden files" hint="PDFs, zips, templates — anything">
        <div className="space-y-2">
          {(d.files || []).map((f, i) => (
            <div key={i} className="flex items-center gap-2 rounded-lg bg-paper px-3 py-2 text-sm">
              <span className="min-w-0 flex-1 truncate">📄 {f.name}</span>
              <button type="button" className="text-xs font-semibold text-danger" onClick={() => patchData({ files: d.files.filter((_, j) => j !== i) })}>✕</button>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-2">
            <label className="btn-ghost cursor-pointer">{up ? "Uploading…" : "+ Upload file"}<input type="file" multiple className="hidden" onChange={(e) => onFiles(e.target.files)} /></label>
            <LinkAdd kind="file" label="🔗 Add Drive link" buttonClassName="btn-ghost" onAdd={(url, raw) => patchData({ files: [...(d.files || []), { url, name: linkLabel(raw) }] })} />
          </div>
        </div>
      </Field>
      <Field label="Unlock price (₹)" required><input className="input" type="number" min="1" value={d.price} onChange={(e) => patchData({ price: Number(e.target.value) })} /></Field>
      <DiscountFields d={d} patchData={patchData} />
      <CouponsField d={d} patchData={patchData} />
      <SlugField product={product} patch={patch} prefix="/l/" />
    </div>
  );
}

/* ---------------- PAYMENT PAGE FORM ---------------- */
/**
 * Page Details for a payment page — deliberately the same shape as the course
 * editor: cover image (upload or video link) → description → highlights →
 * pricing → coupons → FAQs → button → URL. The old version only had a title,
 * a description and an amount, so a payment page looked nothing like the rest
 * of the creator's catalogue.
 */
export function PaymentForm(props) {
  return isDigital(props.product) ? <DigitalForm {...props} /> : <PaymentPageForm {...props} />;
}

function PaymentPageForm({ product, patch, patchData }) {
  const d = product.data;
  return (
    <div className="space-y-6">
      <h2 className="font-display text-xl font-bold">Tell us about your payment page</h2>
      <Field label="Payment page title" required counter={`${product.title.length}/75`}>
        <input className="input" maxLength={75} value={product.title} onChange={(e) => patch({ title: e.target.value })} />
      </Field>
      <Field label="Subtitle" hint="One short line under the title (optional)">
        <input className="input" maxLength={120} value={d.subtitle || ""} onChange={(e) => patchData({ subtitle: e.target.value })} />
      </Field>

      {/* Cover media — saved onto the product exactly like a course cover. */}
      <ImagesField label="Cover image" images={d.coverImages || []} onChange={(coverImages) => patchData({ coverImages })} />
      <Field label="Or add a video link" hint="YouTube or Vimeo — shown instead of the first image">
        <input className="input" placeholder="https://youtu.be/…" value={d.coverVideo || ""} onChange={(e) => patchData({ coverVideo: e.target.value })} />
      </Field>

      <Field label="Description" required hint="What is this payment for? What does the buyer get?">
        <textarea className="input min-h-[130px]" value={d.description} onChange={(e) => patchData({ description: e.target.value })} />
      </Field>
      <HighlightsField d={d} patchData={patchData} label="What's included" />

      {/* Digital-product delivery — unlimited download links. */}
      <FileLinksField d={d} patchData={patchData} />

      <div className="flex gap-3">
        <RadioCard checked={d.priceMode === "fixed"} title="Fixed amount" onClick={() => patchData({ priceMode: "fixed" })} />
        <RadioCard checked={d.priceMode === "pwyw"} title="Customer decides" onClick={() => patchData({ priceMode: "pwyw" })} />
      </div>
      {d.priceMode === "fixed"
        ? <><Field label="Amount (₹)" required><input className="input" type="number" min="1" value={d.price} onChange={(e) => patchData({ price: Number(e.target.value) })} /></Field><DiscountFields d={d} patchData={patchData} /></>
        : <Field label="Minimum amount (₹)" required><input className="input" type="number" min="1" value={d.minPrice} onChange={(e) => patchData({ minPrice: Number(e.target.value) })} /></Field>}
      <CouponsField d={d} patchData={patchData} />

      <Field label="What to collect from the buyer" hint="Email and phone are always collected for the receipt">
        <div className="space-y-2">
          <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold">
            <input type="checkbox" className="h-4 w-4 accent-brand" checked={d.collectName !== false}
              onChange={(e) => patchData({ collectName: e.target.checked })} /> Full name
          </label>
          <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold">
            <input type="checkbox" className="h-4 w-4 accent-brand" checked={!!d.collectNote}
              onChange={(e) => patchData({ collectNote: e.target.checked })} /> A short note / reference
          </label>
          {d.collectNote && (
            <input className="input" placeholder="Note label" value={d.noteLabel || ""} onChange={(e) => patchData({ noteLabel: e.target.value })} />
          )}
        </div>
      </Field>

      <FaqField d={d} patchData={patchData} />
      <Field label="Thank-you message" hint="Shown right after a successful payment">
        <input className="input" value={d.successMessage || ""} onChange={(e) => patchData({ successMessage: e.target.value })} />
      </Field>
      <Field label="Button text" counter={`${(d.buttonText || "").length}/25`}>
        <input className="input" maxLength={25} value={d.buttonText} onChange={(e) => patchData({ buttonText: e.target.value })} />
      </Field>
      <SlugField product={product} patch={patch} prefix="/p/" />
    </div>
  );
}

/* ---------------- BOOK FORM ---------------- */
export function BookForm({ product, patch, patchData }) {
  const d = product.data;
  const { user } = useAuth();
  const [up, setUp] = useState(false);
  async function onFile(files) {
    if (!files?.[0]) return;
    const f = files[0];
    if (f.size > 100 * 1024 * 1024) {
      alert("This file is over 100 MB. Upload a smaller file, or paste a Google Drive / download link instead.");
      return;
    }
    setUp(true);
    try {
      const url = await uploadImage(user.id, f);
      patchData({ fileUrl: url, fileName: f.name, driveLink: "" });
    } catch (e) {
      alert("Upload failed: " + e.message);
    } finally { setUp(false); }
  }
  return (
    <div className="space-y-6">
      <h2 className="font-display text-xl font-bold">Sell your book / e-book</h2>
      <Field label="Book title" required counter={`${product.title.length}/75`}>
        <input className="input" maxLength={75} value={product.title} onChange={(e) => patch({ title: e.target.value })} />
      </Field>
      <Field label="Author"><input className="input" value={d.author} onChange={(e) => patchData({ author: e.target.value })} placeholder="Your name" /></Field>
      <Field label="Subtitle" hint="One short line under the title (optional)">
        <input className="input" maxLength={120} value={d.subtitle || ""} onChange={(e) => patchData({ subtitle: e.target.value })} />
      </Field>
      <ImagesField label="Cover image" images={d.coverImages} onChange={(coverImages) => patchData({ coverImages })} />
      <Field label="Or add a video link" hint="A trailer / flip-through — shown above the cover">
        <input className="input" placeholder="https://youtu.be/…" value={d.coverVideo || ""} onChange={(e) => patchData({ coverVideo: e.target.value })} />
      </Field>
      <Field label="Description" required>
        <textarea className="input min-h-[130px]" value={d.description} onChange={(e) => patchData({ description: e.target.value })} />
      </Field>
      <HighlightsField d={d} patchData={patchData} label="What's inside" hint="Chapters, bonuses, templates — shown as a checklist" />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Pages"><input className="input" type="number" min="0" value={d.pages} onChange={(e) => patchData({ pages: Number(e.target.value) })} /></Field>
        <Field label="Format">
          <select className="input" value={d.format} onChange={(e) => patchData({ format: e.target.value })}>
            {["PDF", "EPUB", "MOBI", "ZIP"].map((x) => <option key={x}>{x}</option>)}
          </select>
        </Field>
      </div>
      <Field label="Book file" required hint="Buyers download this after paying · upload up to 100 MB, or paste a link">
        <div className="space-y-2">
          {d.fileUrl && (
            <div className="flex items-center gap-2 rounded-lg bg-paper px-3 py-2 text-sm">
              <span className="min-w-0 flex-1 truncate">{d.driveLink ? "🔗" : "📄"} {d.fileName || "Uploaded file"}</span>
              <button type="button" className="shrink-0 text-xs font-semibold text-danger"
                onClick={() => patchData({ fileUrl: "", fileName: "", driveLink: "" })}>Remove</button>
            </div>
          )}
          <label className="btn-ghost cursor-pointer">{up ? "Uploading…" : d.fileUrl ? "Replace file" : "+ Upload file"}<input type="file" className="hidden" onChange={(e) => onFile(e.target.files)} /></label>

          {/* Or: a Google Drive / external download link — best for large files. */}
          <div className="flex items-center gap-2 text-[11px] text-inkmuted"><span className="h-px flex-1 bg-line" />OR<span className="h-px flex-1 bg-line" /></div>
          <input className="input" type="url" placeholder="Paste a Google Drive / download link (https://…)"
            value={d.driveLink || ""}
            onChange={(e) => { const v = e.target.value.trim(); patchData({ driveLink: v, fileUrl: v, fileName: v ? "Download link" : "" }); }} />
          <p className="text-[11px] text-inkmuted">For Google Drive, set sharing to “Anyone with the link”. Use a link for files over 100 MB.</p>
        </div>
      </Field>
      <div className="flex gap-3">
        <RadioCard checked={d.priceMode === "fixed"} title="Fixed price" onClick={() => patchData({ priceMode: "fixed" })} />
        <RadioCard checked={d.priceMode === "pwyw"} title="Customer decides" onClick={() => patchData({ priceMode: "pwyw" })} />
      </div>
      {d.priceMode === "fixed"
        ? <><Field label="Price (₹)" required><input className="input" type="number" min="1" value={d.price} onChange={(e) => patchData({ price: Number(e.target.value) })} /></Field><DiscountFields d={d} patchData={patchData} /></>
        : <Field label="Minimum price (₹)" required><input className="input" type="number" min="1" value={d.minPrice} onChange={(e) => patchData({ minPrice: Number(e.target.value) })} /></Field>}
      <CouponsField d={d} patchData={patchData} />
      <FaqField d={d} patchData={patchData} />
      <Field label="Button text" counter={`${(d.buttonText || "").length}/25`}>
        <input className="input" maxLength={25} value={d.buttonText} onChange={(e) => patchData({ buttonText: e.target.value })} />
      </Field>
      <SlugField product={product} patch={patch} prefix="/b/" />
    </div>
  );
}
