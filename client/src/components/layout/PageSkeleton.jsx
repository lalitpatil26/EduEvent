import Layout from './Layout'
import Skeleton from '../ui/Skeleton'

export default function PageSkeleton() {
  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        {/* Title area */}
        <div className="space-y-2">
          <Skeleton variant="title" width="240px" height="32px" />
          <Skeleton variant="line" width="380px" height="16px" className="opacity-70" />
        </div>

        {/* Content grid preview */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} variant="card" height="340px" />
          ))}
        </div>
      </div>
    </Layout>
  )
}

