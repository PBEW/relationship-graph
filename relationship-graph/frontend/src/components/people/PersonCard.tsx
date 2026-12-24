import { Link } from "react-router-dom";

import { PersonAvatar } from "@/components/people/PersonAvatar";
import type { Person } from "@/types";

export function PersonCard({ person }: { person: Person }) {
  return (
    <Link
      to={`/people/${person.id}`}
      className="flex items-center gap-4 rounded-2xl bg-card p-5 shadow-soft transition-[background-color,transform] duration-200 hover:bg-muted motion-safe:active:scale-[0.97]"
    >
      <PersonAvatar avatar={person.avatar} displayName={person.display_name} className="size-16" />
      <div className="min-w-0 flex-1 space-y-1">
        <div>
          <div className="truncate text-lg font-semibold">{person.display_name}</div>
          {person.nickname && (
            <div className="truncate text-sm text-muted-foreground">"{person.nickname}"</div>
          )}
        </div>
        {person.relationship_count !== undefined && (
          <div className="text-sm text-muted-foreground tabular-nums">
            {person.relationship_count > 0
              ? `${person.relationship_count} ความสัมพันธ์`
              : "ยังไม่มีความสัมพันธ์"}
          </div>
        )}
      </div>
    </Link>
  );
}
