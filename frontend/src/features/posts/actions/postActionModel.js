const LOCALE_BY_LANG = {
  tr: 'tr-TR',
  en: 'en-US',
  de: 'de-DE',
  es: 'es-ES',
}

const formatterCache = new Map()

function getCompactFormatter(lang) {
  const locale = LOCALE_BY_LANG[lang] || LOCALE_BY_LANG.tr
  if (!formatterCache.has(locale)) {
    formatterCache.set(
      locale,
      new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }),
    )
  }
  return formatterCache.get(locale)
}

/** Short count for an action pill: '' when there is nothing to show. */
export function formatCompactCount(value, lang = 'tr') {
  const count = Number(value)
  if (!Number.isFinite(count) || count <= 0) {
    return ''
  }
  return getCompactFormatter(lang).format(count)
}

const TOGGLE_FIELDS = {
  like: { flag: 'likedByViewer', stat: 'likes' },
  save: { flag: 'savedByViewer', stat: 'saves' },
}

/** The post as it will look once the like/save toggle succeeds. Returns a new object. */
export function applyOptimisticToggle(post, kind) {
  const fields = TOGGLE_FIELDS[kind]
  if (!fields || !post) {
    return post
  }

  const nextFlag = !post[fields.flag]
  const step = nextFlag ? 1 : -1
  const shift = (value) => Math.max(0, (Number(value) || 0) + step)
  const nextPost = {
    ...post,
    [fields.flag]: nextFlag,
    stats: { ...post.stats, [fields.stat]: shift(post.stats?.[fields.stat] ?? post[fields.stat]) },
  }

  // Some payloads carry the count at the top level too; the UI reads that one first.
  if (typeof post[fields.stat] === 'number') {
    nextPost[fields.stat] = shift(post[fields.stat])
  }

  return nextPost
}
