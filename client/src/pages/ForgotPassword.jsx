import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
import AuthCard from '../components/AuthCard.jsx';
import FormInput from '../components/FormInput.jsx';
import Button from '../components/Button.jsx';
import { forgotPassword } from '../api/auth.js';
import { useForm } from '../hooks/useForm.js';

export default function ForgotPassword() {
  const [sent, setSent] = useState(false);
  const { bind, values, submitting, handleSubmit } = useForm({ email: '' });

  const onSubmit = handleSubmit(async (v) => {
    await forgotPassword(v);
    setSent(true);
  });

  const backToLogin = (
    <Link to="/login" className="font-medium text-brand-600 hover:underline">Back to login</Link>
  );

  if (sent) {
    return (
      <AuthCard title="Check your email" footer={backToLogin}>
        <div className="text-center text-sm text-slate-600">
          <MailCheck className="mx-auto mb-3 h-10 w-10 text-brand-600" />
          If <span className="font-medium">{values.email}</span> is registered, we've sent a link to reset your
          password. It is valid for 15 minutes.
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Forgot password?"
      subtitle="Enter your email and we'll send you a reset link"
      footer={backToLogin}
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <FormInput label="Email" type="email" autoComplete="email" required {...bind('email')} />
        <Button type="submit" loading={submitting} className="w-full">Send reset link</Button>
      </form>
    </AuthCard>
  );
}
