import { HiChevronDown } from "react-icons/hi2";

interface AppSelectProps<Value extends string | number> {
  id?: string;
  "aria-label": string;
  className?: string;
  value?: Value;
  options?: { value: Value; label: string }[];
  /** Shown as the first choice. Picking it calls onClear. */
  placeholder?: string;
  disabled?: boolean;
  onChange: (value: Value) => void;
  onClear?: () => void;
}

export const AppSelect = <Value extends string | number>({
  className = "", value, options = [], placeholder, onChange, onClear, ...props
}: AppSelectProps<Value>) => (
  <span className={`app-select ${className}`} data-selected={(placeholder && value !== undefined) || undefined}>
    <select
      {...props}
      value={value ?? ""}
      onChange={(event) => {
        const next = options.find((option) => String(option.value) === event.target.value);
        if (next) onChange(next.value);
        else onClear?.();
      }}
    >
      {placeholder && <option value="">{placeholder}</option>}
      {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
    <HiChevronDown aria-hidden="true" />
  </span>
);
