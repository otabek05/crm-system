import { useForm } from 'react-hook-form';
import { useAuth } from '../../hooks/useAuth';
import { useNavigate, Link } from 'react-router-dom';
import { toast } from 'react-toastify';

interface FormData {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export function RegisterForm() {
  const { register: registerUser, loading, error } = useAuth();
  const navigate = useNavigate();
  const { register, handleSubmit, watch, formState: { errors } } = useForm<FormData>();
  const password = watch('password');

  const onSubmit = async (data: FormData) => {
    const result = await registerUser({ name: data.name, email: data.email, password: data.password });
    if (result.type === 'auth/register/fulfilled') {
      toast.success('Account created!');
      navigate('/dashboard');
    } else {
      toast.error(error ?? 'Registration failed');
    }
  };

  return (
    <div className="auth-card">
      <h1 className="auth-title">회원가입</h1>
      <form onSubmit={handleSubmit(onSubmit)} className="auth-form">
        <div className="field">
          <label>이름</label>
          <input
            {...register('name', { required: '이름을 입력하세요', minLength: { value: 2, message: '최소 2자 이상' } })}
            className="input"
            placeholder="홍길동"
          />
          {errors.name && <span className="field-error">{errors.name.message}</span>}
        </div>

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
            {...register('password', { required: '비밀번호를 입력하세요', minLength: { value: 8, message: '최소 8자 이상' } })}
            className="input"
            placeholder="••••••••"
          />
          {errors.password && <span className="field-error">{errors.password.message}</span>}
        </div>

        <div className="field">
          <label>비밀번호 확인</label>
          <input
            type="password"
            {...register('confirmPassword', {
              required: '비밀번호를 다시 입력하세요',
              validate: (v) => v === password || '비밀번호가 일치하지 않습니다',
            })}
            className="input"
            placeholder="••••••••"
          />
          {errors.confirmPassword && <span className="field-error">{errors.confirmPassword.message}</span>}
        </div>

        {error && <p className="form-error">{error}</p>}

        <button type="submit" disabled={loading} className="btn btn-primary w-full">
          {loading ? '가입 중...' : '회원가입'}
        </button>

        <p className="auth-link">
          이미 계정이 있으신가요? <Link to="/login">로그인</Link>
        </p>
      </form>
    </div>
  );
}
