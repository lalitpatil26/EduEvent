import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { motion } from 'framer-motion'
import { Plus, Edit, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import Layout from '../../components/layout/Layout'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Modal from '../../components/ui/Modal'
import api from '../../lib/api'

const schema = z.object({
  name: z.string().min(2, 'Name required'),
  description: z.string().optional(),
})

export default function AdminClubs() {
  const queryClient = useQueryClient()
  const [showModal, setShowModal] = useState(false)
  const [editClub, setEditClub] = useState(null)

  const { data: clubs, isLoading } = useQuery({
    queryKey: ['clubs'],
    queryFn: async () => (await api.get('/api/clubs')).data,
  })

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
  })

  const openCreate = () => { setEditClub(null); reset({}); setShowModal(true) }
  const openEdit = (club) => { setEditClub(club); reset({ name: club.name, description: club.description }); setShowModal(true) }

  const saveMutation = useMutation({
    mutationFn: (values) => editClub
      ? api.patch(`/api/admin/clubs/${editClub.id}`, values)
      : api.post('/api/admin/clubs', values),
    onSuccess: () => {
      toast.success(editClub ? 'Club updated.' : 'Club created.')
      queryClient.invalidateQueries(['clubs'])
      setShowModal(false)
    },
    onError: () => toast.error('Save failed.'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/api/admin/clubs/${id}`),
    onSuccess: () => { toast.success('Club deleted.'); queryClient.invalidateQueries(['clubs']) },
    onError: () => toast.error('Delete failed.'),
  })

  return (
    <Layout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="section-heading">Manage Clubs</h1>
            <span className="red-divider mt-2" />
          </div>
          <Button leftIcon={<Plus size={16} />} onClick={openCreate}>Add Club</Button>
        </div>

        <div className="space-y-3">
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="glass-strong rounded-2xl p-4 animate-pulse h-16 border border-[var(--glass-border)]" />
            ))
          ) : (
            clubs?.map((club, i) => (
              <motion.div
                key={club.id}
                className="glass-strong rounded-2xl p-4 flex items-center gap-4 border border-[var(--glass-border)] shadow-[var(--glass-shadow)]"
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <div className="w-10 h-10 rounded-xl bg-red/10 flex items-center justify-center text-red font-bold flex-shrink-0">
                  {club.name[0]}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-primary font-medium">{club.name}</p>
                  <p className="text-muted text-xs line-clamp-1">{club.description}</p>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => openEdit(club)}
                    title="Edit club"
                  >
                    <Edit size={14} />
                  </Button>
                  <Button
                    variant="danger"
                    size="icon-sm"
                    onClick={() => window.confirm('Delete this club?') && deleteMutation.mutate(club.id)}
                    title="Delete club"
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              </motion.div>
            ))
          )}
        </div>
      </div>

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editClub ? 'Edit Club' : 'Add Club'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button loading={saveMutation.isPending} onClick={handleSubmit(saveMutation.mutate)}>
              {editClub ? 'Save' : 'Create'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            id="club-name"
            label="Club Name"
            error={errors.name?.message}
            required
            {...register('name')}
          />
          <div>
            <label className="text-sm font-medium text-secondary block mb-1.5">Description</label>
            <textarea
              {...register('description')}
              rows={3}
              className="input-base resize-none"
              placeholder="Club description..."
            />
          </div>
        </div>
      </Modal>
    </Layout>
  )
}
