"use client";

import type { DeepPartial } from "ai";
import { Recipe } from "@/types/recipe";
import type { GeneratedRecipe } from "@/lib/recipeSchema";
import RecipeCard from "@/components/RecipeCard";
import StreamingRecipeCard from "@/components/StreamingRecipeCard";

interface Props {
  recipes: Recipe[];
  // Recettes en cours de génération, affichées à la suite des recettes enregistrées.
  streamingRecipes?: (DeepPartial<GeneratedRecipe> | undefined)[];
  onSelect: (recipe: Recipe) => void;
  onDelete: (id: string) => void;
}

const appear = (index: number) => ({
  animation: "recipeAppear 0.4s ease forwards",
  animationDelay: `${index * 0.06}s`,
  opacity: 0,
});

export default function RecipeGrid({ recipes, streamingRecipes = [], onSelect, onDelete }: Props) {
  if (recipes.length === 0 && streamingRecipes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] sm:min-h-[60vh] gap-6 select-none text-center">
        <span className="text-5xl sm:text-7xl">🍳</span>
        <div>
          <p className="text-3xl sm:text-4xl font-bold tracking-tight text-stone-900 leading-tight">
            Qu&apos;est-ce qu&apos;on<br />cuisine aujourd&apos;hui ?
          </p>
          <p className="mt-3 text-sm text-stone-400">
            Ajoutez vos ingrédients à gauche et laissez l&apos;IA faire le reste.
          </p>
        </div>
      </div>
    );
  }

  //Ça parcourt le tableau de recettes et
  // pour chaque recette ça affiche une RecipeCard
  // avec une animation d'apparition décalée
  // selon son index.
  // Les recettes en cours d'écriture viennent ensuite, à l'endroit exact
  // où les vraies apparaîtront une fois enregistrées en base.
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-10">
      {recipes.map((recipe, index) => (
        <div key={recipe.id} style={appear(index)}>
          <RecipeCard recipe={recipe} onSelect={onSelect} onDelete={onDelete}/>
        </div>
      ))}

      {streamingRecipes.map((recipe, index) => (
        // Pas encore d'id (la recette n'est pas en base) : on utilise l'index comme clé.
        <div key={`streaming-${index}`} style={appear(0)}>
          <StreamingRecipeCard recipe={recipe} />
        </div>
      ))}
    </div>
  );
}
