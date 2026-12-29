import 'dart:ui';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';
import '../services/distributor_api.dart';
import '../services/product_details_helper.dart';
import '../theme/app_theme.dart';
import 'reels_tab.dart';

class PurchasePortalScreen extends StatefulWidget {
  final String distributorId;
  final VoidCallback onInventoryUpdated;
  final ValueChanged<bool>? onVideoModeChanged;

  const PurchasePortalScreen({
    super.key,
    required this.distributorId,
    required this.onInventoryUpdated,
    this.onVideoModeChanged,
  });

  @override
  State<PurchasePortalScreen> createState() => _PurchasePortalScreenState();
}

class _PurchasePortalScreenState extends State<PurchasePortalScreen> {
  int _tabIndex = 1; // 0: Reviews, 1: Purchase (Home), 2: Review Videos
  List<Map<String, dynamic>> _catalog = [];
  Map<String, Map<String, dynamic>> _reviewSummary = {};
  List<Map<String, dynamic>> _reviewVideos = [];
  bool _loadingCatalog = true;
  Map<String, dynamic>? _activeReviewProduct;
  Map<String, dynamic>? _focusPurchaseProduct;
  String? _focusVideoId;

  @override
  void initState() {
    super.initState();
    _loadPortalData();
  }

  Future<void> _loadPortalData() async {
    setState(() => _loadingCatalog = true);
    try {
      final results = await Future.wait([
        DistributorApi.fetchWarehouseCatalog().catchError((_) => <Map<String, dynamic>>[]),
        DistributorApi.fetchReviewsSummary().catchError((_) => <String, Map<String, dynamic>>{}),
        DistributorApi.fetchReviewVideos().catchError((_) => <Map<String, dynamic>>[]),
      ]);
      if (mounted) {
        setState(() {
          _catalog = results[0] as List<Map<String, dynamic>>;
          _reviewSummary = results[1] as Map<String, Map<String, dynamic>>;
          _reviewVideos = results[2] as List<Map<String, dynamic>>;
        });
      }
    } finally {
      if (mounted) setState(() => _loadingCatalog = false);
    }
  }

  void _setTab(int index) {
    setState(() => _tabIndex = index);
    widget.onVideoModeChanged?.call(index == 2);
  }

  void _openReviewsForProduct(Map<String, dynamic> product) {
    setState(() {
      _activeReviewProduct = product;
      _tabIndex = 0;
    });
    widget.onVideoModeChanged?.call(false);
  }

  void _openProductForPurchase(Map<String, dynamic> product) {
    setState(() {
      _focusPurchaseProduct = product;
      _tabIndex = 1;
    });
    widget.onVideoModeChanged?.call(false);
  }

  @override
  Widget build(BuildContext context) {
    final isVideo = _tabIndex == 2;
    return Scaffold(
      extendBody: false,
      resizeToAvoidBottomInset: false,
      backgroundColor: isVideo ? Colors.black : AppColors.background,
      body: IndexedStack(
        index: _tabIndex,
        children: [
          _ProductReviewsPage(
            catalog: _catalog,
            reviewSummary: _reviewSummary,
            reviewVideos: _reviewVideos,
            loading: _loadingCatalog,
            selectedProduct: _activeReviewProduct,
            onSelectProduct: (p) => setState(() => _activeReviewProduct = p),
            onOpenVideo: (vid) {
              setState(() {
                _focusVideoId = vid;
                _tabIndex = 2;
              });
              widget.onVideoModeChanged?.call(true);
            },
            onRefresh: _loadPortalData,
          ),
          _CentralHubPurchaseFlow(
            distributorId: widget.distributorId,
            catalog: _catalog,
            reviewSummary: _reviewSummary,
            loading: _loadingCatalog,
            focusProduct: _focusPurchaseProduct,
            onClearFocusProduct: () => setState(() => _focusPurchaseProduct = null),
            onRefreshCatalog: _loadPortalData,
            onInventoryUpdated: widget.onInventoryUpdated,
            onOpenProductReviews: _openReviewsForProduct,
          ),
          ReelsTab(
            distributorId: widget.distributorId,
            catalog: _catalog,
            isTabActive: _tabIndex == 2,
            focusVideoId: _focusVideoId,
            onClearFocusVideo: () => setState(() => _focusVideoId = null),
            onOpenProduct: _openProductForPurchase,
            onOpenProductReviews: _openReviewsForProduct,
          ),
        ],
      ),
      bottomNavigationBar: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(28, 4, 28, 8),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(34),
            child: BackdropFilter(
              filter: ImageFilter.blur(sigmaX: 18, sigmaY: 18),
              child: Container(
                height: 64,
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
                decoration: BoxDecoration(
                  color: const Color(0xFF181A1F).withValues(alpha: 0.90),
                  borderRadius: BorderRadius.circular(34),
                  border: Border.all(
                    color: Colors.white.withValues(alpha: 0.10),
                    width: 1,
                  ),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withValues(alpha: 0.25),
                      blurRadius: 18,
                      offset: const Offset(0, 6),
                    ),
                  ],
                ),
                child: Row(
                  children: [
                    _GlassNavItem(
                      icon: Icons.reviews_outlined,
                      activeIcon: Icons.reviews_rounded,
                      label: 'Reviews',
                      active: _tabIndex == 0,
                      onTap: () => _setTab(0),
                    ),
                    _GlassNavItem(
                      icon: Icons.home_outlined,
                      activeIcon: Icons.home_rounded,
                      label: 'Purchase',
                      active: _tabIndex == 1,
                      onTap: () => _setTab(1),
                    ),
                    _GlassNavItem(
                      icon: Icons.smart_display_outlined,
                      activeIcon: Icons.smart_display_rounded,
                      label: "Review Vdo's",
                      active: _tabIndex == 2,
                      onTap: () => _setTab(2),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// 3-page Purchase Flow:
/// 1) Central Hub Products Home -> 2) Product Details -> 3) Payment
class _CentralHubPurchaseFlow extends StatefulWidget {
  final String distributorId;
  final List<Map<String, dynamic>> catalog;
  final Map<String, Map<String, dynamic>> reviewSummary;
  final bool loading;
  final Map<String, dynamic>? focusProduct;
  final VoidCallback? onClearFocusProduct;
  final Future<void> Function() onRefreshCatalog;
  final VoidCallback onInventoryUpdated;
  final ValueChanged<Map<String, dynamic>> onOpenProductReviews;

  const _CentralHubPurchaseFlow({
    required this.distributorId,
    required this.catalog,
    required this.reviewSummary,
    required this.loading,
    this.focusProduct,
    this.onClearFocusProduct,
    required this.onRefreshCatalog,
    required this.onInventoryUpdated,
    required this.onOpenProductReviews,
  });

  @override
  State<_CentralHubPurchaseFlow> createState() => _CentralHubPurchaseFlowState();
}

class _CentralHubPurchaseFlowState extends State<_CentralHubPurchaseFlow> {
  String _search = '';
  String _categoryFilter = 'ALL';
  Map<String, dynamic>? _selectedProduct;
  int _qty = 1;
  bool _inPayment = false;
  String _paymentMethod = 'ONLINE_UPI';
  final _upiController = TextEditingController();
  bool _paying = false;

  @override
  void didUpdateWidget(covariant _CentralHubPurchaseFlow oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.focusProduct != null && widget.focusProduct != oldWidget.focusProduct) {
      setState(() {
        _selectedProduct = widget.focusProduct;
        _inPayment = false;
        _qty = 1;
      });
      WidgetsBinding.instance.addPostFrameCallback((_) {
        widget.onClearFocusProduct?.call();
      });
    }
  }

  @override
  void dispose() {
    _upiController.dispose();
    super.dispose();
  }

  Future<void> _completePayment() async {
    final prod = _selectedProduct;
    if (prod == null || _paying) return;
    setState(() => _paying = true);
    try {
      final ref = 'HPO-FLT-${DateTime.now().millisecondsSinceEpoch % 1000000}';
      final res = await DistributorApi.purchaseWarehouseStock(
        distributorId: widget.distributorId,
        items: [
          {'productId': prod['id'], 'quantity': _qty},
        ],
        paymentMethod: _paymentMethod,
        paymentReference: ref,
      );
      if (!mounted) return;
      widget.onInventoryUpdated();
      final po = res['purchaseOrder'] is Map
          ? Map<String, dynamic>.from(res['purchaseOrder'] as Map)
          : <String, dynamic>{};
      final pickup = res['centralHubPickup'] is Map
          ? Map<String, dynamic>.from(res['centralHubPickup'] as Map)
          : <String, dynamic>{};
      final hubName = '${pickup['centralHubName'] ?? po['centralHubName'] ?? 'Atomy India Central Hub'}';
      final hubLoc = '${pickup['centralHubLocation'] ?? po['centralHubLocation'] ?? ''}';
      final pickupCode = '${pickup['pickupCode'] ?? po['pickupCode'] ?? ref}';
      final timings = '${pickup['centralHubTimings'] ?? po['centralHubTimings'] ?? ''}';
      final contact = '${pickup['centralHubContact'] ?? po['centralHubContact'] ?? ''}';

      setState(() {
        _inPayment = false;
        _selectedProduct = null;
        _qty = 1;
      });

      await showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
          title: const Row(
            children: [
              Icon(Icons.store_mall_directory_rounded, color: AppColors.primary),
              SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Central Hub Pickup Ready',
                  style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                ),
              ),
            ],
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Your order is confirmed for Direct Central Hub Pickup Only.',
                style: TextStyle(fontSize: 12.5, color: AppColors.textMuted),
              ),
              const SizedBox(height: 12),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: const Color(0xFFEFF6FF),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: const Color(0xFFBFDBFE)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      hubName,
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w800,
                        color: AppColors.textDark,
                      ),
                    ),
                    if (hubLoc.isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Text(
                        hubLoc,
                        style: const TextStyle(fontSize: 12.5, color: Color(0xFF334155), height: 1.35),
                      ),
                    ],
                    const SizedBox(height: 8),
                    Text(
                      'Pickup Code: $pickupCode',
                      style: const TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w800,
                        color: AppColors.primary,
                      ),
                    ),
                    if (timings.isNotEmpty) ...[
                      const SizedBox(height: 3),
                      Text('Timings: $timings', style: const TextStyle(fontSize: 11.5, color: AppColors.textMuted)),
                    ],
                    if (contact.isNotEmpty) ...[
                      const SizedBox(height: 2),
                      Text('Contact: $contact', style: const TextStyle(fontSize: 11.5, color: AppColors.textMuted)),
                    ],
                  ],
                ),
              ),
            ],
          ),
          actions: [
            if (hubLoc.isNotEmpty)
              TextButton.icon(
                onPressed: () async {
                  final uri = Uri.parse(
                    'https://www.google.com/maps/search/?api=1&query=${Uri.encodeComponent(hubLoc)}',
                  );
                  await launchUrl(uri, mode: LaunchMode.externalApplication);
                },
                icon: const Icon(Icons.location_on_outlined, size: 18),
                label: const Text('Open Map'),
              ),
            ElevatedButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('Done'),
            ),
          ],
        ),
      );
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))),
        );
      }
    } finally {
      if (mounted) setState(() => _paying = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_selectedProduct != null && _inPayment) {
      return _buildPaymentPage(_selectedProduct!);
    }
    if (_selectedProduct != null) {
      return _buildProductDetailsPage(_selectedProduct!);
    }
    return _buildCatalogHomePage();
  }

  String _resolveCatLabel(Map<String, dynamic> p) {
    final raw = '${p['category'] ?? p['categoryName'] ?? p['categoryId'] ?? ''}'.trim();
    final low = raw.toLowerCase();
    if (low.contains('hemo')) return 'HemoHIM';
    if (low.contains('health')) return 'Health Care';
    if (low.contains('beauty') || low.contains('skin')) return 'Beauty';
    if (low.contains('personal') || low.contains('hair') || low.contains('oral')) return 'Personal Care';
    if (low.contains('living') || low.contains('home')) return 'Living / Home';
    if (low.contains('food')) return 'Food';
    return raw.isEmpty ? 'Atomy' : raw;
  }

  Widget _buildCatalogHomePage() {
    final catalog = widget.catalog;
    final categorySet = <String>{'ALL'};
    for (final p in catalog) {
      categorySet.add(_resolveCatLabel(p));
    }
    final categories = categorySet.toList();
    if (!categories.contains(_categoryFilter)) {
      _categoryFilter = 'ALL';
    }

    final filtered = catalog.where((p) {
      if (_categoryFilter != 'ALL' && _resolveCatLabel(p) != _categoryFilter) {
        return false;
      }
      if (_search.isEmpty) return true;
      final q = _search.toLowerCase();
      return '${p['name'] ?? ''}'.toLowerCase().contains(q) ||
          '${p['category'] ?? ''}'.toLowerCase().contains(q) ||
          '${p['id'] ?? ''}'.toLowerCase().contains(q);
    }).toList();

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 14, 16, 8),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Central Hub Catalog',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: AppColors.textDark),
                    ),
                    Text(
                      'Tap any product to view details & purchase stock',
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontSize: 12, color: AppColors.textMuted),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(
                  color: AppColors.primaryLight,
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Text(
                  '${catalog.length} SKUs',
                  style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: AppColors.primary),
                ),
              ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 10),
          child: Row(
            children: [
              Expanded(
                child: TextField(
                  onChanged: (v) => setState(() => _search = v.trim()),
                  decoration: InputDecoration(
                    hintText: 'Search products...',
                    hintStyle: const TextStyle(fontSize: 13),
                    prefixIcon: const Icon(Icons.search, size: 20),
                    filled: true,
                    fillColor: AppColors.surface,
                    contentPadding: const EdgeInsets.symmetric(vertical: 10),
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(14),
                      borderSide: const BorderSide(color: AppColors.border),
                    ),
                    enabledBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(14),
                      borderSide: const BorderSide(color: AppColors.border),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Container(
                height: 46,
                padding: const EdgeInsets.symmetric(horizontal: 10),
                decoration: BoxDecoration(
                  color: _categoryFilter != 'ALL' ? AppColors.primary : AppColors.surface,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(
                    color: _categoryFilter != 'ALL' ? AppColors.primary : AppColors.border,
                  ),
                ),
                child: DropdownButtonHideUnderline(
                  child: DropdownButton<String>(
                    value: _categoryFilter,
                    dropdownColor: Colors.white,
                    borderRadius: BorderRadius.circular(14),
                    icon: Icon(
                      Icons.keyboard_arrow_down_rounded,
                      size: 19,
                      color: _categoryFilter != 'ALL' ? Colors.white : AppColors.primary,
                    ),
                    selectedItemBuilder: (ctx) => categories.map((cat) {
                      final label = cat == 'ALL' ? 'Category' : cat;
                      return Center(
                        child: ConstrainedBox(
                          constraints: const BoxConstraints(maxWidth: 88),
                          child: Text(
                            label,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w800,
                              color: _categoryFilter != 'ALL' ? Colors.white : AppColors.textDark,
                            ),
                          ),
                        ),
                      );
                    }).toList(),
                    items: categories.map((cat) {
                      final isAll = cat == 'ALL';
                      return DropdownMenuItem<String>(
                        value: cat,
                        child: Text(
                          isAll ? 'All Categories' : cat,
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: _categoryFilter == cat ? FontWeight.w800 : FontWeight.w600,
                            color: _categoryFilter == cat ? AppColors.primary : AppColors.textDark,
                          ),
                        ),
                      );
                    }).toList(),
                    onChanged: (v) {
                      if (v != null) setState(() => _categoryFilter = v);
                    },
                  ),
                ),
              ),
            ],
          ),
        ),
        Expanded(
          child: RefreshIndicator(
            onRefresh: widget.onRefreshCatalog,
            child: widget.loading && catalog.isEmpty
                ? const Center(child: CircularProgressIndicator())
                : filtered.isEmpty
                    ? ListView(
                        children: const [
                          SizedBox(height: 80),
                          Center(
                            child: Text(
                              'No central hub products found.',
                              style: TextStyle(color: AppColors.textMuted, fontWeight: FontWeight.w600),
                            ),
                          ),
                        ],
                      )
                    : ListView.builder(
                        padding: const EdgeInsets.fromLTRB(16, 4, 16, 96),
                        itemCount: filtered.length,
                        itemBuilder: (context, idx) {
                          final p = filtered[idx];
                          final name = '${p['name'] ?? 'Product'}';
                          final dp = num.tryParse('${p['dpPrice'] ?? p['price'] ?? 0}') ?? 0;
                          final mrp = num.tryParse('${p['mrp'] ?? p['price'] ?? dp}') ?? dp;
                          final pv = num.tryParse('${p['pv'] ?? 0}') ?? 0;
                          final img = '${p['imageUrl'] ?? p['image'] ?? ''}';

                          return InkWell(
                            onTap: () => setState(() {
                              _selectedProduct = p;
                              _qty = 1;
                              _inPayment = false;
                            }),
                            borderRadius: BorderRadius.circular(16),
                            child: Container(
                              margin: const EdgeInsets.only(bottom: 10),
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                color: AppColors.surface,
                                borderRadius: BorderRadius.circular(16),
                                border: Border.all(color: AppColors.border),
                              ),
                              child: Row(
                                children: [
                                  ClipRRect(
                                    borderRadius: BorderRadius.circular(12),
                                    child: img.startsWith('http')
                                        ? Image.network(
                                            img,
                                            width: 68,
                                            height: 68,
                                            fit: BoxFit.cover,
                                            errorBuilder: (_, _, _) => _PlaceholderBox(size: 68),
                                          )
                                        : _PlaceholderBox(size: 68),
                                  ),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          name,
                                          maxLines: 2,
                                          overflow: TextOverflow.ellipsis,
                                          style: const TextStyle(
                                            fontSize: 14,
                                            fontWeight: FontWeight.w800,
                                            color: AppColors.textDark,
                                          ),
                                        ),
                                        const SizedBox(height: 4),
                                        Row(
                                          children: [
                                            Text(
                                              'DP: ${formatInr(dp, decimals: 0)}',
                                              style: const TextStyle(
                                                fontSize: 13,
                                                fontWeight: FontWeight.w800,
                                                color: AppColors.primary,
                                              ),
                                            ),
                                            const SizedBox(width: 8),
                                            Text(
                                              'MRP: ${formatInr(mrp, decimals: 0)}',
                                              style: const TextStyle(
                                                fontSize: 11.5,
                                                color: AppColors.textMuted,
                                              ),
                                            ),
                                          ],
                                        ),
                                        if (pv > 0)
                                          Text(
                                            'PV: $pv',
                                            style: const TextStyle(
                                              fontSize: 11,
                                              fontWeight: FontWeight.w700,
                                              color: AppColors.emeraldDark,
                                            ),
                                          ),
                                      ],
                                    ),
                                  ),
                                  const Icon(Icons.chevron_right_rounded, color: AppColors.textLight),
                                ],
                              ),
                            ),
                          );
                        },
                      ),
          ),
        ),
      ],
    );
  }

  Widget _buildProductDetailsPage(Map<String, dynamic> p) {
    final name = '${p['name'] ?? 'Product'}';
    final category = '${p['category'] ?? 'Atomy India'}';
    final sku = '${p['sku'] ?? p['id'] ?? ''}';
    final dp = num.tryParse('${p['dpPrice'] ?? p['price'] ?? 0}') ?? 0;
    final mrp = num.tryParse('${p['mrp'] ?? p['price'] ?? dp}') ?? dp;
    final pv = num.tryParse('${p['pv'] ?? 0}') ?? 0;
    final lineTotal = dp * _qty;

    return Column(
      children: [
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 14),
            children: [
              Row(
                children: [
                  IconButton(
                    onPressed: () => setState(() => _selectedProduct = null),
                    icon: const Icon(Icons.arrow_back_rounded, color: AppColors.primary),
                    style: IconButton.styleFrom(
                      backgroundColor: AppColors.surface,
                      side: const BorderSide(color: AppColors.border),
                    ),
                  ),
                  const SizedBox(width: 10),
                  const Expanded(
                    child: Text(
                      'Product Details',
                      style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: AppColors.textDark),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              _ProductGalleryCarousel(product: p),
              const SizedBox(height: 14),
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: AppColors.border),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '$category • SKU $sku',
                      style: const TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                        color: AppColors.primary,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      name,
                      style: const TextStyle(
                        fontSize: 19,
                        fontWeight: FontWeight.w800,
                        color: AppColors.textDark,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Builder(
                      builder: (context) {
                        final sum = widget.reviewSummary['${p['id']}'];
                        final rating = num.tryParse('${sum?['rating'] ?? sum?['avgRating'] ?? p['rating'] ?? 4.8}') ?? 4.8;
                        final count = int.tryParse('${sum?['reviewsCount'] ?? p['reviewsCount'] ?? 0}') ?? 0;
                        return InkWell(
                          onTap: () => widget.onOpenProductReviews(p),
                          borderRadius: BorderRadius.circular(10),
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                            decoration: BoxDecoration(
                              color: AppColors.amberBg,
                              borderRadius: BorderRadius.circular(10),
                              border: Border.all(color: AppColors.amberBorder),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                const Icon(Icons.star_rounded, size: 17, color: AppColors.amber),
                                const SizedBox(width: 4),
                                Text(
                                  rating.toStringAsFixed(1),
                                  style: const TextStyle(
                                    fontSize: 13,
                                    fontWeight: FontWeight.w800,
                                    color: AppColors.textDark,
                                  ),
                                ),
                                const SizedBox(width: 6),
                                Text(
                                  count > 0 ? '($count reviews)' : 'Customer Reviews',
                                  style: const TextStyle(
                                    fontSize: 12.5,
                                    fontWeight: FontWeight.w700,
                                    color: AppColors.primary,
                                  ),
                                ),
                                const SizedBox(width: 4),
                                const Icon(Icons.arrow_forward_rounded, size: 14, color: AppColors.primary),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
                    const SizedBox(height: 14),
                    Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: AppColors.primaryLight.withValues(alpha: 0.55),
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: AppColors.primaryBorder),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    const Text(
                                      'Distributor Price (DP)',
                                      style: TextStyle(
                                        fontSize: 11,
                                        fontWeight: FontWeight.w700,
                                        color: AppColors.textMuted,
                                      ),
                                    ),
                                    const SizedBox(height: 2),
                                    Row(
                                      crossAxisAlignment: CrossAxisAlignment.baseline,
                                      textBaseline: TextBaseline.alphabetic,
                                      children: [
                                        Text(
                                          formatInr(dp),
                                          style: const TextStyle(
                                            fontSize: 23,
                                            fontWeight: FontWeight.w900,
                                            color: AppColors.primary,
                                          ),
                                        ),
                                        if (mrp > dp) ...[
                                          const SizedBox(width: 8),
                                          Text(
                                            formatInr(mrp),
                                            style: const TextStyle(
                                              fontSize: 13.5,
                                              decoration: TextDecoration.lineThrough,
                                              color: AppColors.textMuted,
                                              fontWeight: FontWeight.w600,
                                            ),
                                          ),
                                        ],
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                              if (pv > 0)
                                Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 10,
                                    vertical: 5,
                                  ),
                                  decoration: BoxDecoration(
                                    color: AppColors.emeraldBg,
                                    borderRadius: BorderRadius.circular(10),
                                    border: Border.all(color: AppColors.emeraldBorder),
                                  ),
                                  child: Text(
                                    '$pv PV',
                                    style: const TextStyle(
                                      fontSize: 12.5,
                                      fontWeight: FontWeight.w800,
                                      color: AppColors.emeraldDark,
                                    ),
                                  ),
                                ),
                            ],
                          ),
                          if (mrp > dp) ...[
                            const SizedBox(height: 6),
                            Text(
                              'Partner Margin: ${formatInr(mrp - dp)} per unit',
                              style: const TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                                color: AppColors.emeraldDark,
                              ),
                            ),
                          ],
                          const Divider(height: 20, color: AppColors.primaryBorder),
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'Deposit Total ($_qty ${_qty == 1 ? 'unit' : 'units'})',
                                    style: const TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w600,
                                      color: AppColors.textMuted,
                                    ),
                                  ),
                                  Text(
                                    formatInr(lineTotal),
                                    style: const TextStyle(
                                      fontSize: 17,
                                      fontWeight: FontWeight.w900,
                                      color: AppColors.textDark,
                                    ),
                                  ),
                                ],
                              ),
                              Row(
                                children: [
                                  _QtyBox(
                                    icon: Icons.remove,
                                    onTap: () =>
                                        setState(() => _qty = (_qty - 1).clamp(1, 10)),
                                  ),
                                  Padding(
                                    padding: const EdgeInsets.symmetric(horizontal: 14),
                                    child: Text(
                                      '$_qty',
                                      style: const TextStyle(
                                        fontSize: 16,
                                        fontWeight: FontWeight.w800,
                                      ),
                                    ),
                                  ),
                                  _QtyBox(
                                    icon: Icons.add,
                                    onTap: () =>
                                        setState(() => _qty = (_qty + 1).clamp(1, 10)),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              _CustomerProductInfoSection(product: p),
              const SizedBox(height: 84),
            ],
          ),
        ),
        Container(
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 14),
          decoration: const BoxDecoration(
            color: AppColors.surface,
            border: Border(top: BorderSide(color: AppColors.border)),
          ),
          child: SizedBox(
            width: double.infinity,
            height: 48,
            child: ElevatedButton(
              onPressed: () => setState(() => _inPayment = true),
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
              ),
              child: Text(
                'Proceed to Payment (${formatInr(lineTotal)}) →',
                style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w700),
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildPaymentPage(Map<String, dynamic> p) {
    final name = '${p['name'] ?? 'Product'}';
    final dp = num.tryParse('${p['dpPrice'] ?? p['price'] ?? 0}') ?? 0;
    final total = dp * _qty;

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 96),
      children: [
        Row(
          children: [
            IconButton(
              onPressed: () => setState(() => _inPayment = false),
              icon: const Icon(Icons.arrow_back_rounded, color: AppColors.primary),
              style: IconButton.styleFrom(
                backgroundColor: AppColors.surface,
                side: const BorderSide(color: AppColors.border),
              ),
            ),
            const SizedBox(width: 10),
            const Text(
              'Stock Deposit Payment',
              style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: AppColors.textDark),
            ),
          ],
        ),
        const SizedBox(height: 14),
        Container(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 96),
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: AppColors.border),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Select Payment Method',
                style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: AppColors.primary),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  _PayChip('Online / UPI', 'ONLINE_UPI'),
                  const SizedBox(width: 8),
                  _PayChip('NEFT / IMPS', 'BANK_TRANSFER'),
                  const SizedBox(width: 8),
                  _PayChip('Card', 'CARD'),
                ],
              ),
              if (_paymentMethod == 'ONLINE_UPI') ...[
                const SizedBox(height: 12),
                TextField(
                  controller: _upiController,
                  decoration: InputDecoration(
                    hintText: 'Enter UPI ID (optional, e.g. hub@okaxis)',
                    filled: true,
                    fillColor: AppColors.background,
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 14),
        Container(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 96),
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: AppColors.border),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Deposit Summary ($_qty units)',
                style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: AppColors.primary),
              ),
              const SizedBox(height: 10),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(child: Text('$name × $_qty')),
                  Text(formatInr(total), style: const TextStyle(fontWeight: FontWeight.w700)),
                ],
              ),
              const SizedBox(height: 6),
              const Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text('B2B GST on Challan', style: TextStyle(color: AppColors.textMuted)),
                  Text('₹0.00 (Consignment)', style: TextStyle(color: AppColors.emeraldDark, fontWeight: FontWeight.w700)),
                ],
              ),
              const Divider(height: 20),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text('Refundable Deposit', style: TextStyle(fontWeight: FontWeight.w800, color: AppColors.primary)),
                  Text(formatInr(total), style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: AppColors.primary)),
                ],
              ),
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                height: 48,
                child: ElevatedButton.icon(
                  onPressed: _paying ? null : _completePayment,
                  icon: const Icon(Icons.lock_outline, size: 18),
                  label: Text(_paying ? 'Processing...' : 'Pay ${formatInr(total)} & Stock Hub'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    foregroundColor: Colors.white,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  // ignore: non_constant_identifier_names
  Widget _PayChip(String label, String val) {
    final active = _paymentMethod == val;
    return Expanded(
      child: InkWell(
        onTap: () => setState(() => _paymentMethod = val),
        borderRadius: BorderRadius.circular(10),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 10),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: active ? AppColors.primaryLight : AppColors.surface,
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: active ? AppColors.primary : AppColors.border),
          ),
          child: Text(
            label,
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w700,
              color: active ? AppColors.primary : AppColors.textBody,
            ),
          ),
        ),
      ),
    );
  }
}

class _ProductReviewsPage extends StatefulWidget {
  final List<Map<String, dynamic>> catalog;
  final Map<String, Map<String, dynamic>> reviewSummary;
  final List<Map<String, dynamic>> reviewVideos;
  final bool loading;
  final Map<String, dynamic>? selectedProduct;
  final ValueChanged<Map<String, dynamic>?> onSelectProduct;
  final ValueChanged<String>? onOpenVideo;
  final Future<void> Function() onRefresh;

  const _ProductReviewsPage({
    required this.catalog,
    required this.reviewSummary,
    required this.reviewVideos,
    required this.loading,
    required this.selectedProduct,
    required this.onSelectProduct,
    this.onOpenVideo,
    required this.onRefresh,
  });

  @override
  State<_ProductReviewsPage> createState() => _ProductReviewsPageState();
}

class _ProductReviewsPageState extends State<_ProductReviewsPage> {
  String _search = '';

  Set<String> get _videoProductIds {
    final ids = <String>{};
    for (final v in widget.reviewVideos) {
      final pid = '${v['productId'] ?? ''}'.trim();
      if (pid.isNotEmpty) ids.add(pid);
    }
    return ids;
  }

  @override
  Widget build(BuildContext context) {
    final videoProductIds = _videoProductIds;
    if (widget.selectedProduct != null) {
      final selPid = '${widget.selectedProduct!['id'] ?? ''}'.trim();
      return _ProductReviewsDetailView(
        product: widget.selectedProduct!,
        summary: widget.reviewSummary[selPid],
        hasProductVideo: videoProductIds.contains(selPid),
        onOpenVideo: widget.onOpenVideo,
        onBack: () => widget.onSelectProduct(null),
      );
    }

    final filtered = widget.catalog.where((p) {
      if (_search.isEmpty) return true;
      final q = _search.toLowerCase();
      return '${p['name'] ?? ''}'.toLowerCase().contains(q) ||
          '${p['category'] ?? ''}'.toLowerCase().contains(q) ||
          '${p['id'] ?? ''}'.toLowerCase().contains(q);
    }).toList();

    filtered.sort((a, b) {
      final pidA = '${a['id'] ?? ''}';
      final pidB = '${b['id'] ?? ''}';
      final sumA = widget.reviewSummary[pidA];
      final sumB = widget.reviewSummary[pidB];
      final countA = int.tryParse('${sumA?['reviewsCount'] ?? a['reviewsCount'] ?? 0}') ?? 0;
      final countB = int.tryParse('${sumB?['reviewsCount'] ?? b['reviewsCount'] ?? 0}') ?? 0;
      if (countA != countB) return countB.compareTo(countA);
      final ratingA = num.tryParse('${sumA?['rating'] ?? sumA?['avgRating'] ?? a['rating'] ?? 0}') ?? 0;
      final ratingB = num.tryParse('${sumB?['rating'] ?? sumB?['avgRating'] ?? b['rating'] ?? 0}') ?? 0;
      return ratingB.compareTo(ratingA);
    });

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 14, 16, 8),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Product Reviews',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: AppColors.textDark),
                    ),
                    Text(
                      'Tap any product to read all verified reviews',
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontSize: 12, color: AppColors.textMuted),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(
                  color: AppColors.amberBg,
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(color: AppColors.amberBorder),
                ),
                child: Text(
                  '${widget.catalog.length} Products',
                  style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: AppColors.amber),
                ),
              ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 10),
          child: TextField(
            onChanged: (v) => setState(() => _search = v.trim()),
            decoration: InputDecoration(
              hintText: 'Search product reviews...',
              prefixIcon: const Icon(Icons.search, size: 20),
              filled: true,
              fillColor: AppColors.surface,
              contentPadding: const EdgeInsets.symmetric(vertical: 10),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(14),
                borderSide: const BorderSide(color: AppColors.border),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(14),
                borderSide: const BorderSide(color: AppColors.border),
              ),
            ),
          ),
        ),
        Expanded(
          child: RefreshIndicator(
            onRefresh: widget.onRefresh,
            child: widget.loading && widget.catalog.isEmpty
                ? const Center(child: CircularProgressIndicator())
                : filtered.isEmpty
                    ? ListView(
                        children: const [
                          SizedBox(height: 80),
                          Center(
                            child: Text(
                              'No matching products found.',
                              style: TextStyle(color: AppColors.textMuted, fontWeight: FontWeight.w600),
                            ),
                          ),
                        ],
                      )
                    : ListView.builder(
                        padding: const EdgeInsets.fromLTRB(16, 4, 16, 96),
                        itemCount: filtered.length,
                        itemBuilder: (context, idx) {
                          final p = filtered[idx];
                          final pid = '${p['id'] ?? ''}';
                          final name = '${p['name'] ?? 'Product'}';
                          final img = '${p['imageUrl'] ?? p['image'] ?? ''}';
                          final sum = widget.reviewSummary[pid];
                          final rating = num.tryParse('${sum?['rating'] ?? sum?['avgRating'] ?? p['rating'] ?? 4.8}') ?? 4.8;
                          final count = int.tryParse('${sum?['reviewsCount'] ?? p['reviewsCount'] ?? 0}') ?? 0;

                          return InkWell(
                            onTap: () => widget.onSelectProduct(p),
                            borderRadius: BorderRadius.circular(16),
                            child: Container(
                              margin: const EdgeInsets.only(bottom: 10),
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                color: AppColors.surface,
                                borderRadius: BorderRadius.circular(16),
                                border: Border.all(color: AppColors.border),
                              ),
                              child: Row(
                                children: [
                                  ClipRRect(
                                    borderRadius: BorderRadius.circular(12),
                                    child: img.startsWith('http')
                                        ? Image.network(
                                            img,
                                            width: 62,
                                            height: 62,
                                            fit: BoxFit.cover,
                                            errorBuilder: (_, _, _) => _PlaceholderBox(size: 62),
                                          )
                                        : _PlaceholderBox(size: 62),
                                  ),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          name,
                                          maxLines: 2,
                                          overflow: TextOverflow.ellipsis,
                                          style: const TextStyle(
                                            fontSize: 14,
                                            fontWeight: FontWeight.w800,
                                            color: AppColors.textDark,
                                          ),
                                        ),
                                        const SizedBox(height: 6),
                                        Row(
                                          children: [
                                            Container(
                                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                              decoration: BoxDecoration(
                                                color: AppColors.amberBg,
                                                borderRadius: BorderRadius.circular(10),
                                                border: Border.all(color: AppColors.amberBorder),
                                              ),
                                              child: Row(
                                                mainAxisSize: MainAxisSize.min,
                                                children: [
                                                  const Icon(Icons.star_rounded, size: 14, color: AppColors.amber),
                                                  const SizedBox(width: 3),
                                                  Text(
                                                    rating.toStringAsFixed(1),
                                                    style: const TextStyle(
                                                      fontSize: 12,
                                                      fontWeight: FontWeight.w800,
                                                      color: AppColors.amber,
                                                    ),
                                                  ),
                                                ],
                                              ),
                                            ),
                                            const SizedBox(width: 8),
                                            Expanded(
                                              child: Text(
                                                count > 0
                                                    ? '$count ${count == 1 ? 'review' : 'reviews'}'
                                                    : 'View reviews',
                                                overflow: TextOverflow.ellipsis,
                                                style: const TextStyle(
                                                  fontSize: 12,
                                                  color: AppColors.textMuted,
                                                  fontWeight: FontWeight.w600,
                                                ),
                                              ),
                                            ),
                                            if (videoProductIds.contains(pid.trim())) ...[
                                              const SizedBox(width: 6),
                                              InkWell(
                                                onTap: () => widget.onOpenVideo?.call('product:${pid.trim()}'),
                                                borderRadius: BorderRadius.circular(10),
                                                child: Container(
                                                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                                  decoration: BoxDecoration(
                                                    color: AppColors.primary.withValues(alpha: 0.1),
                                                    borderRadius: BorderRadius.circular(10),
                                                    border: Border.all(
                                                      color: AppColors.primary.withValues(alpha: 0.25),
                                                    ),
                                                  ),
                                                  child: const Row(
                                                    mainAxisSize: MainAxisSize.min,
                                                    children: [
                                                      Icon(
                                                        Icons.play_circle_fill_rounded,
                                                        size: 14,
                                                        color: AppColors.primary,
                                                      ),
                                                      SizedBox(width: 4),
                                                      Text(
                                                        'Review Vdo',
                                                        style: TextStyle(
                                                          fontSize: 11,
                                                          fontWeight: FontWeight.w800,
                                                          color: AppColors.primary,
                                                        ),
                                                      ),
                                                    ],
                                                  ),
                                                ),
                                              ),
                                            ],
                                          ],
                                        ),
                                      ],
                                    ),
                                  ),
                                  const Icon(Icons.chevron_right_rounded, color: AppColors.textLight),
                                ],
                              ),
                            ),
                          );
                        },
                      ),
          ),
        ),
      ],
    );
  }
}

class _ProductReviewsDetailView extends StatefulWidget {
  final Map<String, dynamic> product;
  final Map<String, dynamic>? summary;
  final bool hasProductVideo;
  final ValueChanged<String>? onOpenVideo;
  final VoidCallback onBack;

  const _ProductReviewsDetailView({
    required this.product,
    required this.summary,
    this.hasProductVideo = false,
    this.onOpenVideo,
    required this.onBack,
  });

  @override
  State<_ProductReviewsDetailView> createState() => _ProductReviewsDetailViewState();
}

class _ProductReviewsDetailViewState extends State<_ProductReviewsDetailView> {
  List<Map<String, dynamic>> _reviews = [];
  List<Map<String, dynamic>> _videos = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _loadReviews();
  }

  @override
  void didUpdateWidget(covariant _ProductReviewsDetailView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.product['id'] != widget.product['id']) {
      _loadReviews();
    }
  }

  Future<void> _loadReviews() async {
    setState(() => _loading = true);
    final pid = '${widget.product['id'] ?? ''}';
    final results = await Future.wait([
      DistributorApi.fetchProductReviews(pid).catchError((_) => <Map<String, dynamic>>[]),
      DistributorApi.fetchReviewVideos(productId: pid).catchError((_) => <Map<String, dynamic>>[]),
    ]);
    if (mounted) {
      setState(() {
        _reviews = results[0];
        _videos = results[1];
        _loading = false;
      });
    }
  }

  String _formatDate(dynamic raw) {
    if (raw == null) return 'Recent';
    final s = '$raw'.trim();
    if (s.isEmpty) return 'Recent';
    try {
      final dt = DateTime.parse(s).toLocal();
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return '${dt.day} ${months[dt.month - 1]} ${dt.year}';
    } catch (_) {
      return s.split('T').first;
    }
  }

  @override
  Widget build(BuildContext context) {
    final name = '${widget.product['name'] ?? 'Product'}';
    final img = '${widget.product['imageUrl'] ?? widget.product['image'] ?? ''}';
    final avgRating = _reviews.isNotEmpty
        ? _reviews.fold<num>(0, (s, r) => s + (num.tryParse('${r['rating'] ?? 5}') ?? 5)) / _reviews.length
        : (num.tryParse('${widget.summary?['rating'] ?? widget.summary?['avgRating'] ?? widget.product['rating'] ?? 4.8}') ?? 4.8);
    final count = _reviews.isNotEmpty
        ? _reviews.length
        : (int.tryParse('${widget.summary?['reviewsCount'] ?? widget.product['reviewsCount'] ?? 0}') ?? 0);

    return RefreshIndicator(
      onRefresh: _loadReviews,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 96),
        children: [
          Row(
            children: [
              IconButton(
                onPressed: widget.onBack,
                icon: const Icon(Icons.arrow_back_rounded, color: AppColors.primary),
                style: IconButton.styleFrom(
                  backgroundColor: AppColors.surface,
                  side: const BorderSide(color: AppColors.border),
                ),
              ),
              const SizedBox(width: 10),
              const Expanded(
                child: Text(
                  'All Product Reviews',
                  style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: AppColors.textDark),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: AppColors.surface,
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: AppColors.border),
            ),
            child: Row(
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(12),
                  child: img.startsWith('http')
                      ? Image.network(
                          img,
                          width: 68,
                          height: 68,
                          fit: BoxFit.cover,
                          errorBuilder: (_, _, _) => _PlaceholderBox(size: 68),
                        )
                      : _PlaceholderBox(size: 68),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        name,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: AppColors.textDark),
                      ),
                      const SizedBox(height: 6),
                      Row(
                        children: [
                          Text(
                            avgRating.toStringAsFixed(1),
                            style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: AppColors.primary),
                          ),
                          const SizedBox(width: 6),
                          const Icon(Icons.star_rounded, color: AppColors.amber, size: 20),
                          const SizedBox(width: 6),
                          Text(
                            '($count ${count == 1 ? 'review' : 'reviews'})',
                            style: const TextStyle(fontSize: 12.5, color: AppColors.textMuted, fontWeight: FontWeight.w600),
                          ),
                        ],
                      ),
                      if (_videos.isNotEmpty || widget.hasProductVideo) ...[
                        const SizedBox(height: 8),
                        Align(
                          alignment: Alignment.centerLeft,
                          child: InkWell(
                            onTap: () {
                              final pid = '${widget.product['id'] ?? ''}'.trim();
                              widget.onOpenVideo?.call('product:$pid');
                            },
                            borderRadius: BorderRadius.circular(10),
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                              decoration: BoxDecoration(
                                color: AppColors.primary,
                                borderRadius: BorderRadius.circular(10),
                              ),
                              child: const Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(Icons.play_circle_fill_rounded, color: Colors.white, size: 15),
                                  SizedBox(width: 5),
                                  Text(
                                    'Watch Review Vdo',
                                    style: TextStyle(color: Colors.white, fontSize: 11.5, fontWeight: FontWeight.w800),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          if (_videos.isNotEmpty) ...[
            const Text(
              'Customer & Partner Review Videos',
              style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800, color: AppColors.textDark),
            ),
            const SizedBox(height: 8),
            SizedBox(
              height: 112,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                itemCount: _videos.length,
                separatorBuilder: (_, _) => const SizedBox(width: 10),
                itemBuilder: (_, idx) {
                  final v = _videos[idx];
                  final vId = '${v['id'] ?? ''}';
                  final isCust = '${v['authorRole'] ?? ''}'.toUpperCase() == 'CUSTOMER';
                  return InkWell(
                    onTap: () => widget.onOpenVideo?.call(vId),
                    borderRadius: BorderRadius.circular(14),
                    child: Container(
                      width: 170,
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: const Color(0xFF0F172A),
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Row(
                            children: [
                              const Icon(Icons.play_circle_fill_rounded, color: AppColors.accentGold, size: 22),
                              const SizedBox(width: 6),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                decoration: BoxDecoration(
                                  color: isCust ? const Color(0xFF16A34A) : AppColors.primary,
                                  borderRadius: BorderRadius.circular(6),
                                ),
                                child: Text(
                                  isCust ? 'Customer' : 'Partner',
                                  style: const TextStyle(color: Colors.white, fontSize: 9.5, fontWeight: FontWeight.w800),
                                ),
                              ),
                            ],
                          ),
                          Text(
                            '${v['title'] ?? 'Review Video'}',
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w800),
                          ),
                          Text(
                            '${v['authorName'] ?? ''}',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(color: Colors.white70, fontSize: 10.5),
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ),
            const SizedBox(height: 14),
          ],
          if (_loading)
            const Padding(
              padding: EdgeInsets.all(28),
              child: Center(child: CircularProgressIndicator()),
            )
          else if (_reviews.isEmpty)
            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                color: AppColors.surface,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: AppColors.border),
              ),
              child: const Column(
                children: [
                  Icon(Icons.rate_review_outlined, size: 38, color: AppColors.textLight),
                  SizedBox(height: 8),
                  Text(
                    'No verified customer reviews yet for this product.',
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: AppColors.textMuted),
                  ),
                ],
              ),
            )
          else
            ..._reviews.map((r) {
              final reviewer = '${r['customerName'] ?? r['reviewerName'] ?? r['userName'] ?? 'Verified Customer'}';
              final postedAt = _formatDate(r['createdAt'] ?? r['updatedAt'] ?? r['date']);
              final stars = (num.tryParse('${r['rating'] ?? 5}') ?? 5).round().clamp(1, 5);
              final comment = '${r['comment'] ?? r['review'] ?? r['message'] ?? ''}'.trim();

              return Container(
                margin: const EdgeInsets.only(bottom: 10),
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: AppColors.border),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(
                          child: Text(
                            reviewer,
                            style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: AppColors.textDark),
                          ),
                        ),
                        Text(
                          postedAt,
                          style: const TextStyle(fontSize: 11.5, color: AppColors.textMuted, fontWeight: FontWeight.w600),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Row(
                      children: List.generate(
                        5,
                        (i) => Icon(
                          i < stars ? Icons.star_rounded : Icons.star_border_rounded,
                          size: 16,
                          color: AppColors.amber,
                        ),
                      ),
                    ),
                    if (comment.isNotEmpty) ...[
                      const SizedBox(height: 8),
                      Text(
                        comment,
                        style: const TextStyle(fontSize: 13, height: 1.45, color: AppColors.textBody),
                      ),
                    ],
                  ],
                ),
              );
            }),
        ],
      ),
    );
  }
}

class _QtyBox extends StatelessWidget {
  final IconData icon;
  final VoidCallback onTap;
  const _QtyBox({required this.icon, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(8),
      child: Container(
        width: 32,
        height: 32,
        decoration: BoxDecoration(
          color: AppColors.primaryLight,
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: AppColors.primaryBorder),
        ),
        child: Icon(icon, size: 18, color: AppColors.primary),
      ),
    );
  }
}

class _GlassNavItem extends StatelessWidget {
  final IconData icon;
  final IconData activeIcon;
  final String label;
  final bool active;
  final VoidCallback onTap;

  const _GlassNavItem({
    required this.icon,
    required this.activeIcon,
    required this.label,
    required this.active,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final color = active ? Colors.white : Colors.white.withValues(alpha: 0.80);
    return Expanded(
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(28),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 160),
          height: double.infinity,
          decoration: BoxDecoration(
            color: active
                ? Colors.white.withValues(alpha: 0.14)
                : Colors.transparent,
            borderRadius: BorderRadius.circular(28),
          ),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                active ? activeIcon : icon,
                color: color,
                size: 22,
              ),
              const SizedBox(height: 2),
              Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 10.5,
                  fontWeight: active ? FontWeight.w800 : FontWeight.w600,
                  color: color,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ProductGalleryCarousel extends StatefulWidget {
  final Map<String, dynamic> product;

  const _ProductGalleryCarousel({required this.product});

  @override
  State<_ProductGalleryCarousel> createState() => _ProductGalleryCarouselState();
}

class _ProductGalleryCarouselState extends State<_ProductGalleryCarousel> {
  final PageController _pageController = PageController();
  List<String> _images = [];
  int _activeIndex = 0;

  @override
  void initState() {
    super.initState();
    _loadImages();
  }

  @override
  void didUpdateWidget(covariant _ProductGalleryCarousel oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.product['id'] != widget.product['id']) {
      _activeIndex = 0;
      if (_pageController.hasClients) _pageController.jumpToPage(0);
      _loadImages();
    }
  }

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }

  Future<void> _loadImages() async {
    final primary = '${widget.product['imageUrl'] ?? widget.product['image'] ?? ''}'.trim();
    final initial = <String>[
      if (primary.startsWith('http')) primary,
    ];
    if (mounted) setState(() => _images = initial);

    final resolved = await ProductDetailsHelper.resolveInfo(widget.product);
    final gallery = (resolved['gallery'] as List<String>?) ?? [];
    final merged = <String>{
      ...initial,
      ...gallery,
    }.toList();
    if (mounted && merged.isNotEmpty) {
      setState(() => _images = merged);
    }
  }

  void _openFullImage(BuildContext context, String url) {
    showDialog<void>(
      context: context,
      builder: (_) => Dialog(
        backgroundColor: const Color(0xFF0F172A),
        insetPadding: const EdgeInsets.all(14),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Align(
              alignment: Alignment.topRight,
              child: IconButton(
                onPressed: () => Navigator.of(context).pop(),
                icon: const Icon(Icons.close, color: Colors.white),
              ),
            ),
            Container(
              height: 360,
              padding: const EdgeInsets.fromLTRB(14, 0, 14, 18),
              child: InteractiveViewer(
                child: Image.network(url, fit: BoxFit.contain),
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: AppColors.border),
      ),
      child: Column(
        children: [
          SizedBox(
            height: 230,
            child: Stack(
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(14),
                  child: _images.isEmpty
                      ? Center(child: _PlaceholderBox(size: 120))
                      : PageView.builder(
                          controller: _pageController,
                          itemCount: _images.length,
                          onPageChanged: (i) => setState(() => _activeIndex = i),
                          itemBuilder: (_, idx) => Container(
                            color: Colors.white,
                            child: Image.network(
                              _images[idx],
                              fit: BoxFit.contain,
                              errorBuilder: (_, _, _) => _PlaceholderBox(size: 120),
                            ),
                          ),
                        ),
                ),
                if (_images.isNotEmpty)
                  Positioned(
                    top: 8,
                    right: 8,
                    child: InkWell(
                      onTap: () => _openFullImage(context, _images[_activeIndex]),
                      borderRadius: BorderRadius.circular(16),
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                        decoration: BoxDecoration(
                          color: Colors.black.withValues(alpha: 0.65),
                          borderRadius: BorderRadius.circular(16),
                        ),
                        child: const Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(Icons.zoom_out_map_rounded, color: Colors.white, size: 14),
                            SizedBox(width: 4),
                            Text(
                              'View',
                              style: TextStyle(
                                color: Colors.white,
                                fontSize: 11.5,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                if (_images.length > 1)
                  Positioned(
                    bottom: 8,
                    right: 8,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                      decoration: BoxDecoration(
                        color: Colors.black.withValues(alpha: 0.60),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Text(
                        '${_activeIndex + 1} / ${_images.length}',
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
          if (_images.length > 1) ...[
            const SizedBox(height: 10),
            SizedBox(
              height: 54,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                itemCount: _images.length,
                separatorBuilder: (_, _) => const SizedBox(width: 8),
                itemBuilder: (_, idx) {
                  final selected = idx == _activeIndex;
                  return GestureDetector(
                    onTap: () {
                      setState(() => _activeIndex = idx);
                      _pageController.animateToPage(
                        idx,
                        duration: const Duration(milliseconds: 220),
                        curve: Curves.easeOut,
                      );
                    },
                    child: Container(
                      width: 54,
                      height: 54,
                      padding: const EdgeInsets.all(2),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(
                          color: selected ? AppColors.primary : AppColors.border,
                          width: selected ? 2 : 1,
                        ),
                      ),
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(7),
                        child: Image.network(
                          _images[idx],
                          fit: BoxFit.cover,
                          errorBuilder: (_, _, _) => _PlaceholderBox(size: 48),
                        ),
                      ),
                    ),
                  );
                },
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _CustomerProductInfoSection extends StatefulWidget {
  final Map<String, dynamic> product;

  const _CustomerProductInfoSection({required this.product});

  @override
  State<_CustomerProductInfoSection> createState() =>
      _CustomerProductInfoSectionState();
}

class _CustomerProductInfoSectionState extends State<_CustomerProductInfoSection> {
  List<Map<String, String>> _rows = [];
  List<String> _brochures = [];
  final Set<int> _expandedRows = {};
  bool _showAllBrochures = false;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void didUpdateWidget(covariant _CustomerProductInfoSection oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.product['id'] != widget.product['id']) {
      _expandedRows.clear();
      _showAllBrochures = false;
      _load();
    }
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    final pid = '${widget.product['id'] ?? ''}'.trim();
    Map<String, dynamic> merged = Map<String, dynamic>.from(widget.product);
    if (pid.isNotEmpty) {
      final live = await DistributorApi.fetchProductDetail(pid);
      if (live.isNotEmpty) {
        merged = {...merged, ...live};
      }
    }
    final resolved = await ProductDetailsHelper.resolveInfo(merged);
    if (mounted) {
      setState(() {
        _rows = (resolved['rows'] as List<Map<String, String>>?) ?? [];
        _brochures = (resolved['brochures'] as List<String>?) ?? [];
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: AppColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Product Information',
            style: TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.w800,
              color: AppColors.textDark,
            ),
          ),
          const SizedBox(height: 12),
          if (_loading)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 16),
              child: Center(child: CircularProgressIndicator()),
            )
          else
            Container(
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: AppColors.border),
              ),
              child: Column(
                children: List.generate(_rows.length, (idx) {
                  final row = _rows[idx];
                  final expanded = _expandedRows.contains(idx);
                  return InkWell(
                    onTap: () => setState(() {
                      expanded
                          ? _expandedRows.remove(idx)
                          : _expandedRows.add(idx);
                    }),
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                      decoration: BoxDecoration(
                        color: idx.isEven ? AppColors.background : AppColors.surface,
                        border: idx < _rows.length - 1
                            ? const Border(bottom: BorderSide(color: AppColors.borderLight))
                            : null,
                      ),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          SizedBox(
                            width: 112,
                            child: Text(
                              row['label'] ?? '',
                              style: const TextStyle(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w700,
                                color: AppColors.textDark,
                              ),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Text(
                              row['value'] ?? '',
                              maxLines: expanded ? null : 6,
                              overflow: expanded
                                  ? TextOverflow.visible
                                  : TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontSize: 13,
                                height: 1.4,
                                color: AppColors.textBody,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                }),
              ),
            ),
          if (!_loading && _brochures.isNotEmpty) ...[
            if (_showAllBrochures) ...[
              const SizedBox(height: 14),
              ClipRRect(
                borderRadius: BorderRadius.circular(12),
                child: Column(
                  children: _brochures
                      .map(
                        (url) => Padding(
                          padding: const EdgeInsets.only(bottom: 6),
                          child: url.startsWith('assets/')
                              ? Image.asset(
                                  url,
                                  width: double.infinity,
                                  fit: BoxFit.fitWidth,
                                  errorBuilder: (_, _, _) => const SizedBox.shrink(),
                                )
                              : Image.network(
                                  url,
                                  width: double.infinity,
                                  fit: BoxFit.fitWidth,
                                  loadingBuilder: (context, child, progress) {
                                    if (progress == null) return child;
                                    return Container(
                                      height: 160,
                                      color: AppColors.background,
                                      alignment: Alignment.center,
                                      child: const CircularProgressIndicator(strokeWidth: 2),
                                    );
                                  },
                                  errorBuilder: (_, _, _) => const SizedBox.shrink(),
                                ),
                        ),
                      )
                      .toList(),
                ),
              ),
            ],
            const SizedBox(height: 10),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton.icon(
                onPressed: () => setState(() => _showAllBrochures = !_showAllBrochures),
                icon: Icon(
                  _showAllBrochures
                      ? Icons.keyboard_arrow_up_rounded
                      : Icons.keyboard_arrow_down_rounded,
                  size: 18,
                ),
                label: Text(
                  _showAllBrochures ? 'Show Less' : 'View All',
                  style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w800),
                ),
                style: OutlinedButton.styleFrom(
                  foregroundColor: AppColors.primary,
                  side: const BorderSide(color: AppColors.primaryBorder),
                  padding: const EdgeInsets.symmetric(vertical: 11),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _PlaceholderBox extends StatelessWidget {
  final double size;
  const _PlaceholderBox({required this.size});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      color: AppColors.background,
      child: const Icon(Icons.inventory_2_outlined, color: AppColors.textLight, size: 30),
    );
  }
}
