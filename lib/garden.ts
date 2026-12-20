import type { PlantDTO } from "./store-queries";
export const lightChoices = [
  "Any light",
  "Low Light",
  "Bright Indirect",
  "Partial Sun",
  "Full Sun",
] as const;
export type Garden = {
  light: (typeof lightChoices)[number];
  easy: boolean;
  petSafe: boolean;
  budget: number;
};
export const defaults: Garden = {
  light: "Any light",
  easy: false,
  petSafe: false,
  budget: 0,
};

export function gardenMatches(
  plants: PlantDTO[],
  prefs: Garden,
  likes: string[] = [],
) {
  return plants
    .flatMap((p) => {
      if (
        p.categoryKind !== "plant" ||
        !p.isActive ||
        (prefs.light !== "Any light" && prefs.light !== p.light) ||
        (prefs.easy && !["Easy", "Very Easy"].includes(p.difficulty)) ||
        (prefs.petSafe && !p.petSafe)
      )
        return [];
      const variant = p.variants.find(
        (v) => v.stock > 0 && (!prefs.budget || v.priceInr <= prefs.budget),
      );
      if (!variant) return [];
      const score =
        Number(likes.includes(p.id)) * 4 +
        Number(p.isFeatured) * 2 +
        Number(p.difficulty === "Very Easy");
      return [{ plant: p, variant, score }];
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.plant.likesCount - a.plant.likesCount ||
        a.variant.priceInr - b.variant.priceInr,
    );
}
