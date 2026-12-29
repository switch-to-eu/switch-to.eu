"use client";

interface ChoiceGroupProps {
  legend: string;
  name: string;
  options: Array<{ value: number; label: string }>;
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}

/** Radio buttons drawn as pills. */
export function ChoiceGroup({ legend, name, options, value, onChange, disabled }: ChoiceGroupProps) {
  return (
    <fieldset disabled={disabled}>
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option.value} className="cursor-pointer">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="peer sr-only"
            />
            <span className="flex h-(--control-height,2.5rem) items-center rounded-full border border-input bg-card px-4 text-sm font-medium transition-colors hover:bg-black/5 peer-checked:border-tool-primary peer-checked:bg-tool-primary peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-tool-primary peer-disabled:opacity-50">
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
