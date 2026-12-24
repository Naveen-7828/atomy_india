import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchReviewVideos,
  uploadReviewVideo,
  toggleLikeReviewVideo,
  resolveReviewVideoUrl,
} from '../../services/api';
import './FloatingReviewVideos.css';

const CATEGORIES = ['ALL', 'HemoHIM', 'Health Care', 'Beauty', 'Personal Care', 'Food'];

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
  const feedRef = useRef(null);
  const videoRefs = useRef([]);
  const lastWheelRef = useRef(0);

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
    if (idx !== activeIndex) setActiveIndex(idx);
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
    e.preventDefault();
    e.stopPropagation();
    const now = Date.now();
    if (now - lastWheelRef.current < 320) return;
    lastWheelRef.current = now;
    scrollToSlide(activeIndex + (e.deltaY > 0 ? 1 : -1));
  };

  const starterVideos = useMemo(() => {
    const findProd = (kw) =>
      products.find((p) => String(p.name || '').toLowerCase().includes(kw)) || products[0] || {};
    const hemo = findProd('hemo');
    const abs = findProd('absolute');
    const fame = findProd('fame');
    return [
      {
        id: 'sample-1',
        title: 'HemoHIM Daily Immunity Guide',
        authorName: '@atomy_india_official',
        authorRole: 'PARTNER',
        category: 'HemoHIM',
        description: 'Daily botanical immunity guide & packaging walkthrough.',
        productId: hemo.id || 'D00101',
        productName: hemo.name || 'HemoHIM *1set',
        productImage: hemo.image || '',
        videoUrl: 'https://flutter.github.io/assets-for-api-docs/assets/videos/butterfly.mp4',
        likesCount: 142,
      },
      {
        id: 'sample-2',
        title: 'Absolute CellActive 6-Step Routine',
        authorName: '@fic_beauty_academy',
        authorRole: 'PARTNER',
        category: 'Beauty',
        description: 'Quick skincare routine walkthrough for territory buyers.',
        productId: abs.id || 'D00207',
        productName: abs.name || 'Absolute Skincare Set',
        productImage: abs.image || '',
        videoUrl: '',
        likesCount: 210,
      },
      {
        id: 'sample-3',
        title: 'The Fame Skincare Customer Review',
        authorName: 'Verified Buyer',
        authorRole: 'CUSTOMER',
        category: 'Beauty',
        description: 'Honest customer review and hydration experience.',
        productId: fame.id || 'D00003',
        productName: fame.name || 'The Fame Skincare Set',
        productImage: fame.image || '',
        videoUrl: '',
        likesCount: 98,
      },
    ];
  }, [products]);

  const filtered = useMemo(() => {
    const all = [...videos, ...starterVideos];
    return all.filter((v) => {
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
  }, [videos, starterVideos, category, search]);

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
                          preload="metadata"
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
                          ↗
                        </button>
                        <span className="frv-rail-label">Share</span>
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

                      <div className="frv-card-info">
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
                        <div style={{ fontSize: 16, fontWeight: 800, lineHeight: 1.25 }}>{v.title}</div>
                        {v.description && (
                          <div style={{ fontSize: 12.5, color: '#CBD5E1', lineHeight: 1.35 }}>
                            {v.description}
                          </div>
                        )}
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
