// "Backend giả" chạy trong trình duyệt: lưu localStorage, tự tính giá/tồn/quyền như máy chủ thật (BR-19).
// Bước nối API thật: xóa thư mục mocks/ và đổi các hàm trong api/*.ts sang gọi HTTP.
import {
  ApiError,
  type Address,
  type Cart,
  type CartLine,
  type Category,
  type CheckoutInput,
  type Customer,
  type HomeData,
  type MockPayment,
  type Order,
  type OrderLine,
  type OrderStatus,
  type PaymentMethod,
  type PlaceOrderResult,
  type PriceSummary,
  type ProductDetail,
  type ProductListParams,
  type ProductListResult,
  type ProductSummary,
  type Quote,
  type Session,
  type StoreStock,
} from "@/api/types";
import {
  BUY2_GROUPS,
  CATEGORIES,
  COLORS,
  COUPONS,
  CUSTOMERS,
  LOW_STOCK_THRESHOLD,
  PRODUCTS,
  SIZE_CHARTS,
  STORES,
  seedStock,
  type SeedCustomer,
  type SeedProduct,
} from "./data";

const vnd = (n: number) => `${n.toLocaleString("vi-VN").replace(/,/g, ".")}đ`;
const FREE_SHIPPING_THRESHOLD = 500000; // BR-10
const SHIPPING_FEE = 50000;
const POINT_VALUE = 100; // BR-12
const POINTS_MAX_RATIO = 0.5;
const PAYMENT_TIMEOUT_MIN = 15; // E9
const CANCEL_WINDOW_MIN = 30; // E12
const PICKUP_HOLD_DAYS = 14; // BR-07
const LOCATIONS = ["KHO", ...STORES.map((s) => s.code)];

/* ---------------- Kịch bản giả lập qua URL: ?mock=slow|error|empty|reset ---------------- */
export function scenario(): string | null {
  return new URLSearchParams(window.location.search).get("mock");
}
export async function latency(kind: "read" | "write" = "read") {
  const s = scenario();
  await new Promise((r) => setTimeout(r, s === "slow" ? 2500 : kind === "write" ? 450 : 250));
  if (s === "error" && kind === "read") throw new ApiError("SERVER_ERROR", "Không tải được dữ liệu. Vui lòng thử lại.");
}
const isEmptyScenario = () => scenario() === "empty";

/* ---------------- DB ---------------- */
interface Db {
  v: 3;
  stock: Record<string, { onHand: number; reserved: number }>; // key `${loc}|${sku}`
  carts: Record<string, Array<{ id: string; sku: string; qty: number }>>;
  customers: SeedCustomer[];
  orders: Order[];
  payments: MockPayment[];
  resetTokens: Record<string, { customerId: string; expiresAt: string; used: boolean }>;
  idempotency: Record<string, string>;
  seq: Record<string, number>;
  failedLogins: Record<string, { count: number; lockedUntil: string | null }>;
}
const DB_KEY = "fa-mock-db-v3";
const SESSION_KEY = "fa-mock-session"; // giả lập cookie refresh HttpOnly
const GUEST_TOKEN_KEY = "fa-guest-token"; // giả lập cookie guest_token
const GUEST_ACCESS_KEY = "fa-guest-orders"; // mã đơn khách vãng lai được xem trên trình duyệt này

const uid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 10)}`;
const nowIso = () => new Date().toISOString();
const addMinutes = (iso: string, m: number) => new Date(new Date(iso).getTime() + m * 60000).toISOString();
const addDays = (iso: string, d: number) => addMinutes(iso, d * 1440);

function skuOf(p: SeedProduct, color: string, size: string) {
  return `${p.code}-${color.toUpperCase()}-${size}`;
}
function findBySku(sku: string) {
  for (const p of PRODUCTS) for (const c of p.colors) for (const s of p.sizes) if (skuOf(p, c, s) === sku) return { p, color: c, size: s };
  return null;
}

function seedDb(): Db {
  const stock: Db["stock"] = {};
  for (const p of PRODUCTS)
    for (const c of p.colors)
      for (const s of p.sizes) {
        const st = seedStock(p.code, c, s);
        for (const loc of LOCATIONS) stock[`${loc}|${skuOf(p, c, s)}`] = { onHand: st[loc] ?? 0, reserved: 0 };
      }
  return {
    v: 3,
    stock,
    carts: {},
    customers: structuredClone(CUSTOMERS),
    orders: seedOrders(),
    payments: [],
    resetTokens: {},
    idempotency: {},
    seq: {},
    failedLogins: {},
  };
}

let cache: Db | null = null;
function db(): Db {
  if (scenario() === "reset") {
    localStorage.removeItem(DB_KEY);
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(GUEST_ACCESS_KEY);
    cache = null;
  }
  if (cache) return cache;
  const raw = localStorage.getItem(DB_KEY);
  cache = raw ? (JSON.parse(raw) as Db) : seedDb();
  if (cache.v !== 3) cache = seedDb();
  save();
  return cache;
}
function save() {
  if (cache) localStorage.setItem(DB_KEY, JSON.stringify(cache));
}

function available(loc: string, sku: string) {
  const s = db().stock[`${loc}|${sku}`];
  return s ? Math.max(0, s.onHand - s.reserved) : 0;
}
function reserve(loc: string, sku: string, qty: number) {
  const s = db().stock[`${loc}|${sku}`];
  if (!s || s.onHand - s.reserved < qty) return false; // AC-09: update có điều kiện
  s.reserved += qty;
  return true;
}
function release(loc: string, sku: string, qty: number) {
  const s = db().stock[`${loc}|${sku}`];
  if (s) s.reserved = Math.max(0, s.reserved - qty);
}

/* ---------------- Danh mục ---------------- */
const unaccent = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();

function categoryName(p: SeedProduct) {
  return CATEGORIES.find((c) => c.group === p.group && c.slug === p.categorySlug)?.name ?? "";
}
function onlineTotal(p: SeedProduct) {
  let t = 0;
  for (const c of p.colors) for (const s of p.sizes) t += available("KHO", skuOf(p, c, s));
  return t;
}
function storeTotal(p: SeedProduct) {
  let t = 0;
  for (const st of STORES) for (const c of p.colors) for (const s of p.sizes) t += available(st.code, skuOf(p, c, s));
  return t;
}
function toSummary(p: SeedProduct): ProductSummary {
  const online = onlineTotal(p) > 0;
  const flags: string[] = [];
  if (p.salePrice) flags.push("Giá giảm");
  if (p.buy2Group) flags.push("Mua 2 giảm thêm");
  if (!online && storeTotal(p) > 0) flags.push("Chỉ còn tại cửa hàng");
  if (p.isNew) flags.push("Mới");
  return {
    slug: p.slug,
    name: p.name,
    group: p.group,
    categorySlug: p.categorySlug,
    categoryName: categoryName(p),
    kind: p.kind,
    price: p.salePrice ?? p.basePrice,
    originalPrice: p.salePrice ? p.basePrice : null,
    colors: p.colors.map((c) => COLORS[c]),
    sizes: p.sizes,
    material: p.material,
    flags,
    onlineAvailable: online,
  };
}

export function getCategories(): Category[] {
  return CATEGORIES.map((c) => ({ ...c, productCount: PRODUCTS.filter((p) => p.group === c.group && p.categorySlug === c.slug).length }));
}

export function getHome(): HomeData {
  const cats = getCategories();
  return {
    groups: (["nu", "nam", "tre-em"] as const).map((g) => ({ group: g, categories: cats.filter((c) => c.group === g) })),
    onSale: isEmptyScenario() ? [] : PRODUCTS.filter((p) => p.salePrice).map(toSummary),
  };
}

export function listProducts(params: ProductListParams): ProductListResult {
  let list = PRODUCTS.slice();
  if (params.group) list = list.filter((p) => p.group === params.group);
  if (params.category) list = list.filter((p) => p.categorySlug === params.category);
  if (params.q != null) {
    const tokens = unaccent(params.q).split(/\s+/).filter(Boolean);
    list = tokens.length ? list.filter((p) => tokens.every((t) => unaccent(p.name).includes(t))) : [];
  }
  const scope = list.slice();
  const hasVariantFilter = !!(params.colors?.length || params.sizes?.length);
  if (hasVariantFilter) {
    // GD-02: chỉ hiện sản phẩm có biến thể khớp còn hàng ở kho online
    list = list.filter((p) =>
      p.colors.some(
        (c) =>
          (!params.colors?.length || params.colors.includes(c)) &&
          p.sizes.some((s) => (!params.sizes?.length || params.sizes.includes(s)) && available("KHO", skuOf(p, c, s)) > 0),
      ),
    );
  }
  if (params.materials?.length) list = list.filter((p) => params.materials!.includes(p.material));
  const price = (p: SeedProduct) => p.salePrice ?? p.basePrice;
  if (params.priceMin != null) list = list.filter((p) => price(p) >= params.priceMin!);
  if (params.priceMax != null) list = list.filter((p) => price(p) <= params.priceMax!);
  if (isEmptyScenario()) list = [];
  // Màu đang lọc luôn có trong facets (kể cả khi phạm vi không có) để chip hiện tên tiếng Việt
  const colors = [...new Set([...scope.flatMap((p) => p.colors), ...(params.colors ?? [])])]
    .map((c) => COLORS[c])
    .filter(Boolean);
  const sizes = [...new Set(scope.flatMap((p) => p.sizes))];
  const materials = [...new Set(scope.map((p) => p.material))];
  const prices = scope.map(price);
  return {
    items: list.map(toSummary),
    total: list.length,
    facets: { colors, sizes, materials, priceMin: Math.min(...prices, 99000), priceMax: Math.max(...prices, 999000) },
  };
}

export function getProduct(slug: string): ProductDetail {
  const p = PRODUCTS.find((x) => x.slug === slug);
  if (!p) throw new ApiError("NOT_FOUND", "Sản phẩm này hiện không còn bán."); // E2
  const chartKey = p.group === "tre-em" ? "kids" : p.kind;
  const chart = SIZE_CHARTS[chartKey];
  return {
    ...toSummary(p),
    code: p.code,
    description: p.description,
    materialDetail: p.material,
    care: p.care,
    variants: p.colors.flatMap((c) => p.sizes.map((s) => ({ sku: skuOf(p, c, s), colorId: c, size: s, available: available("KHO", skuOf(p, c, s)) }))),
    sizeChart: { columns: chart.columns, rows: chart.rows.filter((r) => p.sizes.includes(r.size)) },
    buy2: p.buy2Group ? BUY2_GROUPS[p.buy2Group] : null,
    alterable: p.alterable,
    lowStockThreshold: LOW_STOCK_THRESHOLD,
  };
}

export function getStoreStock(sku: string): StoreStock[] {
  if (!findBySku(sku)) throw new ApiError("NOT_FOUND", "Không tìm thấy sản phẩm.");
  return STORES.map((store) => {
    const n = available(store.code, sku);
    return { store, status: n <= 0 ? "out" : n <= LOW_STOCK_THRESHOLD ? "low" : "in" }; // GD-19
  });
}

/* ---------------- Phiên đăng nhập ---------------- */
function currentCustomer(): SeedCustomer | null {
  const id = localStorage.getItem(SESSION_KEY);
  return id ? db().customers.find((c) => c.id === id) ?? null : null;
}
function toCustomer(c: SeedCustomer): Customer {
  return { id: c.id, fullName: c.fullName, email: c.email, phone: c.phone, pointsAvailable: c.pointsAvailable };
}
function session(c: SeedCustomer): Session {
  return { customer: toCustomer(c), accessToken: `mock.${c.id}.${Date.now()}` };
}
function guestToken() {
  let t = localStorage.getItem(GUEST_TOKEN_KEY);
  if (!t) {
    t = uid("guest");
    localStorage.setItem(GUEST_TOKEN_KEY, t);
  }
  return t;
}
function cartKey() {
  const c = currentCustomer();
  return c ? `cus:${c.id}` : `guest:${guestToken()}`;
}

export function renew(): Session {
  const c = currentCustomer();
  if (!c) throw new ApiError("UNAUTHENTICATED", "Chưa đăng nhập.");
  return session(c);
}

export function login(email: string, password: string): Session {
  const d = db();
  const key = email.trim().toLowerCase();
  const f = (d.failedLogins[key] ??= { count: 0, lockedUntil: null });
  if (f.lockedUntil && new Date(f.lockedUntil) > new Date()) throw new ApiError("LOCKED_OUT", "Bạn đã nhập sai nhiều lần. Vui lòng thử lại sau 15 phút.");
  const c = d.customers.find((x) => x.email.toLowerCase() === key);
  if (!c || c.password !== password) {
    f.count += 1;
    if (f.count >= 5) {
      f.lockedUntil = addMinutes(nowIso(), 15);
      f.count = 0;
    }
    save();
    throw new ApiError("INVALID_CREDENTIALS", "Email hoặc mật khẩu không đúng.");
  }
  f.count = 0;
  f.lockedUntil = null;
  // Bước 10: gộp giỏ khách vãng lai vào giỏ tài khoản
  const guestKey = `guest:${guestToken()}`;
  const guestLines = d.carts[guestKey] ?? [];
  const memberLines = (d.carts[`cus:${c.id}`] ??= []);
  for (const gl of guestLines) {
    const ex = memberLines.find((m) => m.sku === gl.sku);
    if (ex) ex.qty += gl.qty;
    else memberLines.push({ ...gl, id: uid("line") });
  }
  delete d.carts[guestKey];
  localStorage.setItem(SESSION_KEY, c.id);
  save();
  return session(c);
}

export function logout() {
  localStorage.removeItem(SESSION_KEY);
}

export function register(input: { fullName: string; email: string; phone: string; password: string }): Session {
  const d = db();
  const fields: Record<string, string> = {};
  if (input.fullName.trim().length < 2) fields.fullName = "Vui lòng nhập họ tên.";
  if (!/^\S+@\S+\.\S+$/.test(input.email)) fields.email = "Email không đúng định dạng.";
  if (!/^0\d{9}$/.test(input.phone)) fields.phone = "Số điện thoại phải gồm 10 số.";
  if (input.password.length < 8) fields.password = "Mật khẩu cần ít nhất 8 ký tự."; // BR-26
  if (Object.keys(fields).length) throw new ApiError("VALIDATION_FAILED", "Vui lòng kiểm tra lại thông tin.", fields);
  if (d.customers.some((c) => c.email.toLowerCase() === input.email.toLowerCase()))
    throw new ApiError("EMAIL_HAS_ACCOUNT", "Email này đã có tài khoản.", { email: "Email này đã có tài khoản." });
  const c: SeedCustomer = { id: uid("cus"), fullName: input.fullName.trim(), email: input.email.trim(), phone: input.phone, password: input.password, pointsAvailable: 0, addresses: [] };
  d.customers.push(c);
  save();
  return login(c.email, c.password);
}

/** BR-26: luôn trả cùng một kết quả. Bản giả lập trả thêm link để thử (thay cho email M05). */
export function forgotPassword(email: string): { devResetLink: string | null } {
  const d = db();
  const c = d.customers.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
  if (!c) return { devResetLink: null };
  const token = uid("reset");
  d.resetTokens[token] = { customerId: c.id, expiresAt: addMinutes(nowIso(), 30), used: false };
  save();
  return { devResetLink: `/quen-mat-khau?token=${token}` };
}
export function checkResetToken(token: string): { email: string } {
  const t = db().resetTokens[token];
  if (!t || t.used || new Date(t.expiresAt) < new Date())
    throw new ApiError("INVALID_TOKEN", "Link đặt lại mật khẩu đã hết hạn hoặc đã được dùng. Vui lòng yêu cầu link mới.");
  const c = db().customers.find((x) => x.id === t.customerId)!;
  return { email: c.email };
}
export function resetPassword(token: string, password: string) {
  checkResetToken(token);
  if (password.length < 8) throw new ApiError("VALIDATION_FAILED", "Mật khẩu cần ít nhất 8 ký tự.", { password: "Mật khẩu cần ít nhất 8 ký tự." });
  const d = db();
  const t = d.resetTokens[token];
  t.used = true;
  d.customers.find((x) => x.id === t.customerId)!.password = password;
  localStorage.removeItem(SESSION_KEY); // đăng xuất mọi phiên
  save();
}

/* ---------------- Sổ địa chỉ ---------------- */
function requireCustomer() {
  const c = currentCustomer();
  if (!c) throw new ApiError("UNAUTHENTICATED", "Vui lòng đăng nhập.");
  return c;
}
export function listAddresses(): Address[] {
  return isEmptyScenario() ? [] : requireCustomer().addresses;
}
function validateAddress(a: Omit<Address, "id" | "isDefault">) {
  const f: Record<string, string> = {};
  if (a.recipientName.trim().length < 2) f.recipientName = "Vui lòng nhập họ tên người nhận.";
  if (!/^0\d{9}$/.test(a.phone)) f.phone = "Số điện thoại phải gồm 10 số.";
  if (!a.province) f.province = "Vui lòng chọn tỉnh/thành.";
  if (!a.ward) f.ward = "Vui lòng chọn phường/xã.";
  if (!a.streetLine.trim()) f.streetLine = "Vui lòng nhập số nhà, tên đường.";
  if (Object.keys(f).length) throw new ApiError("VALIDATION_FAILED", "Vui lòng kiểm tra lại địa chỉ.", f);
}
export function saveAddress(input: Omit<Address, "id"> & { id?: string }): Address {
  const c = requireCustomer();
  validateAddress(input);
  if (input.isDefault || c.addresses.length === 0) c.addresses.forEach((a) => (a.isDefault = false));
  let addr: Address;
  if (input.id) {
    addr = c.addresses.find((a) => a.id === input.id)!;
    Object.assign(addr, input);
  } else {
    addr = { ...input, id: uid("addr"), isDefault: input.isDefault || c.addresses.length === 0 };
    c.addresses.push(addr);
  }
  save();
  return addr;
}
export function deleteAddress(id: string) {
  const c = requireCustomer();
  const wasDefault = c.addresses.find((a) => a.id === id)?.isDefault;
  c.addresses = c.addresses.filter((a) => a.id !== id);
  if (wasDefault && c.addresses[0]) c.addresses[0].isDefault = true;
  save();
}

/* ---------------- Giỏ & giá (BR-08..BR-12) ---------------- */
function buildLines(raw: Array<{ id: string; sku: string; qty: number }>): CartLine[] {
  return raw.flatMap((r) => {
    const f = findBySku(r.sku);
    if (!f) return [];
    const avail = available("KHO", r.sku);
    return [
      {
        id: r.id,
        sku: r.sku,
        slug: f.p.slug,
        name: f.p.name,
        kind: f.p.kind,
        colorName: COLORS[f.color].name,
        size: f.size,
        qty: r.qty,
        unitPrice: f.p.salePrice ?? f.p.basePrice,
        originalUnitPrice: f.p.salePrice ? f.p.basePrice : null,
        lineTotal: (f.p.salePrice ?? f.p.basePrice) * r.qty,
        buy2Label: f.p.buy2Group ? BUY2_GROUPS[f.p.buy2Group].label : null,
        available: avail,
        alterable: f.p.alterable,
        problem: avail <= 0 ? "out_of_stock" : r.qty > avail ? "qty_capped" : null,
      },
    ];
  });
}

interface PriceOpts {
  fulfillment?: "home" | "pickup";
  couponCode?: string;
  points?: number;
  pointsAvailable?: number;
}
function price(lines: CartLine[], o: PriceOpts) {
  const originalSubtotal = lines.reduce((s, l) => s + (l.originalUnitPrice ?? l.unitPrice) * l.qty, 0);
  const timedDiscount = lines.reduce((s, l) => s + ((l.originalUnitPrice ?? l.unitPrice) - l.unitPrice) * l.qty, 0);
  const groupQty: Record<string, number> = {};
  for (const l of lines) {
    const g = findBySku(l.sku)?.p.buy2Group;
    if (g) groupQty[g] = (groupQty[g] ?? 0) + l.qty;
  }
  const buy2Discount = Object.entries(groupQty).reduce((s, [g, q]) => s + Math.floor(q / 2) * BUY2_GROUPS[g].amount, 0);
  const afterPromo = originalSubtotal - timedDiscount - buy2Discount;
  let couponDiscount = 0;
  let coupon: Quote["coupon"] = null;
  if (o.couponCode) {
    const c = COUPONS.find((x) => x.code === o.couponCode!.trim().toUpperCase());
    if (!c) coupon = { code: o.couponCode, applied: false, message: "Mã giảm giá không tồn tại hoặc đã hết hạn." };
    else if (afterPromo < c.minOrder) coupon = { code: c.code, applied: false, message: `Mã áp dụng cho đơn từ ${c.minOrder.toLocaleString("vi-VN").replace(/,/g, ".")}đ.` };
    else {
      couponDiscount = Math.min(c.amount, afterPromo);
      coupon = { code: c.code, applied: true, message: `Đã áp dụng mã ${c.code}.` };
    }
  }
  const goodsTotal = afterPromo - couponDiscount;
  const home = o.fulfillment !== "pickup";
  const shippingFee = !home || goodsTotal >= FREE_SHIPPING_THRESHOLD || lines.length === 0 ? 0 : SHIPPING_FEE;
  const maxUsable = Math.floor((goodsTotal * POINTS_MAX_RATIO) / POINT_VALUE);
  const pointsAvail = o.pointsAvailable ?? 0;
  const pointsUsed = Math.max(0, Math.min(o.points ?? 0, pointsAvail, maxUsable));
  const pointsDiscount = pointsUsed * POINT_VALUE;
  const summary: PriceSummary = {
    originalSubtotal,
    timedDiscount,
    buy2Discount,
    couponDiscount,
    pointsDiscount,
    goodsTotal,
    shippingFee,
    grandTotal: goodsTotal - pointsDiscount + shippingFee,
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    amountToFreeShipping: home ? Math.max(0, FREE_SHIPPING_THRESHOLD - goodsTotal) : 0,
  };
  return { summary, coupon, pointsUsed, maxUsable };
}

export function getCart(): Cart {
  const raw = isEmptyScenario() ? [] : db().carts[cartKey()] ?? [];
  const lines = buildLines(raw);
  return { lines, itemCount: lines.reduce((s, l) => s + l.qty, 0), summary: price(lines, {}).summary };
}

export function addToCart(sku: string, qty: number): Cart {
  const avail = available("KHO", sku);
  if (avail <= 0) throw new ApiError("OUT_OF_STOCK", "Size này đã hết."); // E4
  const lines = (db().carts[cartKey()] ??= []);
  const ex = lines.find((l) => l.sku === sku);
  const want = (ex?.qty ?? 0) + qty;
  if (want > avail) throw new ApiError("OUT_OF_STOCK", `Size này chỉ còn ${avail} chiếc.`, undefined, { available: avail });
  if (ex) ex.qty = want;
  else lines.push({ id: uid("line"), sku, qty });
  save();
  return getCart();
}
export function updateCartLine(id: string, qty: number): Cart {
  const lines = db().carts[cartKey()] ?? [];
  const l = lines.find((x) => x.id === id);
  if (!l) throw new ApiError("NOT_FOUND", "Sản phẩm không còn trong giỏ.");
  const avail = available("KHO", l.sku);
  if (qty > avail) throw new ApiError("OUT_OF_STOCK", `Size này chỉ còn ${avail} chiếc.`, undefined, { available: avail });
  l.qty = Math.max(1, qty);
  save();
  return getCart();
}
export function removeCartLine(id: string): Cart {
  const k = cartKey();
  db().carts[k] = (db().carts[k] ?? []).filter((l) => l.id !== id);
  save();
  return getCart();
}

/* ---------------- Ngày dự kiến (BR-25, GD-20) ---------------- */
function addBusinessDays(from: Date, n: number) {
  const d = new Date(from);
  let added = 0;
  while (added < n) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0) added++; // bỏ Chủ nhật
  }
  return d.toISOString();
}
function eta(fulfillment: "home" | "pickup", place: string, extra: boolean) {
  let range: [number, number];
  if (fulfillment === "pickup") range = place === "TP.HCM" ? [1, 3] : [1, 5];
  else if (place === "Hà Nội" || place === "TP.HCM") range = [1, 2];
  else if (place === "Cần Thơ") range = [2, 3];
  else if (place === "Đà Nẵng" || place === "Hải Phòng") range = [2, 5];
  else range = [2, 6];
  if (extra) range = fulfillment === "pickup" ? [range[0] + 2, range[1] + 3] : [range[0] + 2, range[1] + 4];
  const now = new Date();
  return { from: addBusinessDays(now, range[0]), to: addBusinessDays(now, range[1]) };
}

/* ---------------- Thanh toán / đặt hàng ---------------- */
function allowedPayments(isMember: boolean, f: "home" | "pickup"): PaymentMethod[] {
  if (!isMember) return ["card"]; // BR-21
  return f === "home" ? ["card", "cod"] : ["card", "pay_at_store"];
}

export function quote(input: CheckoutInput): Quote {
  const c = currentCustomer();
  const raw = db().carts[cartKey()] ?? [];
  const lines = buildLines(raw);
  const { summary, coupon, pointsUsed, maxUsable } = price(lines, {
    fulfillment: input.fulfillment,
    couponCode: input.couponCode,
    points: c ? input.pointsToUse : 0,
    pointsAvailable: c?.pointsAvailable ?? 0,
  });
  const store = STORES.find((s) => s.code === input.storeCode);
  const storeShortage = input.fulfillment === "pickup" && !!store && lines.some((l) => available(store.code, l.sku) < l.qty);
  const extra = input.alterations.length > 0 || storeShortage;
  const place = input.fulfillment === "pickup" ? store?.city ?? "Hà Nội" : input.address?.province ?? "Hà Nội";
  const e = eta(input.fulfillment, place, extra);
  return {
    summary,
    lines,
    eta: { ...e, note: extra ? (input.fulfillment === "pickup" ? "Đã cộng 2-3 ngày do sửa lai hoặc chuyển hàng từ kho." : "Đã cộng 2-4 ngày làm việc do sửa lai.") : null },
    allowedPayments: allowedPayments(!!c, input.fulfillment),
    coupon,
    points: c
      ? {
          available: c.pointsAvailable,
          maxUsable,
          used: pointsUsed,
          message: (input.pointsToUse ?? 0) > pointsUsed ? `Bạn dùng được tối đa ${Math.min(maxUsable, c.pointsAvailable)} điểm cho đơn này.` : null, // E8
        }
      : null,
    storeShortage,
    stores:
      input.fulfillment === "pickup"
        ? STORES.map((s) => {
            const shortLines = lines.filter((l) => available(s.code, l.sku) < l.qty).length;
            const se = eta("pickup", s.city, input.alterations.length > 0 || shortLines > 0);
            return { storeCode: s.code, shortLines, eta: se };
          })
        : [],
  };
}

function nextOrderCode() {
  const d = new Date();
  const day = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const seq = (db().seq[day] = (db().seq[day] ?? 0) + 1);
  return `FA-${day}-${String(100 + seq).padStart(4, "0")}`;
}
const guestCodeGen = () => Array.from({ length: 8 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("");

function validateCheckout(input: CheckoutInput, isMember: boolean) {
  const f: Record<string, string> = {};
  if (input.recipientName.trim().length < 2) f.recipientName = "Vui lòng nhập họ tên.";
  if (!/^0\d{9}$/.test(input.phone)) f.phone = "Số điện thoại phải gồm 10 số.";
  if (!/^\S+@\S+\.\S+$/.test(input.email)) f.email = "Email không đúng định dạng.";
  if (!isMember && !input.emailConfirmed) f.emailConfirmed = "Vui lòng xác nhận email đúng."; // BR-23
  if (input.fulfillment === "home") {
    if (!input.address?.province) f.province = "Vui lòng chọn tỉnh/thành.";
    if (!input.address?.ward) f.ward = "Vui lòng chọn phường/xã.";
    if (!input.address?.streetLine?.trim()) f.streetLine = "Vui lòng nhập số nhà, tên đường.";
  } else if (!input.storeCode) f.storeCode = "Vui lòng chọn cửa hàng nhận.";
  for (const a of input.alterations) if (a.lengthCm < 60 || a.lengthCm > 120) f[`alteration-${a.lineId}`] = "Số đo ngoài khoảng cho phép (60-120 cm)."; // Q-07: khoảng tạm
  if (!input.paymentMethod) f.paymentMethod = "Vui lòng chọn phương thức thanh toán.";
  if (Object.keys(f).length) throw new ApiError("VALIDATION_FAILED", "Vui lòng kiểm tra lại các ô được đánh dấu.", f); // E3
}

export function placeOrder(input: CheckoutInput, idempotencyKey: string, expectedTotal: number): PlaceOrderResult {
  const d = db();
  const existing = d.idempotency[idempotencyKey];
  if (existing) {
    const o = d.orders.find((x) => x.code === existing)!; // E11
    const pay = d.payments.find((p) => p.orderCode === o.code && p.status === "pending");
    return { order: o, paymentRedirect: pay ? `/thanh-toan/cong-gia-lap/${pay.id}` : null };
  }
  const c = currentCustomer();
  const isMember = !!c;
  validateCheckout(input, isMember);
  if (!allowedPayments(isMember, input.fulfillment).includes(input.paymentMethod!))
    throw new ApiError("PAYMENT_METHOD_NOT_ALLOWED", "Phương thức thanh toán này không áp dụng. Khách không đăng nhập vui lòng thanh toán bằng thẻ."); // E32
  if (!isMember && d.customers.some((x) => x.email.toLowerCase() === input.email.toLowerCase()))
    throw new ApiError("EMAIL_HAS_ACCOUNT", "Email này đã có tài khoản. Vui lòng đăng nhập hoặc dùng email khác.", { email: "Email này đã có tài khoản. Vui lòng đăng nhập hoặc dùng email khác." }); // E33
  const q = quote(input);
  if (q.lines.length === 0) throw new ApiError("VALIDATION_FAILED", "Giỏ hàng đang trống.");
  const outLines = q.lines.filter((l) => l.problem);
  if (outLines.length) throw new ApiError("OUT_OF_STOCK", "Một số sản phẩm vừa hết hàng, vui lòng kiểm tra lại giỏ.", undefined, { lines: outLines }); // E5
  if (q.summary.grandTotal !== expectedTotal)
    throw new ApiError("PRICE_CHANGED", `Giá đơn hàng đã thay đổi từ ${vnd(expectedTotal)} thành ${vnd(q.summary.grandTotal)}.`, undefined, { oldTotal: expectedTotal, newTotal: q.summary.grandTotal }); // E6
  // Giữ hàng (BR-06): nhận tại CH giữ ở cửa hàng nếu đủ, thiếu thì giữ ở kho để chuyển sang.
  const store = STORES.find((s) => s.code === input.storeCode) ?? null;
  const reserved: Array<{ loc: string; sku: string; qty: number }> = [];
  for (const l of q.lines) {
    const loc = input.fulfillment === "pickup" && store && available(store.code, l.sku) >= l.qty ? store.code : "KHO";
    if (!reserve(loc, l.sku, l.qty)) {
      reserved.forEach((r) => release(r.loc, r.sku, r.qty));
      throw new ApiError("OUT_OF_STOCK", "Một số sản phẩm vừa hết hàng, vui lòng kiểm tra lại giỏ."); // AC-09
    }
    reserved.push({ loc, sku: l.sku, qty: l.qty });
  }
  const created = nowIso();
  const card = input.paymentMethod === "card";
  const status: OrderStatus = card ? "pending_payment" : "confirmed";
  const lines: OrderLine[] = q.lines.map((l) => {
    const alt = input.alterations.find((a) => a.lineId === l.id);
    return { sku: l.sku, name: l.name, kind: l.kind, colorName: l.colorName, size: l.size, qty: l.qty, unitPrice: l.unitPrice, lineTotal: l.lineTotal, alteration: alt ? { lengthCm: alt.lengthCm, status: "waiting" } : null };
  });
  const order: Order = {
    code: nextOrderCode(),
    createdAt: created,
    status,
    customerType: isMember ? "member" : "guest",
    guestCode: isMember ? null : guestCodeGen(),
    recipientName: input.recipientName.trim(),
    phone: input.phone,
    email: input.email.trim(),
    fulfillment: input.fulfillment,
    store: input.fulfillment === "pickup" ? store : null,
    addressText: input.fulfillment === "home" && input.address ? `${input.address.streetLine}, ${input.address.ward}, ${input.address.province}` : null,
    lines,
    summary: q.summary,
    pointsUsed: q.points?.used ?? 0,
    paymentMethod: input.paymentMethod!,
    paid: false,
    eta: { from: q.eta.from, to: q.eta.to },
    waybillCode: null,
    readyAt: null,
    holdUntil: null,
    cancelDeadline: addMinutes(created, CANCEL_WINDOW_MIN),
    cancelReason: null,
    history: [{ status, at: created }],
  };
  (order as Order & { _reserved?: typeof reserved; _customerId?: string })._reserved = reserved;
  (order as Order & { _customerId?: string })._customerId = c?.id;
  if (c) c.pointsAvailable -= order.pointsUsed; // khóa điểm
  if (c && input.saveAddress && input.address)
    c.addresses.push({ id: uid("addr"), recipientName: order.recipientName, phone: order.phone, ...input.address, isDefault: c.addresses.length === 0 });
  d.orders.unshift(order);
  d.carts[cartKey()] = [];
  d.idempotency[idempotencyKey] = order.code;
  if (!isMember) grantGuestAccess(order.code);
  let paymentRedirect: string | null = null;
  if (card) {
    const p: MockPayment = { id: uid("pay"), orderCode: order.code, amount: order.summary.grandTotal, expiresAt: addMinutes(created, PAYMENT_TIMEOUT_MIN), status: "pending" };
    d.payments.push(p);
    paymentRedirect = `/thanh-toan/cong-gia-lap/${p.id}`;
  }
  save();
  return { order: strip(order), paymentRedirect };
}

function strip(o: Order): Order {
  const { _reserved, _customerId, ...rest } = o as Order & { _reserved?: unknown; _customerId?: unknown };
  void _reserved;
  void _customerId;
  return rest as Order;
}

function setStatus(o: Order, s: OrderStatus, reason?: string) {
  o.status = s;
  o.history.push({ status: s, at: nowIso() });
  if (reason) o.cancelReason = reason;
}
/** GD-22: đơn bị hủy do thanh toán thẻ thất bại / quá hạn -> trả hàng về giỏ để khách "Đặt lại". */
function restoreToCart(o: Order) {
  const cid = (o as Order & { _customerId?: string })._customerId;
  const key = cid ? `cus:${cid}` : `guest:${guestToken()}`;
  const lines = (db().carts[key] ??= []);
  for (const l of o.lines) {
    const ex = lines.find((x) => x.sku === l.sku);
    if (ex) ex.qty += l.qty;
    else lines.push({ id: uid("line"), sku: l.sku, qty: l.qty });
  }
}

function cancelInternal(o: Order, reason: string) {
  const r = (o as Order & { _reserved?: Array<{ loc: string; sku: string; qty: number }> })._reserved ?? [];
  r.forEach((x) => release(x.loc, x.sku, x.qty));
  const cid = (o as Order & { _customerId?: string })._customerId;
  const c = db().customers.find((x) => x.id === cid);
  if (c) c.pointsAvailable += o.pointsUsed; // trả điểm
  setStatus(o, "cancelled", reason);
}

/** Job giả lập E9: đơn thẻ quá 15 phút chưa trả thì hủy (chạy khi đọc dữ liệu). */
function runLazyJobs() {
  const d = db();
  for (const p of d.payments) {
    if (p.status === "pending" && new Date(p.expiresAt) < new Date()) {
      p.status = "failed";
      const o = d.orders.find((x) => x.code === p.orderCode);
      if (o && o.status === "pending_payment") {
        cancelInternal(o, "Chưa thanh toán trong 15 phút");
        restoreToCart(o);
      }
    }
  }
  save();
}

export function getMockPayment(id: string): MockPayment & { order: Order } {
  runLazyJobs();
  const p = db().payments.find((x) => x.id === id);
  if (!p) throw new ApiError("NOT_FOUND", "Không tìm thấy phiên thanh toán.");
  return { ...p, order: strip(db().orders.find((o) => o.code === p.orderCode)!) };
}

/** Kết quả cổng thẻ giả lập: gọi như webhook (E10 idempotent). */
export function completeMockPayment(id: string, outcome: "success" | "fail" | "mismatch" | "double"): Order {
  runLazyJobs();
  const d = db();
  const p = d.payments.find((x) => x.id === id);
  if (!p) throw new ApiError("NOT_FOUND", "Không tìm thấy phiên thanh toán.");
  const o = d.orders.find((x) => x.code === p.orderCode)!;
  if (p.status !== "pending") return strip(o); // webhook lặp: bỏ qua
  if (outcome === "success") {
    p.status = "succeeded";
    o.paid = true;
    setStatus(o, "confirmed");
  } else if (outcome === "mismatch" || outcome === "double") {
    // E10: cổng báo lệch tiền hoặc báo thanh toán 2 lần -> chỉ ghi nhận 1 lần, đơn chuyển "Cần kiểm tra"
    p.status = "succeeded";
    o.paid = true;
    setStatus(o, "needs_review");
  } else {
    p.status = "failed";
    cancelInternal(o, "Thanh toán thất bại");
    restoreToCart(o);
  }
  save();
  return strip(o);
}

/* ---------------- Đơn hàng ---------------- */
function grantGuestAccess(code: string) {
  const list: string[] = JSON.parse(localStorage.getItem(GUEST_ACCESS_KEY) ?? "[]");
  if (!list.includes(code)) list.push(code);
  localStorage.setItem(GUEST_ACCESS_KEY, JSON.stringify(list));
}
function canView(o: Order) {
  const c = currentCustomer();
  if (c && (o as Order & { _customerId?: string })._customerId === c.id) return true;
  const list: string[] = JSON.parse(localStorage.getItem(GUEST_ACCESS_KEY) ?? "[]");
  return o.customerType === "guest" && list.includes(o.code);
}

export function getOrder(code: string): Order {
  runLazyJobs();
  const o = db().orders.find((x) => x.code === code);
  if (!o || !canView(o)) throw new ApiError("NOT_FOUND", "Không tìm thấy đơn hàng, vui lòng kiểm tra lại mã."); // E2
  return strip(o);
}

export function myOrders(): Order[] {
  runLazyJobs();
  const c = requireCustomer();
  if (isEmptyScenario()) return [];
  return db().orders.filter((o) => (o as Order & { _customerId?: string })._customerId === c.id).map(strip);
}

export function cancelOrder(code: string): Order {
  const o = db().orders.find((x) => x.code === code);
  if (!o || !canView(o)) throw new ApiError("NOT_FOUND", "Không tìm thấy đơn hàng.");
  if (new Date(o.cancelDeadline) < new Date() || !["pending_payment", "confirmed"].includes(o.status))
    throw new ApiError("CANCEL_WINDOW_EXPIRED", "Đã quá 30 phút, không thể hủy đơn."); // E12
  const pay = db().payments.find((p) => p.orderCode === code && p.status === "pending");
  if (pay) pay.status = "failed";
  cancelInternal(o, "Khách hủy đơn");
  save();
  return strip(o);
}

export function resendPickupEmail(code: string) {
  const o = getOrder(code);
  if (o.status !== "ready") throw new ApiError("VALIDATION_FAILED", "Đơn chưa sẵn sàng để nhận.");
}

/** BR-23: mã khách + email, chỉ xem đơn gần nhất của email đó. */
export function guestLookup(guestCode: string, email: string): Order {
  const f: Record<string, string> = {};
  if (!/^[A-Z0-9]{8}$/.test(guestCode.trim().toUpperCase())) f.guestCode = "Mã khách gồm 8 ký tự chữ và số.";
  if (!/^\S+@\S+\.\S+$/.test(email)) f.email = "Email không đúng định dạng.";
  if (Object.keys(f).length) throw new ApiError("VALIDATION_FAILED", "Vui lòng kiểm tra lại.", f);
  const latest = db()
    .orders.filter((o) => o.customerType === "guest" && o.email.toLowerCase() === email.trim().toLowerCase())
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  if (!latest || latest.guestCode !== guestCode.trim().toUpperCase())
    throw new ApiError("NOT_FOUND", "Không tìm thấy đơn hàng, vui lòng kiểm tra lại mã.");
  grantGuestAccess(latest.code);
  return strip(latest);
}
export function guestForgotCode(email: string) {
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new ApiError("VALIDATION_FAILED", "Email không đúng định dạng.", { email: "Email không đúng định dạng." });
}

export function listStores() {
  return STORES;
}

/* ---------------- Đơn mẫu (dữ liệu giả lập) ---------------- */
function seedOrders(): Order[] {
  const zero = { couponDiscount: 0, freeShippingThreshold: FREE_SHIPPING_THRESHOLD, amountToFreeShipping: 0 };
  const hk = STORES[0];
  const lan: Order = {
    code: "FA-261127-0042",
    createdAt: "2026-11-27T10:15:00+07:00",
    status: "ready",
    customerType: "member",
    guestCode: null,
    recipientName: "Nguyễn Thị Lan",
    phone: "0912345678",
    email: "lan.nguyen@example.com",
    fulfillment: "pickup",
    store: hk,
    addressText: null,
    lines: [
      { sku: "FA-AT01-TRANG-M", name: "Áo thun cổ tròn cotton", kind: "top", colorName: "Trắng", size: "M", qty: 2, unitPrice: 149000, lineTotal: 298000, alteration: null },
      { sku: "FA-QJ01-XANH-DAM-M", name: "Quần jeans ống suông", kind: "bottom", colorName: "Xanh đậm", size: "M", qty: 1, unitPrice: 499000, lineTotal: 499000, alteration: { lengthCm: 98, status: "done" } },
    ],
    summary: { originalSubtotal: 897000, timedDiscount: 100000, buy2Discount: 30000, pointsDiscount: 80000, goodsTotal: 767000, shippingFee: 0, grandTotal: 687000, ...zero },
    pointsUsed: 800,
    paymentMethod: "pay_at_store",
    paid: false,
    eta: { from: "2026-12-01T00:00:00+07:00", to: "2026-12-07T00:00:00+07:00" },
    waybillCode: null,
    readyAt: "2026-12-01T14:05:00+07:00",
    holdUntil: "2026-12-15T23:59:00+07:00",
    cancelDeadline: "2026-11-27T10:45:00+07:00",
    cancelReason: null,
    history: [
      { status: "confirmed", at: "2026-11-27T10:15:00+07:00" },
      { status: "preparing", at: "2026-11-27T14:00:00+07:00" },
      { status: "ready", at: "2026-12-01T14:05:00+07:00" },
    ],
  };
  const home: Order = {
    ...lan,
    code: "FA-261128-0013",
    createdAt: "2026-11-28T09:20:00+07:00",
    status: "handed_to_carrier",
    fulfillment: "home",
    store: null,
    addressText: "45 Nguyễn Chí Thanh, Phường Láng, Hà Nội",
    lines: [{ sku: "FA-AT02-DEN-S", name: "Áo thun dài tay cổ lọ", kind: "top", colorName: "Đen", size: "S", qty: 1, unitPrice: 249000, lineTotal: 249000, alteration: null }],
    summary: { originalSubtotal: 249000, timedDiscount: 0, buy2Discount: 0, pointsDiscount: 0, goodsTotal: 249000, shippingFee: 50000, grandTotal: 299000, ...zero },
    pointsUsed: 0,
    paymentMethod: "cod",
    eta: { from: "2026-11-30T00:00:00+07:00", to: "2026-12-01T00:00:00+07:00" },
    waybillCode: "GHN7R3M9TA",
    readyAt: null,
    holdUntil: null,
    cancelDeadline: "2026-11-28T09:50:00+07:00",
    history: [
      { status: "confirmed", at: "2026-11-28T09:20:00+07:00" },
      { status: "picking", at: "2026-11-28T10:00:00+07:00" },
      { status: "packed", at: "2026-11-28T11:30:00+07:00" },
      { status: "handed_to_carrier", at: "2026-11-29T09:40:00+07:00" },
    ],
  };
  const cancelled: Order = {
    ...home,
    code: "FA-261120-0016",
    createdAt: "2026-11-20T20:10:00+07:00",
    status: "cancelled",
    waybillCode: null,
    paymentMethod: "card",
    cancelReason: "Chưa thanh toán trong 15 phút",
    history: [
      { status: "pending_payment", at: "2026-11-20T20:10:00+07:00" },
      { status: "cancelled", at: "2026-11-20T20:25:00+07:00" },
    ],
  };
  const guest: Order = {
    ...home,
    code: "FA-261127-0057",
    createdAt: "2026-11-27T14:05:00+07:00",
    customerType: "guest",
    guestCode: "K7P2Q9XM",
    recipientName: "Trần Minh Quân",
    phone: "0987654321",
    email: "quan.tran@example.com",
    addressText: "88 Nguyễn Huệ, Phường Sài Gòn, TP.HCM",
    lines: [{ sku: "FA-AK01-DEN-L", name: "Áo khoác gió chống nước", kind: "top", colorName: "Đen", size: "L", qty: 1, unitPrice: 599000, lineTotal: 599000, alteration: null }],
    summary: { originalSubtotal: 799000, timedDiscount: 200000, buy2Discount: 0, pointsDiscount: 0, goodsTotal: 599000, shippingFee: 0, grandTotal: 599000, ...zero },
    paymentMethod: "card",
    paid: true,
    waybillCode: "GHN5K8Q2LX",
    eta: { from: "2026-11-28T00:00:00+07:00", to: "2026-11-30T00:00:00+07:00" },
    cancelDeadline: "2026-11-27T14:35:00+07:00",
    history: [
      { status: "pending_payment", at: "2026-11-27T14:05:00+07:00" },
      { status: "confirmed", at: "2026-11-27T14:07:00+07:00" },
      { status: "picking", at: "2026-11-27T15:00:00+07:00" },
      { status: "packed", at: "2026-11-27T16:10:00+07:00" },
      { status: "handed_to_carrier", at: "2026-11-28T09:40:00+07:00" },
    ],
  };
  const tag = (o: Order, cid?: string) => Object.assign(o, { _customerId: cid, _reserved: [] });
  return [tag(home, "cus-lan"), tag(lan, "cus-lan"), tag(cancelled, "cus-lan"), tag(guest)];
}

export { addDays, PICKUP_HOLD_DAYS };
