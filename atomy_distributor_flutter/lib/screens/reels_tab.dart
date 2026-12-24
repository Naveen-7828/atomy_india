import 'dart:io';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:video_player/video_player.dart';
import '../services/distributor_api.dart';
import '../theme/app_theme.dart';

class ReelsTab extends StatefulWidget {
  final String distributorId;
  final String distributorName;
  final List<Map<String, dynamic>> catalog;
  final bool isTabActive;
  final String? focusVideoId;
  final VoidCallback? onClearFocusVideo;
  final ValueChanged<Map<String, dynamic>>? onOpenProduct;
  final ValueChanged<Map<String, dynamic>>? onOpenProductReviews;

  const ReelsTab({
    super.key,
    this.distributorId = '',
    this.distributorName = 'FIC Partner',
    this.catalog = const [],
    this.isTabActive = true,
    this.focusVideoId,
    this.onClearFocusVideo,
    this.onOpenProduct,
    this.onOpenProductReviews,
  });

  @override
  State<ReelsTab> createState() => _ReelsTabState();
}

class _ReelsTabState extends State<ReelsTab> {
  final PageController _pageController = PageController();
  final TextEditingController _searchController = TextEditingController();
  final FocusNode _searchFocusNode = FocusNode();
  final ImagePicker _picker = ImagePicker();

  final Set<String> _likedIds = {};
  final Set<String> _savedIds = {};

  List<Map<String, dynamic>> _backendVideos = [];
  bool _loading = true;
  bool _gridMode = false;
  String _search = '';
  String _category = 'ALL';
  String? _focusProductId;
  int _currentPage = 0;

  static const List<String> _categories = [
    'ALL',
    'HemoHIM',
    'Health Care',
    'Beauty',
    'Personal Care',
    'Food',
    'Partner SOP',
  ];

  @override
  void initState() {
    super.initState();
    _searchFocusNode.addListener(() {
      if (_searchFocusNode.hasFocus && !_gridMode && mounted) {
        setState(() => _gridMode = true);
      }
    });
    _loadVideos();
  }

  @override
  void didUpdateWidget(covariant ReelsTab oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.focusVideoId != null &&
        widget.focusVideoId != oldWidget.focusVideoId &&
        widget.focusVideoId!.isNotEmpty) {
      final raw = widget.focusVideoId!;
      if (raw.startsWith('product:')) {
        final pid = raw.substring('product:'.length).trim();
        _searchController.clear();
        setState(() {
          _category = 'ALL';
          _search = '';
          _focusProductId = pid.isEmpty ? null : pid;
          _gridMode = false;
          _currentPage = 0;
        });
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (_pageController.hasClients) _pageController.jumpToPage(0);
          widget.onClearFocusVideo?.call();
        });
      } else {
        _searchController.clear();
        _category = 'ALL';
        _search = '';
        _focusProductId = null;
        final list = _filteredVideos;
        var idx = list.indexWhere((v) => '${v['id'] ?? ''}' == raw);
        if (idx < 0) {
          idx = list.indexWhere((v) => '${v['productId'] ?? ''}' == raw);
        }
        if (idx >= 0) {
          setState(() {
            _gridMode = false;
            _currentPage = idx;
          });
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (_pageController.hasClients) _pageController.jumpToPage(idx);
            widget.onClearFocusVideo?.call();
          });
        } else {
          setState(() => _gridMode = false);
          WidgetsBinding.instance.addPostFrameCallback((_) {
            widget.onClearFocusVideo?.call();
          });
        }
      }
    }
  }

  @override
  void dispose() {
    _pageController.dispose();
    _searchController.dispose();
    _searchFocusNode.dispose();
    super.dispose();
  }

  Future<void> _loadVideos() async {
    setState(() => _loading = true);
    try {
      final list = await DistributorApi.fetchReviewVideos();
      if (mounted) setState(() => _backendVideos = list);
    } catch (_) {
      // Keep fallback starter videos if backend hasn't restarted yet
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  List<Map<String, dynamic>> get _starterVideos {
    // Match real products from catalog when available so linked cards work immediately
    Map<String, dynamic>? findByKeyword(String kw) {
      final k = kw.toLowerCase();
      for (final p in widget.catalog) {
        if ('${p['name'] ?? ''}'.toLowerCase().contains(k)) return p;
      }
      return widget.catalog.isNotEmpty ? widget.catalog.first : null;
    }

    final hemo = findByKeyword('hemo');
    final abs = findByKeyword('absolute');
    final fame = findByKeyword('fame');
    final foam = findByKeyword('foam');

    return [
      {
        'id': 'sample-1',
        'title': 'HemoHIM Immunity Guide',
        'authorName': '@atomy_india_official',
        'category': 'HemoHIM',
        'description':
            'How to explain HemoHIM daily dosage and patent benefits to first-time territory customers.',
        'productId': '${hemo?['id'] ?? 'D00101'}',
        'productName': '${hemo?['name'] ?? 'HemoHIM *1set'}',
        'productImage': '${hemo?['imageUrl'] ?? hemo?['image'] ?? ''}',
        'videoUrl': 'https://flutter.github.io/assets-for-api-docs/assets/videos/butterfly.mp4',
        'likesCount': 142,
        'color1': 0xFF0F172A,
        'color2': 0xFF08267E,
      },
      {
        'id': 'sample-2',
        'title': 'Absolute CellActive 6-Step Routine',
        'authorName': '@fic_beauty_academy',
        'category': 'Beauty',
        'description':
            'Quick walkthrough of the Toner, Ampoule, Serum, Lotion, Eye Complex & Cream order.',
        'productId': '${abs?['id'] ?? 'D00207'}',
        'productName': '${abs?['name'] ?? 'Absolute Skincare Set'}',
        'productImage': '${abs?['imageUrl'] ?? abs?['image'] ?? ''}',
        'videoUrl': '',
        'likesCount': 210,
        'color1': 0xFF1E1B4B,
        'color2': 0xFF312E81,
      },
      {
        'id': 'sample-3',
        'title': 'The Fame Skincare Unboxing & Tips',
        'authorName': '@fic_partner_hub',
        'category': 'Beauty',
        'description':
            'Texture demo and key hydrating ingredients your customers ask about most.',
        'productId': '${fame?['id'] ?? 'D00003'}',
        'productName': '${fame?['name'] ?? 'The Fame Skincare Set'}',
        'productImage': '${fame?['imageUrl'] ?? fame?['image'] ?? ''}',
        'videoUrl': '',
        'likesCount': 98,
        'color1': 0xFF064E3B,
        'color2': 0xFF0F172A,
      },
      {
        'id': 'sample-4',
        'title': 'Evening Care Deep Cleanse Demo',
        'authorName': '@forge_india_connect',
        'category': 'Personal Care',
        'description':
            'Show customers the rich micro-foam lather and daily routine benefits.',
        'productId': '${foam?['id'] ?? 'D00217'}',
        'productName': '${foam?['name'] ?? 'Evening Care Foam Cleanser'}',
        'productImage': '${foam?['imageUrl'] ?? foam?['image'] ?? ''}',
        'videoUrl': '',
        'likesCount': 76,
        'color1': 0xFF7C2D12,
        'color2': 0xFF0F172A,
      },
    ];
  }

  List<Map<String, dynamic>> get _filteredVideos {
    final source = [..._backendVideos, ..._starterVideos];
    final list = source.where((v) {
      if (_category != 'ALL') {
        final cat = '${v['category'] ?? ''}'.toLowerCase();
        if (!cat.contains(_category.toLowerCase())) return false;
      }
      if (_search.isNotEmpty) {
        final q = _search.toLowerCase();
        final hay =
            '${v['title'] ?? ''} ${v['description'] ?? ''} ${v['productName'] ?? ''} ${v['productId'] ?? ''} ${v['authorName'] ?? ''} ${v['category'] ?? ''}'
                .toLowerCase();
        if (!hay.contains(q)) return false;
      }
      return true;
    }).toList();

    if (_focusProductId != null && _focusProductId!.isNotEmpty) {
      final matching = <Map<String, dynamic>>[];
      final others = <Map<String, dynamic>>[];
      for (final v in list) {
        if ('${v['productId'] ?? ''}'.trim() == _focusProductId) {
          matching.add(v);
        } else {
          others.add(v);
        }
      }
      return [...matching, ...others];
    }
    return list;
  }

  Map<String, dynamic>? _findProductForVideo(Map<String, dynamic> video) {
    final pid = '${video['productId'] ?? ''}'.trim();
    if (pid.isEmpty) return null;
    for (final p in widget.catalog) {
      if ('${p['id'] ?? p['productId'] ?? ''}'.trim() == pid) return p;
    }
    final pName = '${video['productName'] ?? ''}'.trim().toLowerCase();
    if (pName.isNotEmpty) {
      for (final p in widget.catalog) {
        if ('${p['name'] ?? ''}'.trim().toLowerCase() == pName) return p;
      }
    }
    return null;
  }

  Future<void> _toggleLike(Map<String, dynamic> video) async {
    final id = '${video['id'] ?? ''}';
    if (id.isEmpty) return;
    final wasLiked = _likedIds.contains(id);
    setState(() {
      if (wasLiked) {
        _likedIds.remove(id);
      } else {
        _likedIds.add(id);
      }
    });
    if (!id.startsWith('sample-')) {
      try {
        final updated = await DistributorApi.likeReviewVideo(id, increment: !wasLiked);
        if (mounted && updated['likesCount'] != null) {
          setState(() {
            for (var i = 0; i < _backendVideos.length; i++) {
              if ('${_backendVideos[i]['id']}' == id) {
                _backendVideos[i] = {..._backendVideos[i], 'likesCount': updated['likesCount']};
              }
            }
          });
        }
      } catch (_) {}
    }
  }

  Future<void> _shareVideo(Map<String, dynamic> video) async {
    final title = '${video['title'] ?? 'Atomy Product Review'}'.trim();
    final prodName = '${video['productName'] ?? ''}'.trim();
    final desc = '${video['description'] ?? ''}'.trim();
    final rawUrl = '${video['videoUrl'] ?? ''}'.trim();
    final resolvedUrl = DistributorApi.resolveMediaUrl(rawUrl);

    final shareBuffer = StringBuffer(title);
    if (prodName.isNotEmpty) shareBuffer.write('\nProduct: $prodName');
    if (desc.isNotEmpty) shareBuffer.write('\n$desc');
    if (resolvedUrl.isNotEmpty) shareBuffer.write('\nWatch: $resolvedUrl');
    shareBuffer.write('\n— Forge India Connect Partner Hub');
    final shareText = shareBuffer.toString();

    await showDialog<void>(
      context: context,
      barrierColor: Colors.black.withValues(alpha: 0.45),
      builder: (ctx) => Dialog(
        backgroundColor: const Color(0xFF1E293B),
        insetPadding: const EdgeInsets.symmetric(horizontal: 28, vertical: 24),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 320),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Icon(Icons.share_rounded, color: AppColors.accentGold, size: 19),
                    const SizedBox(width: 8),
                    const Expanded(
                      child: Text(
                        'Share Review Video',
                        style: TextStyle(
                          color: Colors.white,
                          fontSize: 15,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                    InkWell(
                      onTap: () => Navigator.of(ctx).pop(),
                      borderRadius: BorderRadius.circular(14),
                      child: const Icon(Icons.close_rounded, color: Colors.white70, size: 19),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  title,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(color: Colors.white70, fontSize: 12.5),
                ),
                const Divider(height: 20, color: Colors.white12),
                _ShareOptionTile(
                  icon: Icons.chat_rounded,
                  iconBg: const Color(0xFF16A34A),
                  label: 'Share on WhatsApp',
                  onTap: () async {
                    Navigator.of(ctx).pop();
                    final waUri = Uri.parse(
                      'https://wa.me/?text=${Uri.encodeComponent(shareText)}',
                    );
                    final ok = await launchUrl(waUri, mode: LaunchMode.externalApplication);
                    if (!ok && mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('Could not open WhatsApp')),
                      );
                    }
                  },
                ),
                const SizedBox(height: 8),
                _ShareOptionTile(
                  icon: Icons.copy_rounded,
                  iconBg: AppColors.primary,
                  label: 'Copy Review Link & Info',
                  onTap: () async {
                    Navigator.of(ctx).pop();
                    await Clipboard.setData(ClipboardData(text: shareText));
                    if (mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('Review details copied to clipboard!')),
                      );
                    }
                  },
                ),
                const SizedBox(height: 8),
                _ShareOptionTile(
                  icon: Icons.sms_outlined,
                  iconBg: const Color(0xFF0284C7),
                  label: 'Share via SMS',
                  onTap: () async {
                    Navigator.of(ctx).pop();
                    final smsUri = Uri(
                      scheme: 'sms',
                      queryParameters: {'body': shareText},
                    );
                    await launchUrl(smsUri, mode: LaunchMode.externalApplication);
                  },
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Future<void> _openUploadDialog() async {
    // Step 1: Instagram-style quick source picker (Record on spot or pick from gallery)
    final source = await showDialog<ImageSource>(
      context: context,
      barrierColor: Colors.black.withValues(alpha: 0.50),
      builder: (ctx) => Dialog(
        backgroundColor: const Color(0xFF1E293B),
        insetPadding: const EdgeInsets.symmetric(horizontal: 28, vertical: 24),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 320),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Icon(Icons.video_call_rounded, color: AppColors.accentGold, size: 22),
                    const SizedBox(width: 8),
                    const Expanded(
                      child: Text(
                        'Create Review Reel',
                        style: TextStyle(
                          color: Colors.white,
                          fontSize: 15.5,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                    InkWell(
                      onTap: () => Navigator.of(ctx).pop(),
                      borderRadius: BorderRadius.circular(14),
                      child: const Icon(Icons.close_rounded, color: Colors.white70, size: 19),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                _ShareOptionTile(
                  icon: Icons.videocam_rounded,
                  iconBg: const Color(0xFFDC2626),
                  label: 'Record Video Now (Camera)',
                  onTap: () => Navigator.of(ctx).pop(ImageSource.camera),
                ),
                const SizedBox(height: 8),
                _ShareOptionTile(
                  icon: Icons.video_library_rounded,
                  iconBg: AppColors.primary,
                  label: 'Choose from Gallery',
                  onTap: () => Navigator.of(ctx).pop(ImageSource.gallery),
                ),
              ],
            ),
          ),
        ),
      ),
    );

    if (source == null || !mounted) return;
    final XFile? picked = await _picker.pickVideo(
      source: source,
      maxDuration: const Duration(minutes: 2),
    );
    if (picked == null || !mounted) return;

    XFile? pickedFile = picked;
    final titleCtrl = TextEditingController();
    final descCtrl = TextEditingController();
    String selectedCat = 'Health Care';
    Map<String, dynamic>? selectedProduct =
        widget.catalog.isNotEmpty ? widget.catalog.first : null;
    bool uploading = false;

    final previewCtrl = VideoPlayerController.file(File(picked.path));
    await previewCtrl.initialize();
    await previewCtrl.setLooping(true);
    await previewCtrl.setVolume(0);
    await previewCtrl.play();

    if (!mounted) {
      await previewCtrl.dispose();
      titleCtrl.dispose();
      descCtrl.dispose();
      return;
    }

    await showDialog<void>(
      context: context,
      barrierColor: Colors.black.withValues(alpha: 0.55),
      builder: (ctx) => Dialog(
        backgroundColor: Colors.white,
        insetPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        child: StatefulBuilder(
          builder: (ctx, setModalState) => ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 380),
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        const Icon(Icons.video_call_rounded, color: AppColors.primary, size: 22),
                        const SizedBox(width: 8),
                        const Expanded(
                          child: Text(
                            'Post Review Reel',
                            style: TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w800,
                              color: AppColors.textDark,
                            ),
                          ),
                        ),
                        IconButton(
                          visualDensity: VisualDensity.compact,
                          onPressed: uploading ? null : () => Navigator.of(ctx).pop(),
                          icon: const Icon(Icons.close_rounded, color: AppColors.textMuted),
                        ),
                      ],
                    ),
                    const Divider(height: 12),
                    if (previewCtrl.value.isInitialized)
                      ClipRRect(
                        borderRadius: BorderRadius.circular(12),
                        child: Container(
                          height: 160,
                          width: double.infinity,
                          color: Colors.black,
                          child: FittedBox(
                            fit: BoxFit.cover,
                            child: SizedBox(
                              width: previewCtrl.value.size.width,
                              height: previewCtrl.value.size.height,
                              child: VideoPlayer(previewCtrl),
                            ),
                          ),
                        ),
                      ),
                    const SizedBox(height: 10),
                    const Text('Title', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700)),
                    const SizedBox(height: 4),
                    TextField(
                      controller: titleCtrl,
                      decoration: InputDecoration(
                        hintText: 'e.g. HemoHIM Daily Review',
                        filled: true,
                        fillColor: const Color(0xFFF8FAFC),
                        contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(10),
                          borderSide: const BorderSide(color: AppColors.border),
                        ),
                      ),
                    ),
                    const SizedBox(height: 10),
                    const Text('Description', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700)),
                    const SizedBox(height: 4),
                    TextField(
                      controller: descCtrl,
                      maxLines: 2,
                      decoration: InputDecoration(
                        hintText: 'Short product tips or customer feedback...',
                        filled: true,
                        fillColor: const Color(0xFFF8FAFC),
                        contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(10),
                          borderSide: const BorderSide(color: AppColors.border),
                        ),
                      ),
                    ),
                    if (widget.catalog.isNotEmpty) ...[
                      const SizedBox(height: 10),
                      const Text('Link Product', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700)),
                      const SizedBox(height: 4),
                      DropdownButtonFormField<String>(
                        isExpanded: true,
                        initialValue: '${selectedProduct?['id'] ?? ''}',
                        decoration: InputDecoration(
                          filled: true,
                          fillColor: const Color(0xFFF8FAFC),
                          contentPadding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(10),
                            borderSide: const BorderSide(color: AppColors.border),
                          ),
                        ),
                        items: widget.catalog.take(50).map((p) {
                          return DropdownMenuItem(
                            value: '${p['id'] ?? ''}',
                            child: Text(
                              '${p['name'] ?? p['id']}',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(fontSize: 12.5),
                            ),
                          );
                        }).toList(),
                        onChanged: (pid) {
                          final match = widget.catalog.firstWhere(
                            (p) => '${p['id']}' == pid,
                            orElse: () => widget.catalog.first,
                          );
                          setModalState(() => selectedProduct = match);
                        },
                      ),
                    ],
                    const SizedBox(height: 10),
                    const Text('Category', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700)),
                    const SizedBox(height: 4),
                    DropdownButtonFormField<String>(
                      initialValue: selectedCat,
                      decoration: InputDecoration(
                        filled: true,
                        fillColor: const Color(0xFFF8FAFC),
                        contentPadding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(10),
                          borderSide: const BorderSide(color: AppColors.border),
                        ),
                      ),
                      items: _categories
                          .where((c) => c != 'ALL')
                          .map((c) => DropdownMenuItem(value: c, child: Text(c, style: const TextStyle(fontSize: 12.5))))
                          .toList(),
                      onChanged: (v) {
                        if (v != null) setModalState(() => selectedCat = v);
                      },
                    ),
                    const SizedBox(height: 14),
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton.icon(
                        onPressed: uploading
                            ? null
                            : () async {
                                if (titleCtrl.text.trim().isEmpty) {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    const SnackBar(content: Text('Please enter a video title.')),
                                  );
                                  return;
                                }
                                setModalState(() => uploading = true);
                                try {
                                  final saved = await DistributorApi.uploadReviewVideo(
                                    filePath: pickedFile.path,
                                    title: titleCtrl.text.trim(),
                                    description: descCtrl.text.trim(),
                                    productId: '${selectedProduct?['id'] ?? ''}',
                                    productName: '${selectedProduct?['name'] ?? ''}',
                                    productImage:
                                        '${selectedProduct?['imageUrl'] ?? selectedProduct?['image'] ?? ''}',
                                    category: selectedCat,
                                    authorId: widget.distributorId,
                                    authorName: widget.distributorName,
                                  );
                                  if (mounted) {
                                    setState(() {
                                      _backendVideos = [saved, ..._backendVideos];
                                      _gridMode = false;
                                      _currentPage = 0;
                                    });
                                    if (_pageController.hasClients) _pageController.jumpToPage(0);
                                  }
                                  if (ctx.mounted) Navigator.of(ctx).pop();
                                  if (mounted) {
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      const SnackBar(content: Text('Review video uploaded to MongoDB!')),
                                    );
                                  }
                                } catch (e) {
                                  if (mounted) {
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))),
                                    );
                                  }
                                } finally {
                                  if (ctx.mounted) setModalState(() => uploading = false);
                                }
                              },
                        icon: uploading
                            ? const SizedBox(
                                width: 16,
                                height: 16,
                                child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                              )
                            : const Icon(Icons.cloud_upload_rounded, size: 18),
                        label: Text(
                          uploading ? 'Uploading...' : 'Upload Video',
                          style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800),
                        ),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.primary,
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(vertical: 12),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );

    await previewCtrl.dispose();
    titleCtrl.dispose();
    descCtrl.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final videos = _filteredVideos;

    return Container(
      color: _gridMode ? const Color(0xFF0B0F19) : Colors.black,
      child: Column(
        children: [
          // Top Search (with Grid/Feed toggle) + Category Filter + Upload Bar
          SafeArea(
            bottom: false,
            child: Container(
              padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
              decoration: BoxDecoration(
                color: const Color(0xFF0F172A).withValues(alpha: 0.92),
                border: Border(bottom: BorderSide(color: Colors.white.withValues(alpha: 0.08))),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: Container(
                      height: 38,
                      decoration: BoxDecoration(
                        color: Colors.white.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Row(
                        children: [
                          if (_gridMode)
                            InkWell(
                              onTap: () {
                                _searchFocusNode.unfocus();
                                setState(() => _gridMode = false);
                              },
                              borderRadius: BorderRadius.circular(12),
                              child: const Padding(
                                padding: EdgeInsets.only(left: 8, right: 2),
                                child: Icon(Icons.arrow_back_rounded, color: Colors.white70, size: 18),
                              ),
                            )
                          else
                            const Padding(
                              padding: EdgeInsets.only(left: 10, right: 6),
                              child: Icon(Icons.search_rounded, color: Colors.white70, size: 18),
                            ),
                          Expanded(
                            child: TextField(
                              controller: _searchController,
                              focusNode: _searchFocusNode,
                              onTap: () {
                                if (!_gridMode) setState(() => _gridMode = true);
                              },
                              onChanged: (v) => setState(() {
                                _search = v.trim();
                                _gridMode = true;
                                _currentPage = 0;
                              }),
                              style: const TextStyle(color: Colors.white, fontSize: 13),
                              decoration: InputDecoration(
                                hintText: 'Search videos...',
                                hintStyle: TextStyle(
                                  color: Colors.white.withValues(alpha: 0.55),
                                  fontSize: 12.5,
                                ),
                                border: InputBorder.none,
                                isDense: true,
                                contentPadding: const EdgeInsets.symmetric(vertical: 8),
                              ),
                            ),
                          ),
                          if (_search.isNotEmpty)
                            InkWell(
                              onTap: () {
                                _searchController.clear();
                                _searchFocusNode.unfocus();
                                setState(() {
                                  _search = '';
                                  if (_category == 'ALL') _gridMode = false;
                                });
                              },
                              borderRadius: BorderRadius.circular(12),
                              child: const Padding(
                                padding: EdgeInsets.symmetric(horizontal: 8),
                                child: Icon(Icons.close_rounded, color: Colors.white70, size: 16),
                              ),
                            ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  PopupMenuButton<String>(
                    initialValue: _category,
                    color: const Color(0xFF1E293B),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                    onSelected: (cat) => setState(() {
                      _category = cat;
                      _currentPage = 0;
                    }),
                    itemBuilder: (_) => _categories.map((cat) {
                      final active = _category == cat;
                      return PopupMenuItem<String>(
                        value: cat,
                        child: Row(
                          children: [
                            Expanded(
                              child: Text(
                                cat == 'ALL' ? 'All Videos' : cat,
                                style: TextStyle(
                                  color: active ? AppColors.accentGold : Colors.white,
                                  fontWeight: active ? FontWeight.w800 : FontWeight.w600,
                                  fontSize: 13,
                                ),
                              ),
                            ),
                            if (active)
                              const Icon(Icons.check_rounded, color: AppColors.accentGold, size: 16),
                          ],
                        ),
                      );
                    }).toList(),
                    child: Container(
                      width: 38,
                      height: 38,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: _category != 'ALL'
                            ? AppColors.accentGold
                            : Colors.white.withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Icon(
                        Icons.tune_rounded,
                        size: 19,
                        color: _category != 'ALL' ? Colors.black : Colors.white,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  InkWell(
                    onTap: _openUploadDialog,
                    borderRadius: BorderRadius.circular(10),
                    child: Container(
                      height: 38,
                      padding: const EdgeInsets.symmetric(horizontal: 10),
                      decoration: BoxDecoration(
                        color: AppColors.primary,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: Colors.white.withValues(alpha: 0.25)),
                      ),
                      child: const Row(
                        children: [
                          Icon(Icons.add_rounded, color: Colors.white, size: 18),
                          SizedBox(width: 3),
                          Text(
                            'Upload',
                            style: TextStyle(
                              color: Colors.white,
                              fontSize: 12,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),

          // Body: Grid Browse or Vertical Reels Feed
          Expanded(
            child: _loading && videos.isEmpty
                ? const Center(child: CircularProgressIndicator(color: Colors.white))
                : videos.isEmpty
                    ? Center(
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(Icons.videocam_off_outlined, color: Colors.white54, size: 46),
                            const SizedBox(height: 10),
                            const Text(
                              'No matching review videos found',
                              style: TextStyle(color: Colors.white, fontWeight: FontWeight.w700),
                            ),
                            const SizedBox(height: 8),
                            ElevatedButton.icon(
                              onPressed: _openUploadDialog,
                              icon: const Icon(Icons.upload_rounded, size: 16),
                              label: const Text('Upload First Video'),
                            ),
                          ],
                        ),
                      )
                    : _gridMode
                        ? _buildGridBrowse(videos)
                        : _buildReelsFeed(videos),
          ),
        ],
      ),
    );
  }

  Widget _buildGridBrowse(List<Map<String, dynamic>> videos) {
    return RefreshIndicator(
      onRefresh: _loadVideos,
      child: GridView.builder(
        padding: const EdgeInsets.fromLTRB(12, 12, 12, 24),
        gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
          crossAxisCount: 2,
          mainAxisSpacing: 10,
          crossAxisSpacing: 10,
          childAspectRatio: 0.72,
        ),
        itemCount: videos.length,
        itemBuilder: (_, idx) {
          final v = videos[idx];
          final thumb = '${v['thumbnailUrl'] ?? v['productImage'] ?? ''}'.trim();
          final likes = (int.tryParse('${v['likesCount'] ?? 0}') ?? 0) +
              (_likedIds.contains('${v['id']}') && '${v['id']}'.startsWith('sample-') ? 1 : 0);
          final c1 = Color((v['color1'] as int?) ?? 0xFF0F172A);
          final c2 = Color((v['color2'] as int?) ?? 0xFF08267E);

          return InkWell(
            onTap: () {
              _searchFocusNode.unfocus();
              setState(() {
                _gridMode = false;
                _currentPage = idx;
              });
              WidgetsBinding.instance.addPostFrameCallback((_) {
                if (_pageController.hasClients) _pageController.jumpToPage(idx);
              });
            },
            borderRadius: BorderRadius.circular(16),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(16),
              child: Stack(
                fit: StackFit.expand,
                children: [
                  Container(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                        colors: [c1, c2],
                      ),
                    ),
                    child: thumb.startsWith('http')
                        ? Image.network(
                            thumb,
                            fit: BoxFit.cover,
                            color: Colors.black.withValues(alpha: 0.25),
                            colorBlendMode: BlendMode.darken,
                            errorBuilder: (_, _, _) => const SizedBox.shrink(),
                          )
                        : null,
                  ),
                  Container(
                    decoration: const BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        colors: [Colors.transparent, Color(0xCC000000)],
                      ),
                    ),
                  ),
                  Positioned(
                    top: 8,
                    left: 8,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
                      decoration: BoxDecoration(
                        color: Colors.black.withValues(alpha: 0.55),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        '${v['category'] ?? 'Atomy'}',
                        style: const TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.w700),
                      ),
                    ),
                  ),
                  Center(
                    child: Container(
                      width: 42,
                      height: 42,
                      decoration: BoxDecoration(
                        color: Colors.white.withValues(alpha: 0.22),
                        shape: BoxShape.circle,
                        border: Border.all(color: Colors.white70),
                      ),
                      child: const Icon(Icons.play_arrow_rounded, color: Colors.white, size: 26),
                    ),
                  ),
                  Positioned(
                    left: 10,
                    right: 10,
                    bottom: 10,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '${v['title'] ?? 'Review Video'}',
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 12.5,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Expanded(
                              child: Text(
                                '${v['productName'] ?? ''}',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(color: Colors.white70, fontSize: 10.5),
                              ),
                            ),
                            const SizedBox(width: 4),
                            const Icon(Icons.favorite_rounded, color: Color(0xFFEF4444), size: 12),
                            const SizedBox(width: 2),
                            Text(
                              '$likes',
                              style: const TextStyle(color: Colors.white, fontSize: 10.5, fontWeight: FontWeight.w700),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _buildReelsFeed(List<Map<String, dynamic>> videos) {
    return PageView.builder(
      controller: _pageController,
      scrollDirection: Axis.vertical,
      itemCount: videos.length,
      onPageChanged: (i) => setState(() => _currentPage = i),
      itemBuilder: (context, index) {
        final video = videos[index];
        final id = '${video['id'] ?? index}';
        final rawUrl = '${video['videoUrl'] ?? ''}'.trim();
        final resolvedUrl = DistributorApi.resolveMediaUrl(rawUrl);
        final isLiked = _likedIds.contains(id);
        final isSaved = _savedIds.contains(id);
        final likes = (int.tryParse('${video['likesCount'] ?? 0}') ?? 0) +
            (isLiked && id.startsWith('sample-') ? 1 : 0);
        final linkedProduct = _findProductForVideo(video);
        final prodImg = '${video['productImage'] ?? linkedProduct?['imageUrl'] ?? linkedProduct?['image'] ?? ''}';
        final prodName = '${video['productName'] ?? linkedProduct?['name'] ?? ''}';
        final dpPrice = linkedProduct != null
            ? (num.tryParse('${linkedProduct['dpPrice'] ?? linkedProduct['price'] ?? 0}') ?? 0)
            : 0;
        final c1 = Color((video['color1'] as int?) ?? 0xFF0F172A);
        final c2 = Color((video['color2'] as int?) ?? 0xFF08267E);

        return Stack(
          fit: StackFit.expand,
          children: [
            if (resolvedUrl.isNotEmpty)
              _NetworkReelPlayer(
                key: ValueKey(resolvedUrl),
                url: resolvedUrl,
                isActive: widget.isTabActive && index == _currentPage && !_gridMode,
                fallbackImage: prodImg,
                c1: c1,
                c2: c2,
              )
            else
              _SampleReelBackdrop(
                imageUrl: prodImg,
                category: '${video['category'] ?? 'Atomy'}',
                c1: c1,
                c2: c2,
              ),

            // Bottom readability gradient
            IgnorePointer(
              child: Container(
                decoration: const BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.center,
                    end: Alignment.bottomCenter,
                    colors: [Colors.transparent, Color(0xD9000000)],
                  ),
                ),
              ),
            ),

            // Page indicator pill
            Positioned(
              top: 12,
              right: 12,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: Colors.black54,
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Text(
                  '${index + 1} / ${videos.length}',
                  style: const TextStyle(color: Colors.white70, fontSize: 11, fontWeight: FontWeight.w700),
                ),
              ),
            ),

            // Right action column
            Positioned(
              right: 12,
              bottom: prodName.isNotEmpty ? 112 : 28,
              child: Column(
                children: [
                  _ReelAction(
                    icon: isLiked ? Icons.favorite_rounded : Icons.favorite_border_rounded,
                    color: isLiked ? const Color(0xFFEF4444) : Colors.white,
                    label: '$likes',
                    onTap: () => _toggleLike(video),
                  ),
                  const SizedBox(height: 16),
                  _ReelAction(
                    icon: isSaved ? Icons.bookmark_rounded : Icons.bookmark_border_rounded,
                    color: isSaved ? AppColors.accentGold : Colors.white,
                    label: isSaved ? 'Saved' : 'Save',
                    onTap: () => setState(() {
                      isSaved ? _savedIds.remove(id) : _savedIds.add(id);
                    }),
                  ),
                  const SizedBox(height: 16),
                  _ReelAction(
                    icon: Icons.share_outlined,
                    color: Colors.white,
                    label: 'Share',
                    onTap: () => _shareVideo(video),
                  ),
                ],
              ),
            ),

            // Bottom author, title, description + linked product card
            Positioned(
              left: 14,
              right: 76,
              bottom: prodName.isNotEmpty ? 102 : 22,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      const CircleAvatar(
                        radius: 13,
                        backgroundColor: AppColors.primary,
                        child: Icon(Icons.storefront_rounded, color: Colors.white, size: 14),
                      ),
                      const SizedBox(width: 7),
                      Flexible(
                        child: Text(
                          '${video['authorName'] ?? 'FIC Partner'}',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 12.5,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                      const SizedBox(width: 6),
                      Builder(
                        builder: (_) {
                          final role = '${video['authorRole'] ?? 'PARTNER'}'.toUpperCase();
                          final isCust = role == 'CUSTOMER';
                          return Container(
                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                            decoration: BoxDecoration(
                              color: isCust
                                  ? const Color(0xFF16A34A).withValues(alpha: 0.85)
                                  : AppColors.primary.withValues(alpha: 0.85),
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: Text(
                              isCust ? 'Verified Customer' : 'FIC Partner',
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 9.5,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                          );
                        },
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Text(
                    '${video['title'] ?? 'Product Review'}',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  if ('${video['description'] ?? ''}'.isNotEmpty) ...[
                    const SizedBox(height: 4),
                    Text(
                      '${video['description']}',
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(color: Colors.white70, fontSize: 12.5, height: 1.3),
                    ),
                  ],
                ],
              ),
            ),

            // Linked Product Card (View Product / Buy / Reviews)
            if (prodName.isNotEmpty)
              Positioned(
                left: 12,
                right: 12,
                bottom: 16,
                child: Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: const Color(0xFF0F172A).withValues(alpha: 0.88),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: Colors.white.withValues(alpha: 0.16)),
                  ),
                  child: Row(
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(8),
                        child: Container(
                          width: 44,
                          height: 44,
                          color: Colors.white12,
                          child: prodImg.startsWith('http')
                              ? Image.network(
                                  prodImg,
                                  fit: BoxFit.cover,
                                  errorBuilder: (_, _, _) => const Icon(Icons.inventory_2_outlined, color: Colors.white70),
                                )
                              : const Icon(Icons.inventory_2_outlined, color: Colors.white70),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              prodName,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 12.5,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              dpPrice > 0 ? 'DP ${formatInr(dpPrice)}' : '${video['category'] ?? 'Atomy Product'}',
                              style: const TextStyle(
                                color: AppColors.accentGold,
                                fontSize: 11.5,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ],
                        ),
                      ),
                      if (linkedProduct != null) ...[
                        InkWell(
                          onTap: () => widget.onOpenProductReviews?.call(linkedProduct),
                          borderRadius: BorderRadius.circular(8),
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
                            decoration: BoxDecoration(
                              color: Colors.white.withValues(alpha: 0.14),
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: const Text(
                              'Reviews',
                              style: TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w700),
                            ),
                          ),
                        ),
                        const SizedBox(width: 6),
                        InkWell(
                          onTap: () => widget.onOpenProduct?.call(linkedProduct),
                          borderRadius: BorderRadius.circular(8),
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                            decoration: BoxDecoration(
                              color: AppColors.primary,
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: const Text(
                              'Buy',
                              style: TextStyle(color: Colors.white, fontSize: 11.5, fontWeight: FontWeight.w800),
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
          ],
        );
      },
    );
  }
}

class _NetworkReelPlayer extends StatefulWidget {
  final String url;
  final bool isActive;
  final String fallbackImage;
  final Color c1;
  final Color c2;

  const _NetworkReelPlayer({
    super.key,
    required this.url,
    required this.isActive,
    required this.fallbackImage,
    required this.c1,
    required this.c2,
  });

  @override
  State<_NetworkReelPlayer> createState() => _NetworkReelPlayerState();
}

class _NetworkReelPlayerState extends State<_NetworkReelPlayer> {
  VideoPlayerController? _controller;
  bool _initialized = false;
  bool _muted = false;
  bool _error = false;

  @override
  void initState() {
    super.initState();
    _init();
  }

  Future<void> _init() async {
    try {
      final ctrl = VideoPlayerController.networkUrl(Uri.parse(widget.url));
      _controller = ctrl;
      await ctrl.initialize();
      await ctrl.setLooping(true);
      await ctrl.setVolume(_muted ? 0 : 1);
      if (mounted) {
        setState(() => _initialized = true);
        if (widget.isActive) ctrl.play();
      }
    } catch (_) {
      if (mounted) setState(() => _error = true);
    }
  }

  @override
  void didUpdateWidget(covariant _NetworkReelPlayer oldWidget) {
    super.didUpdateWidget(oldWidget);
    final ctrl = _controller;
    if (ctrl == null || !_initialized) return;
    if (widget.isActive && !ctrl.value.isPlaying) {
      ctrl.play();
    } else if (!widget.isActive && ctrl.value.isPlaying) {
      ctrl.pause();
    }
  }

  @override
  void dispose() {
    _controller?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (_error || !_initialized || _controller == null) {
      return Stack(
        fit: StackFit.expand,
        children: [
          _SampleReelBackdrop(
            imageUrl: widget.fallbackImage,
            category: _error ? 'Tap to retry' : 'Loading video...',
            c1: widget.c1,
            c2: widget.c2,
          ),
          if (!_error)
            const Center(child: CircularProgressIndicator(color: Colors.white)),
        ],
      );
    }

    final ctrl = _controller!;
    return GestureDetector(
      onTap: () {
        setState(() {
          ctrl.value.isPlaying ? ctrl.pause() : ctrl.play();
        });
      },
      child: Stack(
        fit: StackFit.expand,
        children: [
          FittedBox(
            fit: BoxFit.cover,
            child: SizedBox(
              width: ctrl.value.size.width,
              height: ctrl.value.size.height,
              child: VideoPlayer(ctrl),
            ),
          ),
          if (!ctrl.value.isPlaying)
            Center(
              child: Container(
                width: 68,
                height: 68,
                decoration: BoxDecoration(
                  color: Colors.black.withValues(alpha: 0.45),
                  shape: BoxShape.circle,
                ),
                child: const Icon(Icons.play_arrow_rounded, color: Colors.white, size: 42),
              ),
            ),
          Positioned(
            top: 12,
            left: 12,
            child: InkWell(
              onTap: () {
                setState(() {
                  _muted = !_muted;
                  ctrl.setVolume(_muted ? 0 : 1);
                });
              },
              borderRadius: BorderRadius.circular(18),
              child: Container(
                padding: const EdgeInsets.all(6),
                decoration: const BoxDecoration(color: Colors.black54, shape: BoxShape.circle),
                child: Icon(
                  _muted ? Icons.volume_off_rounded : Icons.volume_up_rounded,
                  color: Colors.white,
                  size: 18,
                ),
              ),
            ),
          ),
          Positioned(
            left: 0,
            right: 0,
            bottom: 0,
            child: VideoProgressIndicator(
              ctrl,
              allowScrubbing: true,
              colors: const VideoProgressColors(
                playedColor: AppColors.accentGold,
                bufferedColor: Colors.white30,
                backgroundColor: Colors.white12,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _SampleReelBackdrop extends StatelessWidget {
  final String imageUrl;
  final String category;
  final Color c1;
  final Color c2;

  const _SampleReelBackdrop({
    required this.imageUrl,
    required this.category,
    required this.c1,
    required this.c2,
  });

  @override
  Widget build(BuildContext context) {
    return Stack(
      fit: StackFit.expand,
      children: [
        Container(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: [c1, c2, Colors.black],
            ),
          ),
        ),
        if (imageUrl.startsWith('http'))
          Opacity(
            opacity: 0.35,
            child: Image.network(
              imageUrl,
              fit: BoxFit.cover,
              errorBuilder: (_, _, _) => const SizedBox.shrink(),
            ),
          ),
        Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 72,
                height: 72,
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.16),
                  shape: BoxShape.circle,
                  border: Border.all(color: Colors.white38, width: 1.5),
                ),
                child: const Icon(Icons.play_arrow_rounded, color: Colors.white, size: 42),
              ),
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
                decoration: BoxDecoration(
                  color: AppColors.accentGold.withValues(alpha: 0.2),
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(color: AppColors.accentGold.withValues(alpha: 0.6)),
                ),
                child: Text(
                  category,
                  style: const TextStyle(
                    color: AppColors.accentGold,
                    fontSize: 11.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _ReelAction extends StatelessWidget {
  final IconData icon;
  final Color color;
  final String label;
  final VoidCallback onTap;

  const _ReelAction({
    required this.icon,
    required this.color,
    required this.label,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(24),
      child: Column(
        children: [
          Icon(icon, color: color, size: 28),
          const SizedBox(height: 3),
          Text(
            label,
            style: const TextStyle(color: Colors.white, fontSize: 11.5, fontWeight: FontWeight.w700),
          ),
        ],
      ),
    );
  }
}

class _ShareOptionTile extends StatelessWidget {
  final IconData icon;
  final Color iconBg;
  final String label;
  final VoidCallback onTap;

  const _ShareOptionTile({
    required this.icon,
    required this.iconBg,
    required this.label,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        decoration: BoxDecoration(
          color: Colors.white.withValues(alpha: 0.08),
          borderRadius: BorderRadius.circular(12),
        ),
        child: Row(
          children: [
            Container(
              width: 34,
              height: 34,
              decoration: BoxDecoration(color: iconBg, borderRadius: BorderRadius.circular(10)),
              child: Icon(icon, color: Colors.white, size: 18),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                label,
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 13.5,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
            const Icon(Icons.chevron_right_rounded, color: Colors.white54, size: 18),
          ],
        ),
      ),
    );
  }
}
