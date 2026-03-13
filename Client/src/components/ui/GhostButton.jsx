import React from 'react'

/**
 * GhostButton Component
 * Secondary button with transparent background and text color
 * Used for secondary or tertiary actions
 *
 * Props:
 *   - children: Button text or content
 *   - onClick: Click handler
 *   - disabled: Disable button
 *   - loading: Show loading state
 *   - full: Make button full width
 *   - size: Button size (sm, md, lg)
 *   - color: Button color (blue, red, gray)
 *   - className: Additional classes to merge
 */
export default function GhostButton({
  children,
  onClick,
  disabled = false,
  loading = false,
  full = false,
  size = 'md',
  color = 'blue',
  className = '',
  type = 'button',
  ...props
}) {
  const sizeClasses = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2.5 text-base',
    lg: 'px-6 py-3 text-lg',
  }

  const colorClasses = {
    blue: 'text-blue-primary hover:bg-blue-dim',
    red: 'text-red-500 hover:bg-red-900/20',
    gray: 'text-text-muted hover:bg-subtle',
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={`
        ${sizeClasses[size]}
        ${full ? 'w-full' : ''}
        ${colorClasses[color]}
        font-semibold rounded-lg
        focus:outline-none focus:ring-2 focus:ring-blue-primary focus:ring-offset-2 focus:ring-offset-page
        transition-smooth
        disabled:opacity-50 disabled:cursor-not-allowed
        flex items-center justify-center gap-2
        ${className}
      `}
      {...props}
    >
      {loading ? (
        <>
          <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
          Loading...
        </>
      ) : (
        children
      )}
    </button>
  )
}
