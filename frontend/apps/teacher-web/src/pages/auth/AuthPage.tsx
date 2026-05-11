import { useId, useState } from 'react';
import type { FormEvent } from 'react';

import { AuthError, authApi } from '@/features/auth';
import type { AuthMode, AuthSession } from '@/features/auth';

import './AuthPage.css';

type AuthPageProps = {
  onAuthenticated: (session: AuthSession) => void;
};

type FormValues = {
  loginId: string;
  password: string;
  passwordConfirm: string;
};

type FieldErrors = Partial<Record<keyof FormValues, string>>;

const defaultValues: FormValues = {
  loginId: '',
  password: '',
  passwordConfirm: '',
};

function validateForm(values: FormValues, mode: AuthMode) {
  const errors: FieldErrors = {};
  const loginId = values.loginId.trim();

  if (!loginId) {
    errors.loginId = '아이디를 입력해주세요.';
  } else if (loginId.length < 4) {
    errors.loginId = '아이디는 4자 이상 입력해주세요.';
  }

  if (!values.password) {
    errors.password = '비밀번호를 입력해주세요.';
  } else if (values.password.length < 6) {
    errors.password = '비밀번호는 6자 이상 입력해주세요.';
  }

  if (mode === 'signup') {
    if (!values.passwordConfirm) {
      errors.passwordConfirm = '비밀번호 확인을 입력해주세요.';
    } else if (values.passwordConfirm !== values.password) {
      errors.passwordConfirm = '비밀번호가 서로 다릅니다.';
    }
  }

  return errors;
}

function hasErrors(errors: FieldErrors) {
  return Object.keys(errors).length > 0;
}

function getAuthErrorMessage(error: unknown) {
  if (error instanceof AuthError) {
    return error.message;
  }

  return '처리 중 문제가 발생했습니다. 잠시 후 다시 시도해주세요.';
}

export function AuthPage({ onAuthenticated }: AuthPageProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [values, setValues] = useState<FormValues>(defaultValues);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formMessage, setFormMessage] = useState('');
  const [messageTone, setMessageTone] = useState<'error' | 'success'>('success');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const formId = useId();
  const isSignup = mode === 'signup';
  const title = isSignup ? '회원가입' : '로그인';
  const submitLabel = isSubmitting ? '처리 중' : title;

  const skipLogin = () => {
    onAuthenticated({
      issuedAt: new Date().toISOString(),
      user: {
        id: 'guest-counselor',
        loginId: 'guest',
      },
    });
  };

  const updateField = (field: keyof FormValues, value: string) => {
    setValues((current) => ({
      ...current,
      [field]: value,
    }));
    setFieldErrors((current) => ({
      ...current,
      [field]: undefined,
    }));
    setFormMessage('');
  };

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setValues((current) => ({
      loginId: current.loginId,
      password: '',
      passwordConfirm: '',
    }));
    setFieldErrors({});
    setFormMessage('');
    setMessageTone('success');
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const errors = validateForm(values, mode);
    setFieldErrors(errors);
    setFormMessage('');
    setMessageTone('success');

    if (hasErrors(errors)) {
      return;
    }

    setIsSubmitting(true);

    try {
      if (isSignup) {
        await authApi.signup({
          loginId: values.loginId,
          password: values.password,
        });
        setMode('login');
        setValues({
          loginId: values.loginId,
          password: '',
          passwordConfirm: '',
        });
        setFormMessage('회원가입이 완료되었습니다. 로그인해주세요.');
        setMessageTone('success');
        return;
      }

      const session = await authApi.login({
        loginId: values.loginId,
        password: values.password,
      });
      onAuthenticated(session);
    } catch (error) {
      setFormMessage(getAuthErrorMessage(error));
      setMessageTone('error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-shell" aria-labelledby="auth-page-title">
        <div className="auth-summary">
          <p className="auth-kicker">E-roun</p>
          <h1 id="auth-page-title">아동관리시스템</h1>
          <p className="auth-summary__text">
            아이 내역 확인을 위해 상담사 계정으로 접속해주세요.
          </p>
          <div className="auth-progress" aria-label="진입 흐름">
            <span className="auth-progress__item is-active">계정</span>
            <span className="auth-progress__item">아이 선택</span>
            <span className="auth-progress__item">내역 확인</span>
          </div>
          <button className="auth-skip-button" onClick={skipLogin} type="button">
            로그인 건너뛰고 패널 보기
          </button>
        </div>

        <section className="auth-card" aria-labelledby={`${formId}-title`}>
          <div className="auth-card__header">
            <p className="auth-card__eyebrow">{isSignup ? '새 계정 생성' : '계정 확인'}</p>
            <h2 id={`${formId}-title`}>{title}</h2>
          </div>

          <form className="auth-form" noValidate onSubmit={handleSubmit}>
            <div className="auth-field">
              <label htmlFor={`${formId}-login-id`}>아이디</label>
              <input
                autoComplete="username"
                className={fieldErrors.loginId ? 'is-invalid' : undefined}
                disabled={isSubmitting}
                id={`${formId}-login-id`}
                onChange={(event) => updateField('loginId', event.target.value)}
                type="text"
                value={values.loginId}
              />
              {fieldErrors.loginId ? (
                <p className="auth-field__error">{fieldErrors.loginId}</p>
              ) : null}
            </div>

            <div className="auth-field">
              <label htmlFor={`${formId}-password`}>비밀번호</label>
              <input
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                className={fieldErrors.password ? 'is-invalid' : undefined}
                disabled={isSubmitting}
                id={`${formId}-password`}
                onChange={(event) => updateField('password', event.target.value)}
                type="password"
                value={values.password}
              />
              {fieldErrors.password ? (
                <p className="auth-field__error">{fieldErrors.password}</p>
              ) : null}
            </div>

            {isSignup ? (
              <div className="auth-field">
                <label htmlFor={`${formId}-password-confirm`}>비밀번호 확인</label>
                <input
                  autoComplete="new-password"
                  className={fieldErrors.passwordConfirm ? 'is-invalid' : undefined}
                  disabled={isSubmitting}
                  id={`${formId}-password-confirm`}
                  onChange={(event) => updateField('passwordConfirm', event.target.value)}
                  type="password"
                  value={values.passwordConfirm}
                />
                {fieldErrors.passwordConfirm ? (
                  <p className="auth-field__error">{fieldErrors.passwordConfirm}</p>
                ) : null}
              </div>
            ) : null}

            {formMessage ? (
              <p
                className={`auth-message auth-message--${messageTone}`}
                role="status"
              >
                {formMessage}
              </p>
            ) : null}

            <button
              className="auth-submit"
              disabled={isSubmitting}
              type="submit"
            >
              {submitLabel}
            </button>
          </form>

          <p className="auth-switch">
            {isSignup ? '아이디가 있으시면' : '아이디가 아직 없으시면'}
            <button
              disabled={isSubmitting}
              onClick={() => switchMode(isSignup ? 'login' : 'signup')}
              type="button"
            >
              {isSignup ? '로그인' : '회원가입'}
            </button>
          </p>
        </section>
      </section>
    </main>
  );
}
