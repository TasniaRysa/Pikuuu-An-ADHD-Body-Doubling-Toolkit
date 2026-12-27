// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { flyReward } from "./rewardFlight.js";

afterEach(() => { document.body.innerHTML = ""; });

it.each(["coin", "diamond", "crest"])("flies the %s to the rewards tab, then removes it", (type) => {
  document.body.innerHTML = "<button data-reward-target></button>";
  const flight = {};
  const animate = vi.fn(() => flight);
  HTMLElement.prototype.animate = animate;

  flyReward(type, { x: 100, y: 100 });
  expect(document.querySelector(`img[data-reward="${type}"]`)).not.toBeNull();
  expect(animate.mock.calls[0][0].at(-1).transform).toContain("scale(1)");

  flight.onfinish();
  expect(document.querySelector("img")).toBeNull();
  delete HTMLElement.prototype.animate;
});
