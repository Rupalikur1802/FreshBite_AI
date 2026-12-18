import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import AuthCard from '../components/AuthCard.jsx';
import FormInput from '../components/FormInput.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import Button from '../components/Button.jsx';
import { forgotPassword } from '../api/auth.js';
import { useForm } from '../hooks/useForm.js';
import { useSecurityQuestion } from '../hooks/useSecurityQuestion.js';

// Reset with email + security answer + new password (no emails are sent).
export default function ForgotPassword() {
  const navigate = useNavigate();
  const question = useSecurityQuestion();
  const { bind, submitting, handleSubmit, setErrors } = useForm({
    email: '',
    securityAnswer: '',
    password: '',
    confirmPassword: '',
  });

  const onSubmit = handleSubmit(async (v) => {
    if (v.password !== v.confirmPassword) {
      setErrors({ confirmPassword: 'Passwords do not match' });
      return;
    }
    await forgotPassword(v);
    toast.success('Password updated. Please log in.');
    navigate('/login', { replace: true });
  });

  return (
    <AuthCard
      title="Reset your password"
      subtitle="Answer your security question to choose a new password"
      footer={<Link to="/login" className="font-medium text-brand-600 hover:underline">Back to login</Link>}
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <FormInput label="Email" type="email" autoComplete="email" required {...bind('email')} />
        <FormInput label={question} autoComplete="off" maxLength={60} required hint="Capital letters don't matter." {...bind('securityAnswer')} />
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
