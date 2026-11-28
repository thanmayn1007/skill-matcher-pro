import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { FileUp, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AppShell } from "@/components/AppShell";
import { supabase } from "@/integrations/supabase/client";
import { extractResumeText } from "@/lib/pdf-text";
import { analyzeResume, refreshMatches } from "@/lib/resume.functions";

export const Route = createFileRoute("/_authenticated/upload")({
  head: () => ({
    meta: [
      { title: "Upload your resume — JobRadar" },
      {
        name: "description",
        content: "Upload a PDF resume and JobRadar scans your skills and years of experience.",
      },
      { property: "og:title", content: "Upload your resume — JobRadar" },
      { property: "og:description", content: "Instant resume scan for skills and experience." },
    ],
  }),
  component: UploadPage,
});

type Resume = {
  id: string;
  file_name: string;
  headline: string | null;
  skills: string[];
  years_experience: number;
  seniority: string | null;
  created_at: string;
};

function UploadPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<string | null>(null);
  const analyze = useServerFn(analyzeResume);
  const refresh = useServerFn(refreshMatches);

  const { data: resume } = useQuery({
    queryKey: ["resume"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("resumes")
        .select("id, file_name, headline, skills, years_experience, seniority, created_at")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data as Resume | null;
    },
  });

  async function handleFile(file: File) {
    try {
      setStatus("Reading your resume…");
      const text = await extractResumeText(file);
      setStatus("Scanning skills and experience…");
      const result = await analyze({ data: { fileName: file.name, text } });
      setStatus(null);
      queryClient.invalidateQueries();
      toast.success(
        `Found ${result.scan.skills.length} skills and ${result.matches.total} matching openings.`,
      );
      navigate({ to: "/dashboard" });
    } catch (error) {
      setStatus(null);
      toast.error(error instanceof Error ? error.message : "Could not read that resume");
    }
  }

  async function handleRefresh() {
    try {
      setStatus("Re-checking the boards…");
      const result = await refresh({});
      toast.success(
        result.fresh > 0
          ? `${result.fresh} new match${result.fresh === 1 ? "" : "es"} found.`
          : "No new matches right now.",
      );
      queryClient.invalidateQueries();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Refresh failed");
    } finally {
      setStatus(null);
    }
  }

  return (
    <AppShell>
      <h1 className="text-3xl font-extrabold">Your resume</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        We read the file in your browser, extract the text, then scan it for skills and years of
        experience. PDF or plain text, up to a few pages.
      </p>

      <div className="mt-8 grid gap-6 md:grid-cols-[1.1fr_0.9fr]">
        <div
          className="card-elevated flex flex-col items-center justify-center border-dashed p-10 text-center"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const file = e.dataTransfer.files?.[0];
            if (file) void handleFile(file);
          }}
        >
          <span className="surface-accent inline-flex size-12 items-center justify-center rounded-2xl">
            {status ? <Loader2 className="size-5 animate-spin" /> : <FileUp className="size-5" />}
          </span>
          <p className="mt-4 font-semibold">{status ?? "Drop your resume here"}</p>
          <p className="mt-1 text-sm text-muted-foreground">PDF, TXT or Markdown</p>
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.txt,.md,application/pdf,text/plain"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFile(file);
              e.target.value = "";
            }}
          />
          <Button
            variant="accent"
            size="lg"
            className="mt-6"
            disabled={Boolean(status)}
            onClick={() => inputRef.current?.click()}
          >
            Choose file
          </Button>
        </div>

        <div className="card-elevated p-6">
          <h2 className="text-lg font-bold">Last scan</h2>
          {!resume && (
            <p className="mt-3 text-sm text-muted-foreground">
              No resume scanned yet. Upload one to build your match list.
            </p>
          )}
          {resume && (
            <div className="mt-4 space-y-4">
              <div>
                <p className="text-xs tracking-wide text-muted-foreground uppercase">File</p>
                <p className="text-sm font-medium">{resume.file_name}</p>
              </div>
              <div className="flex gap-8">
                <div>
                  <p className="text-xs tracking-wide text-muted-foreground uppercase">
                    Experience
                  </p>
                  <p className="font-display text-2xl font-extrabold">
                    {resume.years_experience}
                    <span className="ml-1 text-sm font-medium text-muted-foreground">yrs</span>
                  </p>
                </div>
                <div>
                  <p className="text-xs tracking-wide text-muted-foreground uppercase">Level</p>
                  <p className="font-display text-2xl font-extrabold capitalize">
                    {resume.seniority ?? "—"}
                  </p>
                </div>
              </div>
              <div>
                <p className="text-xs tracking-wide text-muted-foreground uppercase">
                  Skills detected
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {resume.skills.map((skill) => (
                    <Badge key={skill} variant="secondary" className="capitalize">
                      {skill}
                    </Badge>
                  ))}
                </div>
              </div>
              <Button variant="outline" className="w-full" onClick={handleRefresh} disabled={Boolean(status)}>
                <RefreshCw />
                Re-scan job boards
              </Button>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
