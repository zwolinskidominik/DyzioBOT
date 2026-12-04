/**
 * Ostatnie wdrożenia z GitHub Actions (publiczne repo - bez tokena, limit 60 zapytań/h na IP, więc
 * wynik trzymamy w pamięci przez RUNS_CACHE_MS).
 */
export const RUNS_CACHE_MS = 5 * 60 * 1000;
const RUNS_URL =
  "https://api.github.com/repos/zwolinskidominik/DyzioBOT/actions/workflows/ci-deploy.yml/runs?branch=main&per_page=6";

export interface DeployRun {
  id: number;
  title: string;
  sha: string;
  status: string;
  conclusion: string | null;
  createdAt: string;
  url: string;
}

let cache: { at: number; runs: DeployRun[] } | null = null;

interface GithubRun {
  id: number;
  display_title?: string;
  head_sha: string;
  status: string;
  conclusion: string | null;
  created_at: string;
  html_url: string;
}

export async function getDeployRuns(now: number = Date.now()): Promise<DeployRun[] | null> {
  if (cache && now - cache.at < RUNS_CACHE_MS) return cache.runs;
  try {
    const res = await fetch(RUNS_URL, { headers: { Accept: "application/vnd.github+json" }, cache: "no-store" });
    if (!res.ok) return cache?.runs ?? null;
    const json = (await res.json()) as { workflow_runs?: GithubRun[] };
    const runs = (json.workflow_runs ?? []).map((r) => ({
      id: r.id,
      title: (r.display_title ?? "").slice(0, 120),
      sha: r.head_sha.slice(0, 7),
      status: r.status,
      conclusion: r.conclusion,
      createdAt: r.created_at,
      url: r.html_url,
    }));
    cache = { at: now, runs };
    return runs;
  } catch {
    return cache?.runs ?? null;
  }
}

/** Tylko dla testów. */
export function clearDeployRunsCache(): void {
  cache = null;
}
