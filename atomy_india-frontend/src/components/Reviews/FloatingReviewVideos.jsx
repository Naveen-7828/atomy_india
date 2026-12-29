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
  const [shareModalData, setShareModalData] = useState(null);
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
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [open]);

  // Upload panel state
  const [showUpload, setShowUpload] = useState(false);
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [uploadCat, setUploadCat] = useState('Health Care');
  const [productId, setProductId] = useState('');
  const [uploadProdQuery, setUploadProdQuery] = useState('');
  const [uploadProdListOpen, setUploadProdListOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadPreviewUrl, setUploadPreviewUrl] = useState('');

  useEffect(() => {
    if (!file) {
      setUploadPreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(file);
    setUploadPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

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
    if (filtered.length === 0) return;
    const clamped = Math.max(0, Math.min(idx, filtered.length - 1));
    if (clamped !== activeIndex) {
      setActiveIndex(clamped);
      setSubMenuOpen(false);
      setDubMenuOpen(false);
      setLang('orig');
      setSubtitleEnabled(false);
      setDubEnabled(false);
      setDubLang('');
      setCurrentTimeSec(0);
      if (dubAudioRef.current) dubAudioRef.current.pause();
    }
    const el = feedRef.current;
    if (el) {
      el.scrollTo({ top: clamped * el.clientHeight, behavior: 'smooth' });
    }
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

  useEffect(() => {
    if (!open || searchMode || showUpload) return;
    const onKeyDown = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        scrollToSlide(activeIndex + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        scrollToSlide(activeIndex - 1);
      } else if (e.key === 'Escape') {
        if (subMenuOpen || dubMenuOpen) {
          setSubMenuOpen(false);
          setDubMenuOpen(false);
        } else {
          setOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, searchMode, showUpload, activeIndex, filtered.length, subMenuOpen, dubMenuOpen]);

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
    const origin = window.location.origin;
    const productUrl = v?.productId
      ? `${origin}/product/${encodeURIComponent(v.productId)}`
      : origin;
    const text = `${v?.title || 'Atomy Product Review'}${v?.productName ? ` — ${v.productName}` : ''}\n${productUrl}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: v?.title || 'Atomy Product', text, url: productUrl });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard?.writeText(productUrl);
      onToast && onToast('Product link copied!', 'success');
    } catch {}
    setShareModalData({
      title: v?.title || 'Atomy Product',
      productName: v?.productName || '',
      url: productUrl,
      text,
    });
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
        <div
          className="frv-backdrop"
          style={{ overscrollBehavior: 'contain' }}
          onWheel={(e) => {
            if (!searchMode) handleFeedWheel(e);
          }}
          onClick={() => {
            if (subMenuOpen || dubMenuOpen) {
              setSubMenuOpen(false);
              setDubMenuOpen(false);
            } else {
              setOpen(false);
            }
          }}
        >
          {/* Top Bar: Close left + Search/Category center + Upload right */}
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: 14,
              left: 16,
              right: 16,
              zIndex: 10005,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              pointerEvents: 'none',
            }}
          >
            <button
              type="button"
              onClick={() => {
                if (searchMode) setSearchMode(false);
                else setOpen(false);
              }}
              style={{
                pointerEvents: 'auto',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '9px 16px',
                borderRadius: 999,
                border: '1px solid rgba(255,255,255,0.22)',
                background: 'rgba(15,23,42,0.88)',
                color: '#ffffff',
                fontSize: 13,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <span>{searchMode ? '← Reels' : '✕ Close'}</span>
            </button>

            <div
              style={{
                pointerEvents: 'auto',
                display: 'flex',
                gap: 8,
                alignItems: 'center',
                background: 'rgba(15,23,42,0.88)',
                padding: '6px 12px',
                borderRadius: 999,
                border: '1px solid rgba(255,255,255,0.16)',
                flex: '0 1 520px',
                width: '100%',
              }}
            >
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
                style={{ flex: 1, minWidth: 150, borderRadius: 999 }}
              />
              <select
                className="frv-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                style={{ borderRadius: 999 }}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c === 'ALL' ? 'All Categories' : c}
                  </option>
                ))}
              </select>
            </div>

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
              style={{ pointerEvents: 'auto', padding: '9px 18px', borderRadius: 999, fontSize: 13.5 }}
            >
              {showUpload ? 'Cancel' : '+ Upload'}
            </button>
          </div>

          {showUpload && (
            <form
              className="frv-upload-form"
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleUploadSubmit}
              style={{ position: 'fixed', top: 68, right: 16, zIndex: 10010, width: 340, borderRadius: 14 }}
            >
              <input
                type="file"
                accept="video/*"
                className="frv-input"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                required
              />
              {uploadPreviewUrl && (
                <div style={{ borderRadius: 10, overflow: 'hidden', background: '#000', height: 170, border: '1px solid #334155' }}>
                  <video
                    src={uploadPreviewUrl}
                    controls
                    muted
                    playsInline
                    preload="metadata"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                </div>
              )}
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
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  className="frv-input"
                  placeholder="Search & select product..."
                  value={uploadProdQuery}
                  onFocus={() => setUploadProdListOpen(true)}
                  onChange={(e) => {
                    setUploadProdQuery(e.target.value);
                    setUploadProdListOpen(true);
                  }}
                />
                {uploadProdListOpen && (
                  <div style={{ position: 'absolute', left: 0, right: 0, bottom: '100%', marginBottom: 4, maxHeight: 190, overflowY: 'auto', background: '#0f172a', border: '1px solid #334155', borderRadius: 10, boxShadow: '0 10px 25px rgba(0,0,0,0.45)', zIndex: 30 }}>
                    {products
                      .filter((p) => {
                        const q = uploadProdQuery.trim().toLowerCase();
                        if (!q) return true;
                        return String(p.name || '').toLowerCase().includes(q) || String(p.id || '').toLowerCase().includes(q);
                      })
                      .map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setProductId(p.id);
                            setUploadProdQuery(p.name || p.id);
                            setUploadProdListOpen(false);
                          }}
                          style={{ width: '100%', textAlign: 'left', padding: '8px 12px', border: 'none', borderBottom: '1px solid #1e293b', background: String(productId) === String(p.id) ? '#1e3a8a' : 'transparent', color: '#fff', fontSize: 12.5, fontWeight: String(productId) === String(p.id) ? 700 : 500, cursor: 'pointer' }}
                        >
                          {p.name}
                        </button>
                      ))}
                  </div>
                )}
              </div>
              <button type="submit" className="frv-upload-btn" disabled={uploading}>
                {uploading ? 'Uploading...' : 'Post Review Video'}
              </button>
            </form>
          )}

          {searchMode ? (
            <div
              className="frv-modal frv-modal-grid"
              onClick={(e) => e.stopPropagation()}
              style={{ marginTop: 52, height: 'calc(100vh - 88px)' }}
            >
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
            </div>
          ) : (() => {
            const v = filtered[activeIndex] || filtered[0] || null;
            if (!v) {
              return (
                <div
                  className="frv-modal"
                  onClick={(e) => e.stopPropagation()}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8', marginTop: 44 }}
                >
                  {loading ? 'Loading review videos...' : 'No matching review videos found.'}
                </div>
              );
            }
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
            const activeCaption = getActiveCaption(v);
            const isTranslating = translatingId === id;
            const isDubbing = dubbingId === id;
            const dubbedUrl =
              dubEnabled && activeDubTrack?.dubbedAudioUrl
                ? resolveReviewVideoUrl(activeDubTrack.dubbedAudioUrl)
                : '';

            return (
              <div
                onClick={(e) => e.stopPropagation()}
                onWheel={handleFeedWheel}
                style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 22, width: '100%', maxWidth: 1120, marginTop: 44 }}
              >
                {/* Left Column (Outside Video): Author, Title, View Product */}
                <div style={{ width: 280, color: '#fff', display: 'flex', flexDirection: 'column', gap: 10, paddingBottom: 72 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ width: 34, height: 34, borderRadius: '999px', background: isCust ? '#16A34A' : '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 14 }}>
                      {(v.authorName || 'A').charAt(0).toUpperCase()}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 13.5, fontWeight: 700 }}>{v.authorName || 'Atomy Member'}</span>
                      <span className="frv-role-badge" style={{ backgroundColor: isCust ? '#16A34A' : '#08267E' }}>
                        {isCust ? 'Verified Customer' : 'FIC Partner'}
                      </span>
                    </div>
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 800, lineHeight: 1.3 }}>{displayTitle}</div>
                  {v.description && (
                    <div style={{ fontSize: 13, color: '#cbd5e1', lineHeight: 1.4 }}>{v.description}</div>
                  )}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 }}>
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
                    <span style={{ fontSize: 12, color: '#94a3b8', fontWeight: 600 }}>
                      {activeIndex + 1} / {filtered.length}
                    </span>
                  </div>
                </div>

                {/* Center Column: Clean 9:16 Video Frame */}
                <div
                  className="frv-modal"
                  style={{ width: 410, height: 'calc(100vh - 88px)', maxHeight: 740, position: 'relative', flexShrink: 0, borderRadius: 14, overflow: 'hidden', background: '#000' }}
                >
                  {mediaUrl ? (
                    <video
                      ref={(el) => {
                        videoRefs.current[activeIndex] = el;
                      }}
                      key={mediaUrl}
                      className="frv-media"
                      src={mediaUrl}
                      controls
                      autoPlay
                      loop
                      playsInline
                      muted={Boolean(dubbedUrl)}
                      preload="auto"
                      onPlay={() => {
                        const vidEl = videoRefs.current[activeIndex];
                        const audEl = dubAudioRef.current;
                        if (audEl && dubbedUrl && vidEl) {
                          try {
                            if (audEl.duration && vidEl.currentTime < audEl.duration) {
                              audEl.currentTime = vidEl.currentTime;
                            }
                          } catch {}
                          audEl.play().catch(() => {});
                        }
                      }}
                      onPause={() => {
                        if (dubAudioRef.current) dubAudioRef.current.pause();
                      }}
                      onSeeked={(e) => {
                        const audEl = dubAudioRef.current;
                        if (audEl && dubbedUrl) {
                          const t = e.currentTarget.currentTime || 0;
                          try {
                            if (!audEl.duration || t < audEl.duration) {
                              audEl.currentTime = t;
                            }
                          } catch {}
                        }
                      }}
                      onTimeUpdate={(e) => {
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
                      }}
                    />
                  ) : (
                    <img
                      className="frv-media"
                      src={v.productImage || linkedProd?.image || ''}
                      alt={v.title}
                    />
                  )}
                  {dubbedUrl && (
                    <audio
                      ref={dubAudioRef}
                      src={dubbedUrl}
                      preload="auto"
                      autoPlay
                      onLoadedMetadata={(e) => {
                        const vidEl = videoRefs.current[activeIndex];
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
                  {(activeCaption || isTranslating || isDubbing || translateError) && (
                    <div
                      className="frv-subtitle-box"
                      style={{ position: 'absolute', left: 14, right: 14, bottom: 58, zIndex: 5 }}
                    >
                      {isDubbing
                        ? 'Generating AI voice dubbing...'
                        : isTranslating
                          ? 'Generating AI subtitles...'
                          : activeCaption || translateError}
                    </div>
                  )}
                </div>

                {/* Right Column (Outside Video): Vertical Action Rail (matches left width 280 so video stays dead-center) */}
                <div style={{ width: 280, position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', paddingBottom: 72, color: '#fff' }}>
                  <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
                    <button
                      type="button"
                      className="frv-rail-btn"
                      aria-label="Like video"
                      onClick={() => handleLike(v)}
                      style={{ color: isLiked ? '#ef4444' : '#ffffff', background: 'transparent', border: 'none' }}
                    >
                      {isLiked ? '♥' : '♡'}
                    </button>
                    <span className="frv-rail-label" style={{ marginTop: -12 }}>{likes}</span>

                    <button
                      type="button"
                      className="frv-rail-btn"
                      aria-label="Share video"
                      onClick={() => handleShare(v)}
                      style={{ background: 'transparent', border: 'none' }}
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="18" cy="5" r="3" />
                        <circle cx="6" cy="12" r="3" />
                        <circle cx="18" cy="19" r="3" />
                        <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                        <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                      </svg>
                    </button>
                    <span className="frv-rail-label" style={{ marginTop: -12 }}>Share</span>

                    <button
                      type="button"
                      className="frv-rail-btn"
                      aria-label="Subtitles"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDubMenuOpen(false);
                        setSubMenuOpen((prev) => !prev);
                      }}
                      style={{ color: subtitleEnabled ? '#f59e0b' : '#ffffff', background: 'transparent', border: 'none' }}
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="2" y="5" width="20" height="14" rx="2" />
                        <path d="M7 15h4M15 15h2M7 11h2M13 11h4" />
                      </svg>
                    </button>
                    <span className="frv-rail-label" style={{ marginTop: -12 }}>Subtitle</span>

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
                          style={{ color: dubEnabled ? '#10b981' : '#ffffff', background: 'transparent', border: 'none' }}
                        >
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                            <path d="m5 8 6 6" />
                            <path d="m4 14 6-6 2-3" />
                            <path d="M2 5h12" />
                            <path d="M7 2h1" />
                            <path d="m22 22-5-10-5 10" />
                            <path d="M14 18h6" />
                          </svg>
                        </button>
                        <span className="frv-rail-label" style={{ marginTop: -12 }}>Dub</span>
                      </>
                    )}

                    {subMenuOpen && (
                      <div className="frv-more-menu" style={{ left: 52, right: 'auto', bottom: 48 }} onClick={(e) => e.stopPropagation()}>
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

                    {dubMenuOpen && !id.startsWith('sample-') && (
                      <div className="frv-more-menu" style={{ left: 52, right: 'auto', bottom: 8 }} onClick={(e) => e.stopPropagation()}>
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
                  </div>
                </div>

                {/* Fixed Middle-Right Circular Up/Down Navigation Arrows */}
                <div
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    position: 'fixed',
                    right: 24,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    zIndex: 10050,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                  }}
                >
                  <button
                    type="button"
                    disabled={activeIndex <= 0}
                    onClick={() => scrollToSlide(activeIndex - 1)}
                    aria-label="Previous video"
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: '999px',
                      border: '1px solid rgba(255,255,255,0.14)',
                      background: 'rgba(30, 41, 59, 0.9)',
                      color: '#ffffff',
                      fontSize: 18,
                      fontWeight: 800,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: activeIndex <= 0 ? 'not-allowed' : 'pointer',
                      opacity: activeIndex <= 0 ? 0.35 : 1,
                      boxShadow: '0 6px 16px rgba(0,0,0,0.35)',
                    }}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={activeIndex >= filtered.length - 1}
                    onClick={() => scrollToSlide(activeIndex + 1)}
                    aria-label="Next video"
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: '999px',
                      border: '1px solid rgba(255,255,255,0.14)',
                      background: 'rgba(30, 41, 59, 0.9)',
                      color: '#ffffff',
                      fontSize: 18,
                      fontWeight: 800,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: activeIndex >= filtered.length - 1 ? 'not-allowed' : 'pointer',
                      opacity: activeIndex >= filtered.length - 1 ? 0.35 : 1,
                      boxShadow: '0 6px 16px rgba(0,0,0,0.35)',
                    }}
                  >
                    ↓
                  </button>
                </div>
              </div>
            );
          })()}

          {shareModalData && (
            <div
              onClick={() => setShareModalData(null)}
              style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.65)', zIndex: 10060, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{ background: '#0f172a', border: '1px solid #334155', borderRadius: 16, padding: 20, width: '100%', maxWidth: 400, color: '#fff', display: 'flex', flexDirection: 'column', gap: 12 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: 16 }}>Share Product Link</strong>
                  <button type="button" onClick={() => setShareModalData(null)} style={{ border: 'none', background: 'transparent', color: '#94a3b8', fontSize: 18, cursor: 'pointer' }}>×</button>
                </div>
                {shareModalData.productName && (
                  <div style={{ fontSize: 13, color: '#cbd5e1', fontWeight: 600 }}>{shareModalData.productName}</div>
                )}
                <input
                  type="text"
                  readOnly
                  value={shareModalData.url}
                  onFocus={(e) => e.target.select()}
                  style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: 8, border: '1px solid #334155', background: '#1e293b', color: '#93c5fd', fontSize: 12.5 }}
                />
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard?.writeText(shareModalData.url);
                        onToast && onToast('Product link copied!', 'success');
                      } catch {}
                    }}
                    style={{ flex: 1, padding: '9px 12px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
                  >
                    Copy Link
                  </button>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(shareModalData.text)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ flex: 1, padding: '9px 12px', borderRadius: 8, background: '#16a34a', color: '#fff', fontSize: 13, fontWeight: 700, textDecoration: 'none', textAlign: 'center' }}
                  >
                    WhatsApp
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
