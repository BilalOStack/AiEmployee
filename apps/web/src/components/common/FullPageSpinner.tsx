import { Loader2, Sparkles } from 'lucide-react';

/** Full-viewport loading state used during auth bootstrapping and lazy-route loads. */
export function FullPageSpinner() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-background">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-violet-500 text-primary-foreground shadow-lg">
        <Sparkles className="h-6 w-6" aria-hidden="true" />
      </div>
      <div className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Loading WorkSphere…
      </div>
    </div>
  );
}
