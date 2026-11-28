import type { SupabaseClient } from "@supabase/supabase-js";

const AI_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";

export type ResumeScan = {
  headline: string;
  skills: string[];
  years_experience: number;
  seniority: string;
  locations: string[];
};

const FALLBACK_SKILLS = [
  "javascript",
  "typescript",
  "react",
  "node.js",
  "python",
  "java",
  "sql",
  "aws",
  "kubernetes",
  "docker",
  "excel",
  "figma",
  "seo",
];

function keywordScan(text: string): ResumeScan {
  const lower = text.toLowerCase();
  const skills = FALLBACK_SKILLS.filter((s) => lower.includes(s));
  const yearMatch = lower.match(/(\d{1,2})\+?\s*(?:years|yrs)/);
  return {
    headline: "Candidate",
    skills,
    years_experience: yearMatch ? Number(yearMatch[1]) : 0,
    seniority: "unknown",
    locations: [],
  };
}

/** Ask Lovable AI to pull structured facts out of the resume text. */
export async function scanResumeWithAI(text: string): Promise<ResumeScan> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) return keywordScan(text);

  const response = await fetch(AI_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: "google/gemini-3.5-flash",
      messages: [
        {
          role: "system",
          content:
            "You extract structured facts from resumes. Return only lowercase, canonical skill names (e.g. 'react', 'node.js', 'sql'). years_experience is total professional experience in years as a number.",
        },
        { role: "user", content: text.slice(0, 24000) },
      ],
      tools: [
        {
          type: "function",
          function: {
            name: "report_resume",
            description: "Report the parsed resume facts",
            parameters: {
              type: "object",
              properties: {
                headline: { type: "string" },
                skills: { type: "array", items: { type: "string" } },
                years_experience: { type: "number" },
                seniority: {
                  type: "string",
                  enum: ["fresher", "junior", "mid", "senior", "lead", "executive"],
                },
                locations: { type: "array", items: { type: "string" } },
              },
              required: ["headline", "skills", "years_experience", "seniority", "locations"],
              additionalProperties: false,
            },
          },
        },
      ],
      tool_choice: { type: "function", function: { name: "report_resume" } },
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    console.error(`AI resume scan failed [${response.status}]: ${body}`);
    if (response.status === 429) throw new Error("Too many scans right now. Try again in a minute.");
    if (response.status === 402) throw new Error("AI credits exhausted for this workspace.");
    return keywordScan(text);
  }

  const payload = (await response.json()) as {
    choices?: { message?: { tool_calls?: { function?: { arguments?: string } }[] } }[];
  };
  const args = payload.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
  if (!args) return keywordScan(text);

  try {
    const parsed = JSON.parse(args) as Partial<ResumeScan>;
    return {
      headline: parsed.headline ?? "Candidate",
      skills: (parsed.skills ?? []).map((s) => s.toLowerCase().trim()).filter(Boolean).slice(0, 40),
      years_experience: Number(parsed.years_experience ?? 0),
      seniority: parsed.seniority ?? "unknown",
      locations: (parsed.locations ?? []).slice(0, 5),
    };
  } catch {
    return keywordScan(text);
  }
}

type JobRow = {
  id: string;
  title: string;
  company: string;
  source: string;
  skills: string[];
  min_years: number;
  max_years: number;
};

export type MatchResult = { total: number; fresh: number; topTitles: string[] };

/** Score every catalogue job against the scan and persist the matches. */
export async function buildMatches(
  supabase: SupabaseClient,
  userId: string,
  scan: ResumeScan,
): Promise<MatchResult> {
  const { data: jobs, error } = await supabase
    .from("jobs")
    .select("id, title, company, source, skills, min_years, max_years");
  if (error) throw new Error(error.message);

  const resumeSkills = new Set(scan.skills.map((s) => s.toLowerCase()));
  const years = scan.years_experience;

  const scored = (jobs as JobRow[]).map((job) => {
    const matched = job.skills.filter((s) => resumeSkills.has(s.toLowerCase()));
    const skillScore = job.skills.length ? (matched.length / job.skills.length) * 75 : 0;
    let expScore = 0;
    if (years >= job.min_years && years <= job.max_years) expScore = 25;
    else if (years >= job.min_years - 1 && years <= job.max_years + 2) expScore = 14;
    else expScore = 4;
    return { job, matched, score: Math.round(skillScore + expScore) };
  });

  const keep = scored.filter((s) => s.matched.length > 0 && s.score >= 25);
  keep.sort((a, b) => b.score - a.score);
  const top = keep.slice(0, 40);

  const { data: existing } = await supabase
    .from("job_matches")
    .select("job_id")
    .eq("user_id", userId);
  const known = new Set((existing ?? []).map((r: { job_id: string }) => r.job_id));

  if (top.length) {
    const { error: upsertError } = await supabase.from("job_matches").upsert(
      top.map((m) => ({
        user_id: userId,
        job_id: m.job.id,
        score: m.score,
        matched_skills: m.matched,
      })),
      { onConflict: "user_id,job_id" },
    );
    if (upsertError) throw new Error(upsertError.message);
  }

  const fresh = top.filter((m) => !known.has(m.job.id));
  if (fresh.length) {
    const linkedin = fresh.filter((m) => m.job.source === "linkedin").length;
    const naukri = fresh.length - linkedin;
    await supabase.from("notifications").insert({
      user_id: userId,
      title: `${fresh.length} new job match${fresh.length === 1 ? "" : "es"}`,
      body: `${linkedin} from LinkedIn and ${naukri} from Naukri match your skills and ${years} year${years === 1 ? "" : "s"} of experience.`,
    });
  }

  return {
    total: top.length,
    fresh: fresh.length,
    topTitles: top.slice(0, 3).map((m) => `${m.job.title} · ${m.job.company}`),
  };
}
