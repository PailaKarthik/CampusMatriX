import React from 'react'

/**
 * Badge Component
 * Small label component for tags, status indicators, and counts
 *
 * Props:
 *   - children: Badge text or content
 *   - variant: Badge style (default, primary, success, danger, warning, info)
 *   - size: Badge size (sm, md, lg)
 *   - rounded: Make badge fully rounded (pill shape)
 *   - icon: Optional icon element to show on the left
 *   - dismissible: Show close button
 *   - onDismiss: Handler for dismiss button
 *   - className: Additional classes to merge
 */
export default function Badge({
  children,
  variant = 'default',
  size = 'md',
  rounded = false,
  icon = null,
  dismissible = false,
  onDismiss,
  className = '',
  ...props
}) {
  const sizeClasses = {
    sm: 'px-2 py-0.5 text-xs',
    md: 'px-2.5 py-1 text-sm',
    lg: 'px-3 py-1.5 text-base',
  }

  const variantClasses = {
    default: 'bg-subtle text-text-muted',
    primary: 'bg-blue-primary/20 text-blue-primary border border-blue-primary/40',
    success: 'bg-green-500/20 text-green-400 border border-green-500/40',
    danger: 'bg-red-500/20 text-red-400 border border-red-500/40',
    warning: 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/40',
    info: 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/40',
  }

  return (
    <div
      className={`
        ${sizeClasses[size]}
        ${variantClasses[variant]}
        ${rounded ? 'rounded-full' : 'rounded-md'}
        inline-flex items-center gap-1.5 font-medium whitespace-nowrap
        ${className}
      `}
      {...props}
    >
      {/* Icon */}
      {icon && (
        <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
          {icon}
        </div>
      )}

      {/* Content */}
      <span>{children}</span>

      {/* Dismiss Button */}
      {dismissible && (
        <button
          onClick={onDismiss}
          className="ml-1 w-4 h-4 flex items-center justify-center flex-shrink-0 rounded-full hover:opacity-70 transition-smooth focus:outline-none"
          type="button"
          aria-label="Remove badge"
        >
          <svg
            className="w-3 h-3"
            fill="currentColor"
            viewBox="0 0 20 20"
          >
            <path
              fillRule="evenodd"
              d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
              clipRule="evenodd"
            />
          </svg>
        </button>
      )}
    </div>
  )
}
