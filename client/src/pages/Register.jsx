import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import AuthCard from '../components/AuthCard.jsx';
import FormInput from '../components/FormInput.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import Button from '../components/Button.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useForm } from '../hooks/useForm.js';
import { useSecurityQuestion } from '../hooks/useSecurityQuestion.js';

export default function Register() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const question = useSecurityQuestion();
  const { bind, submitting, handleSubmit, setErrors } = useForm({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    securityAnswer: '',
  });

  const onSubmit = handleSubmit(async (values) => {
    if (values.password !== values.confirmPassword) {
      setErrors({ confirmPassword: 'Passwords do not match' });
      return;
    }
    const user = await signup(values);
    toast.success(`Welcome, ${user.name}!`);
    navigate('/dashboard', { replace: true });
  });

  return (
    <AuthCard
      title="Create your account"
      subtitle="Start tracking your groceries and reduce food waste"
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-brand-600 hover:underline">Log in</Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <FormInput label="Name" autoComplete="name" required {...bind('name')} />
        <FormInput label="Email" type="email" autoComplete="email" required {...bind('email')} />
        <PasswordInput
          label="Password"
          autoComplete="new-password"
          hint="At least 8 characters, with a letter and a number"
          required
          {...bind('password')}
        />
        <PasswordInput label="Confirm password" autoComplete="new-password" required {...bind('confirmPassword')} />
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <FormInput
            label={`Security question: ${question}`}
            autoComplete="off"
            maxLength={60}
            hint="You'll need this to reset your password if you forget it. Capital letters don't matter."
            required
            {...bind('securityAnswer')}
          />
        </div>
        <Button type="submit" loading={submitting} className="w-full">Create account</Button>
      </form>
    </AuthCard>
  );
}
