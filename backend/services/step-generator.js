

export function normalizeSteps(values, { min = 3 } = {}) {
  if (!Array.isArray(values)) return null;
  const titles = values
    .map((value) => typeof value === "string" ? value : value?.title)
    .filter((value) => typeof value === "string")
    .map((value) => value.trim())
    .filter(Boolean);
  if (titles.length < min || titles.length !== values.length) return null;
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
    const groupedSteps = ["start", "action", "test"]
      .flatMap((section) => Array.isArray(parsed?.[section]) ? parsed[section] : []);
    const values = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.steps)
        ? parsed.steps
        : groupedSteps.length ? groupedSteps : null;
    return normalizeSteps(values);
  } catch {
    return null;
  }
}

export class StepGenerationError extends Error {
  constructor(message, statusCode = 503) {
    super(message);
    this.name = "StepGenerationError";
    this.statusCode = statusCode;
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

    if (!apiKey || !model) {
      throw new StepGenerationError("AI step generation is not configured. Check the backend OpenRouter settings.");
    }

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
              content: `You break a task into very small steps for someone who finds starting hard.
START: 2-3 steps that only get them moving and ready.
ACTION: the work itself, split by area or section, one at a time.
TEST: check each part is done, then put things away.
Rules:
- One physical action per step, maximum 10 words, under 2 minutes.
- Start with a verb. No organize, plan or research.
- Use only the task title and estimated time in the user message. Don't invent details.
- The example shows the style. Don't copy its content.
ExampleTask: Clean the room.
{"start":["Stand up","Pick up one item"],"action":["Put one item away","Wipe one small area"],"test":["Check the area is clear","Put the cloth away"]}
For the task in the user message, return only valid JSON in that exact format, with at least 3 step strings and as many as the task needs. Do not include explanations or markdown.`,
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
      if (!response.ok) {
        if (response.status === 429) {
          throw new StepGenerationError("AI step generation is rate-limited. Please try again later.");
        }
        throw new StepGenerationError(`AI step generation is unavailable (OpenRouter returned ${response.status}). Please try again later.`);
      }
      const payload = await response.json();
      const steps = parseModelSteps(payload?.choices?.[0]?.message?.content);
      if (!steps) {
        throw new StepGenerationError("AI returned invalid task steps. Please try again.", 502);
      }
      return steps;
    } catch (error) {
      if (error instanceof StepGenerationError) throw error;
      throw new StepGenerationError("Could not reach the AI step generation service. Please try again.");
    }
  };
}
