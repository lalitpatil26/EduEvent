import React from 'react'
import { Shield, User, Award } from 'lucide-react'
import { cn } from '../../lib/utils'

export default function RoleLabel({ role = 'student', className = '' }) {
  const normRole = (role || 'student').toLowerCase()

  const config = {
    admin: {
      label: 'Admin',
      dotColor: 'var(--accent)',
      icon: Shield,
    },
    organizer: {
      label: 'Organizer',
      dotColor: '#E0A84F',
      icon: Award,
    },
    student: {
      label: 'Student',
      dotColor: '#5FBF8F',
      icon: User,
    },
  }[normRole] || {
    label: role,
    dotColor: 'var(--text-secondary)',
    icon: User,
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] select-none',
        className
      )}
    >
      <span
        className="w-1.5 h-1.5 rounded-full flex-shrink-0"
        style={{ backgroundColor: config.dotColor }}
      />
      <span>{config.label}</span>
    </span>
  )
}

