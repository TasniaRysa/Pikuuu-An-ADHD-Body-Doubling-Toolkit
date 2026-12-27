import coin from "../assets/coin.png";
import diamond from "../assets/diamond.png";
import crest from "../assets/treasure.png";

export const IMAGES = { coin, diamond, crest };
const SIZE = 32;

let lastClick = null;
// Remember where the person clicked, so the reward can start from that button.
if (typeof document !== "undefined") {
  document.addEventListener("click", (event) => {
    const box = event.target.closest?.("button")?.getBoundingClientRect();
    if (box) lastClick = { x: box.left + box.width / 2, y: box.top + box.height / 2, at: Date.now() };
  }, true);
}

const middle = () => ({ x: window.innerWidth / 2, y: window.innerHeight / 2 });

// Call before any await: afterwards the click may be too old to count.
export function rewardOrigin() {
  return lastClick && Date.now() - lastClick.at < 500 ? { x: lastClick.x, y: lastClick.y } : middle();
}

// Grows the reward to 32x32 where it was earned, then flies it to the rewards (Stats) tab.
export function flyReward(type, origin = middle()) {
  // The floating window listens for this: nothing can fly over other apps.
  window.dispatchEvent(new CustomEvent("pinku-reward", { detail: type }));
  const target = document.querySelector("[data-reward-target]");
  if (!target || typeof target.animate !== "function") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

  const image = document.createElement("img");
  image.src = IMAGES[type];
  image.alt = "";
  image.setAttribute("aria-hidden", "true");
  image.dataset.reward = type;
  image.className = "flying-reward";
  document.body.appendChild(image);

  const box = target.getBoundingClientRect();
  const at = (x, y, scale) => `translate(${x - SIZE / 2}px, ${y - SIZE / 2}px) scale(${scale})`;
  const flight = image.animate([
    { transform: at(origin.x, origin.y, 0.25), offset: 0, easing: "ease-out" },
    { transform: at(origin.x, origin.y - 24, 1), offset: 0.25 },
    { transform: at(origin.x, origin.y - 24, 1), offset: 0.4, easing: "cubic-bezier(.5, 0, .75, .4)" },
    { transform: at(box.left + box.width / 2, box.top + box.height / 2, 1), offset: 1 },
  ], { duration: 1100, fill: "forwards" });

  flight.onfinish = () => {
    image.remove();
    target.animate([{ transform: "scale(1)" }, { transform: "scale(1.18)" }, { transform: "scale(1)" }], { duration: 260 });
  };
  flight.oncancel = () => image.remove();
}
