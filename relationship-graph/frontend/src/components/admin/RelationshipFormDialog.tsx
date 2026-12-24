import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { getApiErrorMessage } from "@/api/client";
import { PersonCombobox } from "@/components/admin/PersonCombobox";
import { ChoiceChips } from "@/components/common/ChoiceChips";
import { TypeBadge } from "@/components/relationships/TypeBadge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useRelationshipTypes } from "@/hooks/useRelationshipTypes";
import {
  useCreateRelationship,
  useUpdateRelationship,
} from "@/hooks/useRelationshipMutations";
import { STATUS_LABELS } from "@/lib/relationshipLabels";
import type { Relationship } from "@/types";

const STATUS_OPTIONS = Object.entries(STATUS_LABELS).map(([value, content]) => ({ value, content }));

const relationshipFormSchema = z
  .object({
    person_a_id: z.string().uuid("เลือกคนคนหนึ่ง"),
    person_b_id: z.string().uuid("เลือกคนคนหนึ่ง"),
    relationship_type_id: z.string().uuid("เลือกประเภทความสัมพันธ์"),
    status: z.enum(["active", "ended"]),
    start_date: z.string().optional(),
    end_date: z.string().optional(),
    note: z.string().optional(),
  })
  .refine((data) => data.person_a_id !== data.person_b_id, {
    message: "ต้องเป็นคนละคนกัน",
    path: ["person_b_id"],
  })
  .refine(
    // The end date is only shown, and only sent, once the relationship has ended.
    (data) =>
      data.status !== "ended" || !data.start_date || !data.end_date || data.end_date >= data.start_date,
    { message: "วันสิ้นสุดต้องไม่ก่อนวันเริ่มต้น", path: ["end_date"] },
  );

type RelationshipFormValues = z.infer<typeof relationshipFormSchema>;

function toFormValues(rel: Relationship | null): RelationshipFormValues {
  return {
    person_a_id: rel?.person_a_id ?? "",
    person_b_id: rel?.person_b_id ?? "",
    relationship_type_id: rel?.relationship_type_id ?? "",
    status: rel?.status ?? "active",
    start_date: rel?.start_date ?? "",
    end_date: rel?.end_date ?? "",
    note: rel?.note ?? "",
  };
}

interface RelationshipFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  relationship: Relationship | null;
  /** Whose profile or panel this was opened from, so only the other side is asked. */
  person?: { id: string; display_name: string };
}

export function RelationshipFormDialog({
  open,
  onOpenChange,
  relationship,
  person,
}: RelationshipFormDialogProps) {
  const isEditing = !!relationship;
  const { data: types } = useRelationshipTypes();
  const createRelationship = useCreateRelationship();
  const updateRelationship = useUpdateRelationship();
  const formRef = useRef<HTMLFormElement>(null);

  const form = useForm<RelationshipFormValues>({
    resolver: zodResolver(relationshipFormSchema),
    defaultValues: toFormValues(relationship),
  });

  useEffect(() => {
    if (open) {
      const initial = toFormValues(relationship);
      if (!relationship && person) initial.person_a_id = person.id;
      form.reset(initial);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, relationship, person?.id]);

  const isSubmitting = createRelationship.isPending || updateRelationship.isPending;

  const onSubmit = async (values: RelationshipFormValues) => {
    try {
      const payload = {
        ...values,
        start_date: values.start_date || null,
        // An ongoing relationship never carries an end date, even one typed before switching back.
        end_date: (values.status === "ended" && values.end_date) || null,
        note: values.note || null,
      };
      if (isEditing) {
        await updateRelationship.mutateAsync({ id: relationship.id, input: payload });
      } else {
        await createRelationship.mutateAsync(payload);
      }
      toast.success(isEditing ? "แก้ไขความสัมพันธ์แล้ว" : "เพิ่มความสัมพันธ์แล้ว");
      onOpenChange(false);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  // Pickers and chips give react-hook-form nothing to focus, and on a phone the
  // first message can be scrolled out of view.
  const showFirstError = () => {
    requestAnimationFrame(() =>
      formRef.current?.querySelector('[data-slot="form-message"]')?.scrollIntoView?.({ block: "center" }),
    );
  };

  const personA = form.watch("person_a_id");
  const personB = form.watch("person_b_id");
  const status = form.watch("status");

  // The side still to be asked. Stored sides are never swapped: the person we
  // came from stays wherever the record has them.
  const otherSide = person && relationship?.person_b_id === person.id ? "person_a_id" : "person_b_id";

  const personField = (name: "person_a_id" | "person_b_id", label: string) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <PersonCombobox
            aria-label={label}
            value={field.value}
            onChange={field.onChange}
            excludeId={name === "person_a_id" ? personB : personA}
            allowCreate
          />
          <FormMessage />
        </FormItem>
      )}
    />
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="wrap-anywhere">
            {isEditing ? "แก้ไขความสัมพันธ์" : "เพิ่มความสัมพันธ์"}
            {person && `ของ ${person.display_name}`}
          </DialogTitle>
          <DialogDescription>
            {isEditing ? "แก้ไขความสัมพันธ์นี้" : "เชื่อมความสัมพันธ์ระหว่างคนสองคน"}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form ref={formRef} onSubmit={form.handleSubmit(onSubmit, showFirstError)} className="space-y-4">
            {person ? (
              personField(otherSide, "กับใคร")
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {personField("person_a_id", "คนแรก")}
                {personField("person_b_id", "กับใคร")}
              </div>
            )}

            <FormField
              control={form.control}
              name="relationship_type_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>เป็นอะไรกัน</FormLabel>
                  <FormControl>
                    <ChoiceChips
                      label="เป็นอะไรกัน"
                      name={field.name}
                      value={field.value}
                      onChange={field.onChange}
                      options={(types ?? []).map((t) => ({
                        value: t.id,
                        content: (
                          <TypeBadge name={t.name} color={t.color} icon={t.icon} className="bg-transparent p-0 text-sm" />
                        ),
                      }))}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>ตอนนี้เป็นยังไง</FormLabel>
                  <FormControl>
                    <ChoiceChips
                      label="ตอนนี้เป็นยังไง"
                      name={field.name}
                      value={field.value}
                      onChange={field.onChange}
                      options={STATUS_OPTIONS}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="start_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>ตั้งแต่เมื่อไหร่ (ไม่บังคับ)</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {status === "ended" && (
                <FormField
                  control={form.control}
                  name="end_date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>จบเมื่อไหร่ (ไม่บังคับ)</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </div>

            <FormField
              control={form.control}
              name="note"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>บันทึกเพิ่มเติม (ไม่บังคับ)</FormLabel>
                  <FormControl>
                    <Textarea rows={2} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                ยกเลิก
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "กำลังบันทึก..." : isEditing ? "บันทึกการแก้ไข" : "เพิ่มความสัมพันธ์"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
