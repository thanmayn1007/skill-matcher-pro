import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const analyzeResume = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { fileName: string; text: string }) => {
    const text = (input.text ?? "").trim();
    if (text.length < 120) throw new Error("That resume looks empty — we couldn't read enough text from it.");
    return { fileName: input.fileName || "resume", text: text.slice(0, 60000) };
  })
  .handler(async ({ data, context }) => {
    const { scanResumeWithAI, buildMatches } = await import("./resume.server");
    const scan = await scanResumeWithAI(data.text);

    const { data: resume, error } = await context.supabase
      .from("resumes")
      .insert({
        user_id: context.userId,
        file_name: data.fileName,
        raw_text: data.text.slice(0, 20000),
        headline: scan.headline,
        skills: scan.skills,
        years_experience: scan.years_experience,
        seniority: scan.seniority,
        locations: scan.locations,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    const matches = await buildMatches(context.supabase, context.userId, scan);
    return { resumeId: resume.id as string, scan, matches };
  });

export const refreshMatches = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { buildMatches } = await import("./resume.server");
    const { data: resume, error } = await context.supabase
      .from("resumes")
      .select("skills, years_experience, headline, seniority, locations")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!resume) throw new Error("Upload a resume first.");

    return buildMatches(context.supabase, context.userId, {
      headline: resume.headline ?? "Candidate",
      skills: resume.skills ?? [],
      years_experience: Number(resume.years_experience ?? 0),
      seniority: resume.seniority ?? "unknown",
      locations: resume.locations ?? [],
    });
  });
