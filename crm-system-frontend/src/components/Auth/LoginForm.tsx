import { useForm } from 'react-hook-form';
import { useAuth } from '../../hooks/useAuth';
import { useNavigate, Link } from 'react-router-dom';
import { toast } from 'react-toastify';

interface FormData {
  email: string;
  password: string;
}

export function LoginForm() {
  const { login, loading, error } = useAuth();
  const navigate = useNavigate();
  const { register, handleSubmit, formState: { errors } } = useForm<FormData>();

  const onSubmit = async (data: FormData) => {
    const result = await login(data);
    if (result.type === 'auth/login/fulfilled') {
      navigate('/dashboard');
    } else {
      toast.error(error ?? 'Login failed');
    }
  };

  return (
    <div className="auth-card">
      <h1 className="auth-title">로그인</h1>
      <form onSubmit={handleSubmit(onSubmit)} className="auth-form">
        <div className="field">
          <label>이메일</label>
          <input
            type="email"
            {...register('email', { required: '이메일을 입력하세요' })}
            className="input"
            placeholder="you@company.com"
          />
          {errors.email && <span className="field-error">{errors.email.message}</span>}
        </div>

        <div className="field">
          <label>비밀번호</label>
          <input
            type="password"
            {...register('password', { required: '비밀번호를 입력하세요' })}
            className="input"
            placeholder="••••••••"
          />
          {errors.password && <span className="field-error">{errors.password.message}</span>}
        </div>

        {error && <p className="form-error">{error}</p>}

        <button type="submit" disabled={loading} className="btn btn-primary w-full">
          {loading ? '로그인 중...' : '로그인'}
        </button>

        <p className="auth-link">
          계정이 없으신가요? <Link to="/register">회원가입</Link>
        </p>
      </form>
    </div>
  );
}
