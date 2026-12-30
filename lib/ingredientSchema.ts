import { z } from "zod";

// Limites anti-abus : un ingrédient est injecté dans le prompt du modèle,
// sa taille et leur nombre doivent donc rester raisonnables.
export const MAX_INGREDIENTS_PER_DEVICE = 30;

// Retire les retours à la ligne et caractères de contrôle (utiles pour casser la structure du prompt),
// et réduit les espaces multiples.
const cleanText = (value: string) =>
  value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();

export const ingredientInputSchema = z.object({
  name: z.string().transform(cleanText).pipe(z.string().min(1, "Nom requis").max(50, "Nom trop long (50 caractères max)")),
  quantity: z.string().default("").transform(cleanText).pipe(z.string().max(30, "Quantité trop longue (30 caractères max)")),
});
