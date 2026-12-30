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
  const { login } = useWorkflow();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

        <Panel className="p-6">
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

            <PrimaryButton type="submit" disabled={loading} className="w-full">
              {loading ? 'Memverifikasi...' : 'Masuk'}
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
