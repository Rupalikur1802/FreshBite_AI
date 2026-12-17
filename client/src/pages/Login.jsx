import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import AuthCard from '../components/AuthCard.jsx';
import FormInput from '../components/FormInput.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import Button from '../components/Button.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useForm } from '../hooks/useForm.js';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/dashboard';
  const { bind, submitting, handleSubmit } = useForm({ email: '', password: '' });

  const onSubmit = handleSubmit(async (values) => {
    const user = await login(values);
    toast.success(`Welcome back, ${user.name}!`);
    navigate(from, { replace: true });
  });

  return (
    <AuthCard
      title="Log in"
      subtitle="Welcome back to FreshBite AI"
      footer={
        <>
          New here?{' '}
          <Link to="/register" className="font-medium text-brand-600 hover:underline">Create an account</Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <FormInput label="Email" type="email" autoComplete="email" required {...bind('email')} />
        <PasswordInput label="Password" autoComplete="current-password" required {...bind('password')} />
        <div className="text-right">
          <Link to="/forgot-password" className="text-sm text-brand-600 hover:underline">Forgot password?</Link>
        </div>
        <Button type="submit" loading={submitting} className="w-full">Log in</Button>
      </form>
    </AuthCard>
  );
}
