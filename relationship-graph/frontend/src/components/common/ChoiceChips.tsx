import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

interface ChoiceChipsProps extends Omit<React.ComponentProps<"div">, "onChange"> {
  /** What is being chosen, for screen readers. */
  label: string;
  name: string;
  value: string | undefined;
  onChange: (value: string) => void;
  /** `label` names a chip whose content has no text, such as a bare icon. */
  options: { value: string; content: ReactNode; label?: string }[];
}

/** One choice among a few, all visible at once: native radios drawn as chips. */
export function ChoiceChips({ label, name, value, onChange, options, className, ...props }: ChoiceChipsProps) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("flex flex-wrap gap-2", className)} {...props}>
      {options.map((option) => (
        <label
          key={option.value}
          className="max-w-full cursor-pointer transition-transform duration-200 motion-safe:active:scale-[0.97]"
        >
          <input
            type="radio"
            className="peer sr-only"
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
            aria-label={option.label}
          />
          <span className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-input bg-card px-3 text-sm font-medium transition-[background-color,border-color,box-shadow] duration-200 hover:bg-muted peer-checked:border-primary peer-checked:bg-muted peer-checked:ring-1 peer-checked:ring-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring">
            {option.content}
          </span>
        </label>
      ))}
    </div>
  );
}
