import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Search, Shield, User, ChevronDown } from 'lucide-react'
import toast from 'react-hot-toast'
import Layout from '../../components/layout/Layout'
import RoleLabel from '../../components/ui/RoleLabel'
import Button from '../../components/ui/Button'
import CustomSelect from '../../components/ui/CustomSelect'
import api from '../../lib/api'

const ROLES = ['student', 'organizer', 'admin']

export default function AdminUsers() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')

  const { data: users, isLoading } = useQuery({
    queryKey: ['admin-users', search],
    queryFn: async () => {
      const { data } = await api.get(`/api/admin/users?search=${search}`)
      return data
    },
  })

  const roleMutation = useMutation({
    mutationFn: ({ userId, role }) => api.patch(`/api/admin/users/${userId}/role`, { role }),
    onSuccess: () => {
      toast.success('Role updated.')
      queryClient.invalidateQueries(['admin-users'])
    },
    onError: (err) => {
      const msg = err.response?.data?.message || err.message || 'Failed to update role.'
      toast.error(`Error: ${msg}`)
    },
  })

  return (
    <Layout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <h1 className="section-heading mb-2">Manage Users</h1>
        <span className="red-divider mb-6" />

        {/* Search */}
        <div className="relative max-w-md mb-6">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input
            id="users-search"
            type="text"
            placeholder="Search by name or email..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-3 glass-strong border border-[var(--glass-border)] rounded-xl text-primary placeholder-silver/50 text-sm focus:outline-none focus:border-red focus:ring-1 focus:ring-red/50 shadow-[var(--glass-shadow)]"
          />
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-3xl border border-[var(--glass-border)] glass-strong shadow-[var(--glass-shadow)]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--glass-border)] bg-[var(--bg-card-hover)]/40">
                {['User', 'Email', 'Department', 'Year', 'Role', 'Actions'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-secondary text-xs font-medium uppercase tracking-wider">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-[var(--border)] animate-pulse">
                    <td className="px-4 py-3"><div className="h-4 bg-[var(--bg-card-hover)] rounded w-32" /></td>
                    <td className="px-4 py-3"><div className="h-4 bg-[var(--bg-card-hover)] rounded w-40" /></td>
                    <td className="px-4 py-3"><div className="h-4 bg-[var(--bg-card-hover)] rounded w-24" /></td>
                    <td className="px-4 py-3"><div className="h-4 bg-[var(--bg-card-hover)] rounded w-10" /></td>
                    <td className="px-4 py-3"><div className="h-6 bg-[var(--bg-card-hover)] rounded w-20" /></td>
                    <td className="px-4 py-3"><div className="h-6 bg-[var(--bg-card-hover)] rounded w-24" /></td>
                  </tr>
                ))
              ) : (
                users?.map((u, i) => (
                  <motion.tr
                    key={u.id}
                    className="border-b border-[var(--border)] hover:bg-[var(--bg-card-hover)] transition-colors"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.03 }}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-red/20 flex items-center justify-center text-red font-bold text-xs flex-shrink-0">
                          {u.name?.[0]?.toUpperCase()}
                        </div>
                        <span className="text-primary font-medium">{u.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-secondary">{u.email}</td>
                    <td className="px-4 py-3 text-secondary">{u.department || '—'}</td>
                    <td className="px-4 py-3 text-secondary">{u.year || '—'}</td>
                    <td className="px-4 py-3">
                      <RoleLabel role={u.role} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="w-32">
                        <CustomSelect
                          size="sm"
                          value={u.role}
                          options={ROLES}
                          onChange={(newRole) => {
                            if (newRole && newRole !== u.role) {
                              roleMutation.mutate({ userId: u.id, role: newRole })
                            }
                          }}
                        />
                      </div>
                    </td>
                  </motion.tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </Layout>
  )
}
