import en from "../../../messages/en.json";
import fr from "../../../messages/fr.json";
import { localeFromAcceptLanguage } from "@/i18n/config";
import { withFallback } from "@/i18n/messages";

type Tree = { [key: string]: string | Tree };
const placeholders = (s: string) => [...new Set(s.match(/\{(\w+)\}/g) ?? [])].sort();

function leaves(tree: Tree, prefix = ""): [string, string][] {
  return Object.entries(tree).flatMap(([k, v]) =>
    typeof v === "string" ? [[prefix + k, v] as [string, string]] : leaves(v, `${prefix}${k}.`),
  );
}

describe("message catalogues", () => {
  const enLeaves = new Map(leaves(en as Tree));

  it("has no French key that English lacks", () => {
    const orphans = leaves(fr as Tree).filter(([k]) => !enLeaves.has(k)).map(([k]) => k);
    expect(orphans).toEqual([]);
  });

  it("uses no placeholder that English does not pass", () => {
    const wrong = leaves(fr as Tree)
      .filter(([k, v]) => placeholders(v).some((p) => !placeholders(enLeaves.get(k)!).includes(p)))
      .map(([k]) => k);
    expect(wrong).toEqual([]);
  });

  it("falls back to English for untranslated keys", () => {
    expect(withFallback({ a: { x: "X", y: "Y" } }, { a: { x: "X fr" } })).toEqual({
      a: { x: "X fr", y: "Y" },
    });
  });
});

describe("localeFromAcceptLanguage", () => {
  it.each([
    ["fr-FR,fr;q=0.9,en;q=0.8", "fr"],
    ["en-US,en;q=0.9", "en"],
    ["de-DE,fr;q=0.5", "fr"],
    ["de-DE", "en"],
    [null, "en"],
  ])("%s → %s", (header, expected) => {
    expect(localeFromAcceptLanguage(header)).toBe(expected);
  });
});
