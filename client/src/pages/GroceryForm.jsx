import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import FormInput, { inputClass, FieldError } from '../components/FormInput.jsx';
import Button from '../components/Button.jsx';
import { FullPageSpinner } from '../components/Spinner.jsx';
import { useForm } from '../hooks/useForm.js';
import { useGroceryMeta } from '../hooks/useGroceryMeta.js';
import { createGrocery, getGrocery, updateGrocery } from '../api/groceries.js';
import { getErrorMessage } from '../api/client.js';
import { useNotifications } from '../context/NotificationContext.jsx';

const EMPTY_ITEM = { name: '', quantity: '1', unit: 'pcs', category: '', expiryDate: '', notes: '' };

function Select({ label, options, error, ...props }) {
  return (
    <div>
      <label htmlFor={props.name} className="mb-1 block text-sm font-medium text-slate-700">{label}</label>
      <select id={props.name} className={inputClass(error)} {...props}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <FieldError error={error} />
    </div>
  );
}

function ItemForm({ initial, isEdit, id }) {
  const navigate = useNavigate();
  const { categories, units } = useGroceryMeta();
  const { bind, submitting, handleSubmit } = useForm(initial);
  const { refresh: refreshReminders } = useNotifications();

  const onSubmit = handleSubmit(async (v) => {
    const body = { ...v, quantity: Number(v.quantity) };
    if (isEdit) await updateGrocery(id, body);
    else await createGrocery(body);
    refreshReminders(); // keep the bell count in step
    toast.success(isEdit ? `${v.name} updated` : `${v.name} added`);
    navigate('/groceries');
  });

  const notes = bind('notes');

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormInput label="Item name" placeholder="e.g. Spinach" maxLength={60} autoFocus {...bind('name')} />

      <div className="grid grid-cols-2 gap-4">
        <FormInput label="Quantity" type="number" min="0" step="any" inputMode="decimal" {...bind('quantity')} />
        <Select label="Unit" options={units.map((u) => ({ value: u, label: u }))} {...bind('unit')} />
      </div>

      <Select
        label="Category"
        options={[{ value: '', label: 'Choose a category' }, ...categories]}
        {...bind('category')}
      />

      <FormInput label="Expiry date" type="date" hint="Use the date printed on the pack, or your best guess." {...bind('expiryDate')} />

      <div>
        <label htmlFor="notes" className="mb-1 block text-sm font-medium text-slate-700">Notes <span className="font-normal text-slate-400">(optional)</span></label>
        <textarea
          id="notes"
          name={notes.name}
          value={notes.value}
          onChange={notes.onChange}
          rows={2}
          maxLength={200}
          className={inputClass(notes.error)}
        />
        <FieldError error={notes.error} />
      </div>

      <div className="flex gap-3 pt-2">
        <Button type="submit" loading={submitting}>{isEdit ? 'Save changes' : 'Add item'}</Button>
        <Link to="/groceries" className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
          Cancel
        </Link>
      </div>
    </form>
  );
}

export default function GroceryForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const [initial, setInitial] = useState(isEdit ? null : EMPTY_ITEM);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isEdit) return;
    getGrocery(id)
      .then((item) =>
        setInitial({
          name: item.name,
          quantity: String(item.quantity),
          unit: item.unit,
          category: item.category,
          expiryDate: item.expiryDate,
          notes: item.notes ?? '',
        }),
      )
      .catch((err) => setError(getErrorMessage(err)));
  }, [id, isEdit]);

  return (
    <section className="mx-auto max-w-xl">
      <Link to="/groceries" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
        <ArrowLeft className="h-4 w-4" /> Back to groceries
      </Link>
      <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="mb-5 text-2xl font-bold text-slate-900">{isEdit ? 'Edit item' : 'Add grocery item'}</h1>
        {error && <p className="text-sm text-red-600">{error}</p>}
        {!error && !initial && <FullPageSpinner />}
        {initial && <ItemForm key={id ?? 'new'} initial={initial} isEdit={isEdit} id={id} />}
      </div>
    </section>
  );
}
