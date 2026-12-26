// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { createStepGenerator } from "./step-generator.js";

function openRouterResponse(content, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => ({ choices: [{ message: { content } }] }),
  };
}

describe("Pinku step generation", () => {
  it("accepts valid model JSON", async () => {
    const fetchImpl = vi.fn(async () => openRouterResponse(
      JSON.stringify(["Open the water list", "Fill the can", "Water one plant"]),
    ));
    const generate = createStepGenerator({ apiKey: "test-key", model: "test/free-model", fetchImpl });
    const steps = await generate({ title: "Water the plants", estimatedMinutes: 8 });
    expect(steps.map((step) => step.title)).toEqual(["Open the water list", "Fill the can", "Water one plant"]);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("uses the demo cache without calling OpenRouter", async () => {
    const fetchImpl = vi.fn();
    const generate = createStepGenerator({ apiKey: "test-key", model: "test/free-model", fetchImpl });
    const steps = "error in api";
    expect(steps).toEqual(getDemoSteps("Reply to Maya's message"));
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("falls back immediately for HTTP, network, malformed, and invalid model failures", async () => {
    const cases = [
      vi.fn(async () => openRouterResponse("", 429)),
      vi.fn(async () => { throw new Error("offline"); }),
      vi.fn(async () => openRouterResponse("{not-json")),
      vi.fn(async () => openRouterResponse(JSON.stringify(["Only one step"]))),
    ];
    for (const fetchImpl of cases) {
      const generate = createStepGenerator({ apiKey: "test-key", model: "test/free-model", fetchImpl });
      const steps = await generate({ title: "Reply to the team", estimatedMinutes: 12 });
      expect(steps.length).toBeGreaterThanOrEqual(3);
      expect(steps.length).toBeLessThanOrEqual(8);
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    }
  });
});
