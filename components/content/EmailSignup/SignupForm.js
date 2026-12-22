import styles from './EmailSignup.module.scss';
import { useId, useState } from 'react';

const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

// Mailchimp gives its reason as HTML, sometimes with a field number in front ("0 - ") and a link to its
// own pages at the end. This keeps only the sentence. A lost connection arrives as an Error instead.
const reasonFrom = (message) => {
  if (typeof message !== 'string') return '';
  const { body } = new DOMParser().parseFromString(message, 'text/html');
  body.querySelectorAll('a').forEach(link => link.remove());
  return body.textContent.replace(/^\d+ - /, '').trim();
};

const SignupForm = ({ ctaText, status, message, onValidated }) => {
  const [email, setEmail] = useState('');
  const [showEmailError, setShowEmailError] = useState(false);
  const emailErrorId = useId();
  const emailInputId = useId();

  const onChangeEmail = (event) => {
    setEmail(event.target.value);
    setShowEmailError(false);
  };

  const onBlurEmail = (event) => {
    setShowEmailError(!isValidEmail(event.target.value));
  };

  const onSubmitHandler = (event) => {
    event.preventDefault();

    if (!isValidEmail(email)) {
      setShowEmailError(true);
      return;
    }

    onValidated(Object.fromEntries(new FormData(event.currentTarget)));
  };

  return (
    <form className={styles.emailSignup} onSubmit={onSubmitHandler} noValidate aria-busy={status === 'sending'}>
      <h2>Sign up for updates</h2>
      <div className={styles.emailFieldGroup}>
        <label htmlFor={emailInputId}>
          Email Address <span className={styles.asterisk}>*</span>
        </label>
        <div className={styles.inputRow}>
          <input
            id={emailInputId}
            type="email"
            name="EMAIL"
            className={styles.email}
            value={email}
            onChange={onChangeEmail}
            onBlur={onBlurEmail}
            aria-describedby={showEmailError ? emailErrorId : undefined}
            aria-invalid={showEmailError}
            required
          />
          <button
            type="submit"
            name="subscribe"
            className={styles.button}
            disabled={status === 'sending'}>
            {status === 'sending' ? 'Submitting…' : ctaText}
          </button>
        </div>
      </div>
      {showEmailError && <div id={emailErrorId} className={styles.errorBlock} role="alert">
        Enter a valid email address and try again.
      </div>}
      {status === 'error' && <div className={styles.errorBlock} role="alert" aria-live="assertive">
        {reasonFrom(message) || 'An error occurred in submission, please try again later.'}
      </div>}
      {/* Visitors never see this field. Mailchimp refuses a signup that fills it in, since only a bot would. */}
      <div className={styles.notName} aria-hidden="true">
        <input type="text" name="b_a2c1595175259c6cf93c9b708_70002bf500" tabIndex="-1" autoComplete="off" defaultValue="" />
      </div>
    </form>
  );
};

export default SignupForm;
