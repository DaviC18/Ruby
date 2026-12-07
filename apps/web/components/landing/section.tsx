import { cn } from "cn";
import type { ReactNode } from "react";

// One column for the whole landing, so every block shares the same left and
// right edges.
export const wrap = "mx-auto w-full max-w-[75rem] px-4 sm:px-6 lg:px-8";

export function LandingSection({
  id,
  title,
  lead,
  children,
  className,
}: {
  id: string;
  title: string;
  lead?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const titleId = `${id}-titulo`;
  return (
    <section
      id={id}
      aria-labelledby={titleId}
      className={cn("scroll-mt-16 py-24 sm:py-32", className)}
    >
      <div className={wrap}>
        <h2
          id={titleId}
          className="max-w-2xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl"
        >
          {title}
        </h2>
        {lead && (
          <p className="mt-4 max-w-2xl text-base text-pretty text-muted-foreground sm:text-lg">
            {lead}
          </p>
        )}
        <div className="mt-12 sm:mt-16">{children}</div>
      </div>
    </section>
  );
}
