import { useEffect, useState, type KeyboardEvent } from "react";
import { Check, Input, formatVnd } from "@fa/ui";
import type { ProductListResult } from "@/api";
import { toggle, type ListingFilters } from "./useListingFilters";

type Facets = ProductListResult["facets"];

const fmtInput = (n?: number) => (n == null ? "" : Math.round(n).toLocaleString("vi-VN").replace(/,/g, "."));
const parseInput = (s: string) => {
  const digits = s.replace(/\D/g, "");
  return digits ? Number(digits) : undefined;
};

function PriceRange({
  min,
  max,
  facets,
  onCommit,
}: {
  min?: number;
  max?: number;
  facets: Facets;
  onCommit: (min?: number, max?: number) => void;
}) {
  const [from, setFrom] = useState(fmtInput(min));
  const [to, setTo] = useState(fmtInput(max));
  useEffect(() => setFrom(fmtInput(min)), [min]);
  useEffect(() => setTo(fmtInput(max)), [max]);

  const commit = () => {
    let a = parseInput(from);
    let b = parseInput(to);
    if (a != null && b != null && a > b) [a, b] = [b, a];
    setFrom(fmtInput(a));
    setTo(fmtInput(b));
    if (a !== min || b !== max) onCommit(a, b);
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      commit();
    }
  };

  return (
    <>
      <div className="range">
        <Input inputMode="numeric" placeholder="Từ" aria-label="Giá từ (đồng)" value={from} onChange={(e) => setFrom(e.target.value)} onBlur={commit} onKeyDown={onKey} />
        <span className="t-secondary" aria-hidden="true">-</span>
        <Input inputMode="numeric" placeholder="Đến" aria-label="Giá đến (đồng)" value={to} onChange={(e) => setTo(e.target.value)} onBlur={commit} onKeyDown={onKey} />
      </div>
      <p className="hint range-hint">
        Giá từ {formatVnd(facets.priceMin)} đến {formatVnd(facets.priceMax)}
      </p>
    </>
  );
}

/** Các nhóm lọc: màu, size, khoảng giá, chất liệu. Thay đổi áp ngay lên URL. */
export function FilterGroups({
  facets,
  filters,
  onChange,
}: {
  facets: Facets;
  filters: ListingFilters;
  onChange: (patch: Partial<ListingFilters>) => void;
}) {
  return (
    <div className="acc">
      {facets.colors.length > 0 && (
        <details open>
          <summary>Màu</summary>
          <div className="acc__body stack-sm" role="group" aria-label="Màu">
            {facets.colors.map((c) => (
              <Check
                key={c.id}
                checked={filters.colors.includes(c.id)}
                onChange={() => onChange({ colors: toggle(filters.colors, c.id) })}
                label={
                  <>
                    <span className="swatch-dots check__swatch" aria-hidden="true">
                      <i style={{ background: c.hex }} />
                    </span>
                    {c.name}
                  </>
                }
              />
            ))}
          </div>
        </details>
      )}
      {facets.sizes.length > 0 && (
        <details open>
          <summary>Size</summary>
          <div className="acc__body">
            <div className="size-chips" role="group" aria-label="Size">
              {facets.sizes.map((s) => {
                const on = filters.sizes.includes(s);
                return (
                  <button
                    key={s}
                    type="button"
                    className={on ? "size-chip is-selected" : "size-chip"}
                    aria-pressed={on}
                    onClick={() => onChange({ sizes: toggle(filters.sizes, s) })}
                  >
                    {s}
                  </button>
                );
              })}
            </div>
          </div>
        </details>
      )}
      <details open>
        <summary>Khoảng giá</summary>
        <div className="acc__body">
          <PriceRange
            min={filters.priceMin}
            max={filters.priceMax}
            facets={facets}
            onCommit={(priceMin, priceMax) => onChange({ priceMin, priceMax })}
          />
        </div>
      </details>
      {facets.materials.length > 0 && (
        <details open>
          <summary>Chất liệu</summary>
          <div className="acc__body stack-sm" role="group" aria-label="Chất liệu">
            {facets.materials.map((m) => (
              <Check
                key={m}
                checked={filters.materials.includes(m)}
                onChange={() => onChange({ materials: toggle(filters.materials, m) })}
                label={m}
              />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

/** Chip bộ lọc đang chọn, bấm để bỏ từng bộ lọc. */
export function ActiveFilterChips({
  facets,
  filters,
  onChange,
  onClear,
}: {
  facets: Facets;
  filters: ListingFilters;
  onChange: (patch: Partial<ListingFilters>) => void;
  onClear: () => void;
}) {
  const colorName = (id: string) => facets.colors.find((c) => c.id === id)?.name ?? id;
  const { priceMin: a, priceMax: b } = filters;
  const priceLabel =
    a != null && b != null ? `${formatVnd(a)} - ${formatVnd(b)}` : a != null ? `Từ ${formatVnd(a)}` : b != null ? `Đến ${formatVnd(b)}` : null;
  const chips: Array<{ key: string; label: string; remove: () => void }> = [
    ...filters.colors.map((c) => ({ key: `c-${c}`, label: colorName(c), remove: () => onChange({ colors: filters.colors.filter((x) => x !== c) }) })),
    ...filters.sizes.map((s) => ({ key: `s-${s}`, label: `Size ${s}`, remove: () => onChange({ sizes: filters.sizes.filter((x) => x !== s) }) })),
    ...(priceLabel ? [{ key: "price", label: priceLabel, remove: () => onChange({ priceMin: undefined, priceMax: undefined }) }] : []),
    ...filters.materials.map((m) => ({ key: `m-${m}`, label: m, remove: () => onChange({ materials: filters.materials.filter((x) => x !== m) }) })),
  ];
  if (!chips.length) return null;
  return (
    <div className="chips-bar">
      <div className="row-sm" role="group" aria-label="Bộ lọc đang chọn">
        {chips.map((c) => (
          <button key={c.key} type="button" className="filter-chip" aria-label={`Bỏ lọc ${c.label}`} onClick={c.remove}>
            {c.label}
          </button>
        ))}
        <button type="button" className="link t-small" onClick={onClear}>Xóa tất cả</button>
      </div>
    </div>
  );
}
