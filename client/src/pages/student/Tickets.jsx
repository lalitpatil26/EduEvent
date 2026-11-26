import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { QRCodeSVG } from 'qrcode.react'
import { Calendar, MapPin, Ticket, Download, RefreshCw } from 'lucide-react'
import toast from 'react-hot-toast'
import Layout from '../../components/layout/Layout'
import Button from '../../components/ui/Button'
import StatusLabel from '../../components/ui/StatusLabel'
import Skeleton from '../../components/ui/Skeleton'
import { formatDate, formatDateTime, formatVenue } from '../../lib/utils'
import { generateTicketPDF } from '../../lib/ticketPdf'
import { useAuth } from '../../context/AuthContext'
import api from '../../lib/api'

export default function StudentTickets() {
  const { profile } = useAuth()
  const [downloadingId, setDownloadingId] = useState(null)

  const handleDownloadPDF = async (reg) => {
    const canDownload = ['approved', 'confirmed', 'attended'].includes(reg.status)
    if (!canDownload) {
      toast.error('Available once your registration is approved.')
      return
    }

    setDownloadingId(reg.id)
    try {
      await generateTicketPDF({ reg, user: profile })
      toast.success('Ticket downloaded')
    } catch (err) {
      console.error('Ticket PDF download error:', err)
      toast.error(err?.message || 'Failed to generate ticket PDF.')
    } finally {
      setDownloadingId(null)
    }
  }

  const { data: registrations, isLoading } = useQuery({
    queryKey: ['my-registrations'],
    queryFn: async () => {
      const { data } = await api.get('/api/registrations/my')
      return data
    },
  })

  return (
    <Layout>
      <div className="page-container py-10">
        <div className="mb-8">
          <h1 className="section-heading">My Tickets</h1>
          <span className="red-divider mt-3" />
        </div>

        {isLoading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map(i => (
              <div key={i} className="glass rounded-2xl p-6 border border-[var(--glass-border)] space-y-4">
                <Skeleton variant="title" className="w-3/4 h-5" />
                <Skeleton variant="line" className="w-1/2 h-3" />
                <div className="flex justify-center py-4">
                  <Skeleton variant="card" className="w-32 h-32 rounded-xl" />
                </div>
                <div className="flex justify-between items-center pt-2">
                  <Skeleton variant="line" className="w-20 h-4" />
                  <Skeleton variant="line" className="w-24 h-8 rounded-xl" />
                </div>
              </div>
            ))}
          </div>
        ) : registrations?.length === 0 ? (
          <div className="text-center py-24">
            <Ticket size={48} className="mx-auto mb-4 text-muted" />
            <p className="text-muted">No tickets yet. Register for events to get QR tickets.</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {registrations.map((reg, i) => (
              <TicketCard
                key={reg.id}
                reg={reg}
                index={i}
                isDownloading={downloadingId === reg.id}
                onDownload={() => handleDownloadPDF(reg)}
              />
            ))}
          </div>
        )}
      </div>
    </Layout>
  )
}

function TicketCard({ reg, index, isDownloading, onDownload }) {
  const canDownload = ['approved', 'confirmed', 'attended'].includes(reg.status)

  return (
    <motion.div
      className="glass glass-highlight rounded-3xl overflow-hidden border border-[var(--glass-border)] shadow-[var(--glass-shadow)] flex flex-col justify-between"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06 }}
    >
      {/* Ticket header */}
      <div className="glass-strong p-4 border-b border-[var(--glass-border)]">
        <div className="flex items-center justify-between mb-1">
          <StatusLabel status={reg.status} size="sm" />
          <span className="text-muted text-xs font-mono">
            #{reg.id.slice(0, 8).toUpperCase()}
          </span>
        </div>
        <h3 className="font-serif font-semibold text-primary text-sm line-clamp-2 mt-2">
          {reg.event?.title}
        </h3>
        <div className="flex items-center gap-1 mt-1 text-muted text-xs">
          <Calendar size={10} className="text-red" />
          {formatDate(reg.event?.start_time)}
        </div>
      </div>

      {/* Dashed separator */}
      <div className="flex items-center gap-0 px-2 py-0 bg-transparent">
        <div className="w-3 h-3 rounded-full bg-[var(--bg-page)] -mr-1.5 flex-shrink-0" />
        <div className="flex-1 border-t border-dashed border-[var(--glass-border)]" />
        <div className="w-3 h-3 rounded-full bg-[var(--bg-page)] -ml-1.5 flex-shrink-0" />
      </div>

      {/* QR Code or Status Notice */}
      <div className="p-4 flex flex-col items-center gap-3">
        {reg.status === 'attended' ? (
          <div className="py-5 px-4 text-center rounded-2xl bg-emerald-500/10 border border-emerald-500/20 w-full flex flex-col items-center gap-2">
            <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-500">
              <Ticket size={20} />
            </div>
            <p className="text-emerald-500 text-xs font-semibold">Attended</p>
            <p className="text-muted text-[11px]">You have checked in to this event.</p>
          </div>
        ) : ['confirmed', 'approved'].includes(reg.status) ? (
          <div className="p-3 bg-white rounded-2xl shadow-sm border border-[var(--glass-border)]">
            <QRCodeSVG
              value={reg.qr_code || reg.id}
              size={120}
              level="H"
              includeMargin={false}
            />
          </div>
        ) : ['pending', 'pending_approval'].includes(reg.status) ? (
          <div className="py-6 px-4 text-center rounded-2xl glass-strong border border-[var(--glass-border)] w-full">
            <p className="text-secondary text-xs font-medium">Awaiting Approval</p>
            <p className="text-muted text-[11px] mt-1">
              Your ticket will be generated once approved by the organizer.
            </p>
          </div>
        ) : reg.status === 'awaiting_payment' ? (
          <div className="py-6 px-4 text-center rounded-2xl bg-amber-500/10 border border-amber-500/20 w-full">
            <p className="text-amber-400 text-xs font-medium">Payment Incomplete</p>
            <p className="text-muted text-[11px] mt-1">Please complete the payment step to submit.</p>
          </div>
        ) : reg.status === 'rejected' ? (
          <div className="py-6 px-4 text-center rounded-2xl bg-red/10 border border-red/20 w-full">
            <p className="text-red text-xs font-medium">Registration Rejected</p>
            <p className="text-muted text-[11px] mt-1">This registration was not approved.</p>
          </div>
        ) : (
          <div className="py-6 px-4 text-center rounded-2xl glass border border-[var(--glass-border)] w-full">
            <p className="text-secondary text-xs font-medium">Waitlisted (#{reg.waitlist_pos || '—'})</p>
          </div>
        )}

        {formatVenue(reg.event) && (
          <div className="flex items-center gap-1 text-muted text-xs">
            <MapPin size={10} className="text-red" /> {formatVenue(reg.event)}
          </div>
        )}

        {/* Download PDF button */}
        <div className="w-full pt-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={onDownload}
            disabled={!canDownload || isDownloading}
            title={canDownload ? 'Download Ticket PDF' : 'Available once your registration is approved.'}
            className="w-full justify-center text-xs border border-[var(--border)] hover:bg-[var(--bg-card-hover)]"
            leftIcon={
              isDownloading ? (
                <RefreshCw size={13} className="animate-spin text-red" />
              ) : (
                <Download size={13} />
              )
            }
          >
            {isDownloading
              ? 'Preparing...'
              : !canDownload
              ? 'Available once approved'
              : 'Download PDF'}
          </Button>
        </div>
      </div>
    </motion.div>
  )
}
