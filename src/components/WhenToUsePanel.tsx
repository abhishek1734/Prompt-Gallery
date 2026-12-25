import { ArrowRight, X } from "lucide-react";

interface WhenToUsePanelProps {
  whenToUse: string[];
  whenNotToUse: string[];
}

export function WhenToUsePanel({
  whenToUse,
  whenNotToUse,
}: WhenToUsePanelProps) {
  if (whenToUse.length === 0 && whenNotToUse.length === 0) return null;

  return (
    <section
      aria-label="When to use this skill"
      className={`overflow-hidden rounded-[12px] border border-border bg-background ${
        whenToUse.length > 0 && whenNotToUse.length > 0
          ? "grid grid-cols-1 divide-y divide-border md:grid-cols-2 md:divide-x md:divide-y-0"
          : "block"
      }`}
    >
      {whenToUse.length > 0 && (
        <div className="p-5 sm:p-6">
          <h3 className="text-[14.5px] font-semibold text-foreground">
            When to use this skill
          </h3>
          <ul className="mt-3.5 space-y-2.5">
            {whenToUse.map((item, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 text-[14.5px] leading-relaxed text-foreground/85"
              >
                <ArrowRight
                  size={15}
                  strokeWidth={1.85}
                  aria-hidden="true"
                  className="mt-1 shrink-0 text-primary"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {whenNotToUse.length > 0 && (
        <div className="bg-surface/35 p-5 sm:p-6">
          <h3 className="text-[14.5px] font-semibold text-foreground">
            When not to use
          </h3>
          <ul className="mt-3.5 space-y-2.5">
            {whenNotToUse.map((item, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 text-[14.5px] leading-relaxed text-muted"
              >
                <X
                  size={15}
                  strokeWidth={1.85}
                  aria-hidden="true"
                  className="mt-1 shrink-0 text-muted/80"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
