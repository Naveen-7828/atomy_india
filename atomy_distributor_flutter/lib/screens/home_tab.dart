import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../theme/app_theme.dart';
import '../widgets/premium_kpi_card.dart';

class HomeTab extends StatefulWidget {
  final Map<String, dynamic> session;
  final Map<String, dynamic> stats;
  final List<Map<String, dynamic>> orders;
  final List<Map<String, dynamic>> inventory;
  final List<Map<String, dynamic>> notices;
  final bool loading;
  final VoidCallback onRefresh;
  final ValueChanged<int> onNavigateTab;
  final ValueChanged<String>? onOpenOrder;

  const HomeTab({
    super.key,
    required this.session,
    required this.stats,
    required this.orders,
    required this.inventory,
    required this.notices,
    required this.loading,
    required this.onRefresh,
    required this.onNavigateTab,
    this.onOpenOrder,
  });

  @override
  State<HomeTab> createState() => _HomeTabState();
}

class _HomeTabState extends State<HomeTab> {
  Set<String> _dismissedOrderIds = {};
  String _dismissedNoticeId = '';

  String get _dismissKey {
    final id = '${widget.session['distributorId'] ?? widget.session['id'] ?? 'hub'}';
    return 'atomy_home_dismissed_orders_$id';
  }

  @override
  void initState() {
    super.initState();
    _loadDismissed();
  }

  Future<void> _loadDismissed() async {
    final prefs = await SharedPreferences.getInstance();
    final saved = prefs.getStringList(_dismissKey) ?? const [];
    if (mounted) {
      setState(() => _dismissedOrderIds = saved.toSet());
    }
  }

  Future<void> _dismissOrder(String orderId) async {
    if (orderId.isEmpty) return;
    setState(() => _dismissedOrderIds = {..._dismissedOrderIds, orderId});
    final prefs = await SharedPreferences.getInstance();
    await prefs.setStringList(_dismissKey, _dismissedOrderIds.toList());
    if (mounted) {
      ScaffoldMessenger.of(context).hideCurrentSnackBar();
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Row(
            children: [
              const Icon(Icons.check_circle_rounded, color: Color(0xFF4ADE80), size: 18),
              const SizedBox(width: 8),
              Expanded(child: Text('Removed #$orderId from Home')),
            ],
          ),
          action: SnackBarAction(
            label: 'Undo',
            onPressed: () async {
              final next = {..._dismissedOrderIds}..remove(orderId);
              if (mounted) setState(() => _dismissedOrderIds = next);
              final p = await SharedPreferences.getInstance();
              await p.setStringList(_dismissKey, next.toList());
            },
          ),
          duration: const Duration(seconds: 3),
        ),
      );
    }
  }
  @override
  Widget build(BuildContext context) {
    final session = widget.session;
    final stats = widget.stats;
    final orders = widget.orders;
    final inventory = widget.inventory;
    final notices = widget.notices;
    final loading = widget.loading;
    final onRefresh = widget.onRefresh;
    final onNavigateTab = widget.onNavigateTab;
    final now = DateTime.now();
    final todayPrefix =
        '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';

    final activeOrders = orders.where((o) {
      final st = '${o['orderStatus'] ?? o['status'] ?? ''}'.toUpperCase();
      return !st.contains('CANCEL');
    }).toList();

    final computedTodaySale = activeOrders
        .where((o) => '${o['createdAt'] ?? ''}'.startsWith(todayPrefix))
        .fold<num>(0, (sum, o) => sum + (num.tryParse('${o['totalAmount'] ?? 0}') ?? 0));

    final todaySale = stats['todayRevenue'] != null
        ? (num.tryParse('${stats['todayRevenue']}') ?? 0)
        : computedTodaySale;
    final totalRevenue = num.tryParse('${stats['totalRevenue'] ?? 0}') ?? 0;

    final pendingOrders = orders.where((o) {
      final st = '${o['orderStatus'] ?? o['status'] ?? ''}'.toUpperCase();
      final pickupSt = '${o['pickupStatus'] ?? ''}'.toUpperCase();
      final isDeliv = st == 'DELIVERED' || st == 'COLLECTED' || pickupSt == 'COLLECTED';
      final oid = '${o['orderId'] ?? o['orderNumber'] ?? o['id'] ?? ''}';
      return !isDeliv && !st.contains('CANCEL') && !_dismissedOrderIds.contains(oid);
    }).toList();

    // Needs Action shows ONLY newly placed orders (PLACED / NEW)
    final placedActionOrders = pendingOrders.where((o) {
      final st = '${o['orderStatus'] ?? o['status'] ?? 'PLACED'}'.toUpperCase().trim();
      return st == 'PLACED' || st == 'NEW' || st.isEmpty;
    }).toList();
    final totalSkus = inventory.isNotEmpty
        ? inventory.length
        : (stats['totalInventorySkus'] ?? stats['inventoryCount'] ?? 0);
    final pin = session['primaryPincode'] ?? session['pincode'] ?? 'Hub';

    final productImageMap = <String, String>{};
    for (final item in inventory) {
      final pid = '${item['productId'] ?? item['id'] ?? ''}'.trim();
      final img = '${item['image'] ?? item['imageUrl'] ?? item['img'] ?? item['thumbnail'] ?? ''}'.trim();
      if (pid.isNotEmpty && img.isNotEmpty) {
        productImageMap[pid] = img;
      }
    }

    String resolveOrderImage(Map<String, dynamic> order) {
      final rawItems = order['items'];
      if (rawItems is List) {
        for (final entry in rawItems) {
          if (entry is! Map) continue;
          final direct =
              '${entry['productImage'] ?? entry['image'] ?? entry['imageUrl'] ?? entry['img'] ?? entry['thumbnail'] ?? ''}'
                  .trim();
          if (direct.isNotEmpty) return direct;
          final pid = '${entry['productId'] ?? entry['id'] ?? ''}'.trim();
          final mapped = productImageMap[pid];
          if (mapped != null && mapped.isNotEmpty) return mapped;
        }
      }
      final fallback = '${order['productImage'] ?? order['image'] ?? order['imageUrl'] ?? ''}'.trim();
      return fallback;
    }

    String resolveOrderItemsLabel(Map<String, dynamic> order) {
      final rawItems = order['items'];
      if (rawItems is List && rawItems.isNotEmpty) {
        final first = rawItems.first;
        if (first is Map) {
          final name = '${first['productName'] ?? first['name'] ?? ''}'.trim();
          if (name.isNotEmpty) {
            return rawItems.length > 1 ? '$name +${rawItems.length - 1} more' : name;
          }
        }
      }
      return '';
    }

    return RefreshIndicator(
      onRefresh: () async => onRefresh(),
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 110),
        children: [
          if (notices.isNotEmpty &&
              _dismissedNoticeId != '${notices.first['id'] ?? notices.first['title'] ?? ''}') ...[
            Container(
              padding: const EdgeInsets.fromLTRB(14, 12, 10, 12),
              decoration: BoxDecoration(
                color: AppColors.amberBg,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppColors.amberBorder),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Padding(
                    padding: EdgeInsets.only(top: 2),
                    child: Icon(Icons.campaign_rounded, color: AppColors.amber, size: 22),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '${notices.first['title'] ?? 'Central Notice'}',
                          style: const TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w700,
                            color: AppColors.textDark,
                          ),
                        ),
                        if (notices.first['message'] != null)
                          Text(
                            '${notices.first['message']}',
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontSize: 12,
                              color: AppColors.textBody,
                            ),
                          ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 4),
                  InkWell(
                    onTap: () => setState(() {
                      _dismissedNoticeId = '${notices.first['id'] ?? notices.first['title'] ?? ''}';
                    }),
                    borderRadius: BorderRadius.circular(16),
                    child: const Padding(
                      padding: EdgeInsets.all(4),
                      child: Icon(
                        Icons.close_rounded,
                        size: 18,
                        color: AppColors.textMuted,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),
          ],
          Row(
            children: [
              Expanded(
                child: _KpiCard(
                  label: todaySale > 0 ? "TODAY'S SALE" : "OVERALL SALE",
                  value: formatInr(todaySale > 0 ? todaySale : totalRevenue),
                  icon: Icons.currency_rupee_rounded,
                  accent: AppColors.primary,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _KpiCard(
                  label: 'PENDING ORDERS',
                  value: '${pendingOrders.length}',
                  icon: Icons.pending_actions_rounded,
                  accent: AppColors.accentOrange,
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: _KpiCard(
                  label: 'HUB STOCK SKUS',
                  value: '$totalSkus',
                  icon: Icons.inventory_2_outlined,
                  accent: AppColors.emeraldDark,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _KpiCard(
                  label: 'TERRITORY PIN',
                  value: '$pin',
                  icon: Icons.location_on_outlined,
                  accent: AppColors.primary,
                ),
              ),
            ],
          ),
          const SizedBox(height: 18),
          const Text(
            'Quick Actions',
            style: TextStyle(
              fontSize: 15,
              fontWeight: FontWeight.w800,
              color: AppColors.textDark,
            ),
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: _QuickActionChip(
                  icon: Icons.receipt_long_rounded,
                  label: 'Orders',
                  onTap: () => onNavigateTab(0),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _QuickActionChip(
                  icon: Icons.account_balance_wallet_rounded,
                  label: 'Finance',
                  onTap: () => onNavigateTab(1),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _QuickActionChip(
                  icon: Icons.account_tree_rounded,
                  label: 'Refer Tree',
                  onTap: () => onNavigateTab(3),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _QuickActionChip(
                  icon: Icons.grid_view_rounded,
                  label: 'Menu',
                  onTap: () => onNavigateTab(1),
                ),
              ),
            ],
          ),
          const SizedBox(height: 20),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                placedActionOrders.isNotEmpty
                    ? 'Needs Action (${placedActionOrders.length})'
                    : 'Needs Action',
                style: const TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w800,
                  color: AppColors.textDark,
                ),
              ),
              InkWell(
                onTap: () => onNavigateTab(0),
                borderRadius: BorderRadius.circular(20),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  decoration: BoxDecoration(
                    color: AppColors.primaryLight,
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(color: AppColors.primaryBorder),
                  ),
                  child: const Text(
                    'View All →',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: AppColors.primary,
                    ),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          if (loading && orders.isEmpty)
            const Padding(
              padding: EdgeInsets.all(24),
              child: Center(child: CircularProgressIndicator()),
            )
          else if (placedActionOrders.isEmpty)
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: AppColors.surface,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: AppColors.border),
              ),
              child: const Column(
                children: [
                  Icon(Icons.check_circle_outline, color: AppColors.emerald, size: 34),
                  SizedBox(height: 8),
                  Text(
                    'All caught up! No newly placed orders right now.',
                    style: TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w600,
                      color: AppColors.textMuted,
                    ),
                  ),
                ],
              ),
            )
          else
            SizedBox(
              height: 360,
              child: ListView.separated(
                padding: EdgeInsets.zero,
                itemCount: placedActionOrders.length,
                separatorBuilder: (_, _) => const Divider(
                  height: 1,
                  thickness: 1,
                  color: Color(0xFFE2E8F0),
                ),
                itemBuilder: (context, index) {
                  final order = placedActionOrders[index];
                  final orderNumber = '${order['orderId'] ?? order['orderNumber'] ?? order['id'] ?? 'Order'}';
                  final customerName = order['customerName'] ?? order['customerEmail'] ?? 'Customer';
                  final amount = num.tryParse('${order['totalAmount'] ?? 0}') ?? 0;
                  final status = '${order['orderStatus'] ?? order['status'] ?? 'PLACED'}'.toUpperCase();
                  final isPickup = '${order['fulfillmentType'] ?? ''}'.toUpperCase() == 'STORE_PICKUP';
                  final thumbUrl = resolveOrderImage(order);
                  final itemsLabel = resolveOrderItemsLabel(order);
                  return InkWell(
                    onTap: () {
                      if (widget.onOpenOrder != null) {
                        widget.onOpenOrder!(orderNumber);
                      } else {
                        onNavigateTab(0);
                      }
                    },
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 2),
                      child: Row(
                        children: [
                          ClipRRect(
                            borderRadius: BorderRadius.circular(10),
                            child: Container(
                              width: 44,
                              height: 44,
                              decoration: BoxDecoration(
                                color: AppColors.primaryLight,
                                borderRadius: BorderRadius.circular(10),
                                border: Border.all(color: AppColors.border),
                              ),
                              child: thumbUrl.isNotEmpty
                                  ? Image.network(
                                      thumbUrl,
                                      width: 44,
                                      height: 44,
                                      fit: BoxFit.cover,
                                      errorBuilder: (context, error, stackTrace) => const Icon(
                                        Icons.local_shipping_outlined,
                                        color: AppColors.primary,
                                        size: 20,
                                      ),
                                    )
                                  : const Icon(
                                      Icons.local_shipping_outlined,
                                      color: AppColors.primary,
                                      size: 20,
                                    ),
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  '#$orderNumber',
                                  style: const TextStyle(
                                    fontSize: 13.5,
                                    fontWeight: FontWeight.w800,
                                    color: AppColors.textDark,
                                  ),
                                ),
                                if (itemsLabel.isNotEmpty)
                                  Text(
                                    itemsLabel,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w600,
                                      color: AppColors.textBody,
                                    ),
                                  ),
                                Text(
                                  '$customerName • $status',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 11.5,
                                    color: AppColors.textMuted,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                                  decoration: BoxDecoration(
                                    color: isPickup
                                        ? const Color(0xFFDCFCE7)
                                        : AppColors.primaryLight,
                                    borderRadius: BorderRadius.circular(6),
                                    border: Border.all(
                                      color: isPickup
                                          ? const Color(0xFF86EFAC)
                                          : AppColors.primaryBorder,
                                    ),
                                  ),
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      Icon(
                                        isPickup
                                            ? Icons.storefront_rounded
                                            : Icons.local_shipping_rounded,
                                        size: 11,
                                        color: isPickup
                                            ? const Color(0xFF15803D)
                                            : AppColors.primary,
                                      ),
                                      const SizedBox(width: 4),
                                      Text(
                                        isPickup ? 'Direct Hub Pickup' : 'Home Delivery',
                                        style: TextStyle(
                                          fontSize: 9.5,
                                          fontWeight: FontWeight.w800,
                                          color: isPickup
                                              ? const Color(0xFF15803D)
                                              : AppColors.primary,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 8),
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [
                              Text(
                                formatInr(amount),
                                style: const TextStyle(
                                  fontSize: 13.5,
                                  fontWeight: FontWeight.w800,
                                  color: AppColors.primary,
                                ),
                              ),
                              const SizedBox(height: 4),
                              InkWell(
                                onTap: () => _dismissOrder(orderNumber),
                                borderRadius: BorderRadius.circular(20),
                                child: Container(
                                  width: 28,
                                  height: 28,
                                  decoration: const BoxDecoration(
                                    color: Color(0xFFFEE2E2),
                                    shape: BoxShape.circle,
                                  ),
                                  child: const Icon(
                                    Icons.delete_rounded,
                                    size: 16,
                                    color: Color(0xFFDC2626),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ),
        ],
      ),
    );
  }
}

class _KpiCard extends StatelessWidget {
  final String label;
  final String value;
  final IconData icon;
  final Color accent;

  const _KpiCard({
    required this.label,
    required this.value,
    required this.icon,
    required this.accent,
  });

  @override
  Widget build(BuildContext context) {
    return PremiumKpiCard(
      label: label,
      value: value,
      icon: icon,
      accent: accent,
      valueColor: accent,
    );
  }
}

class _QuickActionChip extends StatelessWidget {
  final IconData icon;
  final String label;
  final VoidCallback onTap;

  const _QuickActionChip({
    required this.icon,
    required this.label,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 12),
        decoration: BoxDecoration(
          color: AppColors.surface,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: AppColors.border),
        ),
        child: Column(
          children: [
            Icon(icon, color: AppColors.primary, size: 22),
            const SizedBox(height: 5),
            Text(
              label,
              style: const TextStyle(
                fontSize: 11.5,
                fontWeight: FontWeight.w700,
                color: AppColors.textDark,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
