import { useState } from 'react';
import toast from 'react-hot-toast';
import { getErrorMessage, getFieldErrors } from '../api/client.js';

/**
 * Small form helper: values, field errors from the API, and a submitting flag.
 *   const { values, errors, submitting, bind, handleSubmit } = useForm({ email: '' });
 *   <FormInput {...bind('email')} />
 *   <form onSubmit={handleSubmit(async (v) => api(v))}>
 */
export function useForm(initialValues) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const bind = (name) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (e) => {
      setValues((v) => ({ ...v, [name]: e.target.value }));
      if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }));
    },
  });

  const handleSubmit = (onSubmit) => async (e) => {
    e.preventDefault();
    setErrors({});
    setSubmitting(true);
    try {
      await onSubmit(values);
    } catch (err) {
      const fieldErrors = getFieldErrors(err);
      setErrors(fieldErrors);
      if (!Object.keys(fieldErrors).length) toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return { values, setValues, errors, setErrors, submitting, bind, handleSubmit };
}
