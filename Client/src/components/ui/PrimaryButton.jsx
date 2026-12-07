import React from 'react'

/**
 * PrimaryButton Component
 * Primary action button with blue background
 *
 * Props:
 *   - children: Button text or content
 *   - onClick: Click handler
 *   - disabled: Disable button
 *   - loading: Show loading state
 *   - full: Make button full width
 *   - size: Button size (sm, md, lg)
 *   - className: Additional classes to merge
 */
export default function PrimaryButton({
  children,
  onClick,
  disabled = false,
  loading = false,
  full = false,
  size = 'md',
  className = '',
  type = 'button',
  ...props
}) {
  const sizeClasses = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2.5 text-base',
    lg: 'px-6 py-3 text-lg',
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={`
        ${sizeClasses[size]}
        ${full ? 'w-full' : ''}
        bg-blue-primary hover:bg-[#2645c5]
        text-white font-semibold rounded-lg
        focus:outline-none focus:ring-2 focus:ring-blue-primary focus:ring-offset-2 focus:ring-offset-page
        transition-smooth
        disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-blue-primary
        flex items-center justify-center gap-2
        ${className}
      `}
      {...props}
    >
      {loading ? (
        <>
          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
          Loading...
        </>
      ) : (
        children
      )}
    </button>
  )
}
