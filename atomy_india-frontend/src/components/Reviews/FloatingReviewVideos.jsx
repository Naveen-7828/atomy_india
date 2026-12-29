import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchReviewVideos,
  uploadReviewVideo,
  toggleLikeReviewVideo,
  translateReviewVideo,
  dubReviewVideo,
  resolveReviewVideoUrl,
} from '../../services/api';
import './FloatingReviewVideos.css';

const CATEGORIES = ['ALL', 'HemoHIM', 'Health Care', 'Beauty', 'Personal Care', 'Food'];
const LANG_OPTIONS = [
  { code: 'orig', label: 'Original' },
  { code: 'en', label: 'English' },
  { code: 'ta', label: 'தமிழ்' },
  { code: 'hi', label: 'हिंदी' },
];

const getLangLabel = (v, code) => {
  const orig = String(v?.originalLanguage || '').trim().toLowerCase();
  const base = code === 'en' ? 'English' : code === 'ta' ? 'தமிழ்' : code === 'hi' ? 'हिंदी' : 'Original';
  if (code === 'orig') {
    if (orig === 'ta' || orig === 'hi' || orig === 'en') {
      const origBase = orig === 'en' ? 'English' : orig === 'ta' ? 'தமிழ்' : 'हिंदी';
      return `${origBase} (Original)`;
    }
    return 'Original';
  }
  return orig === code ? `${base} (Original)` : base;
};

export default function FloatingReviewVideos({
  products = [],
  currentUser = null,
  currentView = 'home',
  onProductClick,
  onSignInRequired,
  onToast,
}) {
  const [open, setOpen] = useState(false);
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [likedIds, setLikedIds] = useState({});
  const [activeIndex, setActiveIndex] = useState(0);
  const [searchMode, setSearchMode] = useState(false);
  const [lang, setLang] = useState('orig'); // 'orig' | 'en' | 'ta' | 'hi'
  const [subtitleEnabled, setSubtitleEnabled] = useState(false);
  const [dubEnabled, setDubEnabled] = useState(false);
  const [dubLang, setDubLang] = useState('');
  const [dubbingId, setDubbingId] = useState('');
  const [subMenuOpen, setSubMenuOpen] = useState(false);
  const [dubMenuOpen, setDubMenuOpen] = useState(false);
  const [translatingId, setTranslatingId] = useState('');
  const [translateError, setTranslateError] = useState('');
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const feedRef = useRef(null);
  const videoRefs = useRef([]);
  const dubAudioRef = useRef(null);
  const lastWheelRef = useRef(0);
  const lastVideoTimeRef = useRef(0);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  // Upload panel state
  const [showUpload, setShowUpload] = useState(false);
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [uploadCat, setUploadCat] = useState('Health Care');
  const [productId, setProductId] = useState('');
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!open) {
      videoRefs.current.forEach((el) => {
        if (el && !el.paused) el.pause();
      });
      setSearchMode(false);
      return;
    }
    setActiveIndex(0);
    setLoading(true);
    fetchReviewVideos()
      .then((list) => setVideos(list))
      .finally(() => setLoading(false));
  }, [open]);

  useEffect(() => {
    if (!open || searchMode) {
      videoRefs.current.forEach((el) => {
        if (el && !el.paused) el.pause();
      });
      if (dubAudioRef.current) dubAudioRef.current.pause();
      return;
    }
    videoRefs.current.forEach((el, idx) => {
      if (!el) return;
      if (idx === activeIndex) {
        el.play().catch(() => {});
      } else {
        el.pause();
      }
    });
  }, [activeIndex, open, searchMode, videos.length, search, category]);

  const handleFeedScroll = () => {
    const el = feedRef.current;
    if (!el || !el.clientHeight) return;
    const idx = Math.round(el.scrollTop / el.clientHeight);
    if (idx !== activeIndex) {
      setActiveIndex(idx);
      setSubMenuOpen(false);
      setDubMenuOpen(false);
      setLang('orig');
      setSubtitleEnabled(false);
      setDubEnabled(false);
      setDubLang('');
      setCurrentTimeSec(0);
    }
  };

  const scrollToSlide = (idx) => {
    const el = feedRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(idx, filtered.length - 1));
    el.scrollTo({ top: clamped * el.clientHeight, behavior: 'smooth' });
    setActiveIndex(clamped);
  };

  const handleFeedWheel = (e) => {
    if (Math.abs(e.deltaY) < 8) return;
    e.stopPropagation();
    const now = Date.now();
    if (now - lastWheelRef.current < 320) return;
    lastWheelRef.current = now;
    scrollToSlide(activeIndex + (e.deltaY > 0 ? 1 : -1));
  };

  const filtered = useMemo(() => {
    return videos.filter((v) => {
      if (category !== 'ALL' && !String(v.category || '').toLowerCase().includes(category.toLowerCase())) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${v.title || ''} ${v.description || ''} ${v.productName || ''} ${v.authorName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [videos, category, search]);

  if (currentView !== 'home') return null;

  const handleLike = async (v) => {
    const id = String(v.id || '');
    const wasLiked = Boolean(likedIds[id]);
    setLikedIds((prev) => ({ ...prev, [id]: !wasLiked }));
    if (!id.startsWith('sample-')) {
      const updated = await toggleLikeReviewVideo(id, !wasLiked);
      if (updated && updated.likesCount != null) {
        setVideos((prev) =>
          prev.map((item) => (String(item.id) === id ? { ...item, likesCount: updated.likesCount } : item))
        );
      }
    }
  };

  const handleShare = async (v) => {
    const url = resolveReviewVideoUrl(v.videoUrl);
    const text = `${v.title || 'Atomy Review Video'} — ${v.productName || ''}${url ? ` (${url})` : ''}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: v.title, text, url: url || window.location.href });
        return;
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(text);
      onToast && onToast('Review video details copied!', 'success');
    } catch {}
  };

  const handleToggleDubbing = async (v, overrideLang = null) => {
    const next = overrideLang ? true : !dubEnabled;
    const orig = String(v.originalLanguage || '').trim().toLowerCase();
    const targetLang = overrideLang || dubLang || (lang !== 'orig' ? lang : (orig === 'ta' ? 'en' : 'ta'));
    if (orig && targetLang === orig) {
      setDubEnabled(false);
      setDubLang(targetLang);
      if (dubAudioRef.current) dubAudioRef.current.pause();
      return;
    }
    setDubEnabled(next);
    if (!next) {
      if (dubAudioRef.current) dubAudioRef.current.pause();
      return;
    }
    setDubLang(targetLang);
    const id = String(v.id || '');
    if (id.startsWith('sample-')) return;
    if (v.translations?.[targetLang]?.dubbedAudioUrl) return;
    setDubbingId(id);
    setTranslateError('');
    try {
      const updated = await dubReviewVideo(id, targetLang);
      if (updated && updated.translations) {
        setVideos((prev) =>
          prev.map((item) =>
            String(item.id) === id
              ? {
                  ...item,
                  originalLanguage: updated.originalLanguage || item.originalLanguage,
                  translations: updated.translations,
                }
              : item
          )
        );
      }
    } catch (err) {
      const msg = err.message || 'Voice dubbing failed';
      setTranslateError(msg);
      setDubEnabled(false);
    } finally {
      setDubbingId('');
    }
  };

  const handleToggleSubtitle = async (v) => {
    const next = !subtitleEnabled;
    setSubtitleEnabled(next);
    if (!next) return;
    const targetLang = lang === 'orig' ? (v.originalLanguage || 'en') : lang;
    await handleSelectLanguage(v, targetLang, true);
  };

  const handleSelectLanguage = async (v, targetLang, enableSub = true) => {
    if (!targetLang) return;
    setLang(targetLang);
    if (enableSub) setSubtitleEnabled(true);
    setTranslateError('');
    if (targetLang === 'orig') {
      setSubtitleEnabled(false);
      return;
    }
    const id = String(v.id || '');
    const existing = v.translations?.[targetLang];
    if (!existing && !id.startsWith('sample-')) {
      setTranslatingId(id);
      try {
        const updated = await translateReviewVideo(id);
        if (updated && updated.translations) {
          setVideos((prev) =>
            prev.map((item) =>
              String(item.id) === id
                ? {
                    ...item,
                    originalLanguage: updated.originalLanguage || item.originalLanguage,
                    translations: updated.translations,
                  }
                : item
            )
          );
        }
      } catch (err) {
        const msg = err.message || 'AI translation unavailable';
        setTranslateError(msg);
        onToast && onToast(msg, 'error');
      } finally {
        setTranslatingId('');
      }
    }
  };

  const getActiveCaption = (v) => {
    if (!subtitleEnabled || lang === 'orig') return '';
    const track = v.translations?.[lang];
    const caps = Array.isArray(track?.captions) ? track.captions : [];
    const hit = caps.find((c) => currentTimeSec >= Number(c.startSec || 0) && currentTimeSec <= Number(c.endSec || 0));
    return hit?.text || (caps.length > 0 && currentTimeSec === 0 ? caps[0].text : '');
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!file || !title.trim()) {
      onToast && onToast('Please choose a video file and enter a title.', 'error');
      return;
    }
    const chosenProd = products.find((p) => p.id === productId) || products[0] || {};
    setUploading(true);
    try {
      const saved = await uploadReviewVideo({
        file,
        title: title.trim(),
        description: desc.trim(),
        productId: chosenProd.id || '',
        productName: chosenProd.name || '',
        productImage: chosenProd.image || '',
        category: uploadCat,
        authorId: currentUser?.id || currentUser?.email || '',
        authorName: currentUser?.name || currentUser?.fullName || 'Verified Customer',
        authorRole: 'CUSTOMER',
      });
      setVideos((prev) => [saved, ...prev]);
      setShowUpload(false);
      setFile(null);
      setTitle('');
      setDesc('');
      onToast && onToast('Review video uploaded! Visible to Customers & Partners.', 'success');
    } catch (err) {
      onToast && onToast(err.message || 'Upload failed', 'error');
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className="frv-floating-btn"
        onClick={() => setOpen(true)}
        aria-label="Open Review Videos"
      >
        <span className="frv-pulse-dot" />
        <span>▶ Review Vdo&apos;s</span>
      </button>

      {open && (
        <div className="frv-backdrop" onClick={() => setOpen(false)}>
          <div
            className={`frv-modal${searchMode ? ' frv-modal-grid' : ''}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="frv-header">
              {searchMode && (
                <button
                  type="button"
                  className="frv-back-btn"
                  onClick={() => setSearchMode(false)}
                >
                  ← Reels
                </button>
              )}
              <input
                type="text"
                className="frv-search"
                placeholder="Search videos or products..."
                value={search}
                onFocus={() => setSearchMode(true)}
                onChange={(e) => {
                  setSearch(e.target.value);
                  if (!searchMode) setSearchMode(true);
                }}
              />
              <select
                className="frv-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c === 'ALL' ? 'All Categories' : c}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="frv-upload-btn"
                onClick={() => {
                  if (!currentUser) {
                    setOpen(false);
                    onSignInRequired && onSignInRequired();
                    return;
                  }
                  setShowUpload((prev) => !prev);
                }}
              >
                {showUpload ? 'Cancel' : '+ Upload'}
              </button>
              <button type="button" className="frv-close-btn" onClick={() => setOpen(false)}>
                ×
              </button>
            </div>

            {showUpload && (
              <form className="frv-upload-form" onSubmit={handleUploadSubmit}>
                <input
                  type="file"
                  accept="video/*"
                  className="frv-input"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  required
                />
                <input
                  type="text"
                  className="frv-input"
                  placeholder="Video title..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
                <input
                  type="text"
                  className="frv-input"
                  placeholder="Short description..."
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                />
                <select
                  className="frv-input"
                  value={uploadCat}
                  onChange={(e) => setUploadCat(e.target.value)}
                >
                  {CATEGORIES.filter((c) => c !== 'ALL').map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <select
                  className="frv-input"
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                >
                  <option value="">Link Product...</option>
                  {products.slice(0, 60).map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
                <button type="submit" className="frv-upload-btn" disabled={uploading}>
                  {uploading ? 'Uploading...' : 'Post Review Video'}
                </button>
              </form>
            )}

            {searchMode ? (
              <div className="frv-grid-body">
                {loading && filtered.length === 0 ? (
                  <div style={{ color: '#94A3B8', padding: 24 }}>Loading review videos...</div>
                ) : filtered.length === 0 ? (
                  <div style={{ color: '#94A3B8', padding: 24 }}>No matching review videos found.</div>
                ) : (
                  filtered.map((v, idx) => {
                    const id = String(v.id || '');
                    const mediaUrl = resolveReviewVideoUrl(v.videoUrl);
                    const isCust = String(v.authorRole || '').toUpperCase() === 'CUSTOMER';
                    const linkedProd = products.find((p) => p.id === v.productId);
                    const likes = Number(v.likesCount || 0) + (likedIds[id] && id.startsWith('sample-') ? 1 : 0);
                    return (
                      <button
                        key={id}
                        type="button"
                        className="frv-grid-card"
                        onClick={() => {
                          setSearchMode(false);
                          setActiveIndex(idx);
                          requestAnimationFrame(() => {
                            const el = feedRef.current;
                            if (el) el.scrollTo({ top: idx * el.clientHeight, behavior: 'auto' });
                          });
                        }}
                      >
                        <div className="frv-grid-thumb-wrap">
                          {mediaUrl ? (
                            <video
                              className="frv-grid-thumb"
                              src={mediaUrl}
                              muted
                              playsInline
                              preload="metadata"
                            />
                          ) : (
                            <img
                              className="frv-grid-thumb"
                              src={v.productImage || linkedProd?.image || ''}
                              alt={v.title}
                            />
                          )}
                          <span className="frv-grid-play">▶ {likes}</span>
                        </div>
                        <div className="frv-grid-meta">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span style={{ fontSize: 11, color: '#94A3B8', fontWeight: 700 }}>
                              {v.authorName || 'Atomy Member'}
                            </span>
                            <span
                              className="frv-role-badge"
                              style={{ backgroundColor: isCust ? '#16A34A' : '#08267E' }}
                            >
                              {isCust ? 'Verified Customer' : 'FIC Partner'}
                            </span>
                          </div>
                          <div style={{ fontSize: 13.5, fontWeight: 800, lineHeight: 1.25 }}>{v.title}</div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            ) : (
              <div
                className="frv-body"
                ref={feedRef}
                onScroll={handleFeedScroll}
                onWheel={handleFeedWheel}
              >
              {loading && filtered.length === 0 ? (
                <div style={{ color: '#94A3B8', padding: 24 }}>Loading review videos...</div>
              ) : filtered.length === 0 ? (
                <div style={{ color: '#94A3B8', padding: 24 }}>No matching review videos found.</div>
              ) : (
                filtered.map((v, idx) => {
                  const id = String(v.id || '');
                  const mediaUrl = resolveReviewVideoUrl(v.videoUrl);
                  const isCust = String(v.authorRole || '').toUpperCase() === 'CUSTOMER';
                  const isLiked = Boolean(likedIds[id]);
                  const likes = Number(v.likesCount || 0) + (isLiked && id.startsWith('sample-') ? 1 : 0);
                  const linkedProd = products.find((p) => p.id === v.productId);
                  const activeTrack = lang !== 'orig' ? v.translations?.[lang] : null;
                  const dubTrackKey = dubLang || (lang !== 'orig' ? lang : '');
                  const activeDubTrack = dubTrackKey ? v.translations?.[dubTrackKey] : null;
                  const displayTitle = activeTrack?.title || activeDubTrack?.title || v.title;
                  const activeCaption = idx === activeIndex ? getActiveCaption(v) : '';
                  const isTranslating = translatingId === id;
                  const isDubbing = dubbingId === id;
                  const dubbedUrl =
                    dubEnabled && idx === activeIndex && activeDubTrack?.dubbedAudioUrl
                      ? resolveReviewVideoUrl(activeDubTrack.dubbedAudioUrl)
                      : '';

                  return (
                    <div key={id} className="frv-card">
                      {mediaUrl ? (
                        <video
                          ref={(el) => {
                            videoRefs.current[idx] = el;
                          }}
                          className="frv-media"
                          src={mediaUrl}
                          controls
                          loop
                          playsInline
                          muted={Boolean(dubbedUrl)}
                          preload="metadata"
                          onPlay={() => {
                            const vidEl = videoRefs.current[idx];
                            const audEl = dubAudioRef.current;
                            if (idx === activeIndex && audEl && dubbedUrl && vidEl) {
                              try {
                                if (audEl.duration && vidEl.currentTime < audEl.duration) {
                                  audEl.currentTime = vidEl.currentTime;
                                }
                              } catch {}
                              audEl.play().catch(() => {});
                            }
                          }}
                          onPause={() => {
                            if (idx === activeIndex && dubAudioRef.current) {
                              dubAudioRef.current.pause();
                            }
                          }}
                          onSeeked={(e) => {
                            const audEl = dubAudioRef.current;
                            if (idx === activeIndex && audEl && dubbedUrl) {
                              const t = e.currentTarget.currentTime || 0;
                              try {
                                if (!audEl.duration || t < audEl.duration) {
                                  audEl.currentTime = t;
                                }
                              } catch {}
                            }
                          }}
                          onTimeUpdate={(e) => {
                            if (idx === activeIndex) {
                              const t = e.currentTarget.currentTime || 0;
                              const prevT = lastVideoTimeRef.current;
                              lastVideoTimeRef.current = t;
                              if (subtitleEnabled && lang !== 'orig') {
                                setCurrentTimeSec(t);
                              }
                              const audEl = dubAudioRef.current;
                              if (audEl && dubbedUrl && audEl.duration) {
                                const looped = t < 0.8 && prevT > 2.0;
                                if (looped) {
                                  try { audEl.currentTime = t; } catch {}
                                  if (!e.currentTarget.paused) audEl.play().catch(() => {});
                                } else if (!audEl.paused) {
                                  if (t >= audEl.duration) {
                                    audEl.pause();
                                  } else if (Math.abs((audEl.currentTime || 0) - t) > 0.35) {
                                    try { audEl.currentTime = t; } catch {}
                                  }
                                }
                              }
                            }
                          }}
                        />
                      ) : (
                        <img
                          className="frv-media"
                          src={v.productImage || linkedProd?.image || ''}
                          alt={v.title}
                        />
                      )}
                      <div className="frv-reel-gradient" />

                      <div className="frv-right-rail">
                        {idx > 0 && (
                          <button
                            type="button"
                            className="frv-rail-btn"
                            aria-label="Previous video"
                            onClick={() => scrollToSlide(idx - 1)}
                          >
                            ↑
                          </button>
                        )}
                        <button
                          type="button"
                          className="frv-rail-btn"
                          aria-label="Like video"
                          onClick={() => handleLike(v)}
                          style={{ color: isLiked ? '#ef4444' : '#ffffff' }}
                        >
                          {isLiked ? '♥' : '♡'}
                        </button>
                        <span className="frv-rail-label">{likes}</span>
                        <button
                          type="button"
                          className="frv-rail-btn"
                          aria-label="Share video"
                          onClick={() => handleShare(v)}
                        >
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="18" cy="5" r="3" />
                            <circle cx="6" cy="12" r="3" />
                            <circle cx="18" cy="19" r="3" />
                            <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                            <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                          </svg>
                        </button>
                        <span className="frv-rail-label">Share</span>
                        <button
                          type="button"
                          className="frv-rail-btn"
                          aria-label="Subtitles"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDubMenuOpen(false);
                            setSubMenuOpen((prev) => !prev);
                          }}
                          style={{
                            borderColor: subtitleEnabled ? '#f59e0b' : undefined,
                            color: subtitleEnabled ? '#f59e0b' : '#ffffff',
                          }}
                        >
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="2" y="5" width="20" height="14" rx="2" />
                            <path d="M7 15h4M15 15h2M7 11h2M13 11h4" />
                          </svg>
                        </button>
                        <span className="frv-rail-label">Subtitle</span>
                        {!id.startsWith('sample-') && (
                          <>
                            <button
                              type="button"
                              className="frv-rail-btn"
                              aria-label="Voice dubbing language"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSubMenuOpen(false);
                                setDubMenuOpen((prev) => !prev);
                              }}
                              style={{
                                borderColor: dubEnabled ? '#10b981' : undefined,
                                color: dubEnabled ? '#10b981' : '#ffffff',
                              }}
                            >
                              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                                <path d="m5 8 6 6" />
                                <path d="m4 14 6-6 2-3" />
                                <path d="M2 5h12" />
                                <path d="M7 2h1" />
                                <path d="m22 22-5-10-5 10" />
                                <path d="M14 18h6" />
                              </svg>
                            </button>
                            <span className="frv-rail-label">Dub</span>
                          </>
                        )}
                        {idx < filtered.length - 1 && (
                          <button
                            type="button"
                            className="frv-rail-btn"
                            aria-label="Next video"
                            onClick={() => scrollToSlide(idx + 1)}
                          >
                            ↓
                          </button>
                        )}
                      </div>

                      {subMenuOpen && idx === activeIndex && (
                        <div className="frv-more-menu" onClick={(e) => e.stopPropagation()}>
                          <div className="frv-more-section">
                            <div className="frv-more-row">
                              <span className="frv-more-title">Subtitle</span>
                              <button
                                type="button"
                                className={`frv-toggle-pill${subtitleEnabled ? ' on' : ''}`}
                                onClick={() => handleToggleSubtitle(v)}
                              >
                                {subtitleEnabled ? 'ON' : 'OFF'}
                              </button>
                            </div>
                            <select
                              className={`frv-lang-select${subtitleEnabled ? ' translated' : ''}`}
                              value={subtitleEnabled && lang !== 'orig' ? lang : ''}
                              onChange={(e) => handleSelectLanguage(v, e.target.value, true)}
                              aria-label="Select subtitle language"
                            >
                              <option value="" disabled hidden>
                                Subtitle
                              </option>
                              {LANG_OPTIONS.filter((opt) => opt.code !== 'orig').map((opt) => (
                                <option key={opt.code} value={opt.code}>
                                  {getLangLabel(v, opt.code)}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      )}

                      {dubMenuOpen && idx === activeIndex && !id.startsWith('sample-') && (
                        <div className="frv-more-menu" onClick={(e) => e.stopPropagation()}>
                          <div className="frv-more-section">
                            <div className="frv-more-row">
                              <span className="frv-more-title">Voice Dubbing</span>
                              <button
                                type="button"
                                className={`frv-toggle-pill${dubEnabled ? ' on' : ''}`}
                                onClick={() => handleToggleDubbing(v)}
                              >
                                {isDubbing ? '...' : dubEnabled ? 'ON' : 'OFF'}
                              </button>
                            </div>
                            <select
                              className={`frv-lang-select${dubEnabled ? ' translated' : ''}`}
                              value={dubEnabled && dubLang ? dubLang : ''}
                              onChange={(e) => handleToggleDubbing(v, e.target.value)}
                              aria-label="Select voice language"
                            >
                              <option value="" disabled hidden>
                                Language
                              </option>
                              {LANG_OPTIONS.filter((opt) => opt.code !== 'orig').map((opt) => (
                                <option key={opt.code} value={opt.code}>
                                  {getLangLabel(v, opt.code)}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      )}

                      <div className="frv-card-info">
                        {dubbedUrl && (
                          <audio
                            ref={dubAudioRef}
                            src={dubbedUrl}
                            preload="auto"
                            autoPlay
                            onLoadedMetadata={(e) => {
                              const vidEl = videoRefs.current[idx];
                              const audEl = e.currentTarget;
                              if (vidEl && audEl) {
                                const t = vidEl.currentTime || 0;
                                if (!audEl.duration || t < audEl.duration) {
                                  try { audEl.currentTime = t; } catch {}
                                  if (!vidEl.paused) audEl.play().catch(() => {});
                                } else {
                                  audEl.pause();
                                }
                              }
                            }}
                          />
                        )}
                        {(activeCaption || isTranslating || isDubbing || (idx === activeIndex && translateError)) && (
                          <div className="frv-subtitle-box">
                            {isDubbing
                              ? 'Generating AI voice dubbing...'
                              : isTranslating
                                ? 'Generating AI subtitles...'
                                : activeCaption || translateError}
                          </div>
                        )}
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span style={{ fontSize: 12.5, color: '#E2E8F0', fontWeight: 700 }}>
                            {v.authorName || 'Atomy Member'}
                          </span>
                          <span
                            className="frv-role-badge"
                            style={{ backgroundColor: isCust ? '#16A34A' : '#08267E' }}
                          >
                            {isCust ? 'Verified Customer' : 'FIC Partner'}
                          </span>
                        </div>
                        <div style={{ fontSize: 16, fontWeight: 800, lineHeight: 1.25 }}>{displayTitle}</div>
                        {linkedProd && onProductClick && (
                          <button
                            type="button"
                            className="frv-view-btn"
                            onClick={() => {
                              setOpen(false);
                              onProductClick(linkedProd);
                            }}
                          >
                            View Product →
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
