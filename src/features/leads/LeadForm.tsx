import { useId, useRef, useState, type FormEvent } from 'react';
import { form as formContent, sectionIds } from '../../content/site';
import { Icon } from '../../shared/ui/Icon';
import {
  leadsRepository,
  isStorageAvailable,
  StorageUnavailableError,
} from './leadsRepository';
import { validateLead, toLeadDraft, type LeadErrors, type LeadValues } from './validateLead';
import { notifyLeadsChanged } from './leadsStore';

const EMPTY_VALUES: LeadValues = {
  name: '',
  email: '',
  project: '',
  stage: '',
  link: '',
  description: '',
};

interface LeadFormProps {
  onSuccess?: () => void;
}

export function LeadForm({ onSuccess }: LeadFormProps) {
  const [values, setValues] = useState<LeadValues>(EMPTY_VALUES);
  const [errors, setErrors] = useState<LeadErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const [success, setSuccess] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const idBase = useId();
  const formRef = useRef<HTMLFormElement>(null);

  function updateField<K extends keyof LeadValues>(field: K, value: LeadValues[K]) {
    const nextValues = { ...values, [field]: value };
    setValues(nextValues);
    if (submitted) {
      setErrors(validateLead(nextValues));
    }
  }

  function fieldId(field: keyof LeadValues) {
    return `${idBase}-${field}`;
  }

  function errorId(field: keyof LeadValues) {
    return `${idBase}-${field}-error`;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    setSuccess(false);

    const nextErrors = validateLead(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      const firstField = Object.keys(nextErrors)[0] as keyof LeadValues;
      const element = formRef.current?.querySelector<HTMLElement>(`#${fieldId(firstField)}`);
      element?.focus();
      return;
    }

    try {
      leadsRepository.add(toLeadDraft(values));
      notifyLeadsChanged();
      setValues(EMPTY_VALUES);
      setErrors({});
      setSuccess(true);
      setStorageError(false);
      onSuccess?.();
    } catch (error) {
      if (error instanceof StorageUnavailableError) {
        setStorageError(true);
      } else {
        setStorageError(isStorageAvailable() === false);
      }
    }
  }

  return (
    <section className="section section--soft" id={sectionIds.form} aria-labelledby="form-title">
      <div className="container">
        <div className="section__head">
          <p className="section__eyebrow">{formContent.eyebrow}</p>
          <h2 className="section__title" id="form-title">
            {formContent.title}
          </h2>
          <p className="section__lead">{formContent.lead}</p>
        </div>

        {success && (
          <div className="form__success" role="status" aria-live="polite">
            <p className="form__success-title">{formContent.successTitle}</p>
            <p className="form__success-text">{formContent.successText}</p>
          </div>
        )}

        {storageError && (
          <p className="form__warning" role="alert">
            {formContent.storageWarning}
          </p>
        )}

        <form className="form" ref={formRef} onSubmit={handleSubmit} noValidate>
          <div className="form__grid">
            <div className="form__field">
              <label className="form__label" htmlFor={fieldId('name')}>
                {formContent.fields.name}
                <span className="form__required" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                id={fieldId('name')}
                name="name"
                className="form__input"
                type="text"
                autoComplete="name"
                value={values.name}
                onChange={(e) => updateField('name', e.target.value)}
                aria-required="true"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? errorId('name') : undefined}
              />
              {errors.name && (
                <p className="form__error" id={errorId('name')}>
                  {errors.name}
                </p>
              )}
            </div>

            <div className="form__field">
              <label className="form__label" htmlFor={fieldId('email')}>
                {formContent.fields.email}
                <span className="form__required" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                id={fieldId('email')}
                name="email"
                className="form__input"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={values.email}
                onChange={(e) => updateField('email', e.target.value)}
                aria-required="true"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? errorId('email') : undefined}
              />
              {errors.email && (
                <p className="form__error" id={errorId('email')}>
                  {errors.email}
                </p>
              )}
            </div>

            <div className="form__field">
              <label className="form__label" htmlFor={fieldId('project')}>
                {formContent.fields.project}
                <span className="form__required" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                id={fieldId('project')}
                name="project"
                className="form__input"
                type="text"
                value={values.project}
                onChange={(e) => updateField('project', e.target.value)}
                aria-required="true"
                aria-invalid={Boolean(errors.project)}
                aria-describedby={errors.project ? errorId('project') : undefined}
              />
              {errors.project && (
                <p className="form__error" id={errorId('project')}>
                  {errors.project}
                </p>
              )}
            </div>

            <div className="form__field">
              <label className="form__label" htmlFor={fieldId('stage')}>
                {formContent.fields.stage}
                <span className="form__required" aria-hidden="true">
                  *
                </span>
              </label>
              <select
                id={fieldId('stage')}
                name="stage"
                className="form__input form__input--select"
                value={values.stage}
                onChange={(e) => updateField('stage', e.target.value)}
                aria-required="true"
                aria-invalid={Boolean(errors.stage)}
                aria-describedby={errors.stage ? errorId('stage') : undefined}
              >
                <option value="">{formContent.stagePlaceholder}</option>
                {formContent.stageOptions.map((option) => (
                  <option value={option.value} key={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              {errors.stage && (
                <p className="form__error" id={errorId('stage')}>
                  {errors.stage}
                </p>
              )}
            </div>

            <div className="form__field form__field--wide">
              <label className="form__label" htmlFor={fieldId('link')}>
                {formContent.fields.link}
              </label>
              <input
                id={fieldId('link')}
                name="link"
                className="form__input"
                type="url"
                placeholder="https://"
                value={values.link}
                onChange={(e) => updateField('link', e.target.value)}
                aria-invalid={Boolean(errors.link)}
                aria-describedby={errors.link ? errorId('link') : `${idBase}-link-hint`}
              />
              {errors.link ? (
                <p className="form__error" id={errorId('link')}>
                  {errors.link}
                </p>
              ) : (
                <p className="form__hint" id={`${idBase}-link-hint`}>
                  {formContent.hints.link}
                </p>
              )}
            </div>

            <div className="form__field form__field--wide">
              <label className="form__label" htmlFor={fieldId('description')}>
                {formContent.fields.description}
                <span className="form__required" aria-hidden="true">
                  *
                </span>
              </label>
              <textarea
                id={fieldId('description')}
                name="description"
                className="form__input form__textarea"
                rows={5}
                value={values.description}
                onChange={(e) => updateField('description', e.target.value)}
                aria-required="true"
                aria-invalid={Boolean(errors.description)}
                aria-describedby={
                  errors.description ? errorId('description') : `${idBase}-description-hint`
                }
              />
              {errors.description ? (
                <p className="form__error" id={errorId('description')}>
                  {errors.description}
                </p>
              ) : (
                <p className="form__hint" id={`${idBase}-description-hint`}>
                  {formContent.hints.description}
                </p>
              )}
            </div>
          </div>

          <div className="form__footer">
            <button type="submit" className="btn btn--primary">
              {formContent.submitLabel}
              <Icon name="arrow-right" size={18} />
            </button>
            <p className="form__note">{formContent.demoNote}</p>
          </div>
        </form>
      </div>
    </section>
  );
}
