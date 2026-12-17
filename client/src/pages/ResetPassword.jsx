import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import AuthCard from '../components/AuthCard.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import Button from '../components/Button.jsx';
import { resetPassword } from '../api/auth.js';
import { useForm } from '../hooks/useForm.js';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const navigate = useNavigate();
  const { bind, submitting, handleSubmit, setErrors } = useForm({ password: '', confirmPassword: '' });

  const onSubmit = handleSubmit(async (values) => {
    if (values.password !== values.confirmPassword) {
      setErrors({ confirmPassword: 'Passwords do not match' });
      return;
    }
    await resetPassword({ token, ...values });
    toast.success('Password updated. Please log in.');
    navigate('/login', { replace: true });
  });

  const footer = <Link to="/forgot-password" className="font-medium text-brand-600 hover:underline">Request a new link</Link>;

  if (!token) {
    return (
      <AuthCard title="Invalid reset link" footer={footer}>
        <p className="text-center text-sm text-slate-600">This link is missing its token. Please request a new one.</p>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Set a new password" subtitle="Choose a password you haven't used here before" footer={footer}>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <PasswordInput
          label="New password"
          autoComplete="new-password"
          hint="At least 8 characters, with a letter and a number"
          required
          {...bind('password')}
        />
        <PasswordInput label="Confirm new password" autoComplete="new-password" required {...bind('confirmPassword')} />
        <Button type="submit" loading={submitting} className="w-full">Update password</Button>
      </form>
    </AuthCard>
  );
}
