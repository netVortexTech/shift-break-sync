import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LogIn, Home, Mail, Lock, ClipboardList, CalendarCheck, FileSpreadsheet, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { MadeBy } from '@/components/MadeBy';

const FEATURES = [
  { icon: ClipboardList, text: 'Approve lunch requests in one click' },
  { icon: CalendarCheck, text: 'See every shift’s schedule at a glance' },
  { icon: FileSpreadsheet, text: 'Auto-sync approved breaks to Google Sheets' },
];

export default function LoginPage() {
  const { signIn, signUp } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});

  useEffect(() => {
    document.title = `${isSignUp ? 'Create account' : 'Supervisor login'} · Lunch Break Scheduler`;
  }, [isSignUp]);

  const validate = () => {
    const next: { email?: string; password?: string } = {};
    if (!email.trim()) next.email = 'Enter your email address.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'Enter a valid email, like name@company.com.';
    if (!password) next.password = 'Enter your password.';
    else if (password.length < 6) next.password = 'Password must be at least 6 characters.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !validate()) return;
    setSubmitting(true);

    try {
      if (isSignUp) {
        const { error } = await signUp(email.trim(), password);
        if (error) {
          toast.error(error);
        } else {
          toast.success('Account created! Check your email to verify, then sign in.');
          setIsSignUp(false);
        }
      } else {
        const { error } = await signIn(email.trim(), password);
        if (error) {
          toast.error(error);
        } else {
          toast.success('Signed in');
          navigate('/admin');
        }
      }
    } catch {
      toast.error("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-background lg:grid lg:grid-cols-2">
      {/* Brand panel (desktop) */}
      <div className="hidden lg:flex relative overflow-hidden bg-header text-header-foreground p-12 flex-col justify-between border-r-4 border-primary">
        <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-primary/10 blur-3xl" aria-hidden="true" />
        <div className="absolute -bottom-32 -left-20 w-96 h-96 rounded-full bg-primary/10 blur-3xl" aria-hidden="true" />

        <div className="relative flex items-center gap-3">
          <img src="/betpawa-logo.svg" alt="betPawa" className="w-12 h-12" />
          <span className="font-heading font-bold text-lg">Lunch Break Scheduler</span>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="relative max-w-md"
        >
          <h2 className="font-heading text-4xl font-bold leading-tight">
            Run every shift’s lunch breaks <span className="text-primary">without the chaos.</span>
          </h2>
          <ul className="mt-8 space-y-4">
            {FEATURES.map(({ icon: Icon, text }, i) => (
              <motion.li
                key={text}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2 + i * 0.08 }}
                className="flex items-center gap-3 text-header-foreground/85"
              >
                <span className="w-9 h-9 rounded-lg bg-primary/15 text-primary flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </span>
                {text}
              </motion.li>
            ))}
          </ul>
        </motion.div>

        <div className="relative space-y-2">
          <p className="text-xs text-header-foreground/50">For betPawa supervisors only</p>
          <MadeBy tone="dark" />
        </div>
      </div>

      <MadeBy className="lg:hidden absolute bottom-3 left-4" />

      {/* Form */}
      <div className="flex items-center justify-center px-4 py-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-sm"
        >
          <div className="text-center mb-8">
            <img src="/betpawa-logo.svg" alt="betPawa" className="w-24 h-24 mx-auto mb-4 lg:hidden" />
            <h1 className="font-heading text-2xl font-bold text-foreground">
              {isSignUp ? 'Create Supervisor Account' : 'Supervisor Login'}
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              {isSignUp ? 'An existing admin must approve your access' : 'Sign in to manage lunch schedules'}
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="bg-card rounded-2xl border p-6 shadow-lg shadow-foreground/5 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="admin@company.com"
                  value={email}
                  onChange={e => { setEmail(e.target.value); if (errors.email) setErrors(p => ({ ...p, email: undefined })); }}
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? 'email-error' : undefined}
                  className={`pl-9 ${errors.email ? 'border-destructive focus-visible:ring-destructive' : ''}`}
                  required
                />
              </div>
              {errors.email && (
                <p id="email-error" className="text-xs text-destructive flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {errors.email}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={e => { setPassword(e.target.value); if (errors.password) setErrors(p => ({ ...p, password: undefined })); }}
                  aria-invalid={!!errors.password}
                  aria-describedby={errors.password ? 'password-error' : undefined}
                  className={`pl-9 pr-10 ${errors.password ? 'border-destructive focus-visible:ring-destructive' : ''}`}
                  required
                  minLength={6}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password ? (
                <p id="password-error" className="text-xs text-destructive flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {errors.password}
                </p>
              ) : isSignUp ? (
                <p className="text-xs text-muted-foreground">At least 6 characters.</p>
              ) : null}
            </div>
            <Button type="submit" className="w-full gap-2 shadow-md hover:-translate-y-0.5" loading={submitting}>
              {!submitting && <LogIn className="w-4 h-4" />}
              {submitting ? (isSignUp ? 'Creating account…' : 'Signing in…') : isSignUp ? 'Create Account' : 'Sign In'}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              {isSignUp ? 'Already have an account?' : "Don't have an account?"}{' '}
              <button
                type="button"
                className="text-primary-ink hover:underline font-medium"
                onClick={() => { setIsSignUp(!isSignUp); setErrors({}); }}
              >
                {isSignUp ? 'Sign in' : 'Sign up'}
              </button>
            </p>
          </form>

          <div className="text-center mt-4">
            <Button variant="ghost" size="sm" asChild className="gap-2 text-muted-foreground hover:text-foreground">
              <Link to="/">
                <Home className="w-4 h-4" />
                Back to Employee Page
              </Link>
            </Button>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
