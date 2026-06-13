import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Mail, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/stores/auth-store';
import { logout, resendVerification } from '../api';

export default function VerifyEmailPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleResend = async () => {
    setResending(true);
    try {
      await resendVerification();
      setResent(true);
    } finally {
      setResending(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex flex-col items-center gap-6 py-4 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
        <Mail className="h-7 w-7 text-primary" />
      </div>

      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Verify your email</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          We sent a verification link to{' '}
          <span className="font-medium text-foreground">{user?.email}</span>.
          <br />
          Click the link in your email to activate your account.
        </p>
      </div>

      <div className="flex w-full flex-col gap-3">
        {resent ? (
          <p className="text-sm font-medium text-success">Verification email resent!</p>
        ) : (
          <Button variant="outline" className="w-full" onClick={handleResend} disabled={resending}>
            {resending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
            Resend verification email
          </Button>
        )}

        <Button variant="ghost" className="w-full" onClick={handleLogout} disabled={loggingOut}>
          {loggingOut && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Sign in with a different account
        </Button>
      </div>

      <p className="text-xs text-muted-foreground">
        Already verified?{' '}
        <button type="button" onClick={() => navigate('/', { replace: true })} className="font-medium text-primary hover:underline">
          Continue to app
        </button>
      </p>
    </div>
  );
}
