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
      className={`border-t border-border/70 pt-6 ${
        whenToUse.length > 0 && whenNotToUse.length > 0
          ? "grid grid-cols-1 gap-8 md:grid-cols-2"
          : "block"
      }`}
    >
      {whenToUse.length > 0 && (
        <div>
          <h3 className="text-[15.5px] font-semibold tracking-tight text-foreground">
            When to use this skill
          </h3>
          <ul className="mt-3 space-y-2.5 max-w-[68ch]">
            {whenToUse.map((item, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 text-[15px] leading-relaxed text-foreground/85"
              >
                <ArrowRight
                  size={15}
                  strokeWidth={1.85}
                  aria-hidden="true"
                  className="mt-[5px] shrink-0 text-primary"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {whenNotToUse.length > 0 && (
        <div>
          <h3 className="text-[15.5px] font-semibold tracking-tight text-foreground">
            When not to use
          </h3>
          <ul className="mt-3 space-y-2.5 max-w-[68ch]">
            {whenNotToUse.map((item, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 text-[15px] leading-relaxed text-muted"
              >
                <X
                  size={15}
                  strokeWidth={1.85}
                  aria-hidden="true"
                  className="mt-[5px] shrink-0 text-muted/80"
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
