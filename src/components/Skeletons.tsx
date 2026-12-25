export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-[10px] bg-surface-hover ${className}`}
    />
  );
}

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
          className="relative mb-3 aspect-[16/10] w-full break-inside-avoid overflow-hidden rounded-[12px] border border-border/50 bg-surface"
        >
          <Skeleton className="h-full w-full rounded-none opacity-65" />
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6">
            <Skeleton className="h-3.5 w-20 rounded-full bg-background/45" />
            <Skeleton className="h-5 w-3/5 rounded-[8px] bg-background/45" />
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
            {Array.from({ length: 8 }).map((_, i) => (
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
        {/* Mobile top bar skeleton (exact h-[60px]) */}
        <div className="flex h-[60px] items-center justify-between border-b border-border px-4 lg:hidden">
          <Skeleton className="h-5 w-32" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-10 w-10 rounded-full" />
            <Skeleton className="h-10 w-10 rounded-full" />
          </div>
        </div>

        {/* Non-sticky heading skeleton */}
        <div className="px-4 pt-5 pb-1 sm:px-6 lg:px-6 lg:pt-6">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <Skeleton className="h-7 w-28" />
            <Skeleton className="h-4 w-64 max-w-full" />
          </div>
        </div>

        {/* Fixed pills & search bar skeleton */}
        <div className="border-b border-border px-4 py-3 sm:px-6 lg:flex lg:h-16 lg:items-center lg:justify-between lg:px-6 lg:py-0">
          <div className="flex items-center gap-2 overflow-hidden">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton
                key={i}
                className="h-8 w-24 shrink-0 rounded-full"
              />
            ))}
          </div>
          <div className="mt-2.5 flex items-center gap-2 lg:mt-0">
            <Skeleton className="h-10 flex-1 rounded-[10px] sm:h-9 sm:w-[236px] sm:flex-none md:w-[264px]" />
            <Skeleton className="h-10 w-10 rounded-[10px] sm:h-9 sm:w-20" />
            <Skeleton className="h-10 w-20 rounded-[10px] sm:h-9" />
          </div>
        </div>

        {/* Uniform card grid skeleton (exact 12px gaps) */}
        <div className="px-4 py-4 sm:px-6 lg:px-6">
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
      <div className="px-4 py-6 sm:px-6 lg:py-8 lg:pl-[30px] lg:pr-16">
        <Skeleton className="h-5 w-32 rounded-full" />

        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_314px] lg:gap-[30px] xl:grid-cols-[minmax(0,1fr)_330px]">
          {/* Center content skeleton */}
          <div className="order-2 space-y-8 lg:order-1">
            {/* Cover preview frame */}
            <Skeleton className="h-[220px] w-full rounded-[12px] border border-border/50 sm:h-[300px] lg:h-[340px]" />

            <div className="space-y-8 px-2 sm:px-4 lg:px-6">
              {/* Installation bar skeleton */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-7 w-24 rounded-[8px]" />
                  <Skeleton className="h-7 w-20 rounded-[8px]" />
                </div>
                <Skeleton className="h-12 w-full rounded-[10px]" />
              </div>

              {/* Borderless When to use bullet list skeleton */}
              <div className="space-y-3.5 border-t border-border/70 pt-6">
                <Skeleton className="h-5 w-44" />
                <div className="space-y-2.5">
                  <Skeleton className="h-4 w-4/5 max-w-[60ch]" />
                  <Skeleton className="h-4 w-3/4 max-w-[56ch]" />
                  <Skeleton className="h-4 w-5/6 max-w-[64ch]" />
                </div>
              </div>

              {/* Borderless SKILL.md / README content skeleton */}
              <div className="space-y-5 border-t border-border/70 pt-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-4">
                  <Skeleton className="h-8 w-40 rounded-[9px]" />
                  <Skeleton className="h-4 w-48" />
                </div>
                <div className="space-y-3">
                  <Skeleton className="h-5 w-36" />
                  <Skeleton className="h-4 w-full max-w-[68ch]" />
                  <Skeleton className="h-4 w-11/12 max-w-[64ch]" />
                  <Skeleton className="h-24 w-full max-w-[74ch] rounded-[10px]" />
                </div>
              </div>
            </div>
          </div>

          {/* Right sidebar skeleton */}
          <aside className="order-1 space-y-5 lg:order-2">
            <Skeleton className="h-6 w-20 rounded-full" />
            <Skeleton className="h-8 w-4/5" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <Skeleton className="h-11 w-full rounded-[12px]" />
              <Skeleton className="h-11 w-full rounded-[12px]" />
            </div>
            <div className="space-y-3.5 border-t border-border pt-5">
              {Array.from({ length: 8 }).map((_, i) => (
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
      {/* Left framed glass panel skeleton */}
      <div className="hidden p-4 lg:flex">
        <div className="flex w-full flex-col justify-between rounded-[24px] bg-primary/15 p-10">
          <Skeleton className="h-6 w-32 bg-background/40" />
          <div className="space-y-3">
            <Skeleton className="h-9 w-4/5 bg-background/40" />
            <Skeleton className="h-4 w-3/5 bg-background/30" />
          </div>
          <Skeleton className="h-4 w-48 bg-background/30" />
        </div>
      </div>

      {/* Right centered compact form skeleton */}
      <div className="flex flex-col justify-between px-6 py-7 sm:px-12 lg:px-14 lg:py-8">
        <div className="flex justify-between lg:justify-end">
          <Skeleton className="h-6 w-28 lg:hidden" />
          <Skeleton className="h-8 w-8 rounded-full" />
        </div>
        <div className="mx-auto my-6 w-full max-w-[380px] space-y-5">
          <div className="space-y-2">
            <Skeleton className="h-8 w-44" />
            <Skeleton className="h-4 w-60" />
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
        <Skeleton className="h-3.5 w-52" />
      </div>
    </div>
  );
}
