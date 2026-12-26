// Numbers shown at the top of a creator's Web App (/w/username).
// Stored on mp_profiles.web_stats:
//   learnersMode  "auto" (real count of buyers) | "custom" | "hide"
//   learners      the creator's own text, e.g. "500+"  (custom only)
//   rating        1–5, entered by the creator. Blank = not shown.

/** Rating as "4.8", or "" when blank / not between 1 and 5. */
export function cleanRating(v) {
  const n = Number(String(v ?? "").trim());
  return n >= 1 && n <= 5 ? String(Math.round(n * 10) / 10) : "";
}

/** What the page should show. A blank value means "leave that number out". */
export function resolveWebStats(raw, realLearners) {
  const s = raw || {};
  const mode = s.learnersMode || "auto";
  const real = Number(realLearners) || 0;
  return {
    learners: mode === "custom" ? String(s.learners || "").trim().slice(0, 12)
      : mode === "hide" || real < 1 ? "" : real.toLocaleString("en-IN"),
    rating: cleanRating(s.rating)
  };
}
