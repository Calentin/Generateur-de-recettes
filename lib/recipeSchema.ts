import { z } from "zod";

// Forme d'UNE recette, telle que le modèle doit la générer.
// Les .describe() sont envoyés au modèle : ce sont des consignes, champ par champ.
export const recipeSchema = z.object({
  title: z.string().describe("Nom du plat, précis et appétissant"),
  description: z
    .string()
    .describe("2-3 phrases évocatrices : texture, saveurs, occasion idéale"),
  prepTime: z.string().describe("Temps de préparation, ex : 35 min"),
  ingredients: z
    .array(z.string())
    .describe("Chaque ingrédient avec sa quantité précise, ex : 200g de pâtes"),
  steps: z
    .array(z.string())
    .describe("Étapes détaillées (gestes, durées, températures), 5 à 8 étapes"),
});

// Ce que le modèle renvoie : un objet qui contient la liste des recettes.
export const recipesResponseSchema = z.object({
  recipes: z.array(recipeSchema),
});

// Le type TypeScript est déduit du schéma : une seule source de vérité.
export type GeneratedRecipe = z.infer<typeof recipeSchema>;
