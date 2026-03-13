import React from 'react'

/**
 * SidebarRow Component
 * Navigation row component for sidebars and menus
 * Supports active state highlighting and icons
 *
 * Props:
 *   - icon: Icon element to show on the left
 *   - label: Row label text
 *   - active: Whether row is currently active
 *   - onClick: Click handler
 *   - count: Optional badge count to show on right
 *   - children: Additional content (overrides label)
 *   - className: Additional classes to merge
 */
export default function SidebarRow({
  icon,
  label,
  active = false,
  onClick,
  count = null,
  children,
  className = '',
  ...props
}) {
  return (
    <button
      onClick={onClick}
      className={`
        w-full px-4 py-3 rounded-lg
        flex items-center justify-between gap-3
        text-left font-medium
        transition-smooth
        ${
          active
            ? 'bg-blue-primary text-white'
            : 'text-text-muted hover:bg-subtle hover:text-primary'
        }
        focus:outline-none focus:ring-2 focus:ring-blue-primary focus:ring-offset-2 focus:ring-offset-page
        ${className}
      `}
      type="button"
      {...props}
    >
      {/* Icon + Label Container */}
      <div className="flex items-center gap-3 flex-1">
        {/* Icon */}
        {icon && (
          <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
            {icon}
          </div>
        )}

        {/* Label or Children */}
        <span className="truncate">
          {children || label}
        </span>
      </div>

      {/* Count Badge */}
      {count !== null && (
        <div
          className={`
            flex-shrink-0 px-2 py-1 rounded text-xs font-semibold
            ${
              active
                ? 'bg-white/20 text-white'
                : 'bg-subtle text-text-muted'
            }
          `}
        >
          {count}
        </div>
      )}
    </button>
  )
}
