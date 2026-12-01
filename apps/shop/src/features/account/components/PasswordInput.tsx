import { forwardRef, useState, type InputHTMLAttributes } from "react";
import { Input } from "@fa/ui";

/** Ô mật khẩu có nút Hiện/Ẩn (K11, K13). */
export const PasswordInput = forwardRef<HTMLInputElement, Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { id: string; invalid?: boolean }>(
  function PasswordInput({ id, disabled, ...rest }, ref) {
    const [show, setShow] = useState(false);
    return (
      <div className="input-group">
        <Input ref={ref} id={id} type={show ? "text" : "password"} disabled={disabled} {...rest} />
        <button
          type="button"
          className="btn btn-secondary"
          aria-controls={id}
          aria-pressed={show}
          disabled={disabled}
          onClick={() => setShow((v) => !v)}
        >
          {show ? "Ẩn" : "Hiện"}
        </button>
      </div>
    );
  },
);
