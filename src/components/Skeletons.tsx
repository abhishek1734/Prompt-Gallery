export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-[10px] bg-surface-hover ${className}`}
    />
  );
}

const CARD_ASPECTS = [
  "aspect-[4/3]",
  "aspect-[5/4]",
  "aspect-[16/11]",
  "aspect-[4/4.2]",
];

export function SkillCardSkeletonGrid({ count = 4 }: { count?: number }) {
  return (
    <div
      aria-label="Loading more skills"
      aria-busy="true"
      className="columns-1 gap-3 sm:columns-2 lg:columns-3 2xl:columns-4"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className={`relative mb-3 break-inside-avoid overflow-hidden rounded-[12px] border border-border/50 bg-surface ${CARD_ASPECTS[idx % CARD_ASPECTS.length]}`}
        >
          <Skeleton className="h-full w-full rounded-none opacity-65" />
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6">
            <Skeleton className="h-3.5 w-20 rounded-full bg-background/45" />
            <Skeleton className="h-6 w-3/5 rounded-[8px] bg-background/45" />
          </div>
          <div className="absolute bottom-2.5 left-2.5 h-7 w-7 animate-pulse rounded-full bg-background/60" />
          <div className="absolute right-2.5 bottom-2.5 h-6 w-20 animate-pulse rounded-full bg-background/60" />
        </div>
      ))}
    </div>
  );
}

export function GallerySkeleton() {
  return (
    <div
      aria-label="Loading gallery"
      aria-busy="true"
      className="min-h-screen bg-background text-foreground"
    >
      {/* Desktop sidebar skeleton */}
      <aside className="fixed inset-y-0 left-0 hidden w-[268px] border-r border-border bg-background lg:flex lg:flex-col">
        <div className="flex h-16 items-center gap-2.5 border-b border-border px-5">
          <Skeleton className="h-5 w-5 rounded-[6px]" />
          <Skeleton className="h-4 w-28" />
        </div>
        <div className="space-y-6 px-4 py-5">
          <div className="space-y-2">
            <Skeleton className="mb-2 h-3 w-14" />
            {Array.from({ length: 7 }).map((_, i) => (
              <Skeleton key={i} className="h-8 w-full rounded-[12px]" />
            ))}
          </div>
          <div className="space-y-2 border-t border-border pt-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-8 w-full rounded-[12px]" />
            ))}
          </div>
        </div>
      </aside>

      <main className="min-h-screen lg:pl-[268px]">
        {/* Mobile top bar skeleton */}
        <div className="flex h-14 items-center justify-between border-b border-border px-4 lg:hidden">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-8 w-8 rounded-full" />
        </div>

        {/* Non-sticky heading skeleton */}
        <div className="px-4 pt-5 pb-2 sm:px-6 lg:px-6 lg:pt-6">
          <div className="flex items-baseline gap-3">
            <Skeleton className="h-7 w-28" />
            <Skeleton className="h-4 w-64" />
          </div>
        </div>

        {/* Fixed pills & search bar skeleton */}
        <div className="border-b border-border px-4 py-3 sm:px-6 lg:flex lg:h-16 lg:items-center lg:justify-between lg:px-6 lg:py-0">
          <div className="flex items-center gap-2 overflow-hidden">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton
                key={i}
                className="h-8 w-24 shrink-0 rounded-full"
              />
            ))}
          </div>
          <div className="mt-2.5 flex items-center gap-2.5 lg:mt-0">
            <Skeleton className="h-9 flex-1 rounded-[10px] sm:w-[236px] sm:flex-none md:w-[264px]" />
            <Skeleton className="h-9 w-20 rounded-[10px]" />
            <Skeleton className="h-9 w-20 rounded-[10px]" />
          </div>
        </div>

        {/* Masonry grid skeleton */}
        <div className="px-4 pt-5 pb-12 sm:px-6 lg:px-6">
          <SkillCardSkeletonGrid count={12} />
        </div>
      </main>
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div
      aria-label="Loading skill details"
      aria-busy="true"
      className="min-h-screen bg-background lg:pl-[268px]"
    >
      <div className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <Skeleton className="h-5 w-32 rounded-full" />

        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-4 lg:gap-10">
          {/* Main left content */}
          <div className="order-2 space-y-8 lg:order-1 lg:col-span-3">
            <Skeleton className="h-[260px] w-full rounded-[12px] border border-border/50 sm:h-[340px]" />

            <div className="space-y-3">
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-11/12" />
              <Skeleton className="h-4 w-4/5" />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Skeleton className="h-32 w-full rounded-[12px]" />
              <Skeleton className="h-32 w-full rounded-[12px]" />
            </div>

            <div className="space-y-3 rounded-[12px] border border-border bg-surface/50 p-5">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-24 w-full rounded-[10px]" />
            </div>
          </div>

          {/* Right sidebar */}
          <aside className="order-1 space-y-5 lg:order-2 lg:col-span-1">
            <Skeleton className="h-6 w-20 rounded-full" />
            <Skeleton className="h-8 w-4/5" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2">
              <Skeleton className="h-10 w-full rounded-[10px]" />
              <Skeleton className="h-10 w-full rounded-[10px]" />
            </div>
            <div className="space-y-3.5 border-t border-border pt-5">
              {Array.from({ length: 7 }).map((_, i) => (
                <div key={i} className="flex items-center justify-between gap-4">
                  <Skeleton className="h-3.5 w-20" />
                  <Skeleton className="h-4 w-24" />
                </div>
              ))}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

export function SearchResultsSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div aria-label="Searching skills" aria-busy="true" className="space-y-1 p-1">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="flex items-center justify-between gap-3 rounded-[12px] px-3 py-2.5"
        >
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Skeleton className="h-5 w-5 shrink-0 rounded-[6px]" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-4 w-44 max-w-[65%]" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
          <Skeleton className="h-3.5 w-14 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function SettingsSkeleton() {
  return (
    <div
      aria-label="Loading settings"
      aria-busy="true"
      className="mx-auto max-w-[1160px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-2">
          <Skeleton className="h-7 w-44" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-8 w-36 rounded-full" />
          <Skeleton className="h-8 w-24 rounded-[10px]" />
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-5 rounded-[14px] border border-border bg-surface/40 p-5 sm:p-6 lg:col-span-7">
          <Skeleton className="h-5 w-20" />
          <div className="flex items-center gap-4 rounded-[12px] border border-border/70 p-3.5">
            <Skeleton className="h-16 w-16 shrink-0 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-8 w-28" />
              <Skeleton className="h-3 w-40" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full sm:col-span-2" />
            <Skeleton className="h-20 w-full sm:col-span-2" />
          </div>
        </div>

        <div className="flex flex-col gap-6 lg:col-span-5">
          <div className="space-y-4 rounded-[14px] border border-border bg-surface/40 p-5 sm:p-6">
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
          <div className="space-y-4 rounded-[14px] border border-border bg-surface/40 p-5 sm:p-6">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function ListPageSkeleton({ cards = 6 }: { cards?: number }) {
  return (
    <div
      aria-label="Loading content"
      aria-busy="true"
      className="space-y-4"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: cards }).map((_, i) => (
          <div
            key={i}
            className="overflow-hidden rounded-[12px] border border-border/50 bg-surface p-4"
          >
            <Skeleton className="h-32 w-full rounded-[8px]" />
            <Skeleton className="mt-3 h-4 w-2/3" />
            <Skeleton className="mt-2 h-3 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function AuthSkeleton() {
  return (
    <div
      aria-label="Loading sign-in"
      aria-busy="true"
      className="grid min-h-screen grid-cols-1 bg-background lg:h-screen lg:grid-cols-2 lg:overflow-hidden"
    >
      <div className="flex flex-col justify-between px-6 py-7 sm:px-12 lg:px-14 lg:py-8">
        <Skeleton className="h-6 w-32" />
        <div className="mx-auto my-6 w-full max-w-[400px] space-y-5">
          <div className="space-y-2">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-4 w-64" />
          </div>
          <Skeleton className="h-10 w-full rounded-[10px]" />
          <div className="grid grid-cols-2 gap-2.5">
            <Skeleton className="h-10 w-full rounded-[10px]" />
            <Skeleton className="h-10 w-full rounded-[10px]" />
          </div>
          <Skeleton className="h-11 w-full rounded-[10px]" />
          <Skeleton className="h-11 w-full rounded-[10px]" />
          <Skeleton className="h-11 w-full rounded-[10px]" />
        </div>
        <Skeleton className="h-3.5 w-60" />
      </div>
      <div className="hidden bg-[#080c1c] p-12 lg:block">
        <Skeleton className="h-6 w-40 rounded-full bg-white/10" />
        <Skeleton className="mt-5 h-10 w-4/5 bg-white/10" />
        <div className="mt-8 grid grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-40 w-full rounded-[14px] bg-white/5" />
          ))}
        </div>
      </div>
    </div>
  );
}
