import { useState } from 'react';
import { Clock, Users, Heart, Trash2, ChevronDown, ChevronUp, ShoppingCart } from 'lucide-react';
import toast from 'react-hot-toast';
import { saveRecipe, deleteRecipe } from '../api/recipes.js';
import { getErrorMessage } from '../api/client.js';

export const DIET_LABELS = { veg: 'Vegetarian', vegan: 'Vegan', jain: 'Jain', gluten_free: 'Gluten-free' };

export default function RecipeCard({ recipe, onChange, onDelete, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  const [busy, setBusy] = useState(false);

  const toggleSave = async () => {
    setBusy(true);
    try {
      const updated = await saveRecipe(recipe.id, !recipe.isSaved);
      onChange?.(updated);
      toast.success(updated.isSaved ? 'Saved to your recipes' : 'Removed from saved');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete "${recipe.title}"?`)) return;
    setBusy(true);
    try {
      await deleteRecipe(recipe.id);
      toast.success('Recipe deleted');
      onDelete?.(recipe.id);
    } catch (err) {
      toast.error(getErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <article className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold text-slate-900">{recipe.title}</h3>
          {recipe.description && <p className="mt-1 text-sm text-slate-600">{recipe.description}</p>}
        </div>
        <button
          onClick={toggleSave}
          disabled={busy || recipe.isPublic}
          className={`flex-none rounded-full p-2 transition hover:bg-rose-50 disabled:opacity-40 ${recipe.isSaved ? 'text-rose-600' : 'text-slate-400'}`}
          aria-label={recipe.isSaved ? 'Unsave recipe' : 'Save recipe'}
          title={recipe.isSaved ? 'Saved' : 'Save'}
        >
          <Heart className="h-5 w-5" fill={recipe.isSaved ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500">
        {recipe.cookTimeMinutes && <span className="inline-flex items-center gap-1"><Clock className="h-4 w-4" /> {recipe.cookTimeMinutes} min</span>}
        {recipe.servings && <span className="inline-flex items-center gap-1"><Users className="h-4 w-4" /> Serves {recipe.servings}</span>}
        {recipe.cuisine && <span className="capitalize">{recipe.cuisine}</span>}
        {recipe.dietTags.map((t) => (
          <span key={t} className="rounded-full bg-green-50 px-2 py-0.5 text-xs font-medium text-green-700">{DIET_LABELS[t] ?? t}</span>
        ))}
      </div>

      <div className="mt-4">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">From your pantry</h4>
        <ul className="mt-2 flex flex-wrap gap-2">
          {recipe.ingredientsUsed.map((i) => (
            <li
              key={i.name}
              className={`rounded-full px-2.5 py-1 text-xs font-medium ${i.expiringSoon ? 'bg-orange-100 text-orange-800' : 'bg-slate-100 text-slate-700'}`}
              title={i.expiringSoon ? 'Expiring soon: used first' : undefined}
            >
              {i.name}{i.quantity && <span className="font-normal text-slate-500"> · {i.quantity}</span>}
            </li>
          ))}
          {recipe.ingredientsUsed.length === 0 && <li className="text-sm text-slate-400">None</li>}
        </ul>
        {recipe.extraIngredients.length > 0 && (
          <>
            <h4 className="mt-3 inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <ShoppingCart className="h-3.5 w-3.5" /> You may need
            </h4>
            <p className="mt-1 text-sm text-slate-600">
              {recipe.extraIngredients.map((i) => (i.quantity ? `${i.name} (${i.quantity})` : i.name)).join(', ')}
            </p>
          </>
        )}
      </div>

      {open && (
        <ol className="mt-4 list-decimal space-y-2 rounded-xl bg-slate-50 p-4 pl-8 text-sm text-slate-700">
          {recipe.steps.map((s, idx) => <li key={idx}>{s}</li>)}
        </ol>
      )}

      <div className="mt-auto flex items-center justify-between pt-4">
        <button onClick={() => setOpen((o) => !o)} className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline">
          {open ? <>Hide steps <ChevronUp className="h-4 w-4" /></> : <>View recipe <ChevronDown className="h-4 w-4" /></>}
        </button>
        {!recipe.isPublic && (
          <button onClick={remove} disabled={busy} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50">
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </button>
        )}
      </div>
    </article>
  );
}
