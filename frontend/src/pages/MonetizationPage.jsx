import { useState, useEffect, useCallback, useRef } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import SocialLayout from '../layouts/SocialLayout.jsx'
import Seo from '../components/seo/Seo.jsx'
import ActionToast from '../components/feedback/ActionToast.jsx'
import { useAuth } from '../store/AuthContext.jsx'
import { createRequestTracker } from '../lib/requestTracker.js'
import {
  getMonetizationStatus,
  applyForMonetization,
  getCreatorDashboard,
  requestPayout,
  simulateEarning,
} from '../services/monetizationService.js'
import { EligibilityGateView } from '../features/monetization/EligibilityGateView.jsx'
import { CreatorDashboardView } from '../features/monetization/CreatorDashboardView.jsx'
import { CreatorApplicationView } from '../features/monetization/CreatorApplicationView.jsx'
import { ApplicationPendingView } from '../features/monetization/ApplicationPendingView.jsx'
import { GuestCreatorLandingView } from '../features/monetization/GuestCreatorLandingView.jsx'

export function MonetizationPage() {
  const { t } = useTranslation()
  const { lang = 'tr' } = useParams()
  const { user, isAuthenticated } = useAuth()

  const [isLoading, setIsLoading] = useState(true)
  const [statusData, setStatusData] = useState(null)
  const [dashboardData, setDashboardData] = useState(null)
  const [isApplying, setIsApplying] = useState(false)
  const [isSubmittingPayout, setIsSubmittingPayout] = useState(false)
  const [toast, setToast] = useState({ message: '', tone: 'success' })
  const [forceDashboardPreview, setForceDashboardPreview] = useState(false)
  const [loadError, setLoadError] = useState('')
  // Sample earnings added in the preview stay in the browser (never sent to the server).
  const [previewBonus, setPreviewBonus] = useState(0)
  const userId = user?.id || user?._id || ''

  // Overlapping loads (user switch, retry, refresh after a payout) must not let an
  // older answer overwrite a newer one, or show the previous user's data.
  const statusRequests = useRef(null)
  const dashboardRequests = useRef(null)
  if (!statusRequests.current) statusRequests.current = createRequestTracker()
  if (!dashboardRequests.current) dashboardRequests.current = createRequestTracker()

  const showToast = (message, tone = 'success') => {
    setToast({ message, tone })
  }

  const loadData = useCallback(async () => {
    const isCurrentStatus = statusRequests.current.begin()
    const isCurrentDashboard = dashboardRequests.current.begin()

    // Signed out (or the user is not known yet): show nothing from a previous session.
    if (!isAuthenticated || !userId) {
      setStatusData(null)
      setDashboardData(null)
      setLoadError('')
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    setLoadError('')
    try {
      const res = await getMonetizationStatus()
      if (!isCurrentStatus()) return
      const data = res?.data || {}
      setStatusData(data)

      if (data.isApproved || data.status === 'approved') {
        const dashRes = await getCreatorDashboard()
        if (isCurrentDashboard()) setDashboardData(dashRes?.data || null)
      } else if (isCurrentDashboard()) {
        setDashboardData(null)
      }
    } catch (err) {
      // Show the failure instead of made-up "not eligible" data.
      if (isCurrentStatus()) {
        setStatusData(null)
        setLoadError(err?.message || 'error')
      }
    } finally {
      if (isCurrentStatus()) setIsLoading(false)
    }
  }, [isAuthenticated, userId])

  useEffect(() => {
    loadData()
    const statusTracker = statusRequests.current
    const dashboardTracker = dashboardRequests.current
    return () => {
      statusTracker.invalidate()
      dashboardTracker.invalidate()
    }
  }, [loadData])

  async function refreshDashboard() {
    const isCurrent = dashboardRequests.current.begin()
    const dashRes = await getCreatorDashboard()
    if (isCurrent()) setDashboardData(dashRes?.data || null)
  }

  const handleApply = async (statement) => {
    try {
      setIsApplying(true)
      const res = await applyForMonetization({ statement })
      showToast(
        res?.message ||
          t(
            'creatorStudio.application.pendingNotice',
            'Başvurunuz başarıyla alındı! Yönetici incelemesine iletildi.',
          ),
      )
      await loadData()
    } catch (err) {
      showToast(err?.message || 'Başvuru gönderilirken bir sorun oluştu.', 'danger')
    } finally {
      setIsApplying(false)
    }
  }

  const handleRequestPayout = async (payload) => {
    try {
      setIsSubmittingPayout(true)
      const res = await requestPayout(payload)
      showToast(
        res?.message ||
          t('creatorStudio.payoutModal.successMsg', 'Para çekim talebiniz işleme alındı.'),
      )
    } catch (err) {
      showToast(err?.message || 'Para çekim talebi oluşturulamadı.', 'danger')
      throw err
    } finally {
      setIsSubmittingPayout(false)
    }
    // The request went through; a failed refresh must not report it as failed.
    refreshDashboard().catch(() => {})
  }

  const isRealCreator = Boolean(statusData?.isApproved) || statusData?.status === 'approved'
  const isPreview = forceDashboardPreview && !isRealCreator

  const handleSimulateEarning = async () => {
    if (isPreview) {
      setPreviewBonus((amount) => amount + 150)
      showToast('Örnek ₺150 kazanç simülasyon olarak eklendi.')
      return
    }
    try {
      await simulateEarning({ type: 'loop_reward', amount: 150 })
      showToast('₺150 Loop video izlenme ödülü cüzdanınıza eklendi!')
      await refreshDashboard()
    } catch (err) {
      showToast(err?.message || t('creatorStudio.loadError.title'), 'danger')
    }
  }

  const isApproved =
    Boolean(statusData?.isApproved) || statusData?.status === 'approved' || forceDashboardPreview

  // Başvuru yapılmış ama admin henüz onaylamamışsa (inceleme aşaması)
  const isPendingReview =
    !isApproved &&
    (statusData?.status === 'pending' ||
      (statusData?.application?.status === 'pending' && !statusData?.isApproved))

  // Admin başvuruyu onaylamış ve kriter sayaçları aktif olan aşama
  const isApprovedPendingCriteria =
    !isApproved &&
    (statusData?.status === 'approved_pending_criteria' ||
      (statusData?.application?.status === 'approved' && !statusData?.isApproved))

  // Demo dashboard veri şablonu (gerçek veri henüz yoksa preview için)
  const effectiveDashboardData = dashboardData || {
    wallet: {
      balance: 1450 + previewBonus,
      pendingBalance: 250,
      lifetimeEarnings: 5800 + previewBonus,
      currency: 'TRY',
      defaultPayoutAccount: {
        fullName: `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || 'İçerik Üreticisi',
        iban: 'TR33 0006 1005 1234 5678 9012 34',
        bankName: 'Ziraat Bankası',
      },
    },
    streams: {
      loopRewards: 3200,
      tips: 1650,
      groupSubscriptions: 950,
      profileSubscriptions: 1200,
    },
    chartData: [
      { date: '2026-09-06', amount: 120 },
      { date: '2026-09-07', amount: 240 },
      { date: '2026-09-08', amount: 180 },
      { date: '2026-09-09', amount: 450 },
      { date: '2026-09-10', amount: 310 },
      { date: '2026-09-11', amount: 520 },
      { date: '2026-09-12', amount: 380 },
    ],
    minPayoutAmount: 250,
    transactions: [
      {
        id: 'tx-1',
        type: 'loop_reward',
        title: 'Loop Video Hasılatı',
        netAmount: 180,
        status: 'completed',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'tx-2',
        type: 'tip_received',
        title: 'Takipçi Bahşişi',
        netAmount: 50,
        status: 'completed',
        createdAt: new Date(Date.now() - 3600000).toISOString(),
      },
      {
        id: 'tx-3',
        type: 'profile_subscription',
        title: 'Aylık Profil Aboneliği',
        netAmount: 85,
        status: 'completed',
        createdAt: new Date(Date.now() - 7200000).toISOString(),
      },
    ],
    payoutRequests: [],
  }

  return (
    <>
      <Seo
        title={`Nest Social · ${t('creatorStudio.title', 'Üretici Stüdyosu')}`}
        description={t(
          'creatorStudio.tagline',
          'İçeriklerinle değer üret, Nest Social ekosisteminde gelir elde et.',
        )}
      />

      <SocialLayout
        pageTitle={t('creatorStudio.title', 'Üretici Stüdyosu')}
        activeKey="monetization"
        showDesktopPageHeader={false}
        desktopSidebarMode="drawer"
        hideMobileBottomBar={true}
        hideMobileCreateButton={true}
      >
        <div className="mx-auto max-w-5xl py-0 px-0 sm:py-2">
          {isLoading ? (
            <div className="space-y-3 animate-pulse">
              <div className="h-44 rounded-none border-x-0 sm:border-x sm:rounded-md bg-card border border-border" />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="h-28 rounded-none border-x-0 sm:border-x sm:rounded-md bg-card border border-border" />
                <div className="h-28 rounded-none border-x-0 sm:border-x sm:rounded-md bg-card border border-border" />
                <div className="h-28 rounded-none border-x-0 sm:border-x sm:rounded-md bg-card border border-border" />
              </div>
            </div>
          ) : loadError && !forceDashboardPreview ? (
            <div
              role="alert"
              className="rounded-none border-x-0 sm:border-x sm:rounded-md border border-border bg-card p-6 text-center"
            >
              <p className="text-base font-semibold text-text">{t('creatorStudio.loadError.title')}</p>
              <p className="mt-1 text-sm text-muted">{t('creatorStudio.loadError.body')}</p>
              <button
                type="button"
                onClick={loadData}
                className="mt-4 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-inverse hover:bg-primary-hover cursor-pointer"
              >
                {t('creatorStudio.loadError.retry')}
              </button>
            </div>
          ) : !isAuthenticated && !forceDashboardPreview ? (
            <GuestCreatorLandingView
              onSwitchToDemo={() => setForceDashboardPreview(true)}
            />
          ) : isApproved || forceDashboardPreview ? (
            <div className="space-y-3">
              {forceDashboardPreview ? (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-none border-x-0 sm:border-x sm:rounded-xl border border-primary/30 bg-primary/10 p-3.5 text-xs text-primary shadow-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-base">✨</span>
                    <span>
                      <strong>{isAuthenticated ? 'Canlı Önizleme Modundasınız:' : 'Misafir Canlı Kokpit Demosu:'}</strong>{' '}
                      {isAuthenticated
                        ? 'Bu ekran onaylanan içerik üreticilerinin tam finansal kokpitini simüle etmektedir.'
                        : 'Onaylı üreticilerin gerçek kokpitini deneyimliyorsunuz. Kazanç simülasyonunu test edebilirsiniz!'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {!isAuthenticated ? (
                      <Link
                        to={`/${lang}/signup?source=creators`}
                        className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold !text-white shadow-xs hover:bg-primary-hover"
                      >
                        Hemen Kayıt Ol & Başvur
                      </Link>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setForceDashboardPreview(false)}
                      className="font-semibold underline cursor-pointer hover:opacity-80 px-2 py-1 text-text"
                    >
                      {isAuthenticated ? 'Geri Dön' : 'Tanıtım Vitrinine Dön'}
                    </button>
                  </div>
                </div>
              ) : null}

              <CreatorDashboardView
                dashboardData={effectiveDashboardData}
                onSimulateEarning={
                  isPreview || dashboardData?.simulationEnabled ? handleSimulateEarning : undefined
                }
                onRequestPayout={handleRequestPayout}
                isSubmittingPayout={isSubmittingPayout}
              />
            </div>
          ) : isPendingReview ? (
            <ApplicationPendingView
              user={user}
              application={statusData?.application}
              onSwitchToDemo={() => setForceDashboardPreview(true)}
            />
          ) : isApprovedPendingCriteria ? (
            <EligibilityGateView
              statusData={statusData}
              onSwitchToDemo={() => setForceDashboardPreview(true)}
              user={user}
            />
          ) : (
            <CreatorApplicationView
              user={user}
              onApply={handleApply}
              isApplying={isApplying}
              onSwitchToDemo={() => setForceDashboardPreview(true)}
            />
          )}
        </div>
      </SocialLayout>

      <ActionToast
        toast={toast}
        onClose={() => setToast({ message: '', tone: 'success' })}
      />
    </>
  )
}

export default MonetizationPage
