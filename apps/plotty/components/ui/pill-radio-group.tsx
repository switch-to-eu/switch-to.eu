import { useId } from "react";

interface PillRadioGroupProps<T extends string | number> {
  legend: string;
  hideLegend?: boolean;
  options: { value: T; label: string }[];
  value: T;
  // eslint-disable-next-line no-unused-vars
  onChange: (value: T) => void;
}

export function PillRadioGroup<T extends string | number>({
  legend,
  hideLegend = false,
  options,
  value,
  onChange,
}: PillRadioGroupProps<T>) {
  const name = useId();

  return (
    <fieldset>
      <legend
        className={hideLegend ? "sr-only" : "mb-2 text-sm font-semibold"}
      >
        {legend}
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className="relative flex h-(--control-height) min-w-14 cursor-pointer items-center justify-center rounded-full border border-input bg-card px-5 text-sm font-medium transition-colors hover:bg-black/5 has-checked:border-tool-primary has-checked:bg-tool-primary has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring has-focus-visible:outline-solid"
          >
            <input
              type="radio"
              name={name}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
