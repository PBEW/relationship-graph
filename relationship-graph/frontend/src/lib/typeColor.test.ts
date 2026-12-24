import { describe, expect, it } from "vitest";

import { iconColorOn, readableTypeColor } from "@/lib/typeColor";

describe("readableTypeColor", () => {
  it("swaps near-black colours for the foreground", () => {
    expect(readableTypeColor("#171717")).toBe("var(--foreground)");
    expect(readableTypeColor("#000000")).toBe("var(--foreground)");
  });

  it("keeps colours that show on both themes", () => {
    expect(readableTypeColor("#06B6D4")).toBe("#06B6D4");
    expect(readableTypeColor("#FACC15")).toBe("#FACC15");
  });

  it("leaves anything that is not a hex colour alone", () => {
    expect(readableTypeColor("tomato")).toBe("tomato");
  });
});

describe("iconColorOn", () => {
  it("is near-black on light colours and white on deep ones", () => {
    for (const light of ["#FACC15", "#EAB308", "#06B6D4", "#F97316"]) {
      expect(iconColorOn(light)).toBe("#2B241F");
    }
    for (const deep of ["#6366F1", "#DC2626", "#16A34A", "#64748B"]) {
      expect(iconColorOn(deep)).toBe("#FFFFFF");
    }
  });

  it("follows the theme on a token filled with the foreground", () => {
    expect(iconColorOn("#171717")).toBe("var(--background)");
    expect(iconColorOn("var(--foreground)")).toBe("var(--background)");
  });
});
