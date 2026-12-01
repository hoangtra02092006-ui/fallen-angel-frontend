// Dữ liệu mẫu (dummy) cho giai đoạn chưa có backend. Nguồn: docs/06-design/screens/README.md.
// Chỉ lớp mocks/ được đọc file này; màn hình luôn đi qua api/*.
import type { Address, Color, Group, ProductKind, SizeChartRow, Store } from "@/api/types";

export const COLORS: Record<string, Color> = {
  trang: { id: "trang", name: "Trắng", hex: "#FFFFFF" },
  den: { id: "den", name: "Đen", hex: "#1E1E1E" },
  be: { id: "be", name: "Be", hex: "#D8C8A8" },
  navy: { id: "navy", name: "Xanh navy", hex: "#1F2A44" },
  xam: { id: "xam", name: "Xám", hex: "#9A9A9A" },
  "do-ruou": { id: "do-ruou", name: "Đỏ rượu", hex: "#6E1F2A" },
  "xanh-nhat": { id: "xanh-nhat", name: "Xanh nhạt", hex: "#A9C4DC" },
  "o-liu": { id: "o-liu", name: "Ô liu", hex: "#6B6B3A" },
  kem: { id: "kem", name: "Kem", hex: "#F1E8D4" },
  nau: { id: "nau", name: "Nâu", hex: "#7A5236" },
  "xanh-dam": { id: "xanh-dam", name: "Xanh đậm", hex: "#27406B" },
  vang: { id: "vang", name: "Vàng", hex: "#E8C547" },
};

export const STORES: Store[] = [
  { code: "HK", name: "CH Hoàn Kiếm", city: "Hà Nội", address: "35 Tràng Tiền, Phường Hoàn Kiếm, Hà Nội", hours: "9:00-22:00" },
  { code: "CG", name: "CH Cầu Giấy", city: "Hà Nội", address: "120 Xuân Thủy, Phường Cầu Giấy, Hà Nội", hours: "9:00-22:00" },
  { code: "Q1", name: "CH Quận 1", city: "TP.HCM", address: "88 Lê Lợi, Phường Sài Gòn, TP.HCM", hours: "9:00-22:00" },
  { code: "Q3", name: "CH Quận 3", city: "TP.HCM", address: "210 Võ Văn Tần, Phường Xuân Hòa, TP.HCM", hours: "9:00-22:00" },
  { code: "TD", name: "CH Thủ Đức", city: "TP.HCM", address: "15 Võ Văn Ngân, Phường Thủ Đức, TP.HCM", hours: "9:00-22:00" },
];

export const CATEGORIES: Array<{ id: string; group: Group; slug: string; name: string }> = [
  { id: "nu-ao-thun", group: "nu", slug: "ao-thun", name: "Áo thun" },
  { id: "nu-ao-so-mi", group: "nu", slug: "ao-so-mi", name: "Áo sơ mi" },
  { id: "nu-ao-len", group: "nu", slug: "ao-len", name: "Áo len" },
  { id: "nu-quan", group: "nu", slug: "quan", name: "Quần" },
  { id: "nam-ao-thun", group: "nam", slug: "ao-thun", name: "Áo thun" },
  { id: "nam-ao-so-mi", group: "nam", slug: "ao-so-mi", name: "Áo sơ mi" },
  { id: "nam-ao-khoac", group: "nam", slug: "ao-khoac", name: "Áo khoác" },
  { id: "nam-quan", group: "nam", slug: "quan", name: "Quần" },
  { id: "tre-em-ao-thun", group: "tre-em", slug: "ao-thun", name: "Áo thun" },
  { id: "tre-em-quan", group: "tre-em", slug: "quan", name: "Quần" },
];

export interface SeedProduct {
  code: string;
  slug: string;
  name: string;
  group: Group;
  categorySlug: string;
  kind: ProductKind;
  basePrice: number;
  salePrice: number | null;
  colors: string[];
  sizes: string[];
  material: string;
  description: string;
  care: string;
  buy2Group: string | null;
  alterable: boolean;
  isNew?: boolean;
}

const ADULT = ["S", "M", "L", "XL"];
const KIDS = ["110", "120", "130", "140"];

export const PRODUCTS: SeedProduct[] = [
  { code: "FA-AT01", slug: "ao-thun-co-tron-cotton", name: "Áo thun cổ tròn cotton", group: "nu", categorySlug: "ao-thun", kind: "top", basePrice: 199000, salePrice: 149000, colors: ["trang", "den", "be", "navy"], sizes: ["XS", ...ADULT], material: "Cotton 100%", description: "Áo thun dáng suông, cổ tròn bo viền, vải cotton dày vừa, mặc hằng ngày hoặc lót trong áo khoác.", care: "Giặt máy ở 30°C, lộn trái khi giặt, không sấy nóng.", buy2Group: "ao-thun", alterable: false },
  { code: "FA-AT02", slug: "ao-thun-dai-tay-co-lo", name: "Áo thun dài tay cổ lọ", group: "nu", categorySlug: "ao-thun", kind: "top", basePrice: 249000, salePrice: null, colors: ["den", "xam", "do-ruou"], sizes: ADULT, material: "Cotton pha", description: "Cổ lọ ôm vừa, tay dài, giữ ấm nhẹ cho ngày se lạnh.", care: "Giặt máy ở 30°C, phơi trong bóng râm.", buy2Group: "ao-thun", alterable: false, isNew: true },
  { code: "FA-SM01", slug: "ao-so-mi-linen-dai-tay", name: "Áo sơ mi linen dài tay", group: "nam", categorySlug: "ao-so-mi", kind: "top", basePrice: 499000, salePrice: null, colors: ["trang", "xanh-nhat", "be"], sizes: ADULT, material: "Linen 100%", description: "Sơ mi linen thoáng mát, cổ bẻ, xắn tay được.", care: "Giặt tay hoặc giặt máy chế độ nhẹ, ủi khi còn ẩm.", buy2Group: null, alterable: false },
  { code: "FA-AK01", slug: "ao-khoac-gio-chong-nuoc", name: "Áo khoác gió chống nước", group: "nam", categorySlug: "ao-khoac", kind: "top", basePrice: 799000, salePrice: 599000, colors: ["den", "o-liu"], sizes: ADULT, material: "Polyester", description: "Áo khoác nhẹ, cản mưa phùn, mũ gấp gọn trong cổ áo.", care: "Giặt máy chế độ nhẹ, không dùng chất tẩy.", buy2Group: null, alterable: false },
  { code: "FA-AL01", slug: "ao-len-co-tim", name: "Áo len cổ tim", group: "nu", categorySlug: "ao-len", kind: "top", basePrice: 399000, salePrice: null, colors: ["kem", "xam", "nau"], sizes: ["S", "M", "L"], material: "Len pha", description: "Áo len cổ tim mềm, mặc riêng hoặc khoác ngoài sơ mi.", care: "Giặt tay nước lạnh, phơi phẳng.", buy2Group: null, alterable: false },
  { code: "FA-QJ01", slug: "quan-jeans-ong-suong", name: "Quần jeans ống suông", group: "nu", categorySlug: "quan", kind: "bottom", basePrice: 499000, salePrice: null, colors: ["xanh-dam", "xanh-nhat"], sizes: ADULT, material: "Denim cotton", description: "Jeans lưng cao, ống suông dài, có thể sửa lai miễn phí khi đặt.", care: "Lộn trái khi giặt, giặt riêng màu đậm ở lần đầu.", buy2Group: null, alterable: true },
  { code: "FA-QK01", slug: "quan-kaki-slim", name: "Quần kaki slim", group: "nam", categorySlug: "quan", kind: "bottom", basePrice: 449000, salePrice: null, colors: ["be", "den", "navy"], sizes: ADULT, material: "Cotton co giãn", description: "Kaki dáng slim, co giãn nhẹ, mặc đi làm hoặc đi chơi.", care: "Giặt máy ở 30°C.", buy2Group: null, alterable: true },
  { code: "FA-QL01", slug: "quan-linen-ong-rong", name: "Quần linen ống rộng", group: "nu", categorySlug: "quan", kind: "bottom", basePrice: 459000, salePrice: 399000, colors: ["be", "trang", "den"], sizes: ["S", "M", "L"], material: "Linen pha", description: "Quần linen ống rộng, lưng chun phía sau, thoáng cho ngày nóng.", care: "Giặt chế độ nhẹ, ủi khi còn ẩm.", buy2Group: null, alterable: true },
  { code: "FA-QS01", slug: "quan-short-the-thao", name: "Quần short thể thao", group: "nam", categorySlug: "quan", kind: "bottom", basePrice: 299000, salePrice: null, colors: ["den", "xam"], sizes: ADULT, material: "Polyester", description: "Short nhanh khô, có túi khóa kéo.", care: "Giặt máy, không ủi.", buy2Group: null, alterable: false },
  { code: "FA-TE01", slug: "ao-thun-tre-em-in-hoa-tiet", name: "Áo thun trẻ em in họa tiết", group: "tre-em", categorySlug: "ao-thun", kind: "top", basePrice: 149000, salePrice: 99000, colors: ["trang", "vang"], sizes: KIDS, material: "Cotton 100%", description: "Áo thun cho bé, hình in mềm không bong tróc.", care: "Giặt máy ở 30°C, lộn trái.", buy2Group: null, alterable: false },
  { code: "FA-AT03", slug: "ao-thun-nam-co-tron", name: "Áo thun nam cổ tròn", group: "nam", categorySlug: "ao-thun", kind: "top", basePrice: 199000, salePrice: null, colors: ["trang", "den", "xam"], sizes: ADULT, material: "Cotton 100%", description: "Áo thun nam cơ bản, dáng vừa.", care: "Giặt máy ở 30°C.", buy2Group: null, alterable: false },
  { code: "FA-SM02", slug: "ao-so-mi-linen-nu", name: "Áo sơ mi linen nữ", group: "nu", categorySlug: "ao-so-mi", kind: "top", basePrice: 459000, salePrice: null, colors: ["trang", "be"], sizes: ["S", "M", "L"], material: "Linen 100%", description: "Sơ mi linen dáng rộng, cổ đứng.", care: "Giặt tay, ủi khi còn ẩm.", buy2Group: null, alterable: false, isNew: true },
  { code: "FA-QT01", slug: "quan-tay-nam", name: "Quần tây nam", group: "nam", categorySlug: "quan", kind: "bottom", basePrice: 549000, salePrice: null, colors: ["den", "xam"], sizes: ADULT, material: "Polyester pha", description: "Quần tây ống đứng, ít nhăn.", care: "Giặt máy chế độ nhẹ.", buy2Group: null, alterable: true },
  { code: "FA-QE01", slug: "quan-jogger-tre-em", name: "Quần jogger trẻ em", group: "tre-em", categorySlug: "quan", kind: "bottom", basePrice: 199000, salePrice: null, colors: ["xam", "navy"], sizes: KIDS, material: "Cotton nỉ", description: "Quần jogger lưng chun, bo gấu.", care: "Giặt máy ở 30°C.", buy2Group: null, alterable: false },
];

export const BUY2_GROUPS: Record<string, { label: string; amount: number }> = {
  // Mức giảm là ví dụ, Q-05 chưa chốt (cấu hình BUY2_DISCOUNT ở backend).
  "ao-thun": { label: "Mua 2 áo thun giảm thêm 30.000đ", amount: 30000 },
};

export const COUPONS = [{ code: "FA50K", amount: 50000, minOrder: 300000 }];

export const SIZE_CHARTS: Record<string, { columns: string[]; rows: SizeChartRow[] }> = {
  top: {
    columns: ["Ngực (cm)", "Dài áo (cm)", "Rộng vai (cm)"],
    rows: [
      { size: "XS", values: { "Ngực (cm)": 80, "Dài áo (cm)": 58, "Rộng vai (cm)": 36 } },
      { size: "S", values: { "Ngực (cm)": 86, "Dài áo (cm)": 60, "Rộng vai (cm)": 38 } },
      { size: "M", values: { "Ngực (cm)": 92, "Dài áo (cm)": 62, "Rộng vai (cm)": 40 } },
      { size: "L", values: { "Ngực (cm)": 98, "Dài áo (cm)": 64, "Rộng vai (cm)": 42 } },
      { size: "XL", values: { "Ngực (cm)": 104, "Dài áo (cm)": 66, "Rộng vai (cm)": 44 } },
    ],
  },
  bottom: {
    columns: ["Vòng eo (cm)", "Vòng mông (cm)", "Dài quần (cm)"],
    rows: [
      { size: "S", values: { "Vòng eo (cm)": 66, "Vòng mông (cm)": 90, "Dài quần (cm)": 100 } },
      { size: "M", values: { "Vòng eo (cm)": 70, "Vòng mông (cm)": 94, "Dài quần (cm)": 102 } },
      { size: "L", values: { "Vòng eo (cm)": 74, "Vòng mông (cm)": 98, "Dài quần (cm)": 104 } },
      { size: "XL", values: { "Vòng eo (cm)": 78, "Vòng mông (cm)": 102, "Dài quần (cm)": 106 } },
    ],
  },
  kids: {
    columns: ["Chiều cao (cm)", "Ngực (cm)", "Dài (cm)"],
    rows: [
      { size: "110", values: { "Chiều cao (cm)": 110, "Ngực (cm)": 58, "Dài (cm)": 42 } },
      { size: "120", values: { "Chiều cao (cm)": 120, "Ngực (cm)": 62, "Dài (cm)": 45 } },
      { size: "130", values: { "Chiều cao (cm)": 130, "Ngực (cm)": 66, "Dài (cm)": 48 } },
      { size: "140", values: { "Chiều cao (cm)": 140, "Ngực (cm)": 70, "Dài (cm)": 51 } },
    ],
  },
};

/** Tồn kho theo điểm: "KHO" + 5 cửa hàng. Sinh ổn định từ mã, có vài ngoại lệ phục vụ AC-01/AC-02. */
export function seedStock(code: string, color: string, size: string): Record<string, number> {
  const key = `${code}-${color}-${size}`;
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const pick = (n: number) => ((h >>> (n * 3)) % 9);
  const stock: Record<string, number> = { KHO: 6 + pick(0) * 4, HK: pick(1), CG: pick(2), Q1: pick(3), Q3: pick(4), TD: pick(5) };
  // AC-01: áo thun trắng size M còn 2 chiếc ở kho tổng; XS hết.
  if (code === "FA-AT01" && color === "trang" && size === "M") stock.KHO = 2;
  if (code === "FA-AT01" && size === "XS") stock.KHO = 0;
  // GD-02: áo len chỉ còn ở cửa hàng.
  if (code === "FA-AL01") stock.KHO = 0;
  // Đơn mẫu chị Lan nhận tại Hoàn Kiếm: quần jeans phải chuyển từ kho.
  if (code === "FA-QJ01" && color === "xanh-dam" && size === "M") stock.HK = 0;
  return stock;
}

export const LOW_STOCK_THRESHOLD = 5; // GD-03

export interface SeedCustomer {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  password: string;
  pointsAvailable: number;
  addresses: Address[];
}

/** Tài khoản thử (chỉ dữ liệu giả lập). */
export const CUSTOMERS: SeedCustomer[] = [
  {
    id: "cus-lan",
    fullName: "Nguyễn Thị Lan",
    email: "lan.nguyen@example.com",
    phone: "0912345678",
    password: "matkhau123",
    pointsAvailable: 800,
    addresses: [
      { id: "addr-1", recipientName: "Nguyễn Thị Lan", phone: "0912345678", province: "Hà Nội", ward: "Phường Hoàn Kiếm", streetLine: "12 Lý Thường Kiệt", isDefault: true },
      { id: "addr-2", recipientName: "Nguyễn Thị Lan", phone: "0912345678", province: "Hà Nội", ward: "Phường Láng", streetLine: "45 Nguyễn Chí Thanh", isDefault: false },
    ],
  },
];

export const PROVINCES: Record<string, string[]> = {
  "Hà Nội": ["Phường Hoàn Kiếm", "Phường Cửa Nam", "Phường Ba Đình", "Phường Láng", "Phường Cầu Giấy", "Phường Đống Đa"],
  "TP.HCM": ["Phường Sài Gòn", "Phường Bến Thành", "Phường Xuân Hòa", "Phường Thủ Đức", "Phường Tân Định"],
  "Đà Nẵng": ["Phường Hải Châu", "Phường Thanh Khê", "Phường Sơn Trà"],
  "Hải Phòng": ["Phường Hồng Bàng", "Phường Lê Chân"],
  "Cần Thơ": ["Phường Ninh Kiều", "Phường Cái Khế"],
};
