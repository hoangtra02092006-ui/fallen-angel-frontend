// Địa chỉ 2 cấp: tỉnh/thành -> phường/xã (Q-19). Tạm, sẽ lấy từ API.
export const PROVINCES: Record<string, string[]> = {
  "Hà Nội": ["Phường Hoàn Kiếm", "Phường Cửa Nam", "Phường Ba Đình", "Phường Láng", "Phường Cầu Giấy", "Phường Đống Đa"],
  "TP.HCM": ["Phường Sài Gòn", "Phường Bến Thành", "Phường Xuân Hòa", "Phường Thủ Đức", "Phường Tân Định"],
  "Đà Nẵng": ["Phường Hải Châu", "Phường Thanh Khê", "Phường Sơn Trà"],
  "Hải Phòng": ["Phường Hồng Bàng", "Phường Lê Chân"],
  "Cần Thơ": ["Phường Ninh Kiều", "Phường Cái Khế"],
};
export const PROVINCE_NAMES = Object.keys(PROVINCES);
