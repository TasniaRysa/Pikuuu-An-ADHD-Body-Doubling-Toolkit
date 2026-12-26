// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { createStepGenerator, StepGenerationError } from "./step-generator.js";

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
    const requestBody = JSON.parse(fetchImpl.mock.calls[0][1].body);
    expect(requestBody.messages[0].content).toContain('{"start":[');
    expect(requestBody.messages[0].content).toContain('"action":[');
    expect(requestBody.messages[0].content).toContain('"test":[');
  });

  it("accepts valid start, action, and test step groups from the prompt format", async () => {
    const fetchImpl = vi.fn(async () => openRouterResponse(JSON.stringify({
      start: ["Open the project file", "Read the assignment once"],
      action: ["Write one rough paragraph"],
      test: ["Read the paragraph back"],
    })));
    const generate = createStepGenerator({ apiKey: "test-key", model: "test/free-model", fetchImpl });
    const steps = await generate({ title: "Write a project summary", estimatedMinutes: 12 });
    expect(steps.map((step) => step.title)).toEqual([
      "Open the project file",
      "Read the assignment once",
      "Write one rough paragraph",
      "Read the paragraph back",
    ]);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("reports missing OpenRouter configuration without calling the provider", async () => {
    const fetchImpl = vi.fn();
    const generate = createStepGenerator({ apiKey: "", model: "", fetchImpl });
    await expect(generate({ title: "Reply to Maya's message", estimatedMinutes: 10 }))
      .rejects.toMatchObject({
        name: "StepGenerationError",
        statusCode: 503,
        message: expect.stringContaining("not configured"),
      });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("reports HTTP, network, malformed, and invalid model failures without retrying", async () => {
    const cases = [
      vi.fn(async () => openRouterResponse("", 429)),
      vi.fn(async () => { throw new Error("offline"); }),
      vi.fn(async () => openRouterResponse("{not-json")),
      vi.fn(async () => openRouterResponse(JSON.stringify(["Only one step"]))),
    ];
    for (const fetchImpl of cases) {
      const generate = createStepGenerator({ apiKey: "test-key", model: "test/free-model", fetchImpl });
      await expect(generate({ title: "Reply to the team", estimatedMinutes: 12 }))
        .rejects.toBeInstanceOf(StepGenerationError);
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    }
  });

  it("reports provider rate limits clearly", async () => {
    const fetchImpl = vi.fn(async () => openRouterResponse("", 429));
    const generate = createStepGenerator({ apiKey: "test-key", model: "test/free-model", fetchImpl });
    await expect(generate({ title: "Reply to the team", estimatedMinutes: 12 }))
      .rejects.toMatchObject({
        statusCode: 503,
        message: expect.stringContaining("rate-limited"),
      });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});
