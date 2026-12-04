import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

/** Collects console errors and uncaught exceptions (including React hydration mismatches). */
export function trackPageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

/** Waits until React has hydrated the page (the cart rehydration effect has run). */
export async function waitForHydration(page: Page): Promise<void> {
  await page.waitForFunction(() => document.documentElement.dataset.hydrated === "true");
}

/** Fails on serious or critical axe violations (DESIGN_SYSTEM.md §13, TESTING.md §6.6). */
export async function expectNoSeriousA11yViolations(page: Page): Promise<void> {
  // Let finite entrance animations finish: axe would otherwise measure contrast on half-faded
  // elements. Looping animations (spinners, skeleton pulses) are ignored.
  await page.waitForFunction(() =>
    document.getAnimations().every((animation) => {
      const iterations = animation.effect?.getTiming().iterations;
      return iterations === Infinity || animation.playState !== "running";
    }),
  );
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const serious = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );
  expect(
    serious.map(
      (v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`,
    ),
  ).toEqual([]);
}

/**
 * No horizontal page scroll (NFR-COMP-2). Fixed elements don't widen the document, but one that
 * pokes past the edge still lets a phone pan sideways, so those are checked too.
 */
export async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  const widerFixed = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    return [...document.querySelectorAll<HTMLElement>("body *")]
      .filter((element) => {
        const style = getComputedStyle(element);
        if (style.position !== "fixed" || style.visibility === "hidden") return false;
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && (rect.right > width + 1 || rect.left < -1);
      })
      .map((element) => `${element.tagName.toLowerCase()}[${element.getAttribute("class") ?? ""}]`);
  });
  expect(widerFixed).toEqual([]);
}

const DEMO_SHORTCUT = {
  customer: "Use the demo account",
  owner: "Use the demo owner",
  staff: "Use the demo staff",
} as const;

/** Signs in with one of the demo accounts' shortcuts on the sign-in page (demo builds only). */
export async function signInAsDemo(
  page: Page,
  who: keyof typeof DEMO_SHORTCUT,
  next?: string,
): Promise<void> {
  await page.goto(next ? `/auth/sign-in?next=${encodeURIComponent(next)}` : "/auth/sign-in");
  await waitForHydration(page);
  await page.getByRole("button", { name: DEMO_SHORTCUT[who] }).click();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/auth/"));
}
