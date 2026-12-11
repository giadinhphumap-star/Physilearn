import React, { useState } from 'react';
import { Camera, KeyRound, Settings, User, Volume2 } from 'lucide-react';
import { TextbookSeries, UserProfile, UserSettings } from '../types';
import { apiFetch } from '../utils/api';
import { soundEngine } from '../utils/soundEngine';

interface SettingsViewProps {
  user: UserProfile;
  settings: UserSettings;
  onUserUpdated: (user: UserProfile) => void;
  onSettingsUpdated: (settings: UserSettings) => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  settings,
  onUserUpdated,
  onSettingsUpdated,
  onToast,
}) => {
  const [fullName, setFullName] = useState(user.fullName);
  const [grade, setGrade] = useState<10 | 11 | 12>(user.grade);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({ fullName, grade }),
      });
      onUserUpdated(res.user);
      soundEngine.play('success');
      onToast('Đã cập nhật thông tin cá nhân.', 'success');
    } catch (err: any) {
      onToast(err.message, 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append('avatar', file);
      const res = await apiFetch<{ user: UserProfile }>('/api/profile/avatar', { method: 'POST', body: fd });
      onUserUpdated(res.user);
      soundEngine.play('success');
      onToast('Đã cập nhật ảnh đại diện!', 'success');
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/profile/password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      soundEngine.play('success');
      onToast('Đổi mật khẩu thành công!', 'success');
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  const updateSettings = async (patch: Partial<UserSettings>) => {
    const optimistic = { ...settings, ...patch };
    onSettingsUpdated(optimistic);
    try {
      const res = await apiFetch<{ settings: UserSettings }>('/api/settings', {
        method: 'PUT',
        body: JSON.stringify(patch),
      });
      onSettingsUpdated(res.settings);
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Profile Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center gap-4">
          <div className="relative">
            <img
              src={user.avatarUrl || '/src/assets/images/physilearn_emblem_1796227473560.jpg'}
              alt={user.fullName}
              className="w-16 h-16 rounded-2xl object-cover border border-slate-200 dark:border-slate-700"
            />
            <label
              title="Đổi ảnh đại diện"
              className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-xl bg-[#0878D1] text-white flex items-center justify-center cursor-pointer shadow"
            >
              <Camera className="w-3.5 h-3.5" />
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleAvatarUpload} className="hidden" />
            </label>
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#123B64] dark:text-white flex items-center gap-2">
              <User className="w-4 h-4 text-[#0878D1]" />
              Hồ sơ học tập & Cài đặt hệ thống
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {user.email} · Vai trò: {user.role === 'admin' ? 'Quản trị viên' : user.role === 'editor' ? 'Giáo viên' : 'Học sinh'} · Cấp {user.level} ({user.xp} XP)
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Họ và tên</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Lớp hiện tại</label>
            <select
              value={grade}
              onChange={(e) => setGrade(Number(e.target.value) as 10 | 11 | 12)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            >
              <option value={10}>Lớp 10</option>
              <option value={11}>Lớp 11</option>
              <option value={12}>Lớp 12</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="py-2.5 px-4 rounded-xl bg-[#0878D1] hover:bg-[#123B64] text-white text-sm font-semibold cursor-pointer"
          >
            {savingProfile ? 'Đang lưu...' : 'Lưu hồ sơ'}
          </button>
        </form>
      </div>

      {/* App Preferences */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
        <h3 className="text-base font-bold text-[#123B64] dark:text-white flex items-center gap-2">
          <Settings className="w-4 h-4 text-[#0878D1]" />
          Giao diện, Ngôn ngữ & Âm thanh học tập
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Chủ đề hiển thị</label>
            <select
              value={settings.theme}
              onChange={(e) => updateSettings({ theme: e.target.value as 'light' | 'dark' })}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            >
              <option value="light">Chế độ sáng (Light)</option>
              <option value="dark">Chế độ tối (Dark)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Ngôn ngữ</label>
            <select
              value={settings.language}
              onChange={(e) => updateSettings({ language: e.target.value as 'vi' | 'en' })}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            >
              <option value="vi">Tiếng Việt</option>
              <option value="en">English</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Bộ sách giáo khoa</label>
            <select
              value={settings.textbook}
              onChange={(e) => updateSettings({ textbook: e.target.value as TextbookSeries })}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            >
              <option value="kntt">Kết nối tri thức với cuộc sống</option>
              <option value="ctst">Chân trời sáng tạo</option>
              <option value="cd">Cánh Diều</option>
            </select>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <label className="flex items-center justify-between text-sm cursor-pointer">
            <span>Hiển thị Intro 2D khi mở ứng dụng</span>
            <input
              type="checkbox"
              checked={settings.introEnabled}
              onChange={(e) => updateSettings({ introEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#0878D1]"
            />
          </label>
          <label className="flex items-center justify-between text-sm cursor-pointer">
            <span>Hiệu ứng âm thanh tương tác (Click, XP, Đúng/Sai, Thí nghiệm)</span>
            <input
              type="checkbox"
              checked={settings.soundEnabled}
              onChange={(e) => updateSettings({ soundEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#0878D1]"
            />
          </label>
          <label className="flex items-center justify-between text-sm cursor-pointer">
            <span>Nhạc nền tập trung nhẹ nhàng (Web Audio Ambient)</span>
            <input
              type="checkbox"
              checked={settings.bgmEnabled}
              onChange={(e) => updateSettings({ bgmEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#0878D1]"
            />
          </label>
          <div className="flex items-center gap-3">
            <Volume2 className="w-4 h-4 text-slate-500" />
            <span className="text-sm w-36">Âm lượng ({Math.round(settings.soundVolume * 100)}%)</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.soundVolume}
              onChange={(e) => updateSettings({ soundVolume: Number(e.target.value) })}
              className="flex-1 accent-[#0878D1]"
            />
          </div>
        </div>
      </div>

      {/* Password Change */}
      <form
        onSubmit={handleChangePassword}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3"
      >
        <h3 className="text-base font-bold text-[#123B64] dark:text-white flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-[#0878D1]" />
          Đổi mật khẩu tài khoản
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Mật khẩu hiện tại"
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
          />
          <input
            type="password"
            required
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Mật khẩu mới (>= 6 ký tự, chữ & số)"
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
          />
          <button
            type="submit"
            className="py-2.5 px-4 rounded-xl bg-[#123B64] hover:bg-[#0878D1] text-white text-sm font-semibold cursor-pointer"
          >
            Cập nhật mật khẩu
          </button>
        </div>
      </form>
    </div>
  );
};
