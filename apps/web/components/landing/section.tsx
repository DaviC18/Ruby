import { cn } from "cn";
import type { ReactNode } from "react";

// One column for the whole landing, so every block shares the same left and
// right edges. It widens with the screen (up to 2240px) and so do its margins.
export const wrap =
  "mx-auto w-full max-w-[140rem] px-4 sm:px-6 lg:px-10 xl:px-16 2xl:px-24";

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
      className={cn(
        "scroll-mt-16 py-16 sm:py-24 lg:py-32 2xl:py-40",
        className,
      )}
    >
      <div className={wrap}>
        <h2
          id={titleId}
          className="max-w-3xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl 2xl:text-5xl"
        >
          {title}
        </h2>
        {lead && (
          <p className="mt-4 max-w-2xl text-base text-pretty text-muted-foreground sm:text-lg 2xl:max-w-3xl 2xl:text-xl">
            {lead}
          </p>
        )}
        <div className="mt-10 sm:mt-16 2xl:mt-20">{children}</div>
      </div>
    </section>
  );
}
