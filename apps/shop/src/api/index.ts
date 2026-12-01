// Lớp gọi dữ liệu DUY NHẤT mà màn hình được dùng.
// Hiện gọi mocks/server (dữ liệu giả lập). Bước nối API thật: thay thân từng hàm bằng HTTP tới /api/v1 (architecture.md §10),
// giữ nguyên chữ ký hàm và kiểu trả về.
import * as mock from "@/mocks/server";
import type { Address, CheckoutInput, ProductListParams } from "./types";

const read = async <T>(fn: () => T): Promise<T> => {
  await mock.latency("read");
  return fn();
};
const write = async <T>(fn: () => T): Promise<T> => {
  await mock.latency("write");
  return fn();
};

export const catalogApi = {
  home: () => read(() => mock.getHome()), // GET /categories + GET /products?on_sale=1
  categories: () => read(() => mock.getCategories()), // GET /categories
  list: (p: ProductListParams) => read(() => mock.listProducts(p)), // GET /products
  product: (slug: string) => read(() => mock.getProduct(slug)), // GET /products/:slug
  storeStock: (sku: string) => read(() => mock.getStoreStock(sku)), // GET /variants/:sku/store-stock
  stores: () => read(() => mock.listStores()),
};

export const cartApi = {
  get: () => read(() => mock.getCart()), // GET /cart
  add: (sku: string, qty: number) => write(() => mock.addToCart(sku, qty)), // POST /cart/items
  update: (lineId: string, qty: number) => write(() => mock.updateCartLine(lineId, qty)), // PATCH /cart/items/:id
  remove: (lineId: string) => write(() => mock.removeCartLine(lineId)), // DELETE /cart/items/:id
};

export const checkoutApi = {
  quote: (input: CheckoutInput) => read(() => mock.quote(input)), // POST /checkout/quote
  placeOrder: (input: CheckoutInput, idempotencyKey: string, expectedTotal: number) =>
    write(() => mock.placeOrder(input, idempotencyKey, expectedTotal)), // POST /orders (Idempotency-Key)
  // Cổng thẻ giả lập (architecture.md §13: GET /mock-gateway/:id + webhook)
  mockPayment: (id: string) => read(() => mock.getMockPayment(id)),
  completeMockPayment: (id: string, outcome: "success" | "fail" | "mismatch" | "double") => write(() => mock.completeMockPayment(id, outcome)),
};

export const orderApi = {
  get: (code: string) => read(() => mock.getOrder(code)), // GET /orders/:code
  mine: () => read(() => mock.myOrders()), // GET /me/orders
  cancel: (code: string) => write(() => mock.cancelOrder(code)), // POST /orders/:code/cancel
  resendPickupEmail: (code: string) => write(() => mock.resendPickupEmail(code)), // POST /orders/:code/resend-pickup-email
  guestLookup: (guestCode: string, email: string) => write(() => mock.guestLookup(guestCode, email)), // POST /guest/lookup
  guestForgotCode: (email: string) => write(() => mock.guestForgotCode(email)), // POST /guest/forgot-code
};

export const authApi = {
  renew: () => read(() => mock.renew()), // POST /auth/renew (cookie)
  login: (email: string, password: string) => write(() => mock.login(email, password)), // POST /auth/login
  register: (input: { fullName: string; email: string; phone: string; password: string }) => write(() => mock.register(input)), // POST /auth/register
  logout: () => write(() => mock.logout()), // POST /auth/logout
  forgotPassword: (email: string) => write(() => mock.forgotPassword(email)), // POST /auth/forgot-password
  checkResetToken: (token: string) => read(() => mock.checkResetToken(token)),
  resetPassword: (token: string, password: string) => write(() => mock.resetPassword(token, password)), // POST /auth/reset-password
};

export const addressApi = {
  list: () => read(() => mock.listAddresses()), // GET /me/addresses
  save: (a: Omit<Address, "id"> & { id?: string }) => write(() => mock.saveAddress(a)), // POST|PATCH /me/addresses
  remove: (id: string) => write(() => mock.deleteAddress(id)), // DELETE /me/addresses/:id
};

export { ApiError } from "./types";
export * from "./types";
