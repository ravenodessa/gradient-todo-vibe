import { describe, expect, test } from "bun:test";

import { capitalizeFirst, dictated, speechLocale } from "./dictation";

describe("dictating a task", () => {
  test("spoken text starts with a capital letter and keeps the rest as spoken", () => {
    expect(capitalizeFirst("купить молоко в Ашане")).toBe("Купить молоко в Ашане");
    expect(dictated("", "  buy milk ", 500)).toBe("Buy milk");
  });

  test("spoken text is added after what was already typed", () => {
    expect(dictated("Call mom ", "about the trip", 500)).toBe("Call mom about the trip");
  });

  test("nothing heard leaves the field as it was", () => {
    expect(dictated("Call mom", "  ", 500)).toBe("Call mom");
  });

  test("the result never passes the title limit", () => {
    expect(dictated("", "a".repeat(600), 500)).toHaveLength(500);
  });

  test("the recognizer listens in the app's language", () => {
    expect(speechLocale("ru")).toBe("ru-RU");
    expect(speechLocale("en")).toBe("en-US");
  });
});
