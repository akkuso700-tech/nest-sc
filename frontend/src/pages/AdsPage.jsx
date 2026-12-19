import { useState, useId } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import SocialLayout from '../layouts/SocialLayout.jsx'
import Seo from '../components/seo/Seo.jsx'
import { useAuth } from '../store/AuthContext.jsx'

function CheckIcon({ className = 'size-3.5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  )
}

function ChevronDownIcon({ className = 'size-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

function DownloadIcon({ className = 'size-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  )
}

function SendIcon({ className = 'size-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <line x1="22" y1="2" x2="11" y2="13" />
      <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  )
}

export default function AdsPage() {
  const { lang = 'tr' } = useParams()
  const { t } = useTranslation()
  const { user } = useAuth()
  // Page copy not (yet) in i18n resources: pick the visitor's language, English as fallback.
  const pickCopy = (copy) => copy[lang] ?? copy.en

  // Accessible unique IDs for form elements
  const nameId = useId()
  const emailId = useId()
  const companyId = useId()
  const phoneId = useId()
  const budgetId = useId()
  const messageId = useId()

  // State: FAQ Accordion
  const [openFaqIndex, setOpenFaqIndex] = useState(0)

  // State: Lead Form
  const [formData, setFormData] = useState({
    name: user?.username ? `@${user.username}` : '',
    email: user?.email || '',
    company: '',
    phone: '',
    budget: '10k-25k',
    formats: ['feed'],
    message: '',
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitSuccess, setSubmitSuccess] = useState(false)
  const [formError, setFormError] = useState('')
  const [leadRefCode, setLeadRefCode] = useState('')

  // Text constants
  const pageTitle = t('adsPage.pageTitle', { defaultValue: pickCopy({ tr: 'Reklam Verin & Medya Kiti', en: 'Advertise & Media Kit', de: 'Werben & Mediakit', es: 'Publicidad y kit de medios' }) })
  const seoDescription = pickCopy({ tr: 'Nest Social reklam talebi, sponsorluk ve kurumsal marka iş birliği başvuru sayfası.', en: 'Nest Social advertising inquiries and brand sponsorship proposals.', de: 'Werbeanfragen und Vorschläge für Markensponsoring bei Nest Social.', es: 'Consultas publicitarias y propuestas de patrocinio de marca en Nest Social.' })

  // Available format options for form selection
  const adFormatOptions = [
    { id: 'feed', title: pickCopy({ tr: 'Feed İçi Gönderi', en: 'In-Feed Post', de: 'Beitrag im Feed', es: 'Publicación en el feed' }) },
    { id: 'loop', title: pickCopy({ tr: 'Loop Dikey Video', en: 'Loop Vertical Video', de: 'Vertikales Loop-Video', es: 'Vídeo vertical Loop' }) },
    { id: 'banner', title: pickCopy({ tr: 'Display Banner', en: 'Display Banner', de: 'Display-Banner', es: 'Banner display' }) },
    { id: 'trend', title: pickCopy({ tr: 'Gündem / Trend', en: 'Trend Takeover', de: 'Trend-Übernahme', es: 'Destacado en tendencias' }) },
  ]

  // FAQs
  const faqs = [
    {
      q: pickCopy({ tr: 'Reklam başvurum ne kadar sürede onaylanır ve yayına alınır?', en: 'How long does campaign approval and deployment take?', de: 'Wie lange dauern Freigabe und Start einer Kampagne?', es: '¿Cuánto tardan la aprobación y el lanzamiento de una campaña?' }),
      a: pickCopy({ tr: 'Talebiniz bize ulaştıktan sonra 24 saat içinde teklif ve teknik detayları paylaşıyoruz. Reklam materyalleri onaylandığında kampanyanız genellikle aynı iş günü içinde yayına alınır.', en: 'Once submitted, our team replies within 24 hours with custom specs. Approved creatives can go live within the same business day.', de: 'Nach dem Absenden antwortet unser Team innerhalb von 24 Stunden mit individuellen Spezifikationen. Freigegebene Werbemittel können noch am selben Werktag live gehen.', es: 'Tras el envío, nuestro equipo responde en 24 horas con especificaciones a medida. Las creatividades aprobadas pueden publicarse el mismo día laborable.' }),
    },
    {
      q: pickCopy({ tr: 'Hangi reklam ve içerik türlerine izin verilmemektedir?', en: 'Which ad categories are prohibited on Nest Social?', de: 'Welche Werbekategorien sind auf Nest Social verboten?', es: '¿Qué categorías de anuncios están prohibidas en Nest Social?' }),
      a: pickCopy({ tr: 'Kullanıcı güvenliği önceliğimizdir. Yasa dışı bahis, yanıltıcı sağlık/ilaç ürünleri, ponzi/sahte finansal yatırımlar, müstehcen içerikler ve agresif açılır pencereler (pop-up) kesinlikle yasaktır.', en: 'We strictly disallow illegal gambling, misleading medical claims, crypto scams, adult content, and deceptive malware/pop-up schemes.', de: 'Wir untersagen strikt illegales Glücksspiel, irreführende medizinische Versprechen, Krypto-Betrug, Inhalte für Erwachsene sowie täuschende Malware- und Pop-up-Maschen.', es: 'Prohibimos estrictamente el juego ilegal, las afirmaciones médicas engañosas, las estafas con criptomonedas, el contenido para adultos y las prácticas engañosas de malware o ventanas emergentes.' }),
    },
    {
      q: pickCopy({ tr: 'Kampanya performansını nasıl takip edebilirim?', en: 'How do I monitor my ad performance and reporting?', de: 'Wie verfolge ich die Leistung meiner Anzeigen?', es: '¿Cómo sigo el rendimiento de mis anuncios?' }),
      a: pickCopy({ tr: 'Tüm kampanyalarımız için gösterim, tekil kullanıcı erişimi, tıklama sayısı ve tıklama oranı (CTR) metrikleri anlık olarak kaydedilir. Kampanya bitiminde veya haftalık olarak detaylı analitik raporu tarafınıza iletilir.', en: 'We track total impressions, unique reach, clicks, and CTR in real time. Advertisers receive detailed performance reports upon campaign completion.', de: 'Wir erfassen Impressionen, Reichweite, Klicks und CTR in Echtzeit. Nach Kampagnenende erhalten Werbetreibende einen detaillierten Leistungsbericht.', es: 'Medimos en tiempo real las impresiones, el alcance único, los clics y el CTR. Al terminar la campaña, los anunciantes reciben un informe de rendimiento detallado.' }),
    },
    {
      q: pickCopy({ tr: 'Kendi görsellerimizi veya dikey videolarımızı kullanabilir miyiz?', en: 'Can we use our existing media creatives and video assets?', de: 'Können wir unsere vorhandenen Werbemittel und Videos nutzen?', es: '¿Podemos usar nuestras creatividades y vídeos existentes?' }),
      a: pickCopy({ tr: 'Evet! Sağladığımız teknik şartnameye (WebP/PNG görsel veya 9:16 MP4 dikey video) uygun her türlü özgün materyali kullanabilirsiniz. Dilerseniz tasarım ekibimiz optimizasyon konusunda yardımcı olmaktadır.', en: 'Yes. You can supply your own images and vertical MP4 videos conforming to our creative guidelines. Our creative team can also assist with format adaptations.', de: 'Ja. Du kannst eigene Bilder und vertikale MP4-Videos gemäß unseren Gestaltungsrichtlinien liefern. Unser Kreativteam hilft auch bei der Anpassung von Formaten.', es: 'Sí. Puedes aportar tus propias imágenes y vídeos MP4 verticales que cumplan nuestras pautas creativas. Nuestro equipo creativo también puede ayudarte a adaptar los formatos.' }),
    },
    {
      q: pickCopy({ tr: 'Fatura ve kurumsal ödeme seçenekleri nelerdir?', en: 'What are the invoicing and payment terms?', de: 'Wie sind die Rechnungs- und Zahlungsbedingungen?', es: '¿Cuáles son las condiciones de facturación y pago?' }),
      a: pickCopy({ tr: 'Tüm hizmetlerimiz kurumsal faturalandırılmaktadır. Havale/EFT ve kurumsal kredi kartı ile güvenli ödeme seçenekleri sunulmaktadır.', en: 'We provide compliant corporate invoicing. Payments can be settled via corporate bank transfer or major cards.', de: 'Wir stellen ordnungsgemäße Firmenrechnungen aus. Die Zahlung ist per Banküberweisung oder mit gängigen Karten möglich.', es: 'Emitimos facturas corporativas conforme a la normativa. El pago puede realizarse por transferencia bancaria o con las principales tarjetas.' }),
    },
  ]

  // Handlers
  const handleFormatCheckbox = (fmtId) => {
    setFormData((prev) => {
      const exists = prev.formats.includes(fmtId)
      const next = exists ? prev.formats.filter((f) => f !== fmtId) : [...prev.formats, fmtId]
      return { ...prev, formats: next.length ? next : [fmtId] }
    })
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    setFormError('')

    if (!formData.name.trim() || !formData.email.trim() || !formData.company.trim()) {
      setFormError(pickCopy({ tr: 'Lütfen zorunlu alanları (İsim, E-posta, Şirket) doldurunuz.', en: 'Please fill in required fields (Name, Email, Company).', de: 'Bitte fülle die Pflichtfelder aus (Name, E-Mail, Unternehmen).', es: 'Completa los campos obligatorios (nombre, correo, empresa).' }))
      return
    }

    if (!formData.email.includes('@') || !formData.email.includes('.')) {
      setFormError(pickCopy({ tr: 'Lütfen geçerli bir kurumsal e-posta adresi giriniz.', en: 'Please provide a valid corporate email.', de: 'Bitte gib eine gültige geschäftliche E-Mail-Adresse an.', es: 'Introduce un correo corporativo válido.' }))
      return
    }

    setIsSubmitting(true)
    const ref = `AD-${Date.now().toString().slice(-6)}`

    setTimeout(() => {
      setIsSubmitting(false)
      setLeadRefCode(ref)
      setSubmitSuccess(true)
    }, 750)
  }

  const handleDownloadMediaKit = () => {
    const summaryText = `=====================================================
NEST SOCIAL - RESMİ MEDYA KİTİ & REKLAM ŞARTNAMESİ
=====================================================

1. PLATFORM GENEL BAKIŞ
- Aylık Aktif Kullanıcı (MAU): 520,000+
- Aylık Sayfa Gösterimi: 4,900,000+
- Ortalama Oturum Süresi: 8.6 Dakika
- Ortalama Etkileşim (CTR): %3.4

2. REKLAM BİRİMLERİ VE ÖLÇÜLER
- Feed İçi Gönderi: 1200x675px veya 1080x1080px (PNG/WebP), maks 2MB
- Loop Dikey Video: 1080x1920px (9:16 MP4), 15-30 sn, maks 25MB
- Sidebar Banner: 300x250px veya 300x600px sticky
- Header Masthead: 728x90px (Masaüstü) / 320x100px (Mobil)

3. İLETİŞİM & REKLAM SATIŞ
- E-posta: ads@nest-sc.com / info@nest-sc.com
- Web: https://nest-sc.com/${lang}/ads
=====================================================`

    const blob = new Blob([summaryText], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `Nest-Social-Media-Kit-${lang}.txt`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <Seo
        title={`Nest Social · ${pageTitle}`}
        description={seoDescription}
      />

      <SocialLayout
        pageTitle={pageTitle}
        activeKey="ads"
        showDesktopPageHeader={false}
        desktopSidebarMode="drawer"
        hideMobileBottomBar={true}
        hideMobileCreateButton={true}
      >
        <div className="mx-auto max-w-4xl py-0 sm:py-2 px-0 space-y-4 sm:space-y-6 md:space-y-8 pb-12">
          {/* 1. LEAD GENERATION FORM */}
          <section id="ads-lead-form" className="border-0 sm:border rounded-none sm:rounded-2xl border-border bg-card p-4 sm:p-7 md:p-8 shadow-none sm:shadow-sm">
            <div className="max-w-2xl mx-auto">
              <div className="text-center mb-6">
                <h1 className="text-md sm:text-2xl font-bold tracking-tight text-text">
                  {pickCopy({ tr: 'Hemen Teklif Alın & Kampanyanızı Başlatın', en: 'Get a Proposal & Start Your Campaign', de: 'Angebot anfordern & Kampagne starten', es: 'Solicita una propuesta y lanza tu campaña' })}
                </h1>
              </div>

              {submitSuccess ? (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center space-y-3">
                  <div className="size-12 mx-auto rounded-full bg-emerald-500 text-white flex items-center justify-center">
                    <CheckIcon className="size-6" />
                  </div>
                  <h2 className="text-base font-bold text-text">
                    {pickCopy({ tr: 'Talebiniz Başarıyla Alındı!', en: 'Request Received Successfully!', de: 'Anfrage erfolgreich erhalten!', es: '¡Solicitud recibida correctamente!' })}
                  </h2>
                  <p className="text-xs text-muted max-w-md mx-auto leading-relaxed">
                    {pickCopy({
                      tr: `Talebiniz ekibimize iletilmiştir. Referans Kodunuz: ${leadRefCode}. Uzman ekibimiz 24 saat içinde kurumsal e-posta adresinize özel medya planını iletecektir.`,
                      en: `Your inquiry has been logged. Reference: ${leadRefCode}. Our sales lead will contact your corporate email within 24 hours.`,
                      de: `Deine Anfrage wurde registriert. Referenz: ${leadRefCode}. Unser Vertriebsteam meldet sich innerhalb von 24 Stunden bei deiner geschäftlichen E-Mail-Adresse.`,
                      es: `Tu solicitud ha quedado registrada. Referencia: ${leadRefCode}. Nuestro equipo comercial te escribirá a tu correo corporativo en un plazo de 24 horas.`,
                    })}
                  </p>
                  <div className="pt-2 flex justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => setSubmitSuccess(false)}
                      className="rounded-lg border border-border bg-card px-4 py-2 text-xs font-semibold text-text hover:bg-secondary cursor-pointer"
                    >
                      {pickCopy({ tr: 'Yeni Bir Talep Gönder', en: 'Submit Another Request', de: 'Weitere Anfrage senden', es: 'Enviar otra solicitud' })}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadMediaKit}
                      className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold !text-white hover:bg-primary-hover cursor-pointer"
                    >
                      {pickCopy({ tr: 'Medya Kitini İndir', en: 'Download Media Kit', de: 'Mediakit herunterladen', es: 'Descargar kit de medios' })}
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {formError && (
                    <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-400 font-medium">
                      {formError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Name */}
                    <div className="space-y-1.5">
                      <label htmlFor={nameId} className="text-xs font-semibold text-text">
                        {pickCopy({ tr: 'Ad Soyad *', en: 'Full Name *', de: 'Vollständiger Name *', es: 'Nombre completo *' })}
                      </label>
                      <input
                        id={nameId}
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder={pickCopy({ tr: 'Örn. Ahmet Yılmaz', en: 'e.g. Jane Doe', de: 'z. B. Max Mustermann', es: 'p. ej. Laura García' })}
                        className="w-full rounded-lg border border-border bg-secondary/50 px-3.5 py-2 text-xs text-text placeholder:text-muted focus:border-primary focus:outline-hidden"
                      />
                    </div>

                    {/* Email */}
                    <div className="space-y-1.5">
                      <label htmlFor={emailId} className="text-xs font-semibold text-text">
                        {pickCopy({ tr: 'Kurumsal E-posta *', en: 'Work Email *', de: 'Geschäftliche E-Mail *', es: 'Correo corporativo *' })}
                      </label>
                      <input
                        id={emailId}
                        type="email"
                        required
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder={pickCopy({ tr: 'adiniz@sirketiniz.com', en: 'you@company.com', de: 'du@firma.de', es: 'tu@empresa.com' })}
                        className="w-full rounded-lg border border-border bg-secondary/50 px-3.5 py-2 text-xs text-text placeholder:text-muted focus:border-primary focus:outline-hidden"
                      />
                    </div>

                    {/* Company */}
                    <div className="space-y-1.5">
                      <label htmlFor={companyId} className="text-xs font-semibold text-text">
                        {pickCopy({ tr: 'Şirket / Marka Adı *', en: 'Company / Brand *', de: 'Unternehmen / Marke *', es: 'Empresa / marca *' })}
                      </label>
                      <input
                        id={companyId}
                        type="text"
                        required
                        value={formData.company}
                        onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                        placeholder={pickCopy({ tr: 'Şirket Adınız', en: 'Company Name', de: 'Name des Unternehmens', es: 'Nombre de la empresa' })}
                        className="w-full rounded-lg border border-border bg-secondary/50 px-3.5 py-2 text-xs text-text placeholder:text-muted focus:border-primary focus:outline-hidden"
                      />
                    </div>

                    {/* Phone */}
                    <div className="space-y-1.5">
                      <label htmlFor={phoneId} className="text-xs font-semibold text-text">
                        {pickCopy({ tr: 'Telefon Numarası (İsteğe Bağlı)', en: 'Phone Number (Optional)', de: 'Telefonnummer (optional)', es: 'Teléfono (opcional)' })}
                      </label>
                      <input
                        id={phoneId}
                        type="tel"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        placeholder="+90 (5xx) xxx xx xx"
                        className="w-full rounded-lg border border-border bg-secondary/50 px-3.5 py-2 text-xs text-text placeholder:text-muted focus:border-primary focus:outline-hidden"
                      />
                    </div>
                  </div>

                  {/* Budget Dropdown */}
                  <div className="space-y-1.5">
                    <label htmlFor={budgetId} className="text-xs font-semibold text-text">
                      {pickCopy({ tr: 'Tahmini Kampanya Bütçesi', en: 'Estimated Campaign Budget', de: 'Geschätztes Kampagnenbudget', es: 'Presupuesto estimado de la campaña' })}
                    </label>
                    <select
                      id={budgetId}
                      value={formData.budget}
                      onChange={(e) => setFormData({ ...formData, budget: e.target.value })}
                      className="w-full rounded-lg border border-border bg-secondary/50 px-3 py-2 text-xs text-text focus:border-primary focus:outline-hidden"
                    >
                      <option value="under-10k">{pickCopy({ tr: '10.000 ₺ altı (Başlangıç)', en: 'Under $500 (Pilot)', de: 'Unter 500 $ (Pilot)', es: 'Menos de 500 $ (piloto)' })}</option>
                      <option value="10k-25k">{pickCopy({ tr: '10.000 ₺ – 25.000 ₺ (Standart)', en: '$500 – $1,500', de: '500 $ – 1.500 $', es: '500 $ – 1.500 $' })}</option>
                      <option value="25k-50k">{pickCopy({ tr: '25.000 ₺ – 50.000 ₺ (Büyüme)', en: '$1,500 – $3,000', de: '1.500 $ – 3.000 $', es: '1.500 $ – 3.000 $' })}</option>
                      <option value="50k-plus">{pickCopy({ tr: '50.000 ₺ ve üzeri (Geniş Çaplı / Özel)', en: '$3,000+ (Full Takeover)', de: '3.000 $+ (Komplettübernahme)', es: '3.000 $+ (presencia completa)' })}</option>
                    </select>
                  </div>

                  {/* Preferred Formats Checkboxes */}
                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold text-text block">
                      {pickCopy({ tr: 'İlgilendiğiniz Reklam Formatları', en: 'Desired Ad Formats', de: 'Gewünschte Werbeformate', es: 'Formatos de anuncio deseados' })}
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                      {adFormatOptions.map((f) => {
                        const checked = formData.formats.includes(f.id)
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => handleFormatCheckbox(f.id)}
                            className={`flex items-center gap-2 rounded-lg border p-2 text-xs transition cursor-pointer ${
                              checked
                                ? 'border-primary bg-primary/10 text-primary font-semibold'
                                : 'border-border bg-secondary/30 text-muted'
                            }`}
                          >
                            <span className={`size-3.5 rounded border flex items-center justify-center shrink-0 ${
                              checked ? 'border-primary bg-primary text-white' : 'border-border'
                            }`}>
                              {checked && <CheckIcon className="size-2.5" />}
                            </span>
                            <span className="truncate">{f.title}</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {/* Campaign Message / Goals */}
                  <div className="space-y-1.5">
                    <label htmlFor={messageId} className="text-xs font-semibold text-text">
                      {pickCopy({ tr: 'Kampanya Hedefiniz ve Notlarınız', en: 'Campaign Goals / Details', de: 'Kampagnenziele / Details', es: 'Objetivos / detalles de la campaña' })}
                    </label>
                    <textarea
                      id={messageId}
                      rows="3"
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      placeholder={pickCopy({ tr: 'Hedef kitleniz, planlanan kampanya tarihi veya sormak istedikleriniz...', en: 'Describe your goals, timing, or target audience...', de: 'Beschreibe deine Ziele, den Zeitrahmen oder die Zielgruppe...', es: 'Describe tus objetivos, plazos o público objetivo...' })}
                      className="w-full rounded-lg border border-border bg-secondary/50 p-3 text-xs text-text placeholder:text-muted focus:border-primary focus:outline-hidden resize-none"
                    />
                  </div>

                  {/* Submit Button */}
                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-3 text-xs font-semibold !text-white transition hover:bg-primary-hover shadow-sm disabled:opacity-60 cursor-pointer"
                    >
                      {isSubmitting ? (
                        <>
                          <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                          <span>{pickCopy({ tr: 'Talebiniz Gönderiliyor...', en: 'Submitting Request...', de: 'Anfrage wird gesendet...', es: 'Enviando solicitud...' })}</span>
                        </>
                      ) : (
                        <>
                          <SendIcon className="size-3.5" />
                          <span>{pickCopy({ tr: 'Teklif Talebini İlet', en: 'Submit Proposal Request', de: 'Angebotsanfrage senden', es: 'Enviar solicitud de propuesta' })}</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </section>

          {/* 2. FREQUENTLY ASKED QUESTIONS */}
          <section id="ads-faq" className="border-0 sm:border rounded-none sm:rounded-2xl border-border bg-card p-4 sm:p-7 shadow-none sm:shadow-sm space-y-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-text">
                {pickCopy({ tr: 'Sıkça Sorulan Sorular', en: 'Got Questions? We Have Answers', de: 'Fragen? Wir haben Antworten', es: '¿Tienes preguntas? Tenemos respuestas' })}
              </h2>
            </div>

            <div className="divide-y divide-border border-t border-border mt-2">
              {faqs.map((faq, index) => {
                const isOpen = openFaqIndex === index
                return (
                  <div key={index} className="py-3.5">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(isOpen ? -1 : index)}
                      className="flex w-full items-center justify-between gap-4 text-left font-semibold text-xs sm:text-sm text-text transition hover:text-primary cursor-pointer"
                    >
                      <span>{faq.q}</span>
                      <span className={`rounded-md bg-secondary p-1 text-muted transition-transform duration-200 shrink-0 ${isOpen ? 'rotate-180' : ''}`}>
                        <ChevronDownIcon className="size-3.5" />
                      </span>
                    </button>
                    {isOpen && (
                      <p className="mt-2 text-xs leading-relaxed text-muted pr-6 animate-in fade-in duration-200">
                        {faq.a}
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          </section>

          {/* 3. FOOTER CALL TO ACTION BANNER */}
          <section className="border-0 sm:border rounded-none sm:rounded-2xl border-border bg-card p-5 sm:p-8 text-center shadow-none sm:shadow-sm">
            <div className="max-w-xl mx-auto space-y-3">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-text">
                {pickCopy({ tr: 'Markanızı Bugün Büyütmeye Başlayın', en: 'Ready to Elevate Your Brand?', de: 'Bereit, deine Marke voranzubringen?', es: '¿Listo para impulsar tu marca?' })}
              </h2>
              <p className="text-xs sm:text-sm text-muted leading-relaxed">
                {pickCopy({ tr: 'Büyüyen ve özgür içerik üreten canlı topluluğumuzla markanızı tanıştırın. İlk kampanyanızda uzman desteğimizden ücretsiz faydalanın.', en: 'Join leading brands reaching high-value audiences on Nest Social with high-engagement native formats.', de: 'Schließ dich führenden Marken an, die mit interaktionsstarken nativen Formaten wertvolle Zielgruppen auf Nest Social erreichen.', es: 'Únete a las marcas líderes que llegan a audiencias de alto valor en Nest Social con formatos nativos de gran interacción.' })}
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => document.getElementById('ads-lead-form')?.scrollIntoView({ behavior: 'smooth' })}
                  className="rounded-lg bg-primary px-5 py-2.5 text-xs font-semibold !text-white transition hover:bg-primary-hover cursor-pointer"
                >
                  {pickCopy({ tr: 'Özel Teklif İsteyin', en: 'Request a Custom Plan', de: 'Individuellen Plan anfordern', es: 'Solicitar un plan a medida' })}
                </button>
                <Link
                  to={`/${lang}/contact`}
                  className="rounded-lg border border-border bg-secondary px-5 py-2.5 text-xs font-semibold text-text transition hover:bg-secondary-hover"
                >
                  {pickCopy({ tr: 'İletişim Sayfası', en: 'Contact Support', de: 'Support kontaktieren', es: 'Contactar con soporte' })}
                </Link>
              </div>
            </div>
          </section>
        </div>
      </SocialLayout>
    </>
  )
}
