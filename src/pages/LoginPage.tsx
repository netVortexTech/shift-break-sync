import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LogIn, Home, Mail, Lock, ClipboardList, CalendarCheck, FileSpreadsheet } from 'lucide-react';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    if (isSignUp) {
      const { error } = await signUp(email, password);
      if (error) {
        toast.error(error);
      } else {
        toast.success('Account created! Check your email to verify, then sign in.');
        setIsSignUp(false);
      }
    } else {
      const { error } = await signIn(email, password);
      if (error) {
        toast.error(error);
      } else {
        navigate('/admin');
      }
    }
    setSubmitting(false);
  };

  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-2">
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

        <p className="relative text-xs text-header-foreground/50">For betPawa supervisors only</p>
      </div>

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

          <form onSubmit={handleSubmit} className="bg-card rounded-2xl border p-6 shadow-lg shadow-foreground/5 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder="admin@company.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="pl-9"
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="pl-9"
                  required
                  minLength={6}
                />
              </div>
            </div>
            <Button type="submit" className="w-full gap-2 shadow-md transition-transform hover:-translate-y-0.5" disabled={submitting}>
              <LogIn className="w-4 h-4" />
              {submitting ? 'Please wait...' : isSignUp ? 'Create Account' : 'Sign In'}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              {isSignUp ? 'Already have an account?' : "Don't have an account?"}{' '}
              <button
                type="button"
                className="text-primary-ink hover:underline font-medium"
                onClick={() => setIsSignUp(!isSignUp)}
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
