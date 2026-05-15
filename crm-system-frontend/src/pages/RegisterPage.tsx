import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useAuth } from '../hooks/useAuth';
import { useNavigate, Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Icon } from '@iconify/react';

interface FormData {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export function RegisterPage() {
  const { register: registerUser, loading, error } = useAuth();
  const navigate = useNavigate();
  const [showPw, setShowPw] = useState(false);
  const { register, handleSubmit, watch, formState: { errors } } = useForm<FormData>();
  const password = watch('password');

  const onSubmit = async (data: FormData) => {
    const result = await registerUser({ name: data.name, email: data.email, password: data.password });
    if (result.type === 'auth/register/fulfilled') {
      toast.success('계정이 생성되었습니다');
      navigate('/dashboard');
    } else {
      toast.error(error ?? '회원가입에 실패했습니다');
    }
  };

  return (
    <div className="auth-split">

      {/* ── Left: brand panel ── */}
      <div className="auth-left">
        <span className="auth-shape auth-shape--1" />
        <span className="auth-shape auth-shape--2" />
        <span className="auth-shape auth-shape--3" />
        <span className="auth-shape auth-shape--4" />
        <span className="auth-shape auth-shape--5" />

        <div className="auth-left-content">
          <div className="auth-logo-mark">
            <Icon icon="mdi:briefcase-outline" width={28} />
          </div>
          <h1 className="auth-brand-name">대륙 프로젝트 매니저</h1>
          <p className="auth-brand-tagline">
            지금 바로 시작하세요.<br />무료로 계정을 만들고<br />팀과 함께 업무를 관리하세요.
          </p>

          <div className="auth-left-quote">
            <Icon icon="mdi:format-quote-open" width={24} style={{ opacity: 0.4 }} />
            <p>효율적인 업무 관리가<br />성공적인 프로젝트를 만듭니다.</p>
          </div>
        </div>
      </div>

      {/* ── Right: form panel ── */}
      <div className="auth-right">
        <div className="auth-form-box">
          <div className="auth-form-header">
            <div className="auth-form-logo">
              <Icon icon="mdi:briefcase-outline" width={20} style={{ color: '#2563eb' }} />
            </div>
            <span className="auth-form-logo-label">대륙 PM</span>
          </div>

          <h2 className="auth-form-title">회원가입</h2>
          <p className="auth-form-subtitle">팀과 함께할 계정을 만드세요</p>

          <form onSubmit={handleSubmit(onSubmit)} className="auth-form-fields">
            <div className="auth-field">
              <label className="auth-label">이름</label>
              <div className="auth-input-wrap">
                <Icon icon="mdi:account-outline" width={16} className="auth-input-icon" />
                <input
                  className={`auth-input ${errors.name ? 'auth-input--error' : ''}`}
                  placeholder="홍길동"
                  {...register('name', { required: '이름을 입력하세요', minLength: { value: 2, message: '최소 2자 이상' } })}
                />
              </div>
              {errors.name && <span className="auth-field-error">{errors.name.message}</span>}
            </div>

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

            <div className="auth-field">
              <label className="auth-label">비밀번호</label>
              <div className="auth-input-wrap">
                <Icon icon="mdi:lock-outline" width={16} className="auth-input-icon" />
                <input
                  type={showPw ? 'text' : 'password'}
                  className={`auth-input ${errors.password ? 'auth-input--error' : ''}`}
                  placeholder="최소 8자 이상"
                  {...register('password', { required: '비밀번호를 입력하세요', minLength: { value: 8, message: '최소 8자 이상' } })}
                />
                <button type="button" className="auth-pw-toggle" onClick={() => setShowPw(v => !v)} tabIndex={-1}>
                  <Icon icon={showPw ? 'mdi:eye-off-outline' : 'mdi:eye-outline'} width={16} />
                </button>
              </div>
              {errors.password && <span className="auth-field-error">{errors.password.message}</span>}
            </div>

            <div className="auth-field">
              <label className="auth-label">비밀번호 확인</label>
              <div className="auth-input-wrap">
                <Icon icon="mdi:lock-check-outline" width={16} className="auth-input-icon" />
                <input
                  type={showPw ? 'text' : 'password'}
                  className={`auth-input ${errors.confirmPassword ? 'auth-input--error' : ''}`}
                  placeholder="비밀번호 재입력"
                  {...register('confirmPassword', {
                    required: '비밀번호를 다시 입력하세요',
                    validate: v => v === password || '비밀번호가 일치하지 않습니다',
                  })}
                />
              </div>
              {errors.confirmPassword && <span className="auth-field-error">{errors.confirmPassword.message}</span>}
            </div>

            {error && (
              <div className="auth-server-error">
                <Icon icon="mdi:alert-circle-outline" width={15} />
                {error}
              </div>
            )}

            <button type="submit" disabled={loading} className="auth-submit-btn">
              {loading ? (
                <><Icon icon="mdi:loading" width={18} className="auth-spinner" /> 가입 중...</>
              ) : (
                <>계정 만들기 <Icon icon="mdi:arrow-right" width={16} /></>
              )}
            </button>

            <p className="auth-switch-link">
              이미 계정이 있으신가요?{' '}
              <Link to="/login">로그인</Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
