import { Outlet } from 'react-router-dom';
import { CalendarDays, Sparkles, TrendingUp, Users } from 'lucide-react';

const FEATURES = [
  {
    icon: Users,
    title: 'One home for your workforce',
    description: 'Employees, departments, and contracts — organized and searchable.',
  },
  {
    icon: CalendarDays,
    title: 'Attendance & leave on autopilot',
    description: 'Check-ins, balances, and approvals without the spreadsheet chaos.',
  },
  {
    icon: TrendingUp,
    title: 'AI-powered HR insights',
    description: 'Ask questions in plain language and get answers from live data.',
  },
];

/** Split-screen auth shell: gradient brand panel on lg+, centered form column always. */
export function AuthLayout() {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-primary via-violet-700 to-indigo-950 lg:flex lg:flex-col lg:justify-between lg:p-12">
        {/* Subtle grid pattern */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(rgb(255 255 255) 1px, transparent 1px), linear-gradient(90deg, rgb(255 255 255) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
        {/* Soft glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 right-0 h-96 w-96 rounded-full bg-primary-foreground/10 blur-3xl"
        />

        <div className="relative flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-foreground/15 text-primary-foreground shadow-lg backdrop-blur">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
          <span className="text-xl font-semibold tracking-tight text-primary-foreground">
            WorkSphere AI
          </span>
        </div>

        <div className="relative max-w-md space-y-10">
          <div className="space-y-3">
            <h2 className="text-3xl font-semibold leading-tight tracking-tight text-primary-foreground">
              The HR platform that runs itself.
            </h2>
            <p className="text-base text-primary-foreground/75">
              Everything your people team needs — attendance, leave, contracts, and an AI assistant
              that actually knows your org.
            </p>
          </div>

          <ul className="space-y-5">
            {FEATURES.map((feature) => (
              <li key={feature.title} className="flex items-start gap-4">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-foreground/15 text-primary-foreground backdrop-blur">
                  <feature.icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-medium text-primary-foreground">{feature.title}</p>
                  <p className="mt-0.5 text-sm text-primary-foreground/70">{feature.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-primary-foreground/60">
          © {new Date().getFullYear()} WorkSphere AI. All rights reserved.
        </p>
      </aside>

      {/* Form column */}
      <main className="flex items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center justify-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-violet-500 text-primary-foreground shadow-sm">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="text-lg font-semibold tracking-tight text-foreground">
              WorkSphere AI
            </span>
          </div>
          <Outlet />
        </div>
      </main>
    </div>
  );
}
