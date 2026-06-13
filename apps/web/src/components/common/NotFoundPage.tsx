import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** 404 catch-all route — rendered inside the dashboard shell. */
export default function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <p className="bg-gradient-to-br from-primary to-violet-500 bg-clip-text text-7xl font-extrabold tabular-nums tracking-tight text-transparent sm:text-8xl">
        404
      </p>
      <h1 className="mt-4 text-xl font-semibold tracking-tight text-foreground">
        This page wandered off
      </h1>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        The page you're looking for doesn't exist or may have been moved. Let's get you back to
        familiar ground.
      </p>
      <Button asChild className="mt-6">
        <Link to="/">
          <ArrowLeft aria-hidden="true" />
          Back to dashboard
        </Link>
      </Button>
    </div>
  );
}
