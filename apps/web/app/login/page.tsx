import type { Metadata } from 'next';
import { SteelPlate } from '@/components/steel-plate';
import { ThemeToggle } from '@/components/theme-toggle';
import { Weight } from '@/components/weight';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Sign in' };

export default function LoginPage() {
  return (
    <main className="app relative grid flex-1 place-items-center overflow-y-auto bg-chrome px-4">
      <SteelPlate />
      <ThemeToggle className="absolute top-4 right-4 bg-surface" />
      <div className="relative mt-32 w-full max-w-[352px] rounded-2xl border border-line-strong bg-surface p-8 shadow-[0_28px_56px_-12px_rgb(0_0_0/0.4)]">
        <Weight className="!absolute right-6 bottom-[calc(100%-13px)] h-46 w-54" />
        <LoginForm />
      </div>
    </main>
  );
}
