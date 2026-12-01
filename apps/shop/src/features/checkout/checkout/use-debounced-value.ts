import { useEffect, useState } from "react";

/** Trả về giá trị sau khi ngừng đổi `ms` mili giây (dùng cho ô chữ trước khi tính lại giá). */
export function useDebouncedValue<T>(value: T, ms = 400): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
