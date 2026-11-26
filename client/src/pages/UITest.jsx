import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  Sparkles, Bell, ArrowRight, Heart, Share2, Download,
  CheckCircle2, Plus, Trash2, Sliders, Moon, Sun, LayoutGrid, List
} from 'lucide-react'
import Layout from '../components/layout/Layout'
import Button from '../components/ui/Button'
import LiquidGlassSwitcher from '../components/ui/LiquidGlassSwitcher'
import LoadingScreen from '../components/layout/LoadingScreen'
import Skeleton from '../components/ui/Skeleton'
import { useTheme } from '../context/ThemeContext'

export default function UITest() {
  const { theme, setTheme } = useTheme()
  const [activeTab, setActiveTab] = useState('grid')
  const [selectedChip, setSelectedChip] = useState('all')
  const [loadingState, setLoadingState] = useState(false)

  const chips = ['all', 'hackathon', 'cultural', 'sports', 'seminar', 'workshop']
  const [showSplashPreview, setShowSplashPreview] = useState(false)

  if (showSplashPreview) {
    return (
      <div className="relative">
        <LoadingScreen />
      </div>
    )
  }

  return (
    <Layout>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-10 pb-6 border-b border-[var(--glass-border)]">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full glass border border-[var(--glass-border)] text-xs font-semibold text-[var(--accent)] mb-2">
              <Sparkles size={13} />
              <span>Design System Preview</span>
            </div>
            <h1 className="font-serif text-3xl font-bold text-[var(--text-primary)]">
              Liquid Glass Buttons & Theme Switcher
            </h1>
            <p className="text-secondary text-sm mt-1">
              Test suite demonstrating all liquid glass variants, refraction layers, and states across {theme} theme.
            </p>
          </div>

          {/* Theme switcher demonstration */}
          <div className="flex items-center gap-3">
            <Button size="sm" variant="secondary" onClick={() => setShowSplashPreview(true)}>
              Preview Splash
            </Button>
            <span className="text-xs text-secondary font-medium">Toggle Theme:</span>
            <LiquidGlassSwitcher value={theme} onValueChange={(t) => setTheme(t)} />
          </div>
        </div>

        <div className="space-y-12">
          {/* Section 1: Core Variants */}
          <section className="space-y-4">
            <h2 className="font-serif text-xl font-bold text-[var(--text-primary)]">
              1. Core Button Variants
            </h2>
            <div className="p-6 rounded-3xl glass-strong border border-[var(--glass-border)] shadow-[var(--glass-shadow)] flex flex-wrap items-center gap-4">
              <Button variant="primary" leftIcon={<Sparkles size={16} />}>
                Primary Glass
              </Button>
              <Button variant="primary" refract leftIcon={<Sparkles size={16} />}>
                Primary Refract (Hero)
              </Button>
              <Button variant="secondary" leftIcon={<Sliders size={16} />}>
                Secondary Glass
              </Button>
              <Button variant="danger" leftIcon={<Trash2 size={16} />}>
                Danger Glass
              </Button>
              <Button variant="ghost" leftIcon={<Share2 size={16} />}>
                Ghost Glass
              </Button>
            </div>
          </section>

          {/* Section 2: Sizes & States */}
          <section className="space-y-4">
            <h2 className="font-serif text-xl font-bold text-[var(--text-primary)]">
              2. Sizes, Loading & Disabled States
            </h2>
            <div className="p-6 rounded-3xl glass-strong border border-[var(--glass-border)] shadow-[var(--glass-shadow)] flex flex-wrap items-center gap-4">
              <Button size="sm" variant="secondary">Small</Button>
              <Button size="md" variant="secondary">Medium</Button>
              <Button size="lg" variant="secondary">Large</Button>
              <Button size="xl" variant="primary" rightIcon={<ArrowRight size={18} />}>
                Extra Large
              </Button>
              <Button
                variant="primary"
                loading={loadingState}
                onClick={() => {
                  setLoadingState(true)
                  setTimeout(() => setLoadingState(false), 2000)
                }}
              >
                {loadingState ? 'Processing...' : 'Click to Load'}
              </Button>
              <Button variant="secondary" disabled>
                Disabled
              </Button>
            </div>
          </section>

          {/* Section 3: Icon Buttons */}
          <section className="space-y-4">
            <h2 className="font-serif text-xl font-bold text-[var(--text-primary)]">
              3. Icon Buttons (Round Glass Circles)
            </h2>
            <div className="p-6 rounded-3xl glass-strong border border-[var(--glass-border)] shadow-[var(--glass-shadow)] flex flex-wrap items-center gap-4">
              <Button size="icon" variant="ghost" aria-label="Notifications">
                <Bell size={18} />
              </Button>
              <Button size="icon" variant="secondary" aria-label="Share">
                <Share2 size={18} />
              </Button>
              <Button size="icon" variant="primary" aria-label="Add Event">
                <Plus size={20} />
              </Button>
              <Button size="icon" variant="danger" aria-label="Delete">
                <Trash2 size={18} />
              </Button>
              <Button size="icon-sm" variant="secondary" aria-label="Download">
                <Download size={14} />
              </Button>
            </div>
          </section>

          {/* Section 4: Filter Chips & Pills */}
          <section className="space-y-4">
            <h2 className="font-serif text-xl font-bold text-[var(--text-primary)]">
              4. Filter Chips & Trending Pills
            </h2>
            <div className="p-6 rounded-3xl glass-strong border border-[var(--glass-border)] shadow-[var(--glass-shadow)] flex flex-wrap items-center gap-2.5">
              {chips.map((c) => (
                <Button
                  key={c}
                  variant="chip"
                  active={selectedChip === c}
                  onClick={() => setSelectedChip(c)}
                  className="capitalize"
                >
                  {c}
                </Button>
              ))}
            </div>
          </section>

          {/* Section 5: Segmented Glass Controls */}
          <section className="space-y-4">
            <h2 className="font-serif text-xl font-bold text-[var(--text-primary)]">
              5. Segmented View Controls
            </h2>
            <div className="p-6 rounded-3xl glass-strong border border-[var(--glass-border)] shadow-[var(--glass-shadow)] flex flex-wrap items-center gap-6">
              <div className="lg-segmented-track">
                <button
                  type="button"
                  onClick={() => setActiveTab('grid')}
                  className={`relative px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    activeTab === 'grid' ? 'text-white' : 'text-secondary hover:text-primary'
                  }`}
                >
                  {activeTab === 'grid' && (
                    <motion.div
                      layoutId="test-seg-pill"
                      className="absolute inset-0 bg-accent rounded-full z-0"
                      transition={{ type: 'spring', bounce: 0.15, duration: 0.35 }}
                    />
                  )}
                  <LayoutGrid size={14} className="relative z-10" />
                  <span className="relative z-10">Grid</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('list')}
                  className={`relative px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    activeTab === 'list' ? 'text-white' : 'text-secondary hover:text-primary'
                  }`}
                >
                  {activeTab === 'list' && (
                    <motion.div
                      layoutId="test-seg-pill"
                      className="absolute inset-0 bg-accent rounded-full z-0"
                      transition={{ type: 'spring', bounce: 0.15, duration: 0.35 }}
                    />
                  )}
                  <List size={14} className="relative z-10" />
                  <span className="relative z-10">List</span>
                </button>
              </div>

              <span className="text-xs text-secondary">
                Active View Mode: <strong className="text-[var(--text-primary)] uppercase">{activeTab}</strong>
              </span>
            </div>
          </section>
        </div>
      </div>
    </Layout>
  )
}

