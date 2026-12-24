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
  resolveReviewVideoUrl,
} from '../../services/api';

const CATEGORIES = ['ALL', 'HemoHIM', 'Health Care', 'Beauty', 'Personal Care', 'Food'];

function VideoPlayerBox({ url, fallbackImage, isActive }) {
  const webVideoRef = useRef(null);
  const webViewRef = useRef(null);
  const [userPaused, setUserPaused] = useState(false);

  useEffect(() => {
    if (!isActive) setUserPaused(false);
    if (Platform.OS === 'web' && webVideoRef.current) {
      if (isActive) {
        webVideoRef.current.play().catch(() => {});
      } else {
        webVideoRef.current.pause();
        try {
          webVideoRef.current.currentTime = 0;
        } catch {}
      }
    } else if (Platform.OS !== 'web' && webViewRef.current) {
      webViewRef.current.injectJavaScript(
        isActive
          ? 'var v=document.querySelector("video");if(v)v.play();true;'
          : 'var v=document.querySelector("video");if(v){v.pause();v.currentTime=0;}true;'
      );
    }
  }, [isActive]);

  const togglePlayPause = () => {
    if (Platform.OS === 'web' && webVideoRef.current) {
      if (webVideoRef.current.paused) {
        webVideoRef.current.play().catch(() => {});
        setUserPaused(false);
      } else {
        webVideoRef.current.pause();
        setUserPaused(true);
      }
    } else if (Platform.OS !== 'web' && webViewRef.current) {
      const next = !userPaused;
      setUserPaused(next);
      webViewRef.current.injectJavaScript(
        next
          ? 'var v=document.querySelector("video");if(v)v.pause();true;'
          : 'var v=document.querySelector("video");if(v)v.play();true;'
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
          muted={false}
          onPlay={() => setUserPaused(false)}
          onPause={() => setUserPaused(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', backgroundColor: '#000' }}
        />
        {userPaused && (
          <View style={[styles.playCircle, { position: 'absolute' }]}>
            <Ionicons name="play" size={38} color="#FFFFFF" />
          </View>
        )}
      </TouchableOpacity>
    );
  }

  const html = `<!DOCTYPE html><html><body style="margin:0;background:#000;display:flex;align-items:center;justify-content:center;height:100vh;"><video src="${url}" playsinline loop ${isActive ? 'autoplay' : ''} style="width:100%;height:100%;object-fit:cover;"></video></body></html>`;
  return (
    <TouchableOpacity activeOpacity={1} onPress={togglePlayPause} style={styles.videoWrap}>
      <WebView
        ref={webViewRef}
        source={{ html }}
        style={{ flex: 1, backgroundColor: '#000' }}
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        scrollEnabled={false}
      />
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

  const starterVideos = useMemo(() => {
    const findProd = (kw) =>
      catalog.find((p) => String(p.name || '').toLowerCase().includes(kw)) || catalog[0] || {};
    const hemo = findProd('hemo');
    const abs = findProd('absolute');
    const fame = findProd('fame');
    return [
      {
        id: 'sample-1',
        title: 'HemoHIM Daily Immunity Demo',
        authorName: '@atomy_india_official',
        authorRole: 'PARTNER',
        category: 'HemoHIM',
        description: 'Daily botanical immunity guide & packaging overview.',
        productId: hemo.id || 'D00101',
        productName: hemo.name || 'HemoHIM *1set',
        productImage: hemo.image || hemo.imageUrl || '',
        videoUrl: 'https://flutter.github.io/assets-for-api-docs/assets/videos/butterfly.mp4',
        likesCount: 142,
      },
      {
        id: 'sample-2',
        title: 'Absolute CellActive 6-Step Routine',
        authorName: '@fic_beauty_academy',
        authorRole: 'PARTNER',
        category: 'Beauty',
        description: 'Step-by-step skincare application sequence for best results.',
        productId: abs.id || 'D00207',
        productName: abs.name || 'Absolute Skincare Set',
        productImage: abs.image || abs.imageUrl || '',
        videoUrl: '',
        likesCount: 210,
      },
      {
        id: 'sample-3',
        title: 'The Fame Skincare Set Review',
        authorName: 'Verified Buyer',
        authorRole: 'CUSTOMER',
        category: 'Beauty',
        description: 'Honest unboxing and hydration review from customer.',
        productId: fame.id || 'D00003',
        productName: fame.name || 'The Fame Skincare Set',
        productImage: fame.image || fame.imageUrl || '',
        videoUrl: '',
        likesCount: 98,
      },
    ];
  }, [catalog]);

  const filteredVideos = useMemo(() => {
    const all = [...videos, ...starterVideos];
    return all.filter((v) => {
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
  }, [videos, starterVideos, category, search]);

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
    const url = resolveReviewVideoUrl(v.videoUrl);
    const msg = `${v.title || 'Atomy Product Review'}\n${v.productName ? `Product: ${v.productName}\n` : ''}${url ? `Watch: ${url}\n` : ''}— Atomy India`;
    try {
      await Share.share({ message: msg });
    } catch {}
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

            return (
              <View style={{ height: reelHeight, backgroundColor: '#000000' }}>
                <VideoPlayerBox
                  url={mediaUrl}
                  fallbackImage={item.productImage || prod?.image || ''}
                  isActive={index === activeIndex && !gridMode}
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
                </View>

                {/* Bottom Info + Linked Product */}
                <View style={styles.bottomInfo}>
                  <View style={styles.authorRow}>
                    <Text style={styles.authorTxt}>{item.authorName || 'Atomy Member'}</Text>
                    <View style={[styles.roleBadge, { backgroundColor: isCust ? '#16A34A' : '#08267E' }]}>
                      <Text style={styles.roleTxt}>{isCust ? 'Verified Customer' : 'FIC Partner'}</Text>
                    </View>
                  </View>
                  <Text style={styles.reelTitle} numberOfLines={2}>{item.title}</Text>
                  {item.description ? (
                    <Text style={styles.reelDesc} numberOfLines={2}>{item.description}</Text>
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
});
