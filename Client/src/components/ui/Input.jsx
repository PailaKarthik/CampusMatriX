import React from 'react'

/**
 * Input Component
 * Reusable text input with dark theme styling
 *
 * Props:
 *   - label: Input label text
 *   - placeholder: Placeholder text
 *   - value: Input value
 *   - onChange: Change handler
 *   - error: Error message to display
 *   - type: Input type (text, email, password, etc.)
 *   - disabled: Disable input
 *   - icon: Optional icon element to show inside input
 *   - className: Additional classes to merge
 */
export default function Input({
  label,
  placeholder = '',
  value,
  onChange,
  error = null,
  type = 'text',
  disabled = false,
  icon = null,
  required = false,
  className = '',
  ...props
}) {
  return (
    <div className="w-full">
      {label && (
        <label className="block text-sm font-medium text-primary mb-2">
          {label}
          {required && <span className="text-red-500 ml-1">*</span>}
        </label>
      )}

      <div className="relative">
        {/* Icon (optional) */}
        {icon && (
          <div className="absolute left-3 top-1/2 transform -translate-y-1/2 text-text-dim">
            {icon}
          </div>
        )}

        {/* Input Field */}
        <input
          type={type}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          disabled={disabled}
          className={`
            w-full px-4 py-2.5 rounded-lg
            bg-surface border border-divider
            text-primary placeholder-text-dim
            focus:outline-none focus:border-blue-primary focus:ring-2 focus:ring-blue-primary/20
            transition-smooth
            disabled:opacity-50 disabled:cursor-not-allowed
            ${icon ? 'pl-10' : ''}
            ${error ? 'border-red-500 focus:border-red-500' : ''}
            ${className}
          `}
          {...props}
        />
      </div>

      {/* Error Message */}
      {error && (
        <p className="text-red-500 text-sm mt-1 font-medium">{error}</p>
      )}
    </div>
  )
}
