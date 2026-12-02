/**
 * Readable URLs. Cyrillic is transliterated ("Дизайн-проект квартиры" → "dizajn-proekt-kvartiry",
 * the scheme Yandex shows in its results: й → j, х → h, ц → c); Latin languages keep their words
 * with the accents dropped ("Küchenplanung" → "kuchenplanung").
 */
const RU: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "j", к: "k", л: "l", м: "m",
  н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "c", ч: "ch", ш: "sh", щ: "shch",
  ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
  // Ukrainian and Belarusian letters
  і: "i", ї: "yi", є: "ye", ґ: "g", ў: "u",
};

export function transliterate(text: string): string {
  return [...text.toLowerCase()].map((ch) => RU[ch] ?? ch).join("");
}

export function slugify(text: string, maxWords = 6): string {
  const latin = transliterate(text)
    .replace(/ß/g, "ss")
    .replace(/æ/g, "ae")
    .replace(/ø/g, "o")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "");
  return latin
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .split("-")
    .filter(Boolean)
    // "для семьи с ребёнком": a one-letter preposition only makes the address longer
    .filter((w, i, all) => all.length === 1 || w.length > 1 || /\d/.test(w))
    .slice(0, maxWords)
    .join("-");
}

/** Slugs made unique within one list: a second "Кухня" becomes "kuhnya-2". */
export function uniqueSlugs(items: { slug?: string; name: string }[]): string[] {
  const seen = new Map<string, number>();
  return items.map((it) => {
    // An explicit slug that is already an address is kept as typed: "t-house" must not lose its "t" (T1: eight
    // cottages T-/S-/J-House… all became /house, /house-2…).
    const base = (it.slug && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(it.slug) ? it.slug : slugify(it.slug || it.name)) || "page";
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  });
}
