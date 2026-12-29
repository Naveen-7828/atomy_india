import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Image,
  Modal,
  ScrollView,
  ActivityIndicator,
  Share,
  Platform,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { WebView } from 'react-native-webview';
import {
  fetchReviewVideosApi,
  uploadReviewVideoApi,
  toggleLikeReviewVideoApi,
  translateReviewVideoApi,
  dubReviewVideoApi,
  resolveReviewVideoUrl,
} from '../../services/api';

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

function VideoPlayerBox({ url, fallbackImage, isActive, dubbedAudioUrl = '', onTimeUpdate }) {
  const webVideoRef = useRef(null);
  const webAudioRef = useRef(null);
  const webViewRef = useRef(null);
  const lastVideoTimeRef = useRef(0);
  const lastPostTimeRef = useRef(0);
  const [userPaused, setUserPaused] = useState(false);

  useEffect(() => {
    if (!isActive) setUserPaused(false);
    if (Platform.OS === 'web' && webVideoRef.current) {
      if (isActive) {
        webVideoRef.current.play().catch(() => {});
        if (webAudioRef.current && dubbedAudioUrl) {
          webAudioRef.current.play().catch(() => {});
        }
      } else {
        webVideoRef.current.pause();
        if (webAudioRef.current) {
          webAudioRef.current.pause();
          try { webAudioRef.current.currentTime = 0; } catch {}
        }
        try {
          webVideoRef.current.currentTime = 0;
        } catch {}
      }
    } else if (Platform.OS !== 'web' && webViewRef.current) {
      const safeDub = JSON.stringify(dubbedAudioUrl || '');
      webViewRef.current.injectJavaScript(`
        (function(){
          var v=document.getElementById("vid"),a=document.getElementById("dub");
          if(!v)return;
          var dub=${safeDub};
          if(a && a.getAttribute("data-src")!==dub){
            a.setAttribute("data-src",dub);
            if(dub){
              a.src=dub;
              a.load();
              v.muted=true;
            }else{
              a.pause();
              a.removeAttribute("src");
              v.muted=false;
            }
          }else{
            v.muted=!!dub;
          }
          if(${isActive ? 'true' : 'false'}){
            v.play().catch(function(){});
            if(a&&dub&&(!a.duration||v.currentTime<a.duration)){
              try{a.currentTime=v.currentTime||0;}catch(e){}
              a.play().catch(function(){});
            }
          }else{
            v.pause();try{v.currentTime=0;}catch(e){}
            if(a){a.pause();try{a.currentTime=0;}catch(e){}}
          }
        })();true;
      `);
    }
  }, [isActive, dubbedAudioUrl]);

  const togglePlayPause = () => {
    if (Platform.OS === 'web' && webVideoRef.current) {
      if (webVideoRef.current.paused) {
        webVideoRef.current.play().catch(() => {});
        if (webAudioRef.current && dubbedAudioUrl) webAudioRef.current.play().catch(() => {});
        setUserPaused(false);
      } else {
        webVideoRef.current.pause();
        if (webAudioRef.current) webAudioRef.current.pause();
        setUserPaused(true);
      }
    } else if (Platform.OS !== 'web' && webViewRef.current) {
      const next = !userPaused;
      setUserPaused(next);
      webViewRef.current.injectJavaScript(
        next
          ? 'var v=document.getElementById("vid"),a=document.getElementById("dub");if(v)v.pause();if(a)a.pause();true;'
          : 'var v=document.getElementById("vid"),a=document.getElementById("dub");if(v)v.play();if(a&&a.getAttribute("data-src")&&(!a.duration||v.currentTime<a.duration)){try{a.currentTime=v.currentTime||0;}catch(e){}a.play();}true;'
      );
    }
  };

  if (!url) {
    return (
      <View style={styles.backdropFallback}>
        {fallbackImage ? (
          <Image source={{ uri: fallbackImage }} style={styles.backdropImg} resizeMode="cover" />
        ) : null}
        <View style={styles.playCircle}>
          <Ionicons name="play" size={38} color="#FFFFFF" />
        </View>
      </View>
    );
  }

  if (Platform.OS === 'web') {
    return (
      <TouchableOpacity
        activeOpacity={1}
        onPress={togglePlayPause}
        style={styles.videoWrap}
      >
        <video
          ref={webVideoRef}
          src={url}
          playsInline
          loop
          autoPlay={isActive}
          muted={Boolean(dubbedAudioUrl)}
          onPlay={() => setUserPaused(false)}
          onPause={() => setUserPaused(true)}
          onTimeUpdate={(e) => {
            if (isActive) {
              const t = e.currentTarget.currentTime || 0;
              const prevT = lastVideoTimeRef.current;
              lastVideoTimeRef.current = t;
              const now = Date.now();
              if (onTimeUpdate && now - lastPostTimeRef.current >= 220) {
                lastPostTimeRef.current = now;
                onTimeUpdate(t);
              }
              const audEl = webAudioRef.current;
              if (audEl && dubbedAudioUrl && audEl.duration) {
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
          style={{ width: '100%', height: '100%', objectFit: 'cover', backgroundColor: '#000' }}
        />
        {dubbedAudioUrl ? (
          <audio
            ref={webAudioRef}
            src={dubbedAudioUrl}
            autoPlay={isActive}
            onLoadedMetadata={(e) => {
              const vidEl = webVideoRef.current;
              const audEl = e.currentTarget;
              if (vidEl && audEl) {
                const t = vidEl.currentTime || 0;
                if (!audEl.duration || t < audEl.duration) {
                  try { audEl.currentTime = t; } catch {}
                  if (isActive && !vidEl.paused) audEl.play().catch(() => {});
                } else {
                  audEl.pause();
                }
              }
            }}
          />
        ) : null}
        {userPaused && (
          <View style={[styles.playCircle, { position: 'absolute' }]}>
            <Ionicons name="play" size={38} color="#FFFFFF" />
          </View>
        )}
      </TouchableOpacity>
    );
  }

  const html = useMemo(() => `<!DOCTYPE html><html><body style="margin:0;background:#000;display:flex;align-items:center;justify-content:center;height:100vh;overflow:hidden;"><video id="vid" src="${url}" playsinline loop ${isActive ? 'autoplay' : ''} style="width:100%;height:100%;object-fit:cover;"></video><audio id="dub" preload="auto" data-src=""></audio><script>(function(){var v=document.getElementById("vid"),a=document.getElementById("dub"),prevT=0,lastSent=0;if(!v)return;v.addEventListener("play",function(){if(a&&a.getAttribute("data-src")&&(!a.duration||v.currentTime<a.duration)){try{a.currentTime=v.currentTime||0;}catch(e){}a.play().catch(function(){});}});v.addEventListener("pause",function(){if(a)a.pause();});v.addEventListener("seeked",function(){if(a&&a.getAttribute("data-src")){try{if(!a.duration||v.currentTime<a.duration)a.currentTime=v.currentTime||0;}catch(e){}}});v.addEventListener("timeupdate",function(){var t=v.currentTime||0,now=Date.now();if(window.ReactNativeWebView&&now-lastSent>=220){lastSent=now;window.ReactNativeWebView.postMessage(JSON.stringify({type:"time",t:t}));}if(a&&a.getAttribute("data-src")&&a.duration){var looped=t<0.8&&prevT>2.0;if(looped){try{a.currentTime=t;}catch(e){}if(!v.paused)a.play().catch(function(){});}else if(!a.paused){if(t>=a.duration){a.pause();}else if(Math.abs((a.currentTime||0)-t)>0.35){try{a.currentTime=t;}catch(e){}}}}prevT=t;});if(a){a.addEventListener("loadedmetadata",function(){if(a.getAttribute("data-src")&&(!a.duration||v.currentTime<a.duration)){try{a.currentTime=v.currentTime||0;}catch(e){}if(!v.paused)a.play().catch(function(){});}});}})();</script></body></html>`, [url]);
  return (
    <TouchableOpacity activeOpacity={1} onPress={togglePlayPause} style={styles.videoWrap}>
      <WebView
        ref={webViewRef}
        source={{ html }}
        style={{ flex: 1, backgroundColor: '#000' }}
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        scrollEnabled={false}
        onMessage={(event) => {
          try {
            const msg = JSON.parse(event.nativeEvent.data);
            if (msg?.type === 'time' && onTimeUpdate) {
              onTimeUpdate(Number(msg.t || 0));
            }
          } catch {}
        }}
      />
      {userPaused && (
        <View style={[styles.playCircle, { position: 'absolute' }]}>
          <Ionicons name="play" size={38} color="#FFFFFF" />
        </View>
      )}
    </TouchableOpacity>
  );
}

export default function ReviewVideosPage({
  catalog = [],
  user = null,
  isUserLoggedIn = false,
  onProductClick,
  onSignInPress,
  onToast,
}) {
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [catMenuOpen, setCatMenuOpen] = useState(false);
  const [gridMode, setGridMode] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [likedIds, setLikedIds] = useState({});
  const [savedIds, setSavedIds] = useState({});
  const [lang, setLang] = useState('orig'); // 'orig' | 'en' | 'ta' | 'hi'
  const [subtitleEnabled, setSubtitleEnabled] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [dubEnabled, setDubEnabled] = useState(false);
  const [dubLang, setDubLang] = useState('');
  const [dubMenuOpen, setDubMenuOpen] = useState(false);
  const [dubbingId, setDubbingId] = useState('');
  const [translatingId, setTranslatingId] = useState('');
  const [translateError, setTranslateError] = useState('');
  const [currentTimeSec, setCurrentTimeSec] = useState(0);

  // Upload flow state
  const [sourcePickerOpen, setSourcePickerOpen] = useState(false);
  const [uploadFormOpen, setUploadFormOpen] = useState(false);
  const [pickedAsset, setPickedAsset] = useState(null);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [uploadCat, setUploadCat] = useState('Health Care');
  const [selectedProd, setSelectedProd] = useState(null);
  const [uploading, setUploading] = useState(false);

  const feedRef = useRef(null);
  const { height: screenHeight } = Dimensions.get('window');
  const [feedHeight, setFeedHeight] = useState(Math.max(460, screenHeight - 150));
  const reelHeight = feedHeight;
  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 60 }).current;
  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    if (viewableItems && viewableItems.length > 0 && viewableItems[0].index != null) {
      setActiveIndex(viewableItems[0].index);
    }
  }).current;

  const loadVideos = async () => {
    setLoading(true);
    const list = await fetchReviewVideosApi();
    setVideos(list);
    setActiveIndex(0);
    setLoading(false);
    setTimeout(() => {
      feedRef.current?.scrollToOffset({ offset: 0, animated: false });
    }, 30);
  };

  useEffect(() => {
    loadVideos();
  }, []);

  const filteredVideos = useMemo(() => {
    return videos.filter((v) => {
      if (category !== 'ALL') {
        if (!String(v.category || '').toLowerCase().includes(category.toLowerCase())) {
          return false;
        }
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${v.title || ''} ${v.description || ''} ${v.productName || ''} ${v.authorName || ''} ${v.category || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [videos, category, search]);

  const handleToggleLike = async (v) => {
    const id = String(v.id || '');
    const wasLiked = Boolean(likedIds[id]);
    setLikedIds((prev) => ({ ...prev, [id]: !wasLiked }));
    if (!id.startsWith('sample-')) {
      const updated = await toggleLikeReviewVideoApi(id, !wasLiked);
      if (updated && updated.likesCount != null) {
        setVideos((prev) =>
          prev.map((item) => (String(item.id) === id ? { ...item, likesCount: updated.likesCount } : item))
        );
      }
    }
  };

  const handleShare = async (v) => {
    const prodId = String(v?.productId || '').trim();
    const productUrl = prodId
      ? `https://atomy-india-eta.vercel.app/product/${encodeURIComponent(prodId)}`
      : 'https://atomy-india-eta.vercel.app';
    const msg = `${v.title || 'Atomy Product Review'}\n${v.productName ? `Product: ${v.productName}\n` : ''}Product Link: ${productUrl}\n— Atomy India`;
    try {
      await Share.share({ message: msg, url: productUrl });
    } catch {}
  };

  useEffect(() => {
    setLang('orig');
    setSubtitleEnabled(false);
    setDubEnabled(false);
    setDubLang('');
    setLangMenuOpen(false);
    setDubMenuOpen(false);
    setCurrentTimeSec(0);
    setTranslateError('');
  }, [activeIndex]);

  const handleToggleDubbing = async (v, overrideLang = null) => {
    const next = overrideLang ? true : !dubEnabled;
    const orig = String(v.originalLanguage || '').trim().toLowerCase();
    const targetLang = overrideLang || dubLang || (orig === 'ta' ? 'en' : 'ta');
    if (orig && targetLang === orig) {
      setDubEnabled(false);
      setDubLang(targetLang);
      onToast && onToast('Already playing in original spoken language. Select another language to dub.', 'info');
      return;
    }
    setDubEnabled(next);
    if (!next) return;
    setDubLang(targetLang);
    const id = String(v.id || '');
    if (id.startsWith('sample-') || v.translations?.[targetLang]?.dubbedAudioUrl) return;
    setDubbingId(id);
    setTranslateError('');
    try {
      const updated = await dubReviewVideoApi(id, targetLang);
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
    } catch (e) {
      const msg = e?.message || 'Voice dubbing failed';
      setTranslateError(msg);
      setDubEnabled(false);
    } finally {
      setDubbingId('');
    }
  };

  const handleSelectLanguage = async (v, targetLang) => {
    setLang(targetLang);
    setLangMenuOpen(false);
    setTranslateError('');
    if (targetLang === 'orig') {
      setSubtitleEnabled(false);
      return;
    }
    setSubtitleEnabled(true);
    const id = String(v.id || '');
    if (!v.translations?.[targetLang] && !id.startsWith('sample-')) {
      setTranslatingId(id);
      try {
        const updated = await translateReviewVideoApi(id);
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
      } catch (e) {
        const msg = e?.message || 'AI translation unavailable';
        setTranslateError(msg);
        onToast && onToast(msg, 'error');
      } finally {
        setTranslatingId('');
      }
    }
    if (dubEnabled && !id.startsWith('sample-') && !v.translations?.[targetLang]?.dubbedAudioUrl) {
      setDubbingId(id);
      try {
        const updated = await dubReviewVideoApi(id, targetLang);
        if (updated && updated.translations) {
          setVideos((prev) =>
            prev.map((item) =>
              String(item.id) === id ? { ...item, translations: updated.translations } : item
            )
          );
        }
      } catch (e) {
        setTranslateError(e?.message || 'Voice dubbing failed');
      } finally {
        setDubbingId('');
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

  const handlePickVideo = async (fromCamera) => {
    setSourcePickerOpen(false);
    try {
      const perm = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        onToast && onToast('Camera / Gallery permission is required to upload video.', 'error');
        return;
      }
      const res = fromCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ['videos'],
            videoMaxDuration: 120,
            quality: 0.7,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['videos'],
            videoMaxDuration: 120,
            quality: 0.7,
          });
      if (!res.canceled && res.assets && res.assets[0]) {
        setPickedAsset(res.assets[0]);
        setSelectedProd(catalog[0] || null);
        setTitle('');
        setDesc('');
        setUploadFormOpen(true);
      }
    } catch (e) {
      onToast && onToast(e?.message || 'Could not pick video', 'error');
    }
  };

  const handleUploadSubmit = async () => {
    if (!pickedAsset || !title.trim()) {
      onToast && onToast('Please enter a video title.', 'error');
      return;
    }
    setUploading(true);
    try {
      const saved = await uploadReviewVideoApi({
        fileUri: pickedAsset.uri,
        fileName: pickedAsset.fileName || 'customer_review.mp4',
        mimeType: pickedAsset.mimeType || 'video/mp4',
        title: title.trim(),
        description: desc.trim(),
        productId: selectedProd?.id || '',
        productName: selectedProd?.name || '',
        productImage: selectedProd?.image || selectedProd?.imageUrl || '',
        category: uploadCat,
        authorId: user?.id || user?.email || '',
        authorName: user?.name || user?.fullName || 'Verified Customer',
        authorRole: 'CUSTOMER',
      });
      setVideos((prev) => [saved, ...prev]);
      setUploadFormOpen(false);
      setGridMode(false);
      setActiveIndex(0);
      onToast && onToast('Review video posted! Now visible to Customers & Partners.', 'success');
    } catch (e) {
      onToast && onToast(e?.message || 'Failed to upload video', 'error');
    } finally {
      setUploading(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Single-Row Top Bar: Search (auto-grid on focus), Category Icon, + Upload */}
      <View style={styles.topBar}>
        <View style={styles.searchWrap}>
          {gridMode ? (
            <TouchableOpacity onPress={() => setGridMode(false)} style={{ paddingRight: 6 }}>
              <Ionicons name="arrow-back" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          ) : (
            <Ionicons name="search" size={17} color="#94A3B8" style={{ marginRight: 6 }} />
          )}
          <TextInput
            style={styles.searchInput}
            placeholder="Search videos..."
            placeholderTextColor="#94A3B8"
            value={search}
            onFocus={() => setGridMode(true)}
            onChangeText={(t) => {
              setSearch(t);
              setGridMode(true);
            }}
          />
          {search ? (
            <TouchableOpacity
              onPress={() => {
                setSearch('');
                if (category === 'ALL') setGridMode(false);
              }}
            >
              <Ionicons name="close-circle" size={16} color="#94A3B8" />
            </TouchableOpacity>
          ) : null}
        </View>

        <TouchableOpacity
          style={[styles.iconBtn, category !== 'ALL' && { backgroundColor: '#F59E0B' }]}
          onPress={() => setCatMenuOpen(true)}
        >
          <Ionicons
            name="options-outline"
            size={19}
            color={category !== 'ALL' ? '#000000' : '#FFFFFF'}
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.uploadBtn}
          onPress={() => {
            if (!isUserLoggedIn) {
              onToast && onToast('Please sign in to post a review video.', 'info');
              onSignInPress && onSignInPress();
              return;
            }
            setSourcePickerOpen(true);
          }}
        >
          <Ionicons name="add" size={18} color="#FFFFFF" />
          <Text style={styles.uploadBtnText}>Upload</Text>
        </TouchableOpacity>
      </View>

      {/* Body: Grid or Vertical Reels Feed */}
      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#FFFFFF" />
        </View>
      ) : gridMode ? (
        <FlatList
          data={filteredVideos}
          numColumns={2}
          keyExtractor={(item, i) => String(item.id || i)}
          contentContainerStyle={{ padding: 10, paddingBottom: 110 }}
          columnWrapperStyle={{ gap: 10 }}
          renderItem={({ item, index }) => {
            const thumb = item.thumbnailUrl || item.productImage || '';
            return (
              <TouchableOpacity
                style={styles.gridCard}
                onPress={() => {
                  setGridMode(false);
                  setActiveIndex(index);
                  setTimeout(() => {
                    feedRef.current?.scrollToIndex({ index, animated: false });
                  }, 50);
                }}
              >
                {thumb ? (
                  <Image source={{ uri: thumb }} style={styles.gridThumb} resizeMode="cover" />
                ) : (
                  <View style={[styles.gridThumb, { backgroundColor: '#0F172A' }]} />
                )}
                <View style={styles.gridOverlay}>
                  <View style={styles.gridCatBadge}>
                    <Text style={styles.gridCatText}>{item.category || 'Atomy'}</Text>
                  </View>
                  <Ionicons name="play-circle" size={34} color="rgba(255,255,255,0.88)" style={{ alignSelf: 'center' }} />
                  <View>
                    <Text style={styles.gridTitle} numberOfLines={2}>{item.title}</Text>
                    <Text style={styles.gridProd} numberOfLines={1}>{item.productName || ''}</Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      ) : (
        <FlatList
          ref={feedRef}
          style={{ flex: 1 }}
          data={filteredVideos}
          keyExtractor={(item, i) => String(item.id || i)}
          pagingEnabled
          snapToInterval={reelHeight}
          snapToAlignment="start"
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          onLayout={(e) => {
            const h = e.nativeEvent.layout.height;
            if (h > 200 && Math.abs(h - feedHeight) > 2) {
              setFeedHeight(h);
            }
          }}
          getItemLayout={(_, index) => ({
            length: reelHeight,
            offset: reelHeight * index,
            index,
          })}
          viewabilityConfig={viewabilityConfig}
          onViewableItemsChanged={onViewableItemsChanged}
          onScroll={(e) => {
            if (reelHeight <= 0) return;
            const idx = Math.round(e.nativeEvent.contentOffset.y / reelHeight);
            if (idx !== activeIndex && idx >= 0 && idx < filteredVideos.length) {
              setActiveIndex(idx);
            }
          }}
          scrollEventThrottle={100}
          onMomentumScrollEnd={(e) => {
            const idx = Math.round(e.nativeEvent.contentOffset.y / reelHeight);
            if (idx >= 0 && idx < filteredVideos.length) setActiveIndex(idx);
          }}
          renderItem={({ item, index }) => {
            const id = String(item.id || index);
            const isLiked = Boolean(likedIds[id]);
            const isSaved = Boolean(savedIds[id]);
            const likes = Number(item.likesCount || 0) + (isLiked && id.startsWith('sample-') ? 1 : 0);
            const isCust = String(item.authorRole || '').toUpperCase() === 'CUSTOMER';
            const prod = catalog.find((p) => String(p.id) === String(item.productId));
            const mediaUrl = resolveReviewVideoUrl(item.videoUrl);
            const activeTrack = lang !== 'orig' ? item.translations?.[lang] : null;
            const dubTrack = dubLang ? item.translations?.[dubLang] : null;
            const displayTitle = activeTrack?.title || dubTrack?.title || item.title;
            const displayDesc = activeTrack?.description || item.description;
            const activeCaption = index === activeIndex ? getActiveCaption(item) : '';
            const isTranslating = translatingId === id;
            const isDubbing = dubbingId === id;
            const dubbedUrl =
              dubEnabled && index === activeIndex && dubTrack?.dubbedAudioUrl
                ? resolveReviewVideoUrl(dubTrack.dubbedAudioUrl)
                : '';

            return (
              <View style={{ height: reelHeight, backgroundColor: '#000000' }}>
                <VideoPlayerBox
                  url={mediaUrl}
                  fallbackImage={item.productImage || prod?.image || ''}
                  isActive={index === activeIndex && !gridMode}
                  dubbedAudioUrl={dubbedUrl}
                  onTimeUpdate={(t) => {
                    if (subtitleEnabled && lang !== 'orig') setCurrentTimeSec(t);
                  }}
                />

                {/* Right Actions */}
                <View style={styles.rightActions}>
                  <TouchableOpacity style={styles.actionBtn} onPress={() => handleToggleLike(item)}>
                    <Ionicons
                      name={isLiked ? 'heart' : 'heart-outline'}
                      size={28}
                      color={isLiked ? '#EF4444' : '#FFFFFF'}
                    />
                    <Text style={styles.actionTxt}>{likes}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.actionBtn}
                    onPress={() => setSavedIds((prev) => ({ ...prev, [id]: !isSaved }))}
                  >
                    <Ionicons
                      name={isSaved ? 'bookmark' : 'bookmark-outline'}
                      size={26}
                      color={isSaved ? '#F59E0B' : '#FFFFFF'}
                    />
                    <Text style={styles.actionTxt}>{isSaved ? 'Saved' : 'Save'}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.actionBtn} onPress={() => handleShare(item)}>
                    <Ionicons name="share-social-outline" size={26} color="#FFFFFF" />
                    <Text style={styles.actionTxt}>Share</Text>
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.actionBtn} onPress={() => setLangMenuOpen(true)}>
                    <Ionicons
                      name="document-text-outline"
                      size={25}
                      color={subtitleEnabled ? '#F59E0B' : '#FFFFFF'}
                    />
                    <Text style={[styles.actionTxt, subtitleEnabled && { color: '#F59E0B' }]}>Subtitle</Text>
                  </TouchableOpacity>

                  {!id.startsWith('sample-') && (
                    <TouchableOpacity style={styles.actionBtn} onPress={() => setDubMenuOpen(true)}>
                      <Ionicons
                        name="language-outline"
                        size={25}
                        color={dubEnabled ? '#10B981' : '#FFFFFF'}
                      />
                      <Text style={[styles.actionTxt, dubEnabled && { color: '#10B981' }]}>Dub</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {/* Bottom Info + Linked Product */}
                <View style={styles.bottomInfo}>
                  {(activeCaption || isTranslating || isDubbing || (index === activeIndex && translateError)) ? (
                    <View style={styles.subtitleBox}>
                      <Text style={styles.subtitleTxt}>
                        {isDubbing
                          ? 'Generating AI voice dubbing...'
                          : isTranslating
                            ? 'Generating AI subtitles...'
                            : activeCaption || translateError}
                      </Text>
                    </View>
                  ) : null}
                  <View style={styles.authorRow}>
                    <Text style={styles.authorTxt}>{item.authorName || 'Atomy Member'}</Text>
                    <View style={[styles.roleBadge, { backgroundColor: isCust ? '#16A34A' : '#08267E' }]}>
                      <Text style={styles.roleTxt}>{isCust ? 'Verified Customer' : 'FIC Partner'}</Text>
                    </View>
                  </View>
                  <Text style={styles.reelTitle} numberOfLines={2}>{displayTitle}</Text>
                  {displayDesc ? (
                    <Text style={styles.reelDesc} numberOfLines={2}>{displayDesc}</Text>
                  ) : null}

                  {(item.productName || prod) ? (
                    <View style={styles.prodCard}>
                      {(item.productImage || prod?.image) ? (
                        <Image
                          source={{ uri: item.productImage || prod?.image }}
                          style={styles.prodThumb}
                        />
                      ) : null}
                      <View style={{ flex: 1 }}>
                        <Text style={styles.prodName} numberOfLines={1}>
                          {item.productName || prod?.name}
                        </Text>
                        <Text style={styles.prodCat}>{item.category || 'Atomy India'}</Text>
                      </View>
                      {prod && onProductClick ? (
                        <TouchableOpacity
                          style={styles.buyBtn}
                          onPress={() => onProductClick(prod)}
                        >
                          <Text style={styles.buyBtnTxt}>View</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              </View>
            );
          }}
        />
      )}

      {/* Subtitle Language Modal */}
      <Modal visible={langMenuOpen} transparent animationType="fade" onRequestClose={() => setLangMenuOpen(false)}>
        <TouchableOpacity style={styles.modalBg} activeOpacity={1} onPress={() => setLangMenuOpen(false)}>
          <View style={styles.catDialog} onStartShouldSetResponder={() => true}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <Text style={[styles.dialogTitle, { marginBottom: 0 }]}>Subtitles</Text>
              <TouchableOpacity
                onPress={() => {
                  const activeVideo = filteredVideos[activeIndex] || {};
                  if (subtitleEnabled) {
                    setSubtitleEnabled(false);
                  } else {
                    const target = lang !== 'orig' ? lang : (activeVideo.originalLanguage || 'en');
                    handleSelectLanguage(activeVideo, target);
                  }
                }}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 5,
                  borderRadius: 999,
                  backgroundColor: subtitleEnabled ? '#F59E0B' : '#334155',
                }}
              >
                <Text style={{ color: subtitleEnabled ? '#0F172A' : '#FFFFFF', fontSize: 11, fontWeight: '800' }}>
                  {subtitleEnabled ? 'ON' : 'OFF'}
                </Text>
              </TouchableOpacity>
            </View>
            {(() => {
              const activeVideo = filteredVideos[activeIndex] || {};
              return LANG_OPTIONS.filter((opt) => opt.code !== 'orig').map((opt) => {
                const active = subtitleEnabled && lang === opt.code;
                return (
                  <TouchableOpacity
                    key={opt.code}
                    style={[styles.catRow, active && styles.catRowActive]}
                    onPress={() => handleSelectLanguage(activeVideo, opt.code)}
                  >
                    <Text style={[styles.catRowTxt, active && { color: '#F59E0B', fontWeight: '800' }]}>
                      {getLangLabel(activeVideo, opt.code)}
                    </Text>
                    {active && <Ionicons name="checkmark" size={18} color="#F59E0B" />}
                  </TouchableOpacity>
                );
              });
            })()}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Voice Dubbing Language Modal */}
      <Modal visible={dubMenuOpen} transparent animationType="fade" onRequestClose={() => setDubMenuOpen(false)}>
        <TouchableOpacity style={styles.modalBg} activeOpacity={1} onPress={() => setDubMenuOpen(false)}>
          <View style={styles.catDialog} onStartShouldSetResponder={() => true}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <Text style={[styles.dialogTitle, { marginBottom: 0 }]}>Voice Dubbing</Text>
              <TouchableOpacity
                onPress={() => {
                  const activeVideo = filteredVideos[activeIndex] || {};
                  handleToggleDubbing(activeVideo);
                }}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 5,
                  borderRadius: 999,
                  backgroundColor: dubEnabled ? '#10B981' : '#334155',
                }}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>
                  {dubEnabled ? 'ON' : 'OFF'}
                </Text>
              </TouchableOpacity>
            </View>
            {(() => {
              const activeVideo = filteredVideos[activeIndex] || {};
              return LANG_OPTIONS.filter((opt) => opt.code !== 'orig').map((opt) => {
                const active = dubEnabled && dubLang === opt.code;
                return (
                  <TouchableOpacity
                    key={opt.code}
                    style={[styles.catRow, active && styles.catRowActive]}
                    onPress={() => {
                      setDubMenuOpen(false);
                      handleToggleDubbing(activeVideo, opt.code);
                    }}
                  >
                    <Text style={[styles.catRowTxt, active && { color: '#10B981', fontWeight: '800' }]}>
                      {getLangLabel(activeVideo, opt.code)}
                    </Text>
                    {active && <Ionicons name="checkmark" size={18} color="#10B981" />}
                  </TouchableOpacity>
                );
              });
            })()}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Category Modal */}
      <Modal visible={catMenuOpen} transparent animationType="fade" onRequestClose={() => setCatMenuOpen(false)}>
        <TouchableOpacity style={styles.modalBg} activeOpacity={1} onPress={() => setCatMenuOpen(false)}>
          <View style={styles.catDialog}>
            <Text style={styles.dialogTitle}>Filter by Category</Text>
            {CATEGORIES.map((c) => (
              <TouchableOpacity
                key={c}
                style={[styles.catRow, category === c && styles.catRowActive]}
                onPress={() => {
                  setCategory(c);
                  setCatMenuOpen(false);
                }}
              >
                <Text style={[styles.catRowTxt, category === c && { color: '#F59E0B', fontWeight: '800' }]}>
                  {c === 'ALL' ? 'All Videos' : c}
                </Text>
                {category === c && <Ionicons name="checkmark" size={18} color="#F59E0B" />}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Instagram-style Source Picker Modal */}
      <Modal visible={sourcePickerOpen} transparent animationType="fade" onRequestClose={() => setSourcePickerOpen(false)}>
        <TouchableOpacity style={styles.modalBg} activeOpacity={1} onPress={() => setSourcePickerOpen(false)}>
          <View style={styles.catDialog}>
            <Text style={styles.dialogTitle}>Create Review Reel</Text>
            <TouchableOpacity style={styles.srcOption} onPress={() => handlePickVideo(true)}>
              <Ionicons name="videocam" size={20} color="#EF4444" />
              <Text style={styles.srcOptionTxt}>Record Video Now (Camera)</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.srcOption} onPress={() => handlePickVideo(false)}>
              <Ionicons name="film-outline" size={20} color="#60A5FA" />
              <Text style={styles.srcOptionTxt}>Choose from Gallery</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Post Details Modal */}
      <Modal visible={uploadFormOpen} transparent animationType="slide" onRequestClose={() => setUploadFormOpen(false)}>
        <View style={styles.modalBg}>
          <View style={styles.formDialog}>
            <View style={styles.formHeader}>
              <Text style={styles.formTitle}>Post Customer Review Video</Text>
              <TouchableOpacity onPress={() => !uploading && setUploadFormOpen(false)}>
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 420 }}>
              <Text style={styles.fieldLbl}>Title</Text>
              <TextInput
                style={styles.fieldInput}
                placeholder="e.g. Honest HemoHIM Review"
                value={title}
                onChangeText={setTitle}
              />
              <Text style={styles.fieldLbl}>Description</Text>
              <TextInput
                style={[styles.fieldInput, { height: 70, textAlignVertical: 'top' }]}
                multiline
                placeholder="Share your experience..."
                value={desc}
                onChangeText={setDesc}
              />
              <Text style={styles.fieldLbl}>Category</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                {CATEGORIES.filter((c) => c !== 'ALL').map((c) => (
                  <TouchableOpacity
                    key={c}
                    style={[styles.pillChoice, uploadCat === c && styles.pillChoiceActive]}
                    onPress={() => setUploadCat(c)}
                  >
                    <Text style={[styles.pillChoiceTxt, uploadCat === c && { color: '#FFFFFF' }]}>{c}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              {catalog.length > 0 && (
                <>
                  <Text style={styles.fieldLbl}>Link Product</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                    {catalog.slice(0, 20).map((p) => {
                      const active = selectedProd?.id === p.id;
                      return (
                        <TouchableOpacity
                          key={p.id}
                          style={[styles.pillChoice, active && styles.pillChoiceActive]}
                          onPress={() => setSelectedProd(p)}
                        >
                          <Text style={[styles.pillChoiceTxt, active && { color: '#FFFFFF' }]} numberOfLines={1}>
                            {p.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </>
              )}
            </ScrollView>
            <TouchableOpacity
              style={[styles.submitBtn, uploading && { opacity: 0.6 }]}
              disabled={uploading}
              onPress={handleUploadSubmit}
            >
              <Text style={styles.submitBtnTxt}>{uploading ? 'Uploading...' : 'Post Review Video'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000000' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: 'rgba(15,23,42,0.92)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  searchWrap: {
    flex: 1,
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 12,
    paddingHorizontal: 10,
  },
  searchInput: { flex: 1, color: '#FFFFFF', fontSize: 13 },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadBtn: {
    height: 38,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: '#08267E',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  uploadBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  videoWrap: { flex: 1, backgroundColor: '#000' },
  backdropFallback: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0F172A' },
  backdropImg: { ...StyleSheet.absoluteFillObject, opacity: 0.35 },
  playCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rightActions: { position: 'absolute', right: 12, bottom: 110, alignItems: 'center', gap: 16 },
  actionBtn: { alignItems: 'center' },
  actionTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '700', marginTop: 2 },
  bottomInfo: { position: 'absolute', left: 12, right: 12, bottom: 16 },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6, marginRight: 64 },
  authorTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  roleBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8 },
  roleTxt: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '800' },
  reelTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '800', marginRight: 64 },
  reelDesc: { color: '#CBD5E1', fontSize: 12.5, marginTop: 3, marginBottom: 8, marginRight: 64 },
  prodCard: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(15,23,42,0.88)',
    padding: 9,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  prodThumb: { width: 42, height: 42, borderRadius: 8 },
  prodName: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  prodCat: { color: '#F59E0B', fontSize: 11, fontWeight: '700' },
  buyBtn: { backgroundColor: '#08267E', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
  buyBtnTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  gridCard: { flex: 1, height: 220, borderRadius: 14, overflow: 'hidden', marginBottom: 10 },
  gridThumb: { ...StyleSheet.absoluteFillObject },
  gridOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.38)',
    padding: 10,
    justifyContent: 'space-between',
  },
  gridCatBadge: { alignSelf: 'flex-start', backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8 },
  gridCatText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  gridTitle: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  gridProd: { color: '#CBD5E1', fontSize: 10.5 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 24 },
  catDialog: { backgroundColor: '#1E293B', borderRadius: 18, padding: 16 },
  dialogTitle: { color: '#FFFFFF', fontSize: 15.5, fontWeight: '800', marginBottom: 12 },
  catRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.08)' },
  catRowActive: {},
  catRowTxt: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '600' },
  srcOption: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(255,255,255,0.08)', padding: 12, borderRadius: 12, marginBottom: 8 },
  srcOptionTxt: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' },
  formDialog: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 16 },
  formHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  formTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  fieldLbl: { fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4, marginTop: 8 },
  fieldInput: { borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, backgroundColor: '#F8FAFC', fontSize: 13 },
  pillChoice: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: '#F1F5F9', marginRight: 8, maxWidth: 180 },
  pillChoiceActive: { backgroundColor: '#08267E' },
  pillChoiceTxt: { fontSize: 12, fontWeight: '700', color: '#334155' },
  submitBtn: { backgroundColor: '#08267E', borderRadius: 12, paddingVertical: 13, alignItems: 'center', marginTop: 10 },
  submitBtnTxt: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  langDropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    backgroundColor: 'rgba(15,23,42,0.78)',
    marginBottom: 8,
  },
  langPillActive: { backgroundColor: '#F59E0B', borderColor: '#F59E0B' },
  langPillTxt: { color: '#E2E8F0', fontSize: 11, fontWeight: '700' },
  subtitleBox: {
    backgroundColor: 'rgba(0,0,0,0.76)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  subtitleTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '600', textAlign: 'center' },
});
