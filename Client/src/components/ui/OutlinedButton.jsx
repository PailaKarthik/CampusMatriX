import React from 'react'

/**
 * OutlinedButton Component
 * Button with border outline and no background fill
 * Used for alternative actions
 *
 * Props:
 *   - children: Button text or content
 *   - onClick: Click handler
 *   - disabled: Disable button
 *   - loading: Show loading state
 *   - full: Make button full width
 *   - size: Button size (sm, md, lg)
 *   - variant: Button variant (primary, danger, ghost)
 *   - className: Additional classes to merge
 */
export default function OutlinedButton({
  children,
  onClick,
  disabled = false,
  loading = false,
  full = false,
  size = 'md',
  variant = 'primary',
  className = '',
  type = 'button',
  ...props
}) {
  const sizeClasses = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2.5 text-base',
    lg: 'px-6 py-3 text-lg',
  }

  const variantClasses = {
    primary: 'border-blue-primary text-blue-primary hover:bg-blue-primary/10',
    danger: 'border-red-500 text-red-500 hover:bg-red-500/10',
    ghost: 'border-divider text-primary hover:bg-subtle',
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={`
        ${sizeClasses[size]}
        ${full ? 'w-full' : ''}
        ${variantClasses[variant]}
        border-2 font-semibold rounded-lg
        focus:outline-none focus:ring-2 focus:ring-blue-primary focus:ring-offset-2 focus:ring-offset-page
        transition-smooth
        disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent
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
