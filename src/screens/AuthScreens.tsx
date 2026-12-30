import React, { useEffect, useState } from 'react';
import { Lock, Mail } from 'lucide-react';
import { CrimsonButton, FieldNote, Panel, PrimaryButton, SecondaryButton } from '../components/ui';
import { useWorkflow } from '../core/store';

export const SplashScreen: React.FC<{ onFinished: () => void }> = ({ onFinished }) => {
  useEffect(() => {
    const t = window.setTimeout(onFinished, 550);
    return () => window.clearTimeout(t);
  }, [onFinished]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-white dark:bg-[#0B0C0E] px-6 text-center">
      <img
        src="/brand_logo_saputra_group.png"
        alt="Logo Saputra Group"
        className="w-48 h-36 object-contain mb-4"
      />
      <p className="text-sm text-[#4B5563] dark:text-[#9CA3AF] font-medium">
        Workforce &amp; Operations Management
      </p>
      <div className="mt-8 w-7 h-7 border-2 border-[#E5E7EB] border-t-[#C80405] rounded-full animate-spin" />
    </div>
  );
};

export const LoginScreen: React.FC<{
  onSuccess: () => void;
  onForgotPassword: () => void;
}> = ({ onSuccess, onForgotPassword }) => {
  const { login, loginWithGoogle, cloudSyncing } = useWorkflow();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setError(null);
    const res = await loginWithGoogle();
    if (res.ok) {
      onSuccess();
    } else {
      setError(res.error ?? 'Gagal masuk dengan Google.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await login(email, password);
    setLoading(false);
    if (res.ok) {
      onSuccess();
    } else {
      setError(res.error ?? 'Gagal masuk.');
    }
  };

  const fillDemoAccount = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('demo1234');
    setError(null);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F6F7F9] dark:bg-[#0B0C0E] px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-start gap-3">
          <div className="rounded-2xl bg-white px-5 py-3 border border-[#E5E7EB]">
            <img
              src="/brand_logo_saputra_group.png"
              alt="Logo Saputra Group"
              className="h-14 w-auto object-contain"
            />
          </div>
          <p className="text-sm text-[#4B5563] dark:text-[#9CA3AF]">
            Masuk untuk mengelola operasional secara offline–online.
          </p>
        </div>

        <Panel className="p-6 space-y-5">
          <div className="space-y-2.5">
            <SecondaryButton
              type="button"
              disabled={cloudSyncing || loading}
              onClick={handleGoogleLogin}
              className="w-full justify-center gap-2.5 border-[#D1D5DB] dark:border-[#32363E]"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              <span>{cloudSyncing ? 'Menghubungkan Cloud...' : 'Masuk dengan Google (Cloud Sync)'}</span>
            </SecondaryButton>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-[#E5E7EB] dark:border-[#262A31]" />
              <span className="mx-3 text-[11px] font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                atau mode lokal offline
              </span>
              <div className="flex-grow border-t border-[#E5E7EB] dark:border-[#262A31]" />
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#374151] dark:text-[#D1D5DB]">Email</span>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError(null);
                  }}
                  placeholder="nama@workflow.local"
                  className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#D1D5DB] dark:border-[#32363E] bg-white dark:bg-[#0B0C0E] text-sm text-[#111315] dark:text-[#F3F4F6]"
                />
              </div>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#374151] dark:text-[#D1D5DB]">
                Kata Sandi
              </span>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError(null);
                  }}
                  placeholder="Masukkan kata sandi"
                  className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#D1D5DB] dark:border-[#32363E] bg-white dark:bg-[#0B0C0E] text-sm text-[#111315] dark:text-[#F3F4F6]"
                />
              </div>
            </label>

            {error && <FieldNote tone="danger" text={error} />}

            <PrimaryButton type="submit" disabled={loading || cloudSyncing} className="w-full">
              {loading ? 'Memverifikasi...' : 'Masuk Lokal'}
            </PrimaryButton>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={onForgotPassword}
                className="text-xs font-semibold text-[#C80405] dark:text-[#FF4D4F] hover:underline cursor-pointer"
              >
                Lupa akses / pemulihan akun?
              </button>
            </div>
          </form>
        </Panel>

        <Panel className="p-4 space-y-2.5">
          <p className="text-xs font-semibold text-[#374151] dark:text-[#D1D5DB]">
            Akun uji lokal (kata sandi: <span className="font-mono">demo1234</span>)
          </p>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: 'Owner', email: 'owner@workflow.local' },
              { label: 'Admin', email: 'admin@workflow.local' },
              { label: 'Supervisor', email: 'supervisor@workflow.local' },
              { label: 'Karyawan', email: 'karyawan@workflow.local' },
            ].map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => fillDemoAccount(acc.email)}
                className="text-left px-3 py-2 rounded-lg border border-[#E5E7EB] dark:border-[#262A31] hover:bg-[#ECEEF2] dark:hover:bg-[#1F2227] transition-colors cursor-pointer"
              >
                <span className="block text-xs font-semibold">{acc.label}</span>
                <span className="block text-[11px] font-mono text-[#6B7280] dark:text-[#9CA3AF] truncate">
                  {acc.email}
                </span>
              </button>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
};

export const RecoveryScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F6F7F9] dark:bg-[#0B0C0E] px-4 py-10">
      <div className="w-full max-w-md space-y-4">
        <Panel className="p-6 space-y-4">
          <div>
            <h1 className="text-xl font-bold">Pemulihan Akun</h1>
            <p className="text-sm text-[#4B5563] dark:text-[#9CA3AF] mt-1">
              Pada mode offline-first lokal, reset kata sandi hanya dapat disetujui Owner atau Administrator.
            </p>
          </div>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#374151] dark:text-[#D1D5DB]">
              Email terdaftar
            </span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@workflow.local"
              className="w-full h-11 px-3.5 rounded-xl border border-[#D1D5DB] dark:border-[#32363E] bg-white dark:bg-[#0B0C0E] text-sm"
            />
          </label>
          {submitted && (
            <FieldNote
              tone="success"
              text="Permintaan pemulihan dicatat. Hubungi Administrator perusahaan Anda untuk reset akses."
            />
          )}
          <div className="space-y-2">
            <CrimsonButton
              type="button"
              disabled={!email.trim()}
              onClick={() => setSubmitted(true)}
              className="w-full"
            >
              Ajukan Pemulihan
            </CrimsonButton>
            <SecondaryButton type="button" onClick={onBack} className="w-full">
              Kembali ke Login
            </SecondaryButton>
          </div>
        </Panel>
      </div>
    </div>
  );
};
