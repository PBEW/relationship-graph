import { ArrowLeft, Pencil, Share2 } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";

import { PersonFormDialog } from "@/components/admin/PersonFormDialog";
import { QueryError } from "@/components/common/QueryError";
import { PageContainer } from "@/components/layout/PageContainer";
import { PersonDetails } from "@/components/people/PersonDetails";
import { PersonAvatar } from "@/components/people/PersonAvatar";
import { RelationshipList } from "@/components/relationships/RelationshipList";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { usePersonProfile } from "@/hooks/usePersonProfile";
import { formatDate } from "@/lib/formatDate";
import { readableTypeColor } from "@/lib/typeColor";
import { cn } from "@/lib/utils";

const SECTION_CLASS = "rounded-2xl bg-card p-5 shadow-soft md:p-6";

export function PersonProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading, isError, error, refetch } = usePersonProfile(id);
  const [editOpen, setEditOpen] = useState(false);

  if (isLoading) {
    return (
      <PageContainer className="space-y-4">
        <Skeleton className="h-40 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </PageContainer>
    );
  }

  if (isError || !data) {
    return (
      <PageContainer className="space-y-4">
        <QueryError title="เปิดโปรไฟล์นี้ไม่ได้" error={error} onRetry={() => void refetch()} />
        <div className="text-center">
          <Button asChild variant="outline">
            <Link to="/people">กลับไปดูคนทั้งหมด</Link>
          </Button>
        </div>
      </PageContainer>
    );
  }

  const { person, relationships, timeline, stats } = data;

  return (
    <PageContainer className="space-y-4">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link to="/people">
          <ArrowLeft className="size-4" />
          คนทั้งหมด
        </Link>
      </Button>

      {/* From xl the relationships sit beside the other two cards; the DOM order stays the reading order. */}
      <div className="flex flex-col gap-4 xl:grid xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] xl:grid-rows-[auto_1fr] xl:items-start">
        <section className={cn(SECTION_CLASS, "@container")}>
          {/* A narrow card puts a smaller avatar beside the name, so on phones the
              relationships start on the first screen; a wide one gives it a column. */}
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-3 @lg:items-start @lg:gap-x-5">
            <PersonAvatar
              avatar={person.avatar}
              displayName={person.display_name}
              className="size-14 @lg:row-span-3 @lg:size-24"
            />
            <div>
              <h1 className="text-2xl font-semibold wrap-break-word md:text-3xl">{person.display_name}</h1>
              {person.nickname && <p className="text-muted-foreground">"{person.nickname}"</p>}
            </div>
            <div className="col-span-2 @lg:col-span-1 @lg:col-start-2">
              <PersonDetails person={person} />
            </div>
            <div className="col-span-2 flex flex-wrap gap-2 @lg:col-span-1 @lg:col-start-2">
              <Button variant="outline" onClick={() => setEditOpen(true)}>
                <Pencil className="size-4" />
                แก้ไขข้อมูล
              </Button>
              <Button asChild variant="outline">
                <Link to={`/graph?person=${person.id}`}>
                  <Share2 className="size-4" />
                  ดูในแผนผัง
                </Link>
              </Button>
            </div>
          </div>
          {stats.total_relationships > 0 && (
            <p className="mt-4 border-t pt-4 tabular-nums">
              มีความสัมพันธ์ทั้งหมด {stats.total_relationships} รายการ ยังเป็นอยู่ {stats.active_relationships} และจบแล้ว{" "}
              {stats.ended_relationships}
            </p>
          )}
        </section>

        <section className={cn(SECTION_CLASS, "xl:col-start-2 xl:row-span-2 xl:row-start-1")}>
          <RelationshipList person={person} relationships={relationships} />
        </section>

        <section className={SECTION_CLASS}>
          <h2 className="mb-3 text-lg font-semibold">เกิดอะไรขึ้นบ้าง</h2>
          {timeline.length === 0 ? (
            <p className="text-sm text-muted-foreground">ใส่วันที่เริ่มหรือวันที่จบให้ความสัมพันธ์ แล้วเรื่องราวจะขึ้นตรงนี้</p>
          ) : (
            <ol className="space-y-4 border-l-2 pl-4">
              {timeline.map((event, i) => (
                <li key={`${event.relationship_id}-${event.event}-${i}`} className="relative">
                  <span
                    aria-hidden
                    className="absolute top-1.5 -left-[calc(1.375rem+1px)] size-3 rounded-full"
                    style={{ backgroundColor: readableTypeColor(event.color) }}
                  />
                  <div className="text-xs text-muted-foreground tabular-nums">
                    {event.event === "started" ? "เริ่มเมื่อ" : "จบเมื่อ"} {formatDate(event.date)}
                  </div>
                  <div>
                    <span className="font-medium">{event.relationship_type}</span> กับ{" "}
                    <Link
                      to={`/people/${event.with_person_id}`}
                      className="font-medium underline decoration-primary decoration-2 underline-offset-4 transition-colors duration-200 hover:text-primary"
                    >
                      {event.with_person_name}
                    </Link>
                  </div>
                  {event.note && <div className="text-sm text-muted-foreground">{event.note}</div>}
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <PersonFormDialog open={editOpen} onOpenChange={setEditOpen} person={person} />
    </PageContainer>
  );
}
