import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { getApiErrorMessage } from "@/api/client";
import { getPersonProfile } from "@/api/people";
import { listPeople } from "@/api/people";
import { PersonAvatar } from "@/components/people/PersonAvatar";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useDebounce } from "@/hooks/useDebounce";
import { useCreatePerson } from "@/hooks/usePersonMutations";
import { cn } from "@/lib/utils";

const CREATE_OPTION = "create-person";

interface PersonComboboxProps {
  value: string | undefined;
  onChange: (personId: string) => void;
  /** Offers "ล้าง" beside the picker while someone is chosen. */
  onClear?: () => void;
  excludeId?: string;
  placeholder?: string;
  "aria-label"?: string;
  /** Offers to add the typed name as a new person when nobody found has it. */
  allowCreate?: boolean;
}

export function PersonCombobox({
  value,
  onChange,
  onClear,
  excludeId,
  placeholder = "เลือกคน...",
  "aria-label": ariaLabel,
  allowCreate,
}: PersonComboboxProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [highlighted, setHighlighted] = useState("");
  const debouncedSearch = useDebounce(search, 200);
  const queryClient = useQueryClient();
  const createPerson = useCreatePerson();

  // Trimmed: the API matches the text as sent, so a trailing space would hide an
  // existing person and offer to add them again.
  const searchTerm = debouncedSearch.trim();
  const { data, isLoading, isFetching, isSuccess } = useQuery({
    queryKey: ["people", "combobox", searchTerm],
    queryFn: () => listPeople({ search: searchTerm || undefined, per_page: 20 }),
    enabled: open,
  });

  // Deliberately NOT ["person-profile", value] - that key is also used by
  // usePersonProfile, whose queryFn caches the *full* profile shape
  // ({ person, relationships, stats, timeline }). Sharing the key meant
  // whichever query populated the cache first "won", and on pages that also
  // call usePersonProfile for the same id (e.g. adding a relationship from
  // that person's own profile page), this query would silently receive the
  // full-profile shape instead of just the person - display_name would be
  // undefined and the trigger button rendered blank.
  const { data: selectedPerson } = useQuery({
    queryKey: ["person-combobox-selected", value],
    queryFn: () => getPersonProfile(value!).then((p) => p.person),
    enabled: !!value,
    staleTime: 60_000,
  });

  const people = (data?.items ?? []).filter((p) => p.id !== excludeId);

  const newName = search.trim();
  // Only once the results are for exactly this text, and nobody in them (the
  // excluded person included) already goes by it.
  // shortcut: only the 20 results fetched are checked, so an exact name past them
  // is offered as new; add an exact-name lookup if that happens.
  const canCreate =
    allowCreate &&
    !!newName &&
    debouncedSearch === search &&
    isSuccess &&
    !isFetching &&
    !data.items.some((p) => p.display_name.trim().toLowerCase() === newName.toLowerCase());

  // cmdk only highlights the first option while typing, before these results have
  // arrived, which left Enter with nothing to choose.
  const options = [...people.map((p) => p.id), ...(canCreate ? [CREATE_OPTION] : [])];
  const activeOption = options.includes(highlighted) ? highlighted : (options[0] ?? "");

  const handleCreate = async () => {
    try {
      const person = await createPerson.mutateAsync({ display_name: newName });
      // Seeded so the button shows the name at once, without fetching the profile.
      queryClient.setQueryData(["person-combobox-selected", person.id], person);
      onChange(person.id);
      setOpen(false);
      setSearch("");
      toast.success(`เพิ่ม "${newName}" แล้ว ใส่รายละเอียดเพิ่มได้ที่โปรไฟล์`);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <div className="flex min-w-0 gap-1">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            aria-label={ariaLabel}
            className="min-w-0 flex-1 shrink justify-between font-normal"
          >
            <span className="truncate">{selectedPerson ? selectedPerson.display_name : placeholder}</span>
            <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-(--radix-popover-trigger-width) min-w-60 p-0">
          <Command shouldFilter={false} value={activeOption} onValueChange={setHighlighted}>
            <CommandInput
              placeholder={allowCreate ? "ค้นหา หรือพิมพ์ชื่อคนใหม่" : "ค้นหาคน..."}
              maxLength={allowCreate ? 120 : undefined}
              value={search}
              onValueChange={setSearch}
            />
            <CommandList>
              <CommandEmpty>{isLoading ? "กำลังค้นหา..." : "ไม่พบข้อมูลคน"}</CommandEmpty>
              <CommandGroup>
                {people.map((person) => (
                  <CommandItem
                    key={person.id}
                    value={person.id}
                    onSelect={() => {
                      onChange(person.id);
                      setOpen(false);
                    }}
                  >
                    <Check className={cn("size-4", person.id === value ? "opacity-100" : "opacity-0")} />
                    <PersonAvatar avatar={person.avatar} displayName={person.display_name} className="size-8" />
                    <span className="min-w-0">
                      <span className="block truncate">{person.display_name}</span>
                      {person.nickname && <span className="block truncate text-muted-foreground">"{person.nickname}"</span>}
                    </span>
                  </CommandItem>
                ))}
                {canCreate && (
                  <CommandItem value={CREATE_OPTION} disabled={createPerson.isPending} onSelect={() => void handleCreate()}>
                    <Plus className="size-4" />
                    <span className="min-w-0 wrap-anywhere">เพิ่ม "{newName}" เป็นคนใหม่</span>
                  </CommandItem>
                )}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {onClear && value && (
        <Button type="button" variant="ghost" size="sm" className="h-11" onClick={onClear}>
          ล้าง
        </Button>
      )}
    </div>
  );
}
