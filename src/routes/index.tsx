import { createFileRoute, Link } from "@tanstack/react-router";
import { FileUp, Radar, BellRing, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SourceLogo } from "@/components/SourceLogo";
import { useSession } from "@/hooks/useSession";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "JobRadar — Jobs matched to your resume, from LinkedIn & Naukri" },
      {
        name: "description",
        content:
          "Upload your resume, get an instant skills and experience scan, and see matching openings from LinkedIn and Naukri on a single dashboard.",
      },
      { property: "og:title", content: "JobRadar — Jobs matched to your resume" },
      {
        property: "og:description",
        content: "One resume upload. Matching roles from LinkedIn and Naukri, scored and ranked.",
      },
    ],
  }),
  component: Landing,
});

const STEPS = [
  {
    icon: FileUp,
    title: "Upload once",
    body: "Drop in your PDF resume. We read the skills you list and how many years you've worked.",
  },
  {
    icon: Radar,
    title: "We scan the boards",
    body: "Every opening is scored against your skill set and experience band, then ranked.",
  },
  {
    icon: BellRing,
    title: "Get alerted",
    body: "New matches land on your dashboard and in your notification bell the moment they appear.",
  },
];

function Landing() {
  const { user } = useSession();

  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-6">
        <span className="font-display text-lg font-extrabold tracking-tight">JobRadar</span>
        {user ? (
          <Button asChild variant="default">
            <Link to="/dashboard">Go to dashboard</Link>
          </Button>
        ) : (
          <Button asChild variant="outline">
            <Link to="/auth">Sign in</Link>
          </Button>
        )}
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-5 pt-10 pb-16 md:pt-20">
          <div className="grid items-center gap-12 md:grid-cols-[1.1fr_0.9fr]">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground">
                <SourceLogo source="linkedin" className="size-4 text-[0.55rem]" />
                <SourceLogo source="naukri" className="size-4 text-[0.55rem]" />
                LinkedIn + Naukri in one place
              </span>
              <h1 className="mt-6 text-4xl leading-[1.05] font-extrabold md:text-6xl">
                Your resume finds
                <span className="text-gradient-accent"> the jobs</span>.
              </h1>
              <p className="mt-5 max-w-lg text-base text-muted-foreground md:text-lg">
                Stop scrolling job boards. JobRadar reads your resume, works out your real skill set
                and experience level, and ranks the openings that actually fit — tagged with where
                each one came from.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button asChild size="xl" variant="accent">
                  <Link to={user ? "/dashboard" : "/auth"}>
                    {user ? "Open my dashboard" : "Create your account"}
                    <ArrowRight />
                  </Link>
                </Button>
                <Button asChild size="xl" variant="outline">
                  <Link to="/upload">Upload a resume</Link>
                </Button>
              </div>
            </div>

            <div className="surface-hero rounded-3xl p-7 shadow-[var(--shadow-lift)]">
              <p className="text-xs tracking-widest uppercase opacity-70">Match preview</p>
              <div className="mt-5 space-y-3">
                {[
                  { t: "Senior Frontend Engineer", c: "Razorpay", s: "linkedin" as const, m: 92 },
                  { t: "Full Stack Engineer", c: "Freshworks", s: "linkedin" as const, m: 87 },
                  { t: "React Developer", c: "Zoho", s: "naukri" as const, m: 81 },
                ].map((job) => (
                  <div
                    key={job.t}
                    className="flex items-center gap-3 rounded-xl bg-background/10 p-3 backdrop-blur"
                  >
                    <SourceLogo source={job.s} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{job.t}</p>
                      <p className="truncate text-xs opacity-70">{job.c}</p>
                    </div>
                    <span className="rounded-full bg-background/20 px-2 py-1 text-xs font-semibold">
                      {job.m}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-border bg-card">
          <div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 md:grid-cols-3">
            {STEPS.map((step) => (
              <div key={step.title}>
                <span className="surface-accent inline-flex size-11 items-center justify-center rounded-xl">
                  <step.icon className="size-5" />
                </span>
                <h2 className="mt-4 text-lg font-bold">{step.title}</h2>
                <p className="mt-2 text-sm text-muted-foreground">{step.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-5 py-20 text-center">
          <h2 className="text-3xl font-extrabold md:text-4xl">Ready when your resume is</h2>
          <p className="mt-4 text-muted-foreground">
            Sign up with email or Google, upload a PDF, and your matched dashboard builds itself in
            seconds.
          </p>
          <Button asChild size="xl" variant="hero" className="mt-8">
            <Link to="/auth">Get started free</Link>
          </Button>
        </section>
      </main>

      <footer className="border-t border-border py-8 text-center text-xs text-muted-foreground">
        JobRadar · Matches link out to the original listing on LinkedIn or Naukri.
      </footer>
    </div>
  );
}
