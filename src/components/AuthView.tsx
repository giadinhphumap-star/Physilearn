import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import { apiFetch, setAuthToken } from '../utils/api';
import { UserProfile, UserSettings } from '../types';
import { soundEngine } from '../utils/soundEngine';

interface AuthViewProps {
  onSuccess: (user: UserProfile, settings: UserSettings) => void;
}

export const AuthView: React.FC<AuthViewProps> = ({ onSuccess }) => {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [grade, setGrade] = useState<10 | 11 | 12>(11);
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [loading, setLoading] = useState(false);

  // Forgot / Reset state
  const [resetStep, setResetStep] = useState<'request' | 'verify'>('request');
  const [resetCode, setResetCode] = useState('');
  const [previewResetCode, setPreviewResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const passwordStrength = React.useMemo(() => {
    let s = 0;
    if (password.length >= 6) s++;
    if (/[A-Za-z]/.test(password) && /[0-9]/.test(password)) s++;
    if (password.length >= 10 || /[^A-Za-z0-9]/.test(password)) s++;
    return s;
  }, [password]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiFetch<{ user: UserProfile; settings: UserSettings; token: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setAuthToken(data.token);
      soundEngine.play('success');
      onSuccess(data.user, data.settings);
    } catch (err: any) {
      soundEngine.play('error');
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDemoStudentLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await apiFetch<{ user: UserProfile; settings: UserSettings; token: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: 'student@physilearn.edu.vn', password: 'PhysiLearn@2026' }),
      });
      setAuthToken(data.token);
      soundEngine.play('success');
      onSuccess(data.user, data.settings);
    } catch (err: any) {
      soundEngine.play('error');
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!fullName.trim() || fullName.trim().length < 2) {
      setError('Vui lòng nhập họ và tên đầy đủ.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Định dạng email không hợp lệ.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }
    setLoading(true);
    try {
      const data = await apiFetch<{ user: UserProfile; settings: UserSettings; token: string }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ fullName, email, password, confirmPassword, grade }),
      });
      setAuthToken(data.token);
      soundEngine.play('success');
      onSuccess(data.user, data.settings);
    } catch (err: any) {
      soundEngine.play('error');
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleForgotRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string; previewCode?: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setInfoMsg(res.message);
      if (res.previewCode) setPreviewResetCode(res.previewCode);
      setResetStep('verify');
      soundEngine.play('success');
    } catch (err: any) {
      soundEngine.play('error');
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email, code: resetCode, newPassword }),
      });
      setInfoMsg(res.message);
      setMode('login');
      setResetStep('request');
      soundEngine.play('success');
    } catch (err: any) {
      soundEngine.play('error');
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F8FC] dark:bg-[#0B1422] flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
        {/* Left scientific showcase panel */}
        <div className="relative bg-[#123B64] text-white p-8 md:p-10 flex flex-col justify-between overflow-hidden">
          <img
            src="/src/assets/images/hero_physics_lab_1796227475694.jpg"
            alt="Phòng thí nghiệm Vật lý PHYSILEARN"
            className="absolute inset-0 w-full h-full object-cover opacity-25"
            referrerPolicy="no-referrer"
          />
          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-11 h-11 rounded-xl bg-white p-1.5 shadow-sm flex items-center justify-center">
                <img
                  src="/src/assets/images/physilearn_emblem_1796227473560.jpg"
                  alt="PHYSILEARN"
                  className="w-full h-full object-contain"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div>
                <h1 className="font-display text-xl font-extrabold tracking-tight">PHYSILEARN</h1>
                <p className="text-xs text-cyan-300 font-medium">Physics Learning Hub</p>
              </div>
            </div>

            <h2 className="font-display text-2xl md:text-3xl font-bold leading-tight text-balance mb-4">
              Nền tảng học Vật lý THPT thông minh chuẩn GDPT 2018
            </h2>
            <p className="text-sm text-sky-100/90 leading-relaxed mb-6">
              Hệ thống hóa toàn bộ kiến thức lớp 10, 11, 12 với Sổ tay công thức KaTeX, 24 thí nghiệm 2D tương tác, AI Tutor 5 chế độ, AI nhận diện bài tập qua ảnh và Thư viện Video bài giảng.
            </p>
          </div>

          <div className="relative z-10 space-y-2.5 text-xs text-sky-100/90 border-t border-white/15 pt-5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#12B8D5] shrink-0" />
              <span>Theo dõi tiến độ thực tế, phân tích lỗi sai & ôn tập cá nhân hóa</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#FFC857] shrink-0" />
              <span>Hỗ trợ 3 bộ sách: Kết nối tri thức, Chân trời sáng tạo, Cánh Diều</span>
            </div>
          </div>
        </div>

        {/* Right Auth Form */}
        <div className="p-8 md:p-10 flex flex-col justify-center">
          <div className="flex items-center gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
                setInfoMsg('');
              }}
              className={`flex-1 py-2 text-sm font-semibold rounded-md transition-colors ${
                mode === 'login'
                  ? 'bg-white dark:bg-slate-900 text-[#0878D1] shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
                setInfoMsg('');
              }}
              className={`flex-1 py-2 text-sm font-semibold rounded-md transition-colors ${
                mode === 'register'
                  ? 'bg-white dark:bg-slate-900 text-[#0878D1] shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Đăng ký tài khoản
            </button>
          </div>

          {error && (
            <div role="alert" className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          )}
          {infoMsg && (
            <div className="mb-4 p-3 rounded-lg bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-900 text-sm text-[#123B64] dark:text-sky-200">
              {infoMsg}
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-sm font-medium text-[#172B45] dark:text-slate-200 mb-1.5">
                  Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="hocsinh@physilearn.edu.vn"
                    className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#0878D1]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="login-password" className="block text-sm font-medium text-[#172B45] dark:text-slate-200">
                    Mật khẩu
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setError('');
                      setInfoMsg('');
                    }}
                    className="text-xs font-medium text-[#0878D1] hover:underline"
                  >
                    Quên mật khẩu?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-password"
                    type={showPass ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Nhập mật khẩu"
                    className="w-full pl-9 pr-10 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#0878D1]"
                  />
                  <button
                    type="button"
                    aria-label={showPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-[#0878D1] hover:bg-[#123B64] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <span>{loading ? 'Đang đăng nhập...' : 'Đăng nhập'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="relative my-4">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200 dark:border-slate-800" />
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="bg-white dark:bg-slate-900 px-2 text-slate-500">hoặc trải nghiệm nhanh</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleDemoStudentLogin}
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium text-[#172B45] dark:text-slate-200 transition-colors"
              >
                Đăng nhập tài khoản Học sinh mẫu (student@physilearn.edu.vn)
              </button>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div>
                <label htmlFor="reg-name" className="block text-sm font-medium mb-1">
                  Họ và tên
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="reg-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nguyễn Văn A"
                    className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#0878D1]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="reg-email" className="block text-sm font-medium mb-1">
                    Email
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="tenban@email.com"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#0878D1]"
                  />
                </div>
                <div>
                  <label htmlFor="reg-grade" className="block text-sm font-medium mb-1">
                    Lớp học
                  </label>
                  <select
                    id="reg-grade"
                    value={grade}
                    onChange={(e) => setGrade(Number(e.target.value) as 10 | 11 | 12)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#0878D1]"
                  >
                    <option value={10}>Lớp 10</option>
                    <option value={11}>Lớp 11</option>
                    <option value={12}>Lớp 12</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="reg-pass" className="block text-sm font-medium mb-1">
                  Mật khẩu (tối thiểu 6 ký tự, gồm chữ & số)
                </label>
                <div className="relative">
                  <input
                    id="reg-pass"
                    type={showPass ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Tạo mật khẩu an toàn"
                    className="w-full pl-3 pr-10 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#0878D1]"
                  />
                  <button
                    type="button"
                    aria-label={showPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {password.length > 0 && (
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="flex-1 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden flex gap-0.5">
                      <div className={`h-full flex-1 ${passwordStrength >= 1 ? 'bg-red-500' : 'bg-transparent'}`} />
                      <div className={`h-full flex-1 ${passwordStrength >= 2 ? 'bg-amber-500' : 'bg-transparent'}`} />
                      <div className={`h-full flex-1 ${passwordStrength >= 3 ? 'bg-emerald-500' : 'bg-transparent'}`} />
                    </div>
                    <span className="text-xs text-slate-500">
                      {passwordStrength <= 1 ? 'Yếu' : passwordStrength === 2 ? 'Khá' : 'Mạnh'}
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="reg-confirm" className="block text-sm font-medium mb-1">
                  Xác nhận mật khẩu
                </label>
                <input
                  id="reg-confirm"
                  type={showPass ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#0878D1]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-[#0878D1] hover:bg-[#123B64] text-white font-semibold text-sm transition-colors disabled:opacity-60"
              >
                {loading ? 'Đang tạo tài khoản...' : 'Hoàn tất đăng ký'}
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <div className="space-y-4">
              {resetStep === 'request' ? (
                <form onSubmit={handleForgotRequest} className="space-y-4">
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    Nhập email đã đăng ký để tạo mã xác thực khôi phục mật khẩu.
                  </p>
                  <div>
                    <label htmlFor="forgot-email" className="block text-sm font-medium mb-1">
                      Email tài khoản
                    </label>
                    <input
                      id="forgot-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#0878D1] text-white font-semibold text-sm"
                  >
                    {loading ? 'Đang tạo mã...' : 'Gửi yêu cầu khôi phục'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleResetPassword} className="space-y-4">
                  {previewResetCode && (
                    <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
                      Hệ thống chưa cấu hình SMTP gửi mail ngoài; mã xác thực khôi phục của bạn là:{' '}
                      <strong className="font-mono text-sm">{previewResetCode}</strong>
                    </div>
                  )}
                  <div>
                    <label htmlFor="reset-code" className="block text-sm font-medium mb-1">
                      Mã khôi phục (6 chữ số)
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="reset-code"
                        type="text"
                        required
                        value={resetCode}
                        onChange={(e) => setResetCode(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="reset-newpass" className="block text-sm font-medium mb-1">
                      Mật khẩu mới
                    </label>
                    <input
                      id="reset-newpass"
                      type="password"
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#0878D1] text-white font-semibold text-sm"
                  >
                    {loading ? 'Đang cập nhật...' : 'Xác nhận đổi mật khẩu'}
                  </button>
                </form>
              )}
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setInfoMsg('');
                }}
                className="text-xs font-medium text-[#0878D1] hover:underline"
              >
                ← Quay lại đăng nhập
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
