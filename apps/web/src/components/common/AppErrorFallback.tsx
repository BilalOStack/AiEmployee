import { AlertTriangle, RotateCcw } from 'lucide-react';
import type { FallbackProps } from 'react-error-boundary';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

/** Root error boundary fallback — last line of defense when rendering throws. */
export function AppErrorFallback({ error, resetErrorBoundary }: FallbackProps) {
  const message =
    error instanceof Error ? error.message : 'An unexpected error occurred while rendering the app.';

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-destructive/10">
            <AlertTriangle className="h-5 w-5 text-destructive" aria-hidden="true" />
          </div>
          <CardTitle>Something went wrong</CardTitle>
          <CardDescription>
            The application hit an unexpected error. You can try again, or reload the page to start
            fresh.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="break-words rounded-md bg-muted px-3 py-2 font-mono text-xs text-muted-foreground">
            {message}
          </p>
        </CardContent>
        <CardFooter className="gap-2">
          <Button onClick={resetErrorBoundary}>
            <RotateCcw aria-hidden="true" />
            Try again
          </Button>
          <Button variant="outline" onClick={() => window.location.reload()}>
            Reload
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
