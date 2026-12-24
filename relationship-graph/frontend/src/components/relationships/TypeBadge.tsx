import { RELATIONSHIP_ICONS } from "@/lib/relationshipIcons";
import { iconColorOn, readableTypeColor } from "@/lib/typeColor";
import { cn } from "@/lib/utils";

interface TypeBadgeProps {
  name: string;
  color: string;
  /** The type's icon name; without a known one the badge shows a plain dot. */
  icon?: string;
  className?: string;
}

/**
 * A relationship type's name beside its coloured icon or dot. The colour stays
 * off the text because yellow and cyan fail contrast as text.
 */
export function TypeBadge({ name, color, icon, className }: TypeBadgeProps) {
  const Icon = icon ? RELATIONSHIP_ICONS.get(icon)?.Icon : undefined;
  const fill = readableTypeColor(color);

  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground",
        className,
      )}
    >
      {/* Runtime colour from the database, the one thing classes can't express. */}
      {Icon ? (
        <span
          aria-hidden
          className="flex size-5 shrink-0 items-center justify-center rounded-full"
          style={{ backgroundColor: fill, color: iconColorOn(color) }}
        >
          <Icon className="size-3" />
        </span>
      ) : (
        <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: fill }} />
      )}
      <span className="truncate">{name}</span>
    </span>
  );
}
