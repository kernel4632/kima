/* Cut component-private tokens into component SCSS literals.
 * slider 28 + progress 10 tokens leave _tokens.scss; every var(--kima-<ns>-<name>...)
 * in the owning component becomes its literal value (fallbacks dropped). */
import { readFileSync, writeFileSync } from "node:fs";

const SLIDER = {
  "min-width": "200px",
  "small-height": "44px",
  "medium-height": "52px",
  "large-height": "68px",
  "extra-large-height": "108px",
  "extra-small-track-height": "16px",
  "small-track-height": "24px",
  "medium-track-height": "40px",
  "large-track-height": "56px",
  "extra-large-track-height": "96px",
  "tick-size": "4px",
  "thumb-width": "4px",
  "thumb-padding": "6px",
  "thumb-pressed-width": "2px",
  "corner-small": "8px",
  "corner-medium": "12px",
  "corner-large": "16px",
  "corner-extra-large": "28px",
  "motion-fast-effects": "150ms cubic-bezier(0.31, 0.94, 0.34, 1)",
  "motion-short2": "100ms",
  "motion-short3": "150ms",
  "focus-ring-color": "var(--kima-primary)",
  "focus-ring-duration": "500ms",
  "focus-ring-thickness": "3px",
  "focus-ring-outward-offset": "2px",
  "focus-ring-inward-offset": "0px",
  "focus-ring-visibility": "visible",
  "focus-ring-growth-factor": "2",
};

const PROGRESS = {
  "linear-thickness": "4px",
  "linear-wavy-amplitude": "3px",
  "linear-wavy-wavelength": "40px",
  "linear-wavy-indeterminate-wavelength": "24px",
  "circular-flat-diameter": "40px",
  "circular-wavy-diameter": "48px",
  "circular-wavy-amplitude": "1.6px",
  "circular-wavy-wavelength": "15px",
  "color": "var(--kima-primary)",
  "track-color": "var(--kima-secondary-container)",
};

/* Replace var(--kima-<ns>-<name> [, fallback]) with literal; longest names first. */
function replaceVars(source, ns, map) {
  for (const name of Object.keys(map).sort((a, b) => b.length - a.length)) {
    const needle = `var(--kima-${ns}-${name}`;
    let out = "";
    let index = 0;
    while (true) {
      const at = source.indexOf(needle, index);
      if (at === -1) { out += source.slice(index); break; }
      /* Walk to the matching close paren of this var(. */
      let depth = 0;
      let end = at;
      for (; end < source.length; end += 1) {
        if (source[end] === "(") depth += 1;
        else if (source[end] === ")") {
          depth -= 1;
          if (depth === 0) break;
        }
      }
      out += source.slice(index, at) + map[name];
      index = end + 1;
    }
    source = out;
  }
  return source;
}

const sliderPath = "src/components/slider.ce.vue";
const progressPath = "src/components/progress.ce.vue";
const tokensPath = "src/styles/_tokens.scss";

let slider = readFileSync(sliderPath, "utf8");
slider = replaceVars(slider, "slider", SLIDER);
writeFileSync(sliderPath, slider);

let progress = readFileSync(progressPath, "utf8");
progress = replaceVars(progress, "progress", PROGRESS);
writeFileSync(progressPath, progress);

let tokens = readFileSync(tokensPath, "utf8");
for (const [ns, map] of [["slider", SLIDER], ["progress", PROGRESS]]) {
  for (const name of Object.keys(map)) {
    tokens = tokens.replace(new RegExp(`^\\s*--kima-${ns}-${name}:.*\\n`, "m"), "");
  }
}
writeFileSync(tokensPath, tokens);

const leftovers = tokens.match(/--kima-(slider|progress)-[a-z-]+:/g) ?? [];
console.log("tokens left:", leftovers.length, leftovers.join(" "));