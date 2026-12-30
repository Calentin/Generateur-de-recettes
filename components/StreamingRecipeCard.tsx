"use client";

import type { DeepPartial } from "ai";
import type { GeneratedRecipe } from "@/lib/recipeSchema";

interface Props {
  // Recette en cours de génération : chaque champ peut encore être absent ou incomplet.
  recipe: DeepPartial<GeneratedRecipe> | undefined;
}

export default function StreamingRecipeCard({ recipe }: Props) {
  const stepCount = recipe?.steps?.length ?? 0;

  return (
    <article>
      <div className="aspect-[4/3] rounded-lg bg-stone-100 animate-pulse mb-3" />

      <div className="flex items-start justify-between gap-2">
        <h3 className="text-sm font-semibold text-stone-900 leading-snug">
          {recipe?.title ?? "…"}
        </h3>
        {recipe?.prepTime && (
          <span className="text-xs text-stone-400 flex-shrink-0 mt-0.5 tabular-nums">
            {recipe.prepTime}
          </span>
        )}
      </div>
      {recipe?.description && (
        <p className="mt-1 text-xs text-stone-400 leading-relaxed line-clamp-2">
          {recipe.description}
        </p>
      )}
      <p className="mt-2 text-[11px] text-stone-300">
        {stepCount} étape{stepCount > 1 ? "s" : ""} rédigée{stepCount > 1 ? "s" : ""}…
      </p>
    </article>
  );
}
