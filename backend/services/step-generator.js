

export function normalizeSteps(values) {
  if (!Array.isArray(values)) return null;
  const titles = values
    .map((value) => typeof value === "string" ? value : value?.title)
    .filter((value) => typeof value === "string")
    .map((value) => value.trim())
    .filter(Boolean);
  if (titles.length < 3 || titles.length > 8 || titles.length !== values.length) return null;
  if (titles.some((title) => title.length > 240)) return null;
  return titles.map((title) => ({ title, completed: false, completedAt: null }));
}



export function getKeywordFallbackSteps(title) {
  const text = String(title ?? "").toLowerCase();
  let steps;
  if (/plant|garden|water|flower/.test(text)) {
    steps = ["Gather the watering supplies", "Fill the watering can", "Water one plant"];
  } else if (/desk|tid(y|ing)|clean|room|clutter/.test(text)) {
    steps = ["Clear one small surface", "Put one item away", "Throw away or recycle one item"];
  } else if (/message|email|reply|text|maya/.test(text)) {
    steps = ["Open the message", "Write one short first sentence", "Review and press send"];
  } else if (/proposal|project|report|essay|writing|document/.test(text)) {
    steps = ["Open the project file", "Read the task's first instruction", "Write one rough sentence"];
  } else if (/laundry|wash|clothes/.test(text)) {
    steps = ["Gather one pile of clothes", "Start one laundry load", "Move the first load to dry"];
  } else if (/dish|kitchen|cook|meal/.test(text)) {
    steps = ["Gather the items for this task", "Complete the first small part", "Clean or put away one item"];
  } else {
    steps = ["Set out the item needed to begin", "Complete the smallest obvious first part", "Check whether the task is finished"];
  }
  return normalizeSteps(steps);
}

function parseModelSteps(content) {
  if (typeof content !== "string") return null;
  const cleaned = content.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  try {
    const parsed = JSON.parse(cleaned);
    return normalizeSteps(Array.isArray(parsed) ? parsed : parsed?.steps);
  } catch {
    return null;
  }
}

export function createStepGenerator({
  apiKey = process.env.OPENROUTER_API_KEY,
  model = process.env.OPENROUTER_MODEL,
  fetchImpl = globalThis.fetch,
} = {}) {
  return async function generateSteps({ title, estimatedMinutes }) {
   // const demoSteps = getDemoSteps(title);
    //if (demoSteps) return demoSteps;

    if (!apiKey || !model) return "fix openrouter config";

    try {
      const response = await fetchImpl("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: "system",
              content: "Return only valid JSON: an array of 3 to 8 ordered, task-specific, small, concrete, checkable step strings. Do not invent facts or details not stated by the task. Do not include explanations or markdown.",
            },
            {
              role: "user",
              content: JSON.stringify({
                title: String(title).trim(),
                estimatedMinutes: Number(estimatedMinutes),
              }),
            },
          ],
        }),
      });
      if (!response.ok) return "check error";
      const payload = await response.json();
      const steps = parseModelSteps(payload?.choices?.[0]?.message?.content);
      return steps ?? "check error";
    } catch {
      return "check error";
    }
  };
}
