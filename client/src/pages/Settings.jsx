import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import FormInput, { inputClass } from '../components/FormInput.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import Button from '../components/Button.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useForm } from '../hooks/useForm.js';
import { updateMe, changePassword, setSecurityAnswer } from '../api/auth.js';
import { getErrorMessage } from '../api/client.js';
import { useSecurityQuestion } from '../hooks/useSecurityQuestion.js';

function SecurityQuestionForm() {
  const { user, setUser } = useAuth();
  const question = useSecurityQuestion();
  const empty = { securityAnswer: '', currentPassword: '' };
  const { bind, submitting, handleSubmit, setValues } = useForm(empty);

  const onSubmit = handleSubmit(async (v) => {
    const { user: updated } = await setSecurityAnswer(v);
    setUser(updated);
    setValues(empty);
    toast.success('Security answer saved');
  });

  return (
    <form id="security-question" onSubmit={onSubmit} className="space-y-4" noValidate>
      <p className={`text-sm ${user.hasSecurityAnswer ? 'text-green-700' : 'text-orange-700'}`}>
        {user.hasSecurityAnswer
          ? '✓ Set. You can use it to reset your password.'
          : 'Not set yet. Set it so you can reset your password if you forget it.'}
      </p>
      <FormInput label={question} autoComplete="off" maxLength={60} hint="Capital letters don't matter." {...bind('securityAnswer')} />
      <PasswordInput label="Current password" autoComplete="current-password" {...bind('currentPassword')} />
      <Button type="submit" loading={submitting}>{user.hasSecurityAnswer ? 'Change answer' : 'Save answer'}</Button>
    </form>
  );
}

function Card({ title, description, children }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      <div className="mt-4">{children}</div>
    </div>
  );
}

function ProfileForm() {
  const { user, setUser } = useAuth();
  const timezones = useMemo(() => {
    try {
      return Intl.supportedValuesOf('timeZone');
    } catch {
      return [user.timezone];
    }
  }, [user.timezone]);
  const { bind, values, errors, submitting, handleSubmit } = useForm({ name: user.name, timezone: user.timezone });

  const onSubmit = handleSubmit(async (v) => {
    const { user: updated } = await updateMe(v);
    setUser(updated);
    toast.success('Profile updated');
  });

  const tz = bind('timezone');
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormInput label="Name" {...bind('name')} />
      <FormInput label="Email" value={user.email} disabled hint="Email can't be changed" />
      <div>
        <label htmlFor="timezone" className="mb-1 block text-sm font-medium text-slate-700">Timezone</label>
        <select id="timezone" name={tz.name} value={values.timezone} onChange={tz.onChange} className={inputClass(errors.timezone)}>
          {timezones.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <p className="mt-1 text-xs text-slate-500">Used to decide when your groceries expire.</p>
      </div>
      <Button type="submit" loading={submitting}>Save changes</Button>
    </form>
  );
}

function ChangePasswordForm() {
  const empty = { currentPassword: '', newPassword: '', confirmPassword: '' };
  const { bind, submitting, handleSubmit, setValues, setErrors } = useForm(empty);

  const onSubmit = handleSubmit(async (v) => {
    if (v.newPassword !== v.confirmPassword) {
      setErrors({ confirmPassword: 'Passwords do not match' });
      return;
    }
    await changePassword(v);
    setValues(empty);
    toast.success('Password changed. Other devices were logged out.');
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <PasswordInput label="Current password" autoComplete="current-password" {...bind('currentPassword')} />
      <PasswordInput
        label="New password"
        autoComplete="new-password"
        hint="At least 8 characters, with a letter and a number"
        {...bind('newPassword')}
      />
      <PasswordInput label="Confirm new password" autoComplete="new-password" {...bind('confirmPassword')} />
      <Button type="submit" loading={submitting}>Change password</Button>
    </form>
  );
}

function SessionsCard() {
  const { logoutAll } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const onClick = async () => {
    if (!window.confirm('Log out from all devices, including this one?')) return;
    setBusy(true);
    try {
      await logoutAll();
      toast.success('Logged out from all devices');
      navigate('/login', { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Button variant="danger" loading={busy} onClick={onClick}>Log out from all devices</Button>
  );
}

export default function Settings() {
  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
      <Card title="Profile"><ProfileForm /></Card>
      <Card title="Change password" description="Other devices will be logged out."><ChangePasswordForm /></Card>
      <Card title="Security question" description="Used to reset your password if you forget it."><SecurityQuestionForm /></Card>
      <Card title="Sessions" description="Signed in somewhere you don't recognise? End every session."><SessionsCard /></Card>
    </section>
  );
}
