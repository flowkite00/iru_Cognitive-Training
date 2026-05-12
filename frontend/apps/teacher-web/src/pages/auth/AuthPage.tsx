import { useEffect, useId, useState } from 'react';
import type { FormEvent } from 'react';

import { AuthError, authApi } from '@/features/auth';
import type { AuthMode, AuthSession } from '@/features/auth';

import './AuthPage.css';

type AuthPageProps = {
  defaultMode?: AuthMode;
  onAuthenticated: (session: AuthSession) => void;
  onModeChange?: (mode: AuthMode) => void;
};

type FormValues = {
  loginId: string;
  password: string;
  passwordConfirm: string;
};

type FieldErrors = Partial<Record<keyof FormValues, string>>;
type EmailCheckStatus = 'available' | 'checking' | 'duplicated' | 'error' | 'idle';

const defaultValues: FormValues = {
  loginId: '',
  password: '',
  passwordConfirm: '',
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const passwordPattern = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

function validateForm(values: FormValues, mode: AuthMode) {
  const errors: FieldErrors = {};
  const email = values.loginId.trim();

  if (!email) {
    errors.loginId = '이메일을 입력해주세요.';
  } else if (!emailPattern.test(email)) {
    errors.loginId = '올바른 이메일 형식으로 입력해주세요.';
  }

  if (!values.password) {
    errors.password = '비밀번호를 입력해주세요.';
  } else if (!passwordPattern.test(values.password)) {
    errors.password = '비밀번호는 8자 이상이며 영문, 숫자, 특수문자를 포함해야 합니다.';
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

export function AuthPage({
  defaultMode = 'login',
  onAuthenticated,
  onModeChange,
}: AuthPageProps) {
  const [mode, setMode] = useState<AuthMode>(defaultMode);
  const [values, setValues] = useState<FormValues>(defaultValues);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formMessage, setFormMessage] = useState('');
  const [messageTone, setMessageTone] = useState<'error' | 'success'>('success');
  const [emailCheckStatus, setEmailCheckStatus] = useState<EmailCheckStatus>('idle');
  const [checkedEmail, setCheckedEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const formId = useId();
  const isSignup = mode === 'signup';
  const title = isSignup ? '회원가입' : '로그인';
  const submitLabel = isSubmitting ? '처리 중' : title;

  useEffect(() => {
    setMode(defaultMode);
    setFieldErrors({});
    setFormMessage('');
    setMessageTone('success');
    setEmailCheckStatus('idle');
    setCheckedEmail('');
  }, [defaultMode]);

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

    if (field === 'loginId') {
      setEmailCheckStatus('idle');
      setCheckedEmail('');
    }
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
    setEmailCheckStatus('idle');
    setCheckedEmail('');
    onModeChange?.(nextMode);
  };

  const handleCheckEmail = async () => {
    const email = values.loginId.trim();

    setFormMessage('');

    if (!email) {
      setFieldErrors((current) => ({
        ...current,
        loginId: '이메일을 입력해주세요.',
      }));
      setEmailCheckStatus('idle');
      return;
    }

    if (!emailPattern.test(email)) {
      setFieldErrors((current) => ({
        ...current,
        loginId: '올바른 이메일 형식으로 입력해주세요.',
      }));
      setEmailCheckStatus('idle');
      return;
    }

    setFieldErrors((current) => ({
      ...current,
      loginId: undefined,
    }));
    setEmailCheckStatus('checking');

    try {
      const available = await authApi.checkEmail(email);
      setCheckedEmail(email);
      setEmailCheckStatus(available ? 'available' : 'duplicated');
    } catch (error) {
      setCheckedEmail('');
      setEmailCheckStatus('error');
      setFormMessage(getAuthErrorMessage(error));
      setMessageTone('error');
    }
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

    if (isSignup && (emailCheckStatus !== 'available' || checkedEmail !== values.loginId.trim())) {
      setFormMessage('이메일 중복확인을 완료해주세요.');
      setMessageTone('error');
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
        setEmailCheckStatus('idle');
        setCheckedEmail('');
        onModeChange?.('login');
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
              <label htmlFor={`${formId}-login-id`}>이메일</label>
              <div className="auth-field__control">
                <input
                  autoComplete="email"
                  className={fieldErrors.loginId ? 'is-invalid' : undefined}
                  disabled={isSubmitting || emailCheckStatus === 'checking'}
                  id={`${formId}-login-id`}
                  onChange={(event) => updateField('loginId', event.target.value)}
                  type="email"
                  value={values.loginId}
                />
                {isSignup ? (
                  <button
                    className="auth-check-button"
                    disabled={isSubmitting || emailCheckStatus === 'checking'}
                    onClick={handleCheckEmail}
                    type="button"
                  >
                    {emailCheckStatus === 'checking' ? '확인 중' : '중복확인'}
                  </button>
                ) : null}
              </div>
              {isSignup && emailCheckStatus === 'available' ? (
                <p className="auth-field__success">사용 가능한 이메일입니다.</p>
              ) : null}
              {isSignup && emailCheckStatus === 'duplicated' ? (
                <p className="auth-field__error">이미 가입된 이메일입니다.</p>
              ) : null}
              {isSignup && emailCheckStatus === 'error' ? (
                <p className="auth-field__error">이메일 중복확인에 실패했습니다.</p>
              ) : null}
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
            {isSignup ? '이미 계정이 있으시면' : '아직 계정이 없으시면'}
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
