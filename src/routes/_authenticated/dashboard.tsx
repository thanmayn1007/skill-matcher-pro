import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { ExternalLink, MapPin, RefreshCw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AppShell } from "@/components/AppShell";
import { SourceLogo, SOURCE_LABEL } from "@/components/SourceLogo";
import { supabase } from "@/integrations/supabase/client";
import { refreshMatches } from "@/lib/resume.functions";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Your job matches — JobRadar" },
      {
        name: "description",
        content: "Openings from LinkedIn and Naukri ranked against the skills in your resume.",
      },
      { property: "og:title", content: "Your job matches — JobRadar" },
      { property: "og:description", content: "Ranked LinkedIn and Naukri openings for your resume." },
    ],
  }),
  component: Dashboard,
});

type Source = "linkedin" | "naukri";

type MatchRow = {
  id: string;
  score: number;
  matched_skills: string[];
  created_at: string;
  jobs: {
    id: string;
    title: string;
    company: string;
    location: string | null;
    source: Source;
    url: string;
    min_years: number | null;
    max_years: number | null;
    skills: string[];
    description: string | null;
  } | null;
};

function Dashboard() {
  const queryClient = useQueryClient();
  const refresh = useServerFn(refreshMatches);
  const [filter, setFilter] = useState<"all" | Source>("all");
  const [busy, setBusy] = useState(false);

  const { data: resume } = useQuery({
    queryKey: ["resume"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("resumes")
        .select("id, headline, skills, years_experience, seniority")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: matches = [], isLoading } = useQuery({
    queryKey: ["matches"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("job_matches")
        .select(
          "id, score, matched_skills, created_at, jobs(id, title, company, location, source, url, min_years, max_years, skills, description)",
        )
        .order("score", { ascending: false });
      if (error) throw error;
      return data as unknown as MatchRow[];
    },
  });

  const visible = matches.filter((m) => m.jobs && (filter === "all" || m.jobs.source === filter));
  const counts = {
    linkedin: matches.filter((m) => m.jobs?.source === "linkedin").length,
    naukri: matches.filter((m) => m.jobs?.source === "naukri").length,
  };

  async function handleRefresh() {
    setBusy(true);
    try {
      const result = await refresh({});
      toast.success(
        result.fresh > 0 ? `${result.fresh} new match${result.fresh === 1 ? "" : "es"}.` : "You're up to date.",
      );
      queryClient.invalidateQueries();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Refresh failed");
    } finally {
      setBusy(false);
    }
  }

  if (!isLoading && !resume) {
    return (
      <AppShell>
        <div className="card-elevated mx-auto max-w-lg p-10 text-center">
          <span className="surface-accent inline-flex size-12 items-center justify-center rounded-2xl">
            <Sparkles className="size-5" />
          </span>
          <h1 className="mt-5 text-2xl font-extrabold">Let's find your matches</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Upload your resume and we'll scan it for skills and experience, then rank openings from
            LinkedIn and Naukri.
          </p>
          <Button asChild variant="accent" size="lg" className="mt-6">
            <Link to="/upload">Upload resume</Link>
          </Button>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">Your matches</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {resume?.headline ? `${resume.headline} · ` : ""}
            {matches.length} opening{matches.length === 1 ? "" : "s"} ranked against your resume
          </p>
        </div>
        <Button variant="outline" onClick={handleRefresh} disabled={busy}>
          <RefreshCw className={busy ? "animate-spin" : undefined} />
          Refresh
        </Button>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {(
          [
            ["all", `All ${matches.length}`],
            ["linkedin", `${SOURCE_LABEL.linkedin} ${counts.linkedin}`],
            ["naukri", `${SOURCE_LABEL.naukri} ${counts.naukri}`],
          ] as const
        ).map(([key, label]) => (
          <Button
            key={key}
            size="sm"
            variant={filter === key ? "default" : "outline"}
            onClick={() => setFilter(key)}
          >
            {label}
          </Button>
        ))}
      </div>

      {isLoading && <p className="mt-10 text-sm text-muted-foreground">Loading matches…</p>}

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {visible.map((match) => {
          const job = match.jobs!;
          return (
            <article key={match.id} className="card-elevated flex flex-col gap-4 p-5">
              <div className="flex items-start gap-3">
                <SourceLogo source={job.source} />
                <div className="min-w-0 flex-1">
                  <h2 className="text-base leading-tight font-bold">{job.title}</h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">{job.company}</p>
                </div>
                <span className="surface-accent rounded-full px-2.5 py-1 text-xs font-bold">
                  {match.score}%
                </span>
              </div>

              {job.description && (
                <p className="line-clamp-2 text-sm text-muted-foreground">{job.description}</p>
              )}

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {job.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3.5" />
                    {job.location}
                  </span>
                )}
                {job.min_years !== null && (
                  <span>
                    {job.min_years}
                    {job.max_years ? `–${job.max_years}` : "+"} yrs
                  </span>
                )}
              </div>

              {match.matched_skills.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {match.matched_skills.slice(0, 6).map((skill) => (
                    <Badge key={skill} variant="secondary" className="capitalize">
                      {skill}
                    </Badge>
                  ))}
                </div>
              )}

              <Button asChild variant={job.source} className="mt-auto w-full">
                <a href={job.url} target="_blank" rel="noopener noreferrer">
                  Open on {SOURCE_LABEL[job.source]}
                  <ExternalLink />
                </a>
              </Button>
            </article>
          );
        })}
      </div>

      {!isLoading && visible.length === 0 && (
        <p className="mt-10 text-center text-sm text-muted-foreground">
          No matches in this source yet. Try refreshing or updating your resume.
        </p>
      )}
    </AppShell>
  );
}
