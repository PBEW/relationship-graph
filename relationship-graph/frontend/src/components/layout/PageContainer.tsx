import { cn } from "@/lib/utils";

/** The column every page sits in; it widens on large screens. */
export function PageContainer({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("mx-auto w-full max-w-5xl space-y-6 p-4 md:p-6 xl:max-w-6xl 2xl:max-w-7xl", className)}>
      {children}
    </div>
  );
}
