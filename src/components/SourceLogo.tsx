export type JobSource = "linkedin" | "naukri";

export const SOURCE_LABEL: Record<JobSource, string> = {
  linkedin: "LinkedIn",
  naukri: "Naukri.com",
};

/** Inline platform marks so cards never depend on remote logo hosts. */
export function SourceLogo({ source, className = "" }: { source: JobSource; className?: string }) {
  if (source === "linkedin") {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex size-6 items-center justify-center rounded-[5px] bg-linkedin text-[0.7rem] font-bold text-primary-foreground ${className}`}
      >
        in
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`inline-flex size-6 items-center justify-center rounded-[5px] bg-naukri text-[0.7rem] font-bold text-primary-foreground ${className}`}
    >
      n
    </span>
  );
}

export function SourceChip({ source }: { source: JobSource }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-border bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground">
      <SourceLogo source={source} className="size-4 text-[0.55rem]" />
      {SOURCE_LABEL[source]}
    </span>
  );
}
