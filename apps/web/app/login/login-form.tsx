'use client';

import { LoaderCircle } from 'lucide-react';
import { useActionState } from 'react';
import { button, field } from '@/lib/ui';
import { loginAction } from './actions';

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, {});

  return (
    <form action={action} className="grid gap-4">
      <h1 className="text-xl leading-7 font-medium tracking-[-0.02em]">Welcome back</h1>
      <div className="grid gap-1">
        <label htmlFor="password" className="text-xs text-muted">
          Password
        </label>
        <input
          id="password"
          type="password"
          name="password"
          autoComplete="current-password"
          autoFocus
          required
          aria-invalid={!!state.error}
          aria-describedby={state.error ? 'password-error' : undefined}
          className={`${field} aria-invalid:border-bad`}
        />
        {state.error && (
          <p id="password-error" role="alert" className="pt-1 text-xs text-bad">
            {state.error}
          </p>
        )}
      </div>
      <button disabled={pending} className={button('brand', 'xl')}>
        {pending && <LoaderCircle aria-hidden className="size-4 animate-spin" />}
        Sign in
      </button>
    </form>
  );
}
