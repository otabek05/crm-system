import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useAuth } from '../hooks/useAuth';
import { useNavigate, Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Icon } from '@iconify/react';

interface FormData {
  email: string;
  password: string;
}

const FEATURES = [
  { icon: 'mdi:folder-multiple-outline',           label: '프로젝트 관리',   desc: '조직별 프로젝트를 한 곳에서' },
  { icon: 'mdi:checkbox-marked-circle-outline',    label: '업무 추적',       desc: '칸반 보드로 진행 상황 한눈에' },
  { icon: 'mdi:file-document-outline',             label: '문서 협업',       desc: '실시간 마크다운 문서 편집' },
  { icon: 'mdi:file-chart-outline',                label: '보고서 자동화',   desc: '주간·월간 보고서 템플릿 제공' },
];

export function LoginPage() {
  const { login, loading, error } = useAuth();
  const navigate = useNavigate();
  const [showPw, setShowPw] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<FormData>();

  const onSubmit = async (data: FormData) => {
    const result = await login(data);
    if (result.type === 'auth/login/fulfilled') {
      navigate('/dashboard');
    } else {
      toast.error(error ?? '로그인에 실패했습니다');
    }
  };

  return (
    <div className="auth-split">

      {/* ── Left: brand panel ── */}
      <div className="auth-left">
        {/* Floating decorative shapes */}
        <span className="auth-shape auth-shape--1" />
        <span className="auth-shape auth-shape--2" />
        <span className="auth-shape auth-shape--3" />
        <span className="auth-shape auth-shape--4" />
        <span className="auth-shape auth-shape--5" />

        <div className="auth-left-content">
          {/* Logo mark */}
          <div className="auth-logo-mark">
            <Icon icon="mdi:briefcase-outline" width={28} />
          </div>

          {/* Brand name */}
          <h1 className="auth-brand-name">대륙 프로젝트 매니저</h1>
          <p className="auth-brand-tagline">
            팀과 함께하는 스마트한 업무 관리 플랫폼
          </p>

          {/* Feature list */}
          <ul className="auth-features">
            {FEATURES.map((f, i) => (
              <li key={f.label} className="auth-feature-item" style={{ animationDelay: `${0.4 + i * 0.1}s` }}>
                <span className="auth-feature-icon">
                  <Icon icon={f.icon} width={18} />
                </span>
                <div>
                  <div className="auth-feature-label">{f.label}</div>
                  <div className="auth-feature-desc">{f.desc}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* ── Right: form panel ── */}
      <div className="auth-right">
        <div className="auth-form-box">
          {/* Header */}
          <div className="auth-form-header">
            <div className="auth-form-logo">
              <Icon icon="mdi:briefcase-outline" width={20} style={{ color: '#2563eb' }} />
            </div>
            <span className="auth-form-logo-label">대륙 PM</span>
          </div>

          <h2 className="auth-form-title">로그인</h2>
          <p className="auth-form-subtitle">계정에 로그인하여 시작하세요</p>

          <form onSubmit={handleSubmit(onSubmit)} className="auth-form-fields">
            {/* Email */}
            <div className="auth-field">
              <label className="auth-label">이메일</label>
              <div className="auth-input-wrap">
                <Icon icon="mdi:email-outline" width={16} className="auth-input-icon" />
                <input
                  type="email"
                  className={`auth-input ${errors.email ? 'auth-input--error' : ''}`}
                  placeholder="you@company.com"
                  {...register('email', { required: '이메일을 입력하세요' })}
                />
              </div>
              {errors.email && <span className="auth-field-error">{errors.email.message}</span>}
            </div>

            {/* Password */}
            <div className="auth-field">
              <label className="auth-label">비밀번호</label>
              <div className="auth-input-wrap">
                <Icon icon="mdi:lock-outline" width={16} className="auth-input-icon" />
                <input
                  type={showPw ? 'text' : 'password'}
                  className={`auth-input ${errors.password ? 'auth-input--error' : ''}`}
                  placeholder="••••••••"
                  {...register('password', { required: '비밀번호를 입력하세요' })}
                />
                <button
                  type="button"
                  className="auth-pw-toggle"
                  onClick={() => setShowPw(v => !v)}
                  tabIndex={-1}
                >
                  <Icon icon={showPw ? 'mdi:eye-off-outline' : 'mdi:eye-outline'} width={16} />
                </button>
              </div>
              {errors.password && <span className="auth-field-error">{errors.password.message}</span>}
            </div>

            {error && (
              <div className="auth-server-error">
                <Icon icon="mdi:alert-circle-outline" width={15} />
                {error}
              </div>
            )}

            <button type="submit" disabled={loading} className="auth-submit-btn">
              {loading ? (
                <><Icon icon="mdi:loading" width={18} className="auth-spinner" /> 로그인 중...</>
              ) : (
                <>로그인 <Icon icon="mdi:arrow-right" width={16} /></>
              )}
            </button>

            <p className="auth-switch-link">
              계정이 없으신가요?{' '}
              <Link to="/register">회원가입</Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
