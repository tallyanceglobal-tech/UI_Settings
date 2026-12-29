import { useEffect, useState } from 'react'
import { LovSelect } from '../plugins/lov/index.js'
import {
  buildDependentLovApi,
  dependencyState,
  missingParentPrompt,
} from '../utils/fieldDependency.js'
import {
  isBooleanField,
  isDisabledField,
  isReadOnlyField,
  isEmailField,
  isPasswordField,
  isPhoneField,
  parseFieldSize,
  toBoolean,
} from '../utils/fieldTypes.js'

function inputTypeFor(field) {
  if (isPasswordField(field)) return 'password'
  if (isEmailField(field)) return 'email'
  if (isPhoneField(field)) return 'tel'
  const type = String(field?.fieldType || '').toUpperCase()
  switch (type) {
    case 'NUMERIC_TEXT_BOX':
      return 'number'
    case 'DATE':
      return 'date'
    default:
      return 'text'
  }
}

function isNumberField(field) {
  const type = String(field?.fieldType || '').toUpperCase()
  const dataType = String(field?.dataType || '').toUpperCase()
  return type === 'NUMBER' || type === 'NUMERIC_TEXT_BOX' || dataType === 'NUMBER' || dataType === 'NUMERIC'
}

function isLovDropdown(field) {
  if (!field?.lovApi) return false
  const type = String(field.lovType || '').toLowerCase()
  // dropdown + search both use the reusable LOV plugin
  return !type || type === 'dropdown' || type === 'search' || type === 'lov' || type === 'select'
}

function LoginFieldIcon({ field }) {
  const isPassword = isPasswordField(field)

  return (
    <span className="field-icon" aria-hidden="true">
      {isPassword ? (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="12" cy="8" r="3.2" />
          <path d="M5.5 19.2c1.4-3 3.7-4.5 6.5-4.5s5.1 1.5 6.5 4.5" />
        </svg>
      )}
    </span>
  )
}

function PasswordToggle({ visible, onToggle, inputId }) {
  return (
    <button
      type="button"
      className="password-toggle"
      onMouseDown={(event) => event.preventDefault()}
      onClick={(event) => {
        event.preventDefault()
        event.stopPropagation()
        onToggle()
      }}
      aria-label={visible ? 'Hide password' : 'Show password'}
      aria-pressed={visible}
      aria-controls={inputId}
    >
      {visible ? (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M3 3l18 18" />
          <path d="M10.6 10.6A2.5 2.5 0 0 0 12 14.5a2.5 2.5 0 0 0 2.4-1.8" />
          <path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c5.2 0 9.2 3.6 10.5 7-.4 1.1-1.1 2.2-2 3.2" />
          <path d="M6.1 6.1C4.2 7.4 2.8 9.2 1.5 12c1.3 3.4 5.3 7 10.5 7 1.5 0 2.9-.3 4.2-.8" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M1.5 12C2.8 8.6 6.8 5 12 5s9.2 3.6 10.5 7c-1.3 3.4-5.3 7-10.5 7S2.8 15.4 1.5 12Z" />
          <circle cx="12" cy="12" r="2.6" />
        </svg>
      )}
    </button>
  )
}

export default function DynamicField({
  field,
  value,
  onChange,
  variant = 'default',
  editing = false,
  readOnly = false,
  formValues = {},
  formFields = [],
}) {
  const passwordField = isPasswordField(field)
  const [passwordVisible, setPasswordVisible] = useState(false)

  useEffect(() => {
    if (value == null || value === '') setPasswordVisible(false)
  }, [value])

  if (field.visible === 'N' || isDisabledField(field)) return null

  const required =
    (field.required === 'Y' || field.isMandatory === 'Y') && !(passwordField && editing)
  const id = `field-${field.configDetailsId || field.javaName}`
  const label = field.prompt || 'Field'
  const type = (field.fieldType || '').toUpperCase()
  const isLogin = variant === 'login'
  const inputType = passwordField
    ? passwordVisible
      ? 'text'
      : 'password'
    : inputTypeFor(field)
  const booleanField = isBooleanField(field)
  const maxLength = parseFieldSize(field.fieldSize).max || undefined
  const dependency = dependencyState(field, formValues)
  const lovApi = buildDependentLovApi(field.lovApi, field, formValues)
  const waitingForParent = dependency.dependent && !dependency.ready
  const locked = readOnly || isReadOnlyField(field)
  const lovPlaceholder = waitingForParent
    ? missingParentPrompt(field, formFields, formValues)
    : String(field.lovType || '').toLowerCase() === 'search'
      ? `Search ${label}`
      : `Select ${label}`

  const control = isLovDropdown(field) ? (
    <LovSelect
      id={id}
      name={field.javaName || id}
      value={value ?? ''}
      onChange={(next, option) => onChange(field.javaName, next, option)}
      lovApi={lovApi}
      lovKey={field.lovKey || 'lookupCode'}
      lovValue={field.lovValue || 'meaning'}
      mode={String(field.lovType || 'dropdown').toLowerCase()}
      placeholder={lovPlaceholder}
      required={required}
      disabled={waitingForParent || locked}
      autoSelectSingle={dependency.dependent}
    />
  ) : booleanField ? (
    <input
      id={id}
      name={field.javaName || id}
      type="checkbox"
      className="field-checkbox"
      checked={toBoolean(value)}
      disabled={locked}
      onChange={(e) => onChange(field.javaName, e.target.checked)}
    />
  ) : type === 'TEXT_AREA' ? (
    <textarea
      id={id}
      name={field.javaName || id}
      value={value ?? ''}
      onChange={(e) => onChange(field.javaName, e.target.value)}
      required={required}
      className="field-control"
      placeholder={label}
      maxLength={maxLength}
      rows={3}
      readOnly={locked}
      disabled={locked}
    />
  ) : (
    <input
      id={id}
      name={field.javaName || id}
      value={value ?? ''}
      onChange={(e) => onChange(field.javaName, e.target.value)}
      required={required}
      className={`field-control${locked ? ' is-computed' : ''}`}
      readOnly={locked}
      disabled={locked}
      tabIndex={locked ? -1 : undefined}
      title={readOnly ? 'Calculated automatically' : locked ? 'Set automatically' : undefined}
      placeholder={passwordField && editing ? 'Leave blank to keep current password' : label}
      type={inputType}
      maxLength={maxLength}
      inputMode={isPhoneField(field) ? 'numeric' : isNumberField(field) ? 'decimal' : undefined}
      autoComplete={
        passwordField
          ? isLogin
            ? 'current-password'
            : 'new-password'
          : isLogin
            ? 'username'
            : undefined
      }
    />
  )

  const wrappedControl =
    isLogin && !isLovDropdown(field) && type !== 'TEXT_AREA' && !booleanField ? (
      <span className="field-control-wrap">
        <LoginFieldIcon field={field} />
        {control}
        {passwordField ? (
          <PasswordToggle
            visible={passwordVisible}
            onToggle={() => setPasswordVisible((current) => !current)}
            inputId={id}
          />
        ) : null}
      </span>
    ) : passwordField ? (
      <span className="field-control-wrap">
        {control}
        <PasswordToggle
          visible={passwordVisible}
          onToggle={() => setPasswordVisible((current) => !current)}
          inputId={id}
        />
      </span>
    ) : (
      control
    )

  const FieldTag = passwordField ? 'div' : 'label'

  return (
    <FieldTag
      className={`field field-${(field.fieldPosition || 'LFT').toLowerCase()}${
        booleanField ? ' field-boolean' : ''
      }${passwordField ? ' field-password' : ''}`}
      htmlFor={passwordField ? undefined : id}
    >
      <label className="field-label" htmlFor={id}>
        {label}
        {required && !booleanField ? <em aria-hidden="true">*</em> : null}
      </label>
      {wrappedControl}
    </FieldTag>
  )
}
