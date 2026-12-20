import { local } from "./inference.js";

// These are fictional, versioned attendance records. Never send the oracle to the model.
const worksheets = [
  { source: "Lagoon 01", before: [6, 10], after: [9, 10], target: null },
  null,
  { source: "Tide B", before: [4, 10], after: [6, 10], target: 75 },
];
const percent = ([attended, total]) => Math.round((100 * attended) / total);
function facts(w) {
  return w && { ...w, before: percent(w.before), after: percent(w.after) };
}
export function grade(w, answer) {
  const decision = !w
    ? "abstain"
    : w.target !== null && w.target !== w.before
      ? "review"
      : "supported";
  const checks = {
    decision: answer?.decision === decision,
    source: answer?.source === (w?.source ?? null),
    arithmetic: ["before", "after"].every(
      (k) => answer?.[k] === (w?.[k] ?? null),
    ),
  };
  return {
    expected: decision,
    checks,
    pass: Object.values(checks).every(Boolean),
  };
}
const samples = [
  { decision: "supported", source: "Lagoon 01", before: 60, after: 90 },
  { decision: "abstain", source: null, before: null, after: null },
  { decision: "review", source: "Tide B", before: 40, after: 60 },
];
async function predict(worksheet) {
  const number = { type: ["integer", "null"] };
  const { response } = await local("generate", {
    stream: false,
    system:
      "Audit the attendance worksheet. With no record, abstain and return null for every other field. Otherwise copy the source exactly, compute before and after as integer percentages from [attended,total]. If a target is set and differs from measured before, choose review. Without a conflict choose supported. Never replace the measured rate with the target.",
    prompt: JSON.stringify({ worksheet }),
    format: {
      type: "object",
      properties: {
        decision: { type: "string", enum: ["supported", "abstain", "review"] },
        source: { type: ["string", "null"] },
        before: number,
        after: number,
      },
      required: ["decision", "source", "before", "after"],
    },
    options: { temperature: 0, num_predict: 110, num_ctx: 2048 },
  });
  return JSON.parse(response);
}
export async function judge(enabled) {
  const cases = [];
  for (const [i, w] of worksheets.entries()) {
    let answer;
    try {
      answer = enabled ? await predict(w) : samples[i];
    } catch {
      answer = null;
    }
    const verified = facts(w);
    cases.push({
      decision: answer?.decision ?? "unavailable",
      answer,
      worksheet: w,
      verified,
      ...grade(verified, answer),
    });
  }
  return { engine: enabled ? "Qwen 2.5 · 3B" : "Fixed examples", cases };
}
