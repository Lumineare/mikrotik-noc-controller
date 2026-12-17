import React, { useState } from 'react';
import {
  Activity,
  Lock,
  User,
  Eye,
  EyeOff,
  ShieldCheck,
  Server,
  ArrowRight,
  AlertCircle,
  KeyRound,
  Wifi,
} from 'lucide-react';
import { api } from '../api/client';
import { AuthUser } from '../types';

interface LoginPageProps {
  onLoginSuccess: (user: AuthUser, token: string) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess }) => {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setError('Username dan kata sandi wajib diisi.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await api.login(username.trim(), password.trim());
      localStorage.setItem('rsam_noc_token', res.token);
      localStorage.setItem('rsam_noc_user', JSON.stringify(res.user));
      onLoginSuccess(res.user, res.token);
    } catch (err: any) {
      setError(err.message || 'Login gagal. Periksa username dan password.');
    } finally {
      setLoading(false);
    }
  };

  const handleFillDefaults = () => {
    setUsername('admin');
    setPassword('');
    setError(null);
  };

  return (
    <div className="min-h-screen bg-[#f2f4f8] text-[#11141c] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-[420px] space-y-4">
        {/* Top Tonal Hero Header Card (Material You Light style) */}
        <div className="my-hero p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-white/75 flex items-center justify-center shrink-0">
                <Activity className="w-5 h-5 text-[#11141c]" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold tracking-tight text-[#11141c] leading-tight">
                  RSAM Controller
                </h1>
                <p className="text-xs font-medium text-[#3b4459] mt-0.5">
                  MikroTik Fleet &amp; RRM · RS Anwar Medika
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-white/75 text-[#11141c] text-[11px] font-bold font-mono shrink-0">
              v7 API
            </span>
          </div>

          <div className="flex items-center justify-between text-xs font-semibold text-[#2e3748] pt-1">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#0e9f77]" />
              Live Socket 8728
            </span>
            <span className="font-mono">77 AP Armada</span>
          </div>
        </div>

        {/* Main White Rounded-3xl Login Card */}
        <div className="my-card p-6 sm:p-7 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-[#11141c] tracking-tight">
                Masuk Sesi NOC
              </h2>
              <p className="text-xs text-[#646d7e] mt-0.5">
                Autentikasi administrator jaringan rumah sakit
              </p>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-[#e6f7f1] text-[#0e9f77] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-[#fdecef] border border-[#f5c2cd] text-[#b91c41] text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#333c4d] flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#5a657a]" aria-hidden="true" />
                Username NOC
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                placeholder="Contoh: admin"
                className="w-full bg-[#f4f6fa] border border-[#dfe4ef] focus:border-[#4a5568] focus:bg-white rounded-2xl px-4 py-3 text-sm text-[#11141c] placeholder-[#8b95a7] focus:outline-none font-mono transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[#333c4d] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[#5a657a]" aria-hidden="true" />
                  Kata Sandi
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-[11px] text-[#4a5568] hover:text-[#11141c] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                >
                  {showPassword ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" /> Sembunyikan
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5" /> Lihat Sandi
                    </>
                  )}
                </button>
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="Masukkan kata sandi..."
                className="w-full bg-[#f4f6fa] border border-[#dfe4ef] focus:border-[#4a5568] focus:bg-white rounded-2xl px-4 py-3 text-sm text-[#11141c] placeholder-[#8b95a7] focus:outline-none font-mono transition-colors"
              />
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <button
                type="button"
                onClick={handleFillDefaults}
                className="text-xs text-[#646d7e] hover:text-[#11141c] flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5 text-[#5a657a]" aria-hidden="true" />
                Isi Username Default
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="my-pill-dark w-full py-3.5 px-5 text-sm flex items-center justify-center gap-2 group disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Memverifikasi Sesi...</span>
                </>
              ) : (
                <>
                  <span>Masuk ke Dashboard</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </>
              )}
            </button>
          </form>
        </div>

        {/* Quiet Trust Strip */}
        <div className="flex items-center justify-center flex-wrap gap-x-5 gap-y-2 pt-1 text-[11px] text-[#646d7e] font-medium">
          <span className="inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-[#3b4459]" aria-hidden="true" />
            Lokal LAN
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Server className="w-3.5 h-3.5 text-[#3b4459]" aria-hidden="true" />
            Socket 8728
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Wifi className="w-3.5 h-3.5 text-[#3b4459]" aria-hidden="true" />
            RS Anwar Medika
          </span>
        </div>
      </div>
    </div>
  );
};
