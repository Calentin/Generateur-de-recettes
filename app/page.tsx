"use client";

import IngredientInput from "@/components/IngredientInput";
import IngredientList from "@/components/IngredientList";
import RecipeGrid from "@/components/RecipeGrid";
import RecipeDetail from "@/components/RecipeDetail";
import { Ingredient } from "@/types/ingredient";
import { Recipe } from "@/types/recipe";
import { recipesResponseSchema } from "@/lib/recipeSchema";
import { useEffect, useState } from "react";
import { experimental_useObject as useObject } from "@ai-sdk/react";

export default function Page() {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [recipe, setRecipe] = useState<Recipe[]>([]);
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);

  const [limitMessage, setLimitMessage] = useState<string | null>(null);
  // Vrai entre la fin du flux et l'arrivée des recettes enregistrées :
  // évite que les cartes provisoires disparaissent avant que les vraies soient chargées.
  const [isReloading, setIsReloading] = useState(false);

  // useObject lit le flux JSON renvoyé par /api/chat et le reconstruit en objet au fur et à mesure.
  // `object` contient la réponse PARTIELLE : elle se remplit pendant que le modèle écrit.
  const { object, submit, isLoading } = useObject({
    api: "/api/chat",
    schema: recipesResponseSchema,
    // Erreurs HTTP (ex : limite quotidienne 429) : le message du serveur est affiché.
    onError: (error) => setLimitMessage(error.message),
    // Génération terminée : le serveur a enregistré les recettes, on recharge la liste depuis la base.
    onFinish: async () => {
      setIsReloading(true);
      await fetchRecipe();
      setIsReloading(false);
    },
  });

  async function fetchRecipe(){
    try{
      const res = await fetch("/api/recettes");
      if(!res.ok)  throw new Error("Error fetching Recipe");
      const data: Recipe[] = await res.json();
      setRecipe(data);
      //Synchronise la modale si une recette est ouverte et que son image vient d'arriver
      // Met à jour la recette du modal avec sa version la plus récente depuis la DB (ex: image générée), sans fermer le modal
      setSelectedRecipe((current) => current ? (data.find((r) => r.id === current.id) ?? current) : null);
    } catch (error){
      console.log("Erreur lors de la récupération des recettes", error);
    }
  }

  useEffect(() => {
    async function fetchIngredients(){
      try{
        const res = await fetch ("/api/ingredients")
        if(!res.ok) throw new Error("Error fetching Ingredients")
        setIngredients(await res.json());
      } catch (error){
        console.log("Erreur lors de la récupération des ingrédients", error);
      }
    }
    fetchIngredients();
    fetchRecipe()
  },[])

  useEffect(() => {
    const hasLoading = recipe.some((r) => r.imageStatus === "loading");
    if (!hasLoading) return;
    const id = setInterval(fetchRecipe, 3000);
    //le return () => clearInterval(id) c'est le cleanup du useEffect — 
    //il s'exécute automatiquement quand le composant se démonte ou 
    // quand recipe change, pour éviter les fuites mémoire.
    return () => clearInterval(id);
  }, [recipe])

  async function handleAdd(ingredient: Ingredient){
    try{
      const res = await fetch("/api/ingredients",{
        method: "POST",
        headers: {"Content-type": "application/json"},
        body: JSON.stringify(ingredient),
      })
      if(!res.ok) {
        // Message du serveur (ex : "Nom trop long", "30 ingrédients maximum")
        const { error } = await res.json().catch(() => ({ error: "Impossible d'ajouter l'ingrédient" }));
        setLimitMessage(error);
        return;
      }
      setLimitMessage(null);
      const saved: Ingredient = await res.json();
      setIngredients((prev) => [...prev, saved]);
    } catch (error) {
      console.log("Erreur lors de l'ajout de l'ingrédient", error)
    }
  }

  async function handleDeleteIngredients(id: string){
     try {
      const res = await fetch(`/api/ingredients/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Error deleting ingredient");
      setIngredients((prev) => prev.filter((i) => i.id !== id));
    } catch (error) {
      console.error("Error deleting ingredient:", error);
    }
  }

  async function handleDeleteRecettes(id: string){
    try{
      const res = await fetch(`/api/recettes/${id}`, {method: "DELETE"});
      if (!res.ok) throw new Error("Error deleting recipe");
      //filter retourne un nouveau tableau avec seulement
      //les recettes dont l'id est différent de celui supprimé
      setRecipe((prev) => prev.filter((i) => i.id !== id));
    } catch (error){
      console.log("Error deleting recipe:", error)
    }
  }

  function handleGenerate() {
    setLimitMessage(null);
    // Le corps est vide : le serveur relit lui-même les ingrédients en base.
    submit({});
  }

  function handleSelect(recipe: Recipe){
    setSelectedRecipe(recipe);
  }

  function handleClose(){
    setSelectedRecipe(null);
  }


  return (
    <div className="flex flex-col sm:flex-row min-h-screen sm:h-screen sm:overflow-hidden bg-stone-950">

      <aside className="w-full sm:w-64 flex-shrink-0 flex flex-col p-5 sm:p-7 sm:overflow-y-auto border-b sm:border-b-0 sm:border-r border-white/[0.06]">
        <div className="flex items-center justify-between mb-6 sm:mb-10">
          <span className="text-white text-sm font-semibold tracking-tight">Papilo</span>
          {isLoading && (
            <span className="flex items-center gap-1.5">
              <span className="w-1 h-1 rounded-full bg-white/30 animate-pulse" />
              <span className="text-[11px] text-white/30">En cours</span>
            </span>
          )}
        </div>

        <p className="text-[10px] font-semibold text-white/25 uppercase tracking-[0.15em] mb-5">
          Ingrédients
        </p>

        <IngredientInput onAdd={handleAdd} />

        <div className="h-px bg-white/[0.06] my-6" />

        <IngredientList
          ingredients={ingredients}
          onDelete={handleDeleteIngredients}
          onGenerate={handleGenerate}
          isLoading={isLoading}
        />

        {limitMessage && (
          <p className="mt-4 text-[11px] leading-snug text-amber-400/80">
            {limitMessage}
          </p>
        )}
      </aside>

      <main className="flex-1 bg-white sm:overflow-y-auto">
        <div className="p-5 sm:p-10">
          <div className="mb-8">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-stone-900">
              {recipe.length > 0
                ? `${recipe.length} recette${recipe.length > 1 ? "s" : ""}`
                : "Recettes"}
            </h1>
            {recipe.length > 0 && ingredients.length > 0 && (
              <p className="text-sm text-stone-400 mt-1">
                À partir de {ingredients.length} ingrédient{ingredients.length > 1 ? "s" : ""}
              </p>
            )}
          </div>

          <RecipeGrid
            recipes={recipe}
            // Pendant la génération : les recettes en cours d'écriture, à la suite des autres
            streamingRecipes={isLoading || isReloading ? object?.recipes : undefined}
            onSelect={handleSelect}
            onDelete={handleDeleteRecettes}
          />
        </div>
      </main>

      <RecipeDetail recipe={selectedRecipe} open={selectedRecipe !== null} onClose={handleClose} />
    </div>
  );
}
