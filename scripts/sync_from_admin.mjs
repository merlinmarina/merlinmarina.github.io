// Fill the website catalog and the WhatsApp catalog feed from the shop admin
// (Supabase). The admin decides what is online: a size's "One at a time" tick,
// a pack's "Online" tick, and the category's "Shown online" switch in Settings.
//
//   node scripts/sync_from_admin.mjs          (needs Node 20+ and `npm i --no-save sharp`)
//
// Only items in stock are shown. Writes, only when something changed:
//   data/products.json   – read by products.html
//   whatsapp_feed.csv    – read daily by Meta Commerce Manager (WhatsApp catalog)
//   whatsapp/img/*.jpg   – JPEG copies of the photos for Meta
// Uses only the public, read-only views (the same key the admin app ships with).
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const URL_ = "https://ilhvyznfryxfxbtnifmo.supabase.co";
const KEY = "sb_publishable_Wt3oJTsqAgy6KrWnaECcmg_1KccYOYX";   // public key, read-only views
const SITE = "https://merlinmarina.github.io";
const IMG_DIR = path.join(ROOT, "whatsapp", "img");

const get = async view => {
  const r = await fetch(`${URL_}/rest/v1/${view}?select=*`, { headers: { apikey: KEY } });
  if (!r.ok) throw new Error(`${view}: ${r.status} ${await r.text()}`);
  return r.json();
};
const photoUrl = p => (p ? `${URL_}/storage/v1/object/public/product-photos/${p.split("/").map(encodeURIComponent).join("/")}` : "");
const num = x => Math.round(Number(x) * 100) / 100;

const [sizes, packs] = await Promise.all([get("public_catalog"), get("public_offers")]);
if (!sizes.length && !packs.length) throw new Error("The admin has nothing online – refusing to empty the website");

// ------------------------------------------------------------------ website
const sizesPerProduct = sizes.reduce((m, s) => m.set(s.product_id, (m.get(s.product_id) || 0) + 1), new Map());
const items = [
  ...sizes.map(s => ({
    kind: "size", id: `v${s.variant_id}`, group: s.product_id, label: s.label,
    name: s.name + (s.label ? ` – ${s.label}` : ""), category: s.category, brand: s.brand || "",
    description: (s.description || "").trim(), price: num(s.price), was: num(s.mrp) > num(s.price) ? num(s.mrp) : null,
    in_stock: s.in_stock, photo: s.photo_path || "",
  })),
  ...packs.map(o => ({
    kind: "pack", id: `o${o.offer_id}`, group: null, label: "",
    name: o.name, category: o.category, brand: o.brand || "",
    description: (o.description || "").trim() || o.items.map(i => `${+i.qty} × ${i.name}${i.label ? " " + i.label : ""}`).join(" + "),
    // "was" for a pack = buying the same items one at a time online (a real price, never invented)
    price: num(o.price), was: num(o.value) > num(o.price) ? num(o.value) : null,
    in_stock: o.in_stock, photo: o.photo_path || "",
  })),
].filter(i => i.in_stock)   // out of stock (packs: not enough to make one) = not shown anywhere
 .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));

const products = items.map(i => ({
  id: i.id, name: i.name, category: i.category, brand: i.brand, description: i.description,
  price: i.price, ...(i.was ? { originalPrice: i.was } : {}), currency: "INR",
  image: photoUrl(i.photo), images: i.photo ? [photoUrl(i.photo)] : [],
  active: true, stock: i.in_stock ? "in" : "out", quantity: 0, shippingNote: "",
}));
const pj = path.join(ROOT, "data", "products.json");
const old = fs.existsSync(pj) ? JSON.parse(fs.readFileSync(pj, "utf8")) : {};
const websiteChanged = JSON.stringify(old.products) !== JSON.stringify(products);
if (websiteChanged) {
  fs.writeFileSync(pj, JSON.stringify({ updated: new Date().toISOString(), source: "shop admin", products }, null, 1) + "\n");
}

// ------------------------------------------------------------------ WhatsApp
// Meta needs a photo (JPEG/PNG); items without one are left out of WhatsApp only.
const { default: sharp } = await import("sharp");
fs.mkdirSync(IMG_DIR, { recursive: true });
const wanted = new Set();
const feed = [];
for (const i of items) {
  if (!i.photo) continue;
  const file = path.basename(i.photo).replace(/\.[a-z0-9]+$/i, "") + ".jpg";
  wanted.add(file);
  const dst = path.join(IMG_DIR, file);
  if (!fs.existsSync(dst)) {          // photo paths are unique per upload, so an existing file is current
    const r = await fetch(photoUrl(i.photo));
    if (!r.ok) { console.warn(`photo missing for ${i.name}: ${r.status}`); wanted.delete(file); continue; }
    await sharp(Buffer.from(await r.arrayBuffer())).flatten({ background: "#ffffff" }).jpeg({ quality: 82, mozjpeg: true }).toFile(dst);
  }
  const multi = i.kind === "size" && sizesPerProduct.get(i.group) > 1;
  feed.push({
    id: `mm-${i.id}`, title: i.name.slice(0, 150),
    description: (i.description || `${i.name}. Available at Merlin Marina Aquarium, Chromepet, Chennai`).slice(0, 9999),
    availability: i.in_stock ? "in stock" : "out of stock", condition: "new",
    price: `${(i.was ?? i.price).toFixed(2)} INR`, sale_price: i.was ? `${i.price.toFixed(2)} INR` : "",
    link: `${SITE}/products.html?cat=${encodeURIComponent(i.category)}`,
    image_link: `${SITE}/whatsapp/img/${file}`,
    brand: i.brand || "Merlin Marina",
    item_group_id: multi ? `mm-p${i.group}` : "", size: multi ? i.label : "",
    product_type: i.category,
    google_product_category: i.category === "Birds" ? "Animals & Pet Supplies > Pet Supplies > Bird Supplies"
      : "Animals & Pet Supplies > Pet Supplies > Fish Supplies",
  });
}
for (const f of fs.readdirSync(IMG_DIR)) if (!wanted.has(f)) fs.unlinkSync(path.join(IMG_DIR, f));
const FIELDS = ["id", "title", "description", "availability", "condition", "price", "sale_price", "link", "image_link",
  "brand", "item_group_id", "size", "product_type", "google_product_category"];
const esc = v => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
fs.writeFileSync(path.join(ROOT, "whatsapp_feed.csv"), [FIELDS.join(","), ...feed.map(r => FIELDS.map(k => esc(r[k] ?? "")).join(","))].join("\n") + "\n");

console.log(`website: ${products.length} items in stock (of ${sizes.length} sizes, ${packs.length} packs online)${websiteChanged ? ", updated" : ", no change"}`);
console.log(`WhatsApp: ${feed.length} items, ${items.length - feed.length} without a photo left out`);
