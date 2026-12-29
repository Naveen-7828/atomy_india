import 'package:material_ui/material_ui.dart';
import '../services/distributor_api.dart';
import '../theme/app_theme.dart';
import '../widgets/premium_kpi_card.dart';
import 'finance_tab.dart';

class MenuHubScreen extends StatefulWidget {
  final String distributorId;
  final Map<String, dynamic> profile;
  final Map<String, dynamic> stats;
  final List<Map<String, dynamic>> orders;
  final List<Map<String, dynamic>> inventory;
  final List<Map<String, dynamic>> customers;
  final List<Map<String, dynamic>> memberships;
  final List<Map<String, dynamic>> tickets;
  final List<Map<String, dynamic>> notices;
  final String? initialSubPage;
  final Future<void> Function() onRefresh;
  final ValueChanged<int> onSwitchPartnerTab;
  final VoidCallback onLogout;

  const MenuHubScreen({
    super.key,
    required this.distributorId,
    required this.profile,
    required this.stats,
    required this.orders,
    required this.inventory,
    required this.customers,
    required this.memberships,
    required this.tickets,
    required this.notices,
    this.initialSubPage,
    required this.onRefresh,
    required this.onSwitchPartnerTab,
    required this.onLogout,
  });

  @override
  State<MenuHubScreen> createState() => _MenuHubScreenState();
}

class _MenuHubScreenState extends State<MenuHubScreen> {
  String? _activePage; // null = Menu List
  String _search = '';
  String _invStockFilter = 'ALL'; // ALL, IN_STOCK, LOW, OUT
  String _invCategory = 'ALL';
  String _memberPlanFilter = 'ALL';
  Map<String, dynamic>? _selectedMember;
  Map<String, dynamic>? _selectedCustomer;
  bool _showCustomerOrderHistory = false;
  List<Map<String, dynamic>> _memberships = [];
  bool _loadingMemberships = false;

  @override
  void initState() {
    super.initState();
    _memberships = widget.memberships;
    _activePage = widget.initialSubPage;
  }

  @override
  void didUpdateWidget(covariant MenuHubScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.memberships.isNotEmpty) {
      _memberships = widget.memberships;
    }
    if (widget.initialSubPage != null &&
        widget.initialSubPage != oldWidget.initialSubPage) {
      _activePage = widget.initialSubPage;
      _search = '';
      _selectedMember = null;
      _selectedCustomer = null;
      if (_activePage == 'memberships') {
        _openMemberships();
      }
    }
  }

  Future<void> _openMemberships() async {
    setState(() {
      _activePage = 'memberships';
      _search = '';
      _memberPlanFilter = 'ALL';
      _selectedMember = null;
      _loadingMemberships = _memberships.isEmpty;
    });
    final list = await DistributorApi.fetchMemberships();
    if (mounted) {
      setState(() {
        if (list.isNotEmpty) _memberships = list;
        _loadingMemberships = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_activePage != null) {
      return Column(
        children: [
          Container(
            padding: const EdgeInsets.fromLTRB(12, 10, 12, 8),
            decoration: const BoxDecoration(
              color: AppColors.surface,
              border: Border(bottom: BorderSide(color: AppColors.border)),
            ),
            child: Row(
              children: [
                IconButton(
                  onPressed: () => setState(() {
                    if (_selectedMember != null) {
                      _selectedMember = null;
                    } else if (_selectedCustomer != null) {
                      _selectedCustomer = null;
                    } else {
                      widget.onSwitchPartnerTab(2);
                      _search = '';
                    }
                  }),
                  icon: const Icon(Icons.arrow_back_rounded, color: AppColors.primary),
                  style: IconButton.styleFrom(
                    backgroundColor: AppColors.primaryLight,
                  ),
                ),
                const SizedBox(width: 10),
                Text(
                  _pageTitle(_activePage!),
                  style: const TextStyle(
                    fontSize: 16.5,
                    fontWeight: FontWeight.w800,
                    color: AppColors.textDark,
                  ),
                ),
              ],
            ),
          ),
          Expanded(child: _buildSubPage(_activePage!)),
        ],
      );
    }

    final hubName = '${widget.profile['businessName'] ?? widget.profile['contactPerson'] ?? 'Atomy Regional Hub'}';
    final pin = '${widget.profile['primaryPincode'] ?? widget.profile['pincode'] ?? 'Territory'}';
    final lowStockCount = widget.inventory.where((item) {
      final qty = num.tryParse('${item['stockQuantity'] ?? 0}') ?? 0;
      final threshold = num.tryParse('${item['lowStockThreshold'] ?? 10}') ?? 10;
      return qty <= threshold;
    }).length;
    final openTickets = widget.tickets.where((t) {
      final s = '${t['status'] ?? ''}'.toUpperCase();
      return s != 'RESOLVED' && s != 'CLOSED';
    }).length;

    final items = <_MenuItemDef>[
      _MenuItemDef(
        id: 'home',
        label: 'Overview',
        icon: Icons.grid_view_rounded,
        onTap: () => widget.onSwitchPartnerTab(2),
      ),
      _MenuItemDef(
        id: 'orders',
        label: 'Customer Orders',
        icon: Icons.shopping_cart_outlined,
        badge: widget.orders.isNotEmpty ? '${widget.orders.length}' : null,
        onTap: () => widget.onSwitchPartnerTab(0),
      ),
      _MenuItemDef(
        id: 'inventory',
        label: 'Inventory',
        icon: Icons.inventory_2_outlined,
        badge: lowStockCount > 0 ? '$lowStockCount Low' : '${widget.inventory.length} SKUs',
        badgeBg: lowStockCount > 0 ? AppColors.amberBg : AppColors.primaryLight,
        badgeColor: lowStockCount > 0 ? AppColors.amber : AppColors.primary,
        onTap: () => setState(() {
          _activePage = 'inventory';
          _search = '';
        }),
      ),
      _MenuItemDef(
        id: 'customers',
        label: 'Customer Details',
        icon: Icons.people_outline_rounded,
        badge: widget.customers.isNotEmpty ? '${widget.customers.length}' : null,
        onTap: () => setState(() {
          _activePage = 'customers';
          _search = '';
        }),
      ),
      _MenuItemDef(
        id: 'memberships',
        label: 'Membership Accounts',
        icon: Icons.card_membership_rounded,
        badge: _memberships.isNotEmpty ? '${_memberships.length}' : null,
        onTap: _openMemberships,
      ),
      _MenuItemDef(
        id: 'finance',
        label: 'Finance & Settlements',
        icon: Icons.account_balance_wallet_outlined,
        onTap: () => setState(() => _activePage = 'finance'),
      ),
      _MenuItemDef(
        id: 'refer',
        label: 'Refer & Network',
        icon: Icons.account_tree_outlined,
        onTap: () => widget.onSwitchPartnerTab(3),
      ),
      _MenuItemDef(
        id: 'notices',
        label: 'Notice & Announcements',
        icon: Icons.campaign_outlined,
        badge: widget.notices.isNotEmpty ? '${widget.notices.length}' : null,
        onTap: () => setState(() => _activePage = 'notices'),
      ),
      _MenuItemDef(
        id: 'support',
        label: 'Customer Support',
        icon: Icons.headset_mic_outlined,
        badge: openTickets > 0 ? '$openTickets' : null,
        badgeBg: AppColors.primaryLight,
        badgeColor: AppColors.primary,
        onTap: () => setState(() => _activePage = 'support'),
      ),
      _MenuItemDef(
        id: 'settings',
        label: 'Hub Settings',
        icon: Icons.settings_outlined,
        onTap: () => setState(() => _activePage = 'settings'),
      ),
    ];

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 110),
      children: [
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: AppColors.primary,
            borderRadius: BorderRadius.circular(18),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'FORGE INDIA CONNECT',
                style: TextStyle(
                  color: Colors.white70,
                  fontSize: 10.5,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 1.0,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                '$hubName • PIN $pin',
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 16.5,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: AppColors.emerald,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Text(
                  'Active Duty (Primary)',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        ...items.map((item) => Container(
              margin: const EdgeInsets.only(bottom: 8),
              decoration: BoxDecoration(
                color: AppColors.surface,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppColors.border),
              ),
              child: ListTile(
                onTap: item.onTap,
                leading: Container(
                  width: 38,
                  height: 38,
                  decoration: BoxDecoration(
                    color: AppColors.primaryLight,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Icon(item.icon, color: AppColors.primary, size: 20),
                ),
                title: Text(
                  item.label,
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textDark,
                  ),
                ),
                trailing: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (item.badge != null)
                      Container(
                        margin: const EdgeInsets.only(right: 6),
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                        decoration: BoxDecoration(
                          color: item.badgeBg ?? AppColors.primaryLight,
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Text(
                          item.badge!,
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w800,
                            color: item.badgeColor ?? AppColors.primary,
                          ),
                        ),
                      ),
                    const Icon(Icons.chevron_right_rounded, color: AppColors.textLight),
                  ],
                ),
              ),
            )),
      ],
    );
  }

  String _pageTitle(String id) {
    switch (id) {
      case 'inventory':
        return 'Hub Inventory';
      case 'customers':
        return 'Customer Details';
      case 'memberships':
        return 'Membership Accounts';
      case 'finance':
        return 'Finance & Settlements';
      case 'notices':
        return 'Notice & Announcements';
      case 'support':
        return 'Customer Support';
      case 'settings':
        return 'Hub Settings';
      default:
        return 'Menu';
    }
  }

  Widget _buildSubPage(String id) {
    switch (id) {
      case 'finance':
        return FinanceTab(
          stats: widget.stats,
          orders: widget.orders,
          onRefresh: widget.onRefresh,
        );
      case 'inventory':
        return _buildInventoryView();
      case 'customers':
        return _buildCustomersView();
      case 'memberships':
        return _buildMembershipsView();
      case 'notices':
        return _buildNoticesView();
      case 'support':
        return _buildTicketsView();
      case 'settings':
        return _buildSettingsView();
      default:
        return const SizedBox.shrink();
    }
  }

  Widget _buildInventoryView() {
    final pin = '${widget.profile['primaryPincode'] ?? widget.profile['pincode'] ?? 'Hub'}';
    final inv = widget.inventory;
    final totalSkus = inv.length;
    final outOfStockCount = inv.where((it) => (num.tryParse('${it['stockQuantity'] ?? 0}') ?? 0) == 0).length;
    final lowStockCount = inv.where((it) {
      final qty = num.tryParse('${it['stockQuantity'] ?? 0}') ?? 0;
      final thr = num.tryParse('${it['lowStockThreshold'] ?? 10}') ?? 10;
      return qty > 0 && qty <= thr;
    }).length;
    final inStockCount = inv.where((it) => (num.tryParse('${it['stockQuantity'] ?? 0}') ?? 0) > 0).length;

    String resolveCategoryLabel(Map<String, dynamic> it) {
      final raw = '${it['category'] ?? it['categoryName'] ?? it['categoryId'] ?? ''}'.trim();
      final low = raw.toLowerCase();
      if (low.contains('hemo')) return 'HemoHIM';
      if (low.contains('health')) return 'Health Care';
      if (low.contains('beauty') || low.contains('skin')) return 'Beauty';
      if (low.contains('personal') || low.contains('hair') || low.contains('oral')) return 'Personal Care';
      if (low.contains('living') || low.contains('home')) return 'Living / Home';
      if (low.contains('food')) return 'Food';
      return raw.isEmpty ? 'Atomy' : raw;
    }

    final categories = <String>{'All Categories'};
    for (final it in inv) {
      categories.add(resolveCategoryLabel(it));
    }

    final filtered = inv.where((it) {
      final qty = num.tryParse('${it['stockQuantity'] ?? 0}') ?? 0;
      final thr = num.tryParse('${it['lowStockThreshold'] ?? 10}') ?? 10;
      if (_invStockFilter == 'IN_STOCK' && qty <= thr) return false;
      if (_invStockFilter == 'LOW' && !(qty > 0 && qty <= thr)) return false;
      if (_invStockFilter == 'OUT' && qty != 0) return false;

      if (_invCategory != 'ALL' && resolveCategoryLabel(it) != _invCategory) {
        return false;
      }

      if (_search.isNotEmpty) {
        final q = _search.toLowerCase();
        final hay =
            '${it['productName'] ?? it['name'] ?? ''} ${it['productId'] ?? it['id'] ?? ''} ${resolveCategoryLabel(it)}'
                .toLowerCase();
        if (!hay.contains(q)) return false;
      }
      return true;
    }).toList();

    return RefreshIndicator(
      onRefresh: () async => widget.onRefresh(),
      child: ListView(
        padding: const EdgeInsets.fromLTRB(14, 12, 14, 110),
        children: [
          // Centered Sync Stock button
          Center(
            child: InkWell(
              onTap: () => widget.onRefresh(),
              borderRadius: BorderRadius.circular(10),
              child: const Padding(
                padding: EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.refresh_rounded, size: 17, color: AppColors.textDark),
                    SizedBox(width: 6),
                    Text(
                      'Sync Stock',
                      style: TextStyle(
                        fontSize: 13.5,
                        fontWeight: FontWeight.w800,
                        color: AppColors.textDark,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(height: 8),

          // Full-width Navy Add Products button
          SizedBox(
            width: double.infinity,
            child: ElevatedButton.icon(
              onPressed: () {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text('Open the Purchase tab at the top to add catalog stock.'),
                  ),
                );
              },
              icon: const Icon(Icons.add_rounded, size: 20),
              label: const Text(
                'Add Products from Catalog',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800),
              ),
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 13),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                elevation: 0,
              ),
            ),
          ),
          const SizedBox(height: 14),

          // 2x2 Premium KPI Grid
          Row(
            children: [
              Expanded(
                child: PremiumKpiCard(
                  label: 'STOCKED IN HUB',
                  value: '$totalSkus products',
                  subtitle: 'Active in PIN $pin',
                  icon: Icons.inventory_2_outlined,
                  accent: AppColors.primary,
                  valueColor: AppColors.textDark,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: PremiumKpiCard(
                  label: 'IN STOCK AVAILABLE',
                  value: '$inStockCount items',
                  subtitle: 'Ready for dispatch',
                  icon: Icons.check_circle_outline_rounded,
                  accent: AppColors.emeraldDark,
                  valueColor: AppColors.emeraldDark,
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: PremiumKpiCard(
                  label: 'LOW STOCK ALERTS',
                  value: '$lowStockCount',
                  subtitle: '≤ 10 units • Reorder',
                  icon: Icons.warning_amber_rounded,
                  accent: AppColors.amber,
                  valueColor: lowStockCount > 0 ? const Color(0xFFB45309) : AppColors.textDark,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: PremiumKpiCard(
                  label: 'OUT OF STOCK',
                  value: '$outOfStockCount',
                  subtitle: 'Depleted SKUs',
                  icon: Icons.cancel_outlined,
                  accent: AppColors.rose,
                  valueColor: outOfStockCount > 0 ? AppColors.rose : AppColors.textDark,
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),

          // Search bar
          TextField(
            onChanged: (v) => setState(() => _search = v.trim()),
            decoration: InputDecoration(
              hintText: 'Search by Product Name, Code, or Category...',
              hintStyle: const TextStyle(fontSize: 13, color: AppColors.textLight),
              prefixIcon: const Icon(Icons.search_rounded, size: 19, color: AppColors.textMuted),
              filled: true,
              fillColor: AppColors.surface,
              contentPadding: const EdgeInsets.symmetric(vertical: 11),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(12),
                borderSide: const BorderSide(color: AppColors.border),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(12),
                borderSide: const BorderSide(color: AppColors.border),
              ),
            ),
          ),
          const SizedBox(height: 10),

          // Stock Status Dropdown
          DropdownButtonFormField<String>(
            initialValue: _invStockFilter,
            decoration: InputDecoration(
              filled: true,
              fillColor: AppColors.surface,
              contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(12),
                borderSide: const BorderSide(color: AppColors.border),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(12),
                borderSide: const BorderSide(color: AppColors.border),
              ),
            ),
            style: const TextStyle(
              fontSize: 13.5,
              fontWeight: FontWeight.w700,
              color: AppColors.textDark,
            ),
            items: const [
              DropdownMenuItem(value: 'ALL', child: Text('All Stock Statuses')),
              DropdownMenuItem(value: 'IN_STOCK', child: Text('In Stock')),
              DropdownMenuItem(value: 'LOW', child: Text('Low Stock (≤ 10)')),
              DropdownMenuItem(value: 'OUT', child: Text('Out of Stock')),
            ],
            onChanged: (v) {
              if (v != null) setState(() => _invStockFilter = v);
            },
          ),
          const SizedBox(height: 10),

          // Category Pills
          SizedBox(
            height: 36,
            child: ListView(
              scrollDirection: Axis.horizontal,
              physics: const ClampingScrollPhysics(),
              children: categories.map((cat) {
                final val = cat == 'All Categories' ? 'ALL' : cat;
                final active = _invCategory == val;
                return Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: InkWell(
                    onTap: () => setState(() => _invCategory = val),
                    borderRadius: BorderRadius.circular(20),
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 14),
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: active ? AppColors.primary : AppColors.surface,
                        borderRadius: BorderRadius.circular(20),
                        border: Border.all(
                          color: active ? AppColors.primary : AppColors.border,
                        ),
                      ),
                      child: Text(
                        cat,
                        style: TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w700,
                          color: active ? Colors.white : AppColors.textBody,
                        ),
                      ),
                    ),
                  ),
                );
              }).toList(),
            ),
          ),
          const SizedBox(height: 12),

          // Horizontal + Vertical scrollable Inventory Table
          if (filtered.isEmpty)
            Container(
              padding: const EdgeInsets.all(28),
              decoration: BoxDecoration(
                color: AppColors.surface,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: AppColors.border),
              ),
              child: const Column(
                children: [
                  Icon(Icons.inventory_2_outlined, size: 40, color: AppColors.textLight),
                  SizedBox(height: 8),
                  Text('No Inventory Items', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                  SizedBox(height: 4),
                  Text(
                    'Try adjusting your search or category filter.',
                    style: TextStyle(fontSize: 12.5, color: AppColors.textMuted),
                  ),
                ],
              ),
            )
          else
            Container(
              height: 440,
              clipBehavior: Clip.antiAlias,
              decoration: BoxDecoration(
                color: AppColors.surface,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppColors.border),
              ),
              child: SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                physics: const ClampingScrollPhysics(),
                child: SizedBox(
                  width: 890,
                  child: Column(
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
                        decoration: const BoxDecoration(
                          color: Color(0xFFF8FAFC),
                          border: Border(bottom: BorderSide(color: AppColors.border)),
                        ),
                        child: const Row(
                          children: [
                            SizedBox(
                              width: 72,
                              child: Text('THUMBNAIL', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: AppColors.textMuted)),
                            ),
                            SizedBox(
                              width: 96,
                              child: Text('PRODUCT NO.', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: AppColors.textMuted)),
                            ),
                            SizedBox(
                              width: 210,
                              child: Text('PRODUCT DETAILS', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: AppColors.textMuted)),
                            ),
                            SizedBox(
                              width: 110,
                              child: Text('CATEGORY', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: AppColors.textMuted)),
                            ),
                            SizedBox(
                              width: 105,
                              child: Text('PRICE', textAlign: TextAlign.right, style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: AppColors.textMuted)),
                            ),
                            SizedBox(
                              width: 90,
                              child: Text('PV', textAlign: TextAlign.right, style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: AppColors.textMuted)),
                            ),
                            SizedBox(
                              width: 80,
                              child: Text('STOCK', textAlign: TextAlign.center, style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: AppColors.textMuted)),
                            ),
                            SizedBox(
                              width: 100,
                              child: Text('STATUS', textAlign: TextAlign.center, style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: AppColors.textMuted)),
                            ),
                          ],
                        ),
                      ),
                      Expanded(
                        child: ListView.builder(
                          itemCount: filtered.length,
                          itemBuilder: (_, idx) {
                            final item = filtered[idx];
                            final code = '${item['productId'] ?? item['id'] ?? '-'}';
                            final name = '${item['productName'] ?? item['name'] ?? 'Atomy Product'}';
                            final img = '${item['image'] ?? item['imageUrl'] ?? item['thumbnail'] ?? ''}'.trim();
                            final cat = resolveCategoryLabel(item);
                            final price = num.tryParse('${item['price'] ?? item['dpPrice'] ?? 0}') ?? 0;
                            final pv = num.tryParse('${item['pv'] ?? 0}') ?? 0;
                            final qty = num.tryParse('${item['stockQuantity'] ?? 0}') ?? 0;
                            final thr = num.tryParse('${item['lowStockThreshold'] ?? 10}') ?? 10;
                            final isOut = qty == 0;
                            final isLow = !isOut && qty <= thr;

                            final stBg = isOut
                                ? AppColors.roseBg
                                : isLow
                                    ? AppColors.amberBg
                                    : AppColors.emeraldBg;
                            final stColor = isOut
                                ? AppColors.rose
                                : isLow
                                    ? AppColors.amber
                                    : AppColors.emeraldDark;
                            final stText = isOut
                                ? 'OUT OF STOCK'
                                : isLow
                                    ? 'LOW STOCK'
                                    : 'IN STOCK';

                            return Container(
                              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                              decoration: const BoxDecoration(
                                border: Border(bottom: BorderSide(color: Color(0xFFF1F5F9))),
                              ),
                              child: Row(
                                children: [
                                  SizedBox(
                                    width: 72,
                                    child: Align(
                                      alignment: Alignment.centerLeft,
                                      child: ClipRRect(
                                        borderRadius: BorderRadius.circular(10),
                                        child: Container(
                                          width: 48,
                                          height: 48,
                                          decoration: BoxDecoration(
                                            color: AppColors.primaryLight,
                                            borderRadius: BorderRadius.circular(10),
                                            border: Border.all(color: AppColors.border),
                                          ),
                                          child: img.startsWith('http')
                                              ? Image.network(
                                                  img,
                                                  fit: BoxFit.cover,
                                                  errorBuilder: (_, _, _) => const Icon(
                                                    Icons.inventory_2_outlined,
                                                    color: AppColors.primary,
                                                    size: 20,
                                                  ),
                                                )
                                              : const Icon(
                                                  Icons.inventory_2_outlined,
                                                  color: AppColors.primary,
                                                  size: 20,
                                                ),
                                        ),
                                      ),
                                    ),
                                  ),
                                  SizedBox(
                                    width: 96,
                                    child: Align(
                                      alignment: Alignment.centerLeft,
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                        decoration: BoxDecoration(
                                          color: const Color(0xFFEEF2FF),
                                          borderRadius: BorderRadius.circular(10),
                                          border: Border.all(color: const Color(0xFFC7D2FE)),
                                        ),
                                        child: Text(
                                          code,
                                          style: const TextStyle(
                                            fontSize: 11,
                                            fontWeight: FontWeight.w800,
                                            color: AppColors.primary,
                                          ),
                                        ),
                                      ),
                                    ),
                                  ),
                                  SizedBox(
                                    width: 210,
                                    child: Padding(
                                      padding: const EdgeInsets.only(right: 10),
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            name,
                                            maxLines: 2,
                                            overflow: TextOverflow.ellipsis,
                                            style: const TextStyle(
                                              fontSize: 13,
                                              fontWeight: FontWeight.w800,
                                              color: AppColors.textDark,
                                            ),
                                          ),
                                          const SizedBox(height: 2),
                                          const Text(
                                            'Official Atomy Product',
                                            style: TextStyle(fontSize: 11, color: AppColors.textMuted),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                  SizedBox(
                                    width: 110,
                                    child: Align(
                                      alignment: Alignment.centerLeft,
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                        decoration: BoxDecoration(
                                          color: AppColors.primaryLight,
                                          borderRadius: BorderRadius.circular(8),
                                        ),
                                        child: Text(
                                          cat,
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: const TextStyle(
                                            fontSize: 11,
                                            fontWeight: FontWeight.w800,
                                            color: AppColors.primary,
                                          ),
                                        ),
                                      ),
                                    ),
                                  ),
                                  SizedBox(
                                    width: 105,
                                    child: Text(
                                      formatInr(price),
                                      textAlign: TextAlign.right,
                                      style: const TextStyle(
                                        fontSize: 12.5,
                                        fontWeight: FontWeight.w800,
                                        color: AppColors.textDark,
                                      ),
                                    ),
                                  ),
                                  SizedBox(
                                    width: 90,
                                    child: Text(
                                      '$pv PV',
                                      textAlign: TextAlign.right,
                                      style: const TextStyle(
                                        fontSize: 12,
                                        fontWeight: FontWeight.w700,
                                        color: AppColors.primary,
                                      ),
                                    ),
                                  ),
                                  SizedBox(
                                    width: 80,
                                    child: Text(
                                      '$qty',
                                      textAlign: TextAlign.center,
                                      style: TextStyle(
                                        fontSize: 13.5,
                                        fontWeight: FontWeight.w900,
                                        color: stColor,
                                      ),
                                    ),
                                  ),
                                  SizedBox(
                                    width: 100,
                                    child: Center(
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                        decoration: BoxDecoration(
                                          color: stBg,
                                          borderRadius: BorderRadius.circular(8),
                                        ),
                                        child: Text(
                                          stText,
                                          style: TextStyle(
                                            fontSize: 9.5,
                                            fontWeight: FontWeight.w800,
                                            color: stColor,
                                          ),
                                        ),
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            );
                          },
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildCustomersView() {
    final hubPin =
        '${widget.profile['primaryPincode'] ?? widget.profile['parentHubPincode'] ?? widget.profile['pincode'] ?? 'Territory'}';

    // Build membership lookup by lowercase email
    final memberMap = <String, Map<String, dynamic>>{};
    for (final m in _memberships) {
      final em = '${m['email'] ?? m['customerEmail'] ?? ''}'.trim().toLowerCase();
      if (em.isNotEmpty) memberMap[em] = m;
    }

    // Build product image lookup from inventory
    final productImageMap = <String, String>{};
    for (final item in widget.inventory) {
      final pid = '${item['productId'] ?? item['id'] ?? ''}'.trim();
      final img = '${item['image'] ?? item['imageUrl'] ?? item['img'] ?? item['thumbnail'] ?? ''}'.trim();
      if (pid.isNotEmpty && img.isNotEmpty) productImageMap[pid] = img;
    }

    if (_selectedCustomer != null) {
      final c = _selectedCustomer!;
      final rawEmail = '${c['customerEmail'] ?? c['email'] ?? ''}'.trim();
      final emailKey = rawEmail.toLowerCase();
      final mem = memberMap[emailKey];

      final custOrders = widget.orders.where((o) {
        final oe = '${o['customerEmail'] ?? ''}'.trim().toLowerCase();
        return emailKey.isNotEmpty && oe == emailKey;
      }).toList();
      final latestOrder = custOrders.isNotEmpty ? custOrders.first : <String, dynamic>{};

      final totalOrders = int.tryParse(
            '${c['totalOrders'] ?? c['orderCount'] ?? c['ordersCount'] ?? custOrders.length}',
          ) ??
          custOrders.length;
      final totalSpent = num.tryParse('${c['totalSpent'] ?? c['totalSpend'] ?? 0}') ?? 0;

      final rawName = '${c['fullName'] ?? c['customerName'] ?? c['name'] ?? latestOrder['customerName'] ?? ''}'.trim();
      final orderCustName = '${latestOrder['customerName'] ?? ''}'.trim();
      final displayName = (rawName.isNotEmpty && !rawName.contains('@'))
          ? rawName
          : (orderCustName.isNotEmpty && !orderCustName.contains('@'))
              ? orderCustName
              : (rawName.isNotEmpty ? rawName : (rawEmail.isNotEmpty ? rawEmail : 'Customer'));

      final displayPhone = '${c['phone'] ?? c['customerPhone'] ?? c['mobile'] ?? latestOrder['customerPhone'] ?? ''}'.trim();
      final displayPin = '${c['pincode'] ?? latestOrder['pincode'] ?? hubPin}'.trim();

      String extractAddr(dynamic src) {
        if (src == null) return '';
        if (src is String) return src.trim();
        if (src is Map) {
          return '${src['street'] ?? src['addressLine1'] ?? src['address'] ?? src['line1'] ?? ''}'.trim();
        }
        return '';
      }

      var rawAddr = extractAddr(c['address']);
      if (rawAddr.isEmpty) rawAddr = extractAddr(c['shippingAddress']);
      if (rawAddr.isEmpty) rawAddr = extractAddr(c['fullAddress']);
      if (rawAddr.isEmpty) rawAddr = extractAddr(latestOrder['shippingAddress']);
      if (rawAddr.isEmpty) rawAddr = extractAddr(latestOrder['address']);

      final shipMap = latestOrder['shippingAddress'] is Map ? latestOrder['shippingAddress'] as Map : const {};
      final displayCity = '${c['city'] ?? latestOrder['city'] ?? shipMap['city'] ?? ''}'.trim();
      final displayState = '${c['state'] ?? latestOrder['state'] ?? shipMap['state'] ?? ''}'.trim();
      final locationParts = <String>[
        if (rawAddr.isNotEmpty) rawAddr,
        if (displayCity.isNotEmpty) displayCity,
        if (displayState.isNotEmpty) displayState,
        if (displayPin.isNotEmpty) 'PIN $displayPin',
      ];
      final fullLocation = locationParts.join(', ');

      return ListView(
        padding: const EdgeInsets.fromLTRB(14, 14, 14, 105),
        children: [
          Container(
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
                  children: [
                    CircleAvatar(
                      radius: 25,
                      backgroundColor: AppColors.primaryLight,
                      child: Text(
                        displayName.isNotEmpty ? displayName[0].toUpperCase() : 'C',
                        style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: AppColors.primary),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            displayName,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontSize: 16.5, fontWeight: FontWeight.w800, color: AppColors.textDark),
                          ),
                          if (rawEmail.isNotEmpty)
                            Text(
                              rawEmail,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(fontSize: 12, color: AppColors.textMuted),
                            ),
                          if (displayPhone.isNotEmpty)
                            Text(
                              displayPhone,
                              style: const TextStyle(fontSize: 12, color: AppColors.textMuted),
                            ),
                        ],
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                      decoration: BoxDecoration(
                        color: mem != null ? AppColors.emeraldBg : AppColors.borderLight,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Text(
                        mem != null ? '${mem['plan'] ?? 'MEMBER'}' : 'Guest',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w800,
                          color: mem != null ? AppColors.emeraldDark : AppColors.textDark,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                const Divider(height: 1, color: AppColors.border),
                const SizedBox(height: 12),
                const Text(
                  'Customer Profile & Location',
                  style: TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: AppColors.textDark),
                ),
                const SizedBox(height: 10),
                _CustomerInfoRow(
                  icon: Icons.person_outline_rounded,
                  label: 'Full Name',
                  value: displayName,
                ),
                if (rawEmail.isNotEmpty)
                  _CustomerInfoRow(
                    icon: Icons.mail_outline_rounded,
                    label: 'Email Address',
                    value: rawEmail,
                  ),
                if (displayPhone.isNotEmpty)
                  _CustomerInfoRow(
                    icon: Icons.call_outlined,
                    label: 'Phone Number',
                    value: displayPhone,
                  ),
                _CustomerInfoRow(
                  icon: Icons.location_on_outlined,
                  label: 'Delivery Address & Location',
                  value: fullLocation.isNotEmpty
                      ? fullLocation
                      : 'PIN $displayPin (No street address recorded yet)',
                ),
                if (mem != null)
                  _CustomerInfoRow(
                    icon: Icons.verified_user_outlined,
                    iconColor: AppColors.emeraldDark,
                    label: 'Membership Details',
                    value: [
                      '${mem['plan'] ?? 'Member'}',
                      if ('${mem['memberId'] ?? mem['ficdId'] ?? ''}'.trim().isNotEmpty)
                        'ID: ${mem['memberId'] ?? mem['ficdId']}',
                      if ('${mem['expiryDate'] ?? mem['validUntil'] ?? ''}'.trim().isNotEmpty)
                        'Valid till ${'${mem['expiryDate'] ?? mem['validUntil']}'.split('T').first}',
                    ].join(' • '),
                  ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      flex: 85,
                      child: _CustomerStatBox(label: 'Orders', value: '$totalOrders'),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      flex: 150,
                      child: _CustomerStatBox(label: 'Total Spent', value: formatInr(totalSpent)),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      flex: 95,
                      child: _CustomerStatBox(label: 'Territory PIN', value: displayPin),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          InkWell(
            onTap: () => setState(() => _showCustomerOrderHistory = !_showCustomerOrderHistory),
            borderRadius: BorderRadius.circular(14),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
              decoration: BoxDecoration(
                color: AppColors.surface,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppColors.border),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Row(
                    children: [
                      const Icon(Icons.receipt_long_outlined, size: 18, color: AppColors.primary),
                      const SizedBox(width: 8),
                      Text(
                        _showCustomerOrderHistory
                            ? 'Hide Order History (${custOrders.length})'
                            : 'View Order History (${custOrders.length})',
                        style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: AppColors.primary),
                      ),
                    ],
                  ),
                  Icon(
                    _showCustomerOrderHistory ? Icons.keyboard_arrow_up_rounded : Icons.keyboard_arrow_down_rounded,
                    color: AppColors.primary,
                  ),
                ],
              ),
            ),
          ),
          if (_showCustomerOrderHistory) ...[
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: AppColors.surface,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppColors.border),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Customer Order History (${custOrders.length})',
                    style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: AppColors.textDark),
                  ),
                  const SizedBox(height: 10),
                  if (custOrders.isEmpty)
                    const Text(
                      'No order records available for this customer.',
                      style: TextStyle(fontSize: 12.5, color: AppColors.textMuted),
                    )
                  else
                    ...custOrders.map((o) {
                      final oid = '${o['orderId'] ?? o['orderNumber'] ?? o['id'] ?? ''}';
                      final st = '${o['orderStatus'] ?? o['status'] ?? 'PLACED'}'.toUpperCase();
                      final amt = num.tryParse('${o['totalAmount'] ?? 0}') ?? 0;
                      final items = o['items'] is List ? (o['items'] as List).whereType<Map>().toList() : <Map>[];
                      final firstItem = items.isNotEmpty ? items.first : const {};
                      final extraCount = items.length > 1 ? items.length - 1 : 0;
                      final prodName =
                          '${firstItem['productName'] ?? firstItem['name'] ?? (firstItem['productId'] != null ? 'Product ${firstItem['productId']}' : 'Atomy Order')}';
                      final pid = '${firstItem['productId'] ?? ''}'.trim();
                      final prodImg =
                          '${firstItem['image'] ?? firstItem['imageUrl'] ?? firstItem['img'] ?? firstItem['thumbnail'] ?? productImageMap[pid] ?? ''}'
                              .trim();

                      return Container(
                        margin: const EdgeInsets.only(bottom: 8),
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: AppColors.background,
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: AppColors.border),
                        ),
                        child: Row(
                          children: [
                            ClipRRect(
                              borderRadius: BorderRadius.circular(8),
                              child: prodImg.startsWith('http')
                                  ? Image.network(
                                      prodImg,
                                      width: 42,
                                      height: 42,
                                      fit: BoxFit.cover,
                                      errorBuilder: (_, _, _) => Container(
                                        width: 42,
                                        height: 42,
                                        color: AppColors.primaryLight,
                                        child: const Icon(Icons.inventory_2_outlined, size: 18, color: AppColors.primary),
                                      ),
                                    )
                                  : Container(
                                      width: 42,
                                      height: 42,
                                      color: AppColors.primaryLight,
                                      child: const Icon(Icons.inventory_2_outlined, size: 18, color: AppColors.primary),
                                    ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    extraCount > 0 ? '$prodName (+$extraCount more)' : prodName,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: AppColors.textDark),
                                  ),
                                  Text(
                                    '#$oid • $st',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(fontSize: 11, color: AppColors.textMuted),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(width: 8),
                            Text(
                              formatInr(amt),
                              style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: AppColors.primary),
                            ),
                          ],
                        ),
                      );
                    }),
                ],
              ),
            ),
          ],
        ],
      );
    }

    final list = widget.customers.where((c) {
      if (_search.isEmpty) return true;
      final q = _search.toLowerCase();
      return '${c['name'] ?? c['fullName'] ?? c['customerName'] ?? ''}'.toLowerCase().contains(q) ||
          '${c['email'] ?? c['customerEmail'] ?? ''}'.toLowerCase().contains(q) ||
          '${c['phone'] ?? c['customerPhone'] ?? ''}'.toLowerCase().contains(q) ||
          '${c['pincode'] ?? ''}'.toLowerCase().contains(q);
    }).toList();

    final activeBuyersCount = widget.customers
        .where((c) => (int.tryParse('${c['totalOrders'] ?? c['orderCount'] ?? c['ordersCount'] ?? 0}') ?? 0) > 0)
        .length;
    final memberCount = widget.customers.where((c) {
      final em = '${c['email'] ?? c['customerEmail'] ?? ''}'.trim().toLowerCase();
      return c['isMember'] == true || (em.isNotEmpty && memberMap.containsKey(em));
    }).length;
    final guestCount = (widget.customers.length - memberCount) < 0 ? 0 : (widget.customers.length - memberCount);

    return RefreshIndicator(
      onRefresh: () async => widget.onRefresh(),
      child: ListView(
        padding: const EdgeInsets.fromLTRB(14, 14, 14, 105),
        children: [
          // 2x2 Website KPI Cards
          GridView.count(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            crossAxisCount: 2,
            mainAxisSpacing: 10,
            crossAxisSpacing: 10,
            childAspectRatio: 1.55,
            children: [
              PremiumKpiCard(
                label: 'TOTAL CUSTOMERS',
                value: '${widget.customers.length}',
                subtitle: 'PIN $hubPin',
                icon: Icons.people_outline_rounded,
                accent: AppColors.primary,
                valueColor: AppColors.textDark,
              ),
              PremiumKpiCard(
                label: 'ACTIVE BUYERS',
                value: '$activeBuyersCount',
                subtitle: 'Placed 1+ orders',
                icon: Icons.shopping_bag_outlined,
                accent: AppColors.emeraldDark,
                valueColor: AppColors.emeraldDark,
              ),
              PremiumKpiCard(
                label: 'ATOMY MEMBERS',
                value: '$memberCount',
                subtitle: 'Verified plans',
                icon: Icons.workspace_premium_outlined,
                accent: AppColors.amber,
                valueColor: const Color(0xFFB45309),
              ),
              PremiumKpiCard(
                label: 'GUEST BUYERS',
                value: '$guestCount',
                subtitle: 'Non-member',
                icon: Icons.person_outline_rounded,
                accent: AppColors.textMuted,
                valueColor: AppColors.textDark,
              ),
            ],
          ),
          const SizedBox(height: 12),

          // Search Bar
          TextField(
            onChanged: (v) => setState(() => _search = v.trim()),
            decoration: InputDecoration(
              hintText: 'Search by name, phone, email, or PIN...',
              hintStyle: const TextStyle(fontSize: 13, color: AppColors.textLight),
              prefixIcon: const Icon(Icons.search, size: 20),
              filled: true,
              fillColor: AppColors.surface,
              isDense: true,
              contentPadding: const EdgeInsets.symmetric(vertical: 11),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(12),
                borderSide: const BorderSide(color: AppColors.border),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(12),
                borderSide: const BorderSide(color: AppColors.border),
              ),
            ),
          ),
          const SizedBox(height: 12),

          if (list.isEmpty)
            Container(
              padding: const EdgeInsets.all(28),
              decoration: BoxDecoration(
                color: AppColors.surface,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppColors.border),
              ),
              child: Column(
                children: [
                  const Icon(Icons.people_outline, size: 40, color: AppColors.textLight),
                  const SizedBox(height: 8),
                  const Text('No Territory Customers', style: TextStyle(fontWeight: FontWeight.w800)),
                  const SizedBox(height: 4),
                  Text(
                    'Customers who register or order in PIN $hubPin will appear here.',
                    textAlign: TextAlign.center,
                    style: const TextStyle(fontSize: 12, color: AppColors.textMuted),
                  ),
                ],
              ),
            )
          else
            Container(
              decoration: BoxDecoration(
                color: AppColors.surface,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppColors.border),
              ),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(14),
                child: SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: ConstrainedBox(
                    constraints: BoxConstraints(minWidth: MediaQuery.of(context).size.width - 28),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Container(
                          color: const Color(0xFFF8FAFC),
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
                          child: const Row(
                            children: [
                              SizedBox(width: 155, child: Text('CUSTOMER', style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: AppColors.textMuted))),
                              SizedBox(width: 165, child: Text('CONTACT', style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: AppColors.textMuted))),
                              SizedBox(width: 90, child: Text('TIER', style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: AppColors.textMuted))),
                              SizedBox(width: 65, child: Text('ORDERS', textAlign: TextAlign.center, style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: AppColors.textMuted))),
                              SizedBox(width: 100, child: Text('TOTAL SPENT', textAlign: TextAlign.right, style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: AppColors.textMuted))),
                              SizedBox(width: 72, child: Text('ACTION', textAlign: TextAlign.right, style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: AppColors.textMuted))),
                            ],
                          ),
                        ),
                        const Divider(height: 1, color: AppColors.border),
                        ...list.map((c) {
                          final name = '${c['fullName'] ?? c['customerName'] ?? c['name'] ?? c['email'] ?? 'Customer'}';
                          final email = '${c['customerEmail'] ?? c['email'] ?? ''}';
                          final phone = '${c['customerPhone'] ?? c['phone'] ?? ''}';
                          final cPin = '${c['pincode'] ?? hubPin}';
                          final mem = memberMap[email.trim().toLowerCase()];
                          final isMember = c['isMember'] == true || mem != null;
                          final spent = num.tryParse('${c['totalSpent'] ?? c['totalSpend'] ?? 0}') ?? 0;
                          final ordersCount = c['totalOrders'] ?? c['orderCount'] ?? c['ordersCount'] ?? 0;

                          return InkWell(
                            onTap: () => setState(() {
                              _selectedCustomer = c;
                              _showCustomerOrderHistory = false;
                            }),
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
                              decoration: const BoxDecoration(
                                border: Border(bottom: BorderSide(color: AppColors.border)),
                              ),
                              child: Row(
                                children: [
                                  SizedBox(
                                    width: 155,
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(name, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: AppColors.textDark)),
                                        Text('PIN $cPin', style: const TextStyle(fontSize: 11, color: AppColors.textMuted)),
                                      ],
                                    ),
                                  ),
                                  SizedBox(
                                    width: 165,
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(email.isEmpty ? '—' : email, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 11.5, color: AppColors.textMuted)),
                                        Text(phone.isEmpty ? '—' : phone, style: const TextStyle(fontSize: 11.5, color: AppColors.textMuted)),
                                      ],
                                    ),
                                  ),
                                  SizedBox(
                                    width: 90,
                                    child: Align(
                                      alignment: Alignment.centerLeft,
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                        decoration: BoxDecoration(
                                          color: isMember ? AppColors.emeraldBg : AppColors.borderLight,
                                          borderRadius: BorderRadius.circular(10),
                                        ),
                                        child: Text(
                                          mem != null ? '${mem['plan'] ?? 'MEMBER'}' : (isMember ? 'Member' : 'Guest'),
                                          style: TextStyle(
                                            fontSize: 10.5,
                                            fontWeight: FontWeight.w800,
                                            color: isMember ? AppColors.emeraldDark : AppColors.textDark,
                                          ),
                                        ),
                                      ),
                                    ),
                                  ),
                                  SizedBox(
                                    width: 65,
                                    child: Text('$ordersCount', textAlign: TextAlign.center, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: AppColors.textDark)),
                                  ),
                                  SizedBox(
                                    width: 100,
                                    child: Text(formatInr(spent), textAlign: TextAlign.right, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: AppColors.textDark)),
                                  ),
                                  SizedBox(
                                    width: 72,
                                    child: Align(
                                      alignment: Alignment.centerRight,
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                                        decoration: BoxDecoration(
                                          color: AppColors.primaryLight,
                                          borderRadius: BorderRadius.circular(8),
                                        ),
                                        child: const Text('View', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: AppColors.primary)),
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          );
                        }),
                      ],
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildMembershipsView() {
    if (_loadingMemberships && _memberships.isEmpty) {
      return const Center(child: CircularProgressIndicator());
    }

    final pin = '${widget.profile['primaryPincode'] ?? widget.profile['parentHubPincode'] ?? widget.profile['pincode'] ?? ''}'.trim();
    final myPins = <String>{
      if (pin.isNotEmpty) pin,
      if (widget.profile['parentHubPincode'] != null && '${widget.profile['parentHubPincode']}'.trim().isNotEmpty)
        '${widget.profile['parentHubPincode']}'.trim(),
      if (widget.profile['pincode'] != null && '${widget.profile['pincode']}'.trim().isNotEmpty)
        '${widget.profile['pincode']}'.trim(),
      if (widget.profile['assignedPincodes'] is List)
        ...(widget.profile['assignedPincodes'] as List)
            .map((e) => '$e'.trim())
            .where((e) => e.isNotEmpty),
    };

    final territoryEmails = <String>{
      ...widget.orders
          .map((o) => '${o['customerEmail'] ?? ''}'.trim().toLowerCase())
          .where((e) => e.isNotEmpty),
      ...widget.customers
          .map((c) => '${c['email'] ?? ''}'.trim().toLowerCase())
          .where((e) => e.isNotEmpty),
    };

    final dedup = <String, Map<String, dynamic>>{};
    for (final m in _memberships) {
      final mPin = '${m['pincode'] ?? m['pin'] ?? ''}'.trim();
      final email = '${m['email'] ?? m['customerEmail'] ?? ''}'.trim().toLowerCase();
      final matchesTerritory = (myPins.isNotEmpty && myPins.contains(mPin)) ||
          (email.isNotEmpty && territoryEmails.contains(email)) ||
          (myPins.isEmpty && territoryEmails.isEmpty);
      if (!matchesTerritory) continue;
      final key = email.isNotEmpty ? email : '${m['id'] ?? ''}'.trim().toLowerCase();
      if (key.isEmpty) continue;
      dedup.putIfAbsent(key, () => m);
    }
    final territoryMembers = dedup.values.toList();

    if (_selectedMember != null) {
      final m = _selectedMember!;
      final name = '${m['customerName'] ?? m['fullName'] ?? m['name'] ?? 'Member'}';
      final email = '${m['email'] ?? m['customerEmail'] ?? '—'}';
      final phone = '${m['phone'] ?? m['customerPhone'] ?? ''}';
      final plan = '${m['plan'] ?? 'ANNUAL'}'.toUpperCase();
      final status = '${m['status'] ?? 'ACTIVE'}'.toUpperCase();
      final isActive = status == 'ACTIVE';
      final start = '${m['startDate'] ?? ''}'.split('T').first;
      final expiry = '${m['expiryDate'] ?? ''}'.split('T').first;
      final mPin = '${m['pincode'] ?? m['pin'] ?? pin}';
      final history = m['purchaseHistory'] is List
          ? (m['purchaseHistory'] as List).whereType<Map<String, dynamic>>().toList()
          : <Map<String, dynamic>>[];

      return ListView(
        padding: const EdgeInsets.fromLTRB(14, 14, 14, 110),
        children: [
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: AppColors.surface,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: AppColors.border),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            name,
                            style: const TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w800,
                              color: AppColors.textDark,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(email, style: const TextStyle(fontSize: 12, color: AppColors.textMuted)),
                          if (phone.isNotEmpty)
                            Text(phone, style: const TextStyle(fontSize: 12, color: AppColors.textMuted)),
                        ],
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                      decoration: BoxDecoration(
                        color: isActive ? AppColors.emeraldBg : AppColors.roseBg,
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        status,
                        style: TextStyle(
                          fontSize: 10.5,
                          fontWeight: FontWeight.w800,
                          color: isActive ? AppColors.emeraldDark : AppColors.rose,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                const Divider(height: 1),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(child: _memberDetailCell('PLAN', plan)),
                    const SizedBox(width: 10),
                    Expanded(child: _memberDetailCell('START DATE', start.isEmpty ? '—' : start)),
                  ],
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(child: _memberDetailCell('EXPIRY DATE', expiry.isEmpty ? '—' : expiry)),
                    const SizedBox(width: 10),
                    Expanded(child: _memberDetailCell('TERRITORY PIN', mPin.isEmpty ? '—' : mPin)),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: AppColors.surface,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: AppColors.border),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Subscription & Renewal History (${history.length})',
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w800,
                    color: AppColors.textDark,
                  ),
                ),
                const SizedBox(height: 10),
                if (history.isEmpty)
                  Text(
                    'Enrolled in $plan plan.',
                    style: const TextStyle(fontSize: 12.5, color: AppColors.textMuted),
                  )
                else
                  ...history.map((h) => Container(
                        padding: const EdgeInsets.symmetric(vertical: 9),
                        decoration: const BoxDecoration(
                          border: Border(bottom: BorderSide(color: Color(0xFFF1F5F9))),
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  '${h['plan'] ?? plan} Plan',
                                  style: const TextStyle(
                                    fontSize: 13,
                                    fontWeight: FontWeight.w800,
                                    color: AppColors.textDark,
                                  ),
                                ),
                                Text(
                                  '${h['date'] ?? h['purchasedAt'] ?? '—'}',
                                  style: const TextStyle(fontSize: 11.5, color: AppColors.textMuted),
                                ),
                              ],
                            ),
                            Text(
                              formatInr(num.tryParse('${h['amount'] ?? 0}') ?? 0),
                              style: const TextStyle(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w800,
                                color: AppColors.textDark,
                              ),
                            ),
                          ],
                        ),
                      )),
              ],
            ),
          ),
        ],
      );
    }

    final activeCount = territoryMembers
        .where((m) => '${m['status'] ?? ''}'.toUpperCase() == 'ACTIVE')
        .length;
    final annualCount = territoryMembers
        .where((m) => '${m['plan'] ?? ''}'.toUpperCase() == 'ANNUAL')
        .length;
    final monthlyCount = territoryMembers
        .where((m) => '${m['plan'] ?? ''}'.toUpperCase() == 'MONTHLY')
        .length;

    final filtered = territoryMembers.where((m) {
      final plan = '${m['plan'] ?? ''}'.toUpperCase();
      final status = '${m['status'] ?? ''}'.toUpperCase();
      if (_memberPlanFilter == 'ACTIVE' && status != 'ACTIVE') return false;
      if (_memberPlanFilter == 'ANNUAL' && plan != 'ANNUAL') return false;
      if (_memberPlanFilter == 'MONTHLY' && plan != 'MONTHLY') return false;
      if (_memberPlanFilter == 'EXPIRED' && status != 'EXPIRED') return false;
      if (_search.isNotEmpty) {
        final q = _search.toLowerCase();
        final hay =
            '${m['customerName'] ?? m['name'] ?? ''} ${m['email'] ?? m['customerEmail'] ?? ''} ${m['phone'] ?? m['customerPhone'] ?? ''} ${m['pincode'] ?? ''}'
                .toLowerCase();
        if (!hay.contains(q)) return false;
      }
      return true;
    }).toList();

    return RefreshIndicator(
      onRefresh: _openMemberships,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(14, 14, 14, 110),
        children: [
          // 2x2 KPI Grid matching localhost:8081 screenshot
          Row(
            children: [
              Expanded(
                child: _memberKpiCard(
                  'Total Members',
                  '${territoryMembers.length}',
                  'PIN ${pin.isEmpty ? 'Hub' : pin}',
                  bg: const Color(0xFFEEF2FF),
                  border: const Color(0xFFC7D2FE),
                  titleColor: AppColors.primary,
                  valueColor: AppColors.textDark,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _memberKpiCard(
                  'Active Plans',
                  '$activeCount',
                  'Valid benefits',
                  bg: const Color(0xFFF0FDF4),
                  border: const Color(0xFFBBF7D0),
                  titleColor: const Color(0xFF15803D),
                  valueColor: const Color(0xFF15803D),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: _memberKpiCard(
                  'Annual Plans',
                  '$annualCount',
                  'Yearly tier',
                  bg: const Color(0xFFFEFCE8),
                  border: const Color(0xFFFDE047),
                  titleColor: const Color(0xFFA16207),
                  valueColor: const Color(0xFFB45309),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _memberKpiCard(
                  'Monthly Plans',
                  '$monthlyCount',
                  'Monthly tier',
                  bg: const Color(0xFFF8FAFC),
                  border: AppColors.border,
                  titleColor: AppColors.textBody,
                  valueColor: AppColors.textDark,
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),

          // Search bar
          TextField(
            onChanged: (v) => setState(() => _search = v.trim()),
            decoration: InputDecoration(
              hintText: 'Search member name, email, phone, PIN...',
              hintStyle: const TextStyle(fontSize: 13.5, color: AppColors.textLight),
              prefixIcon: const Icon(Icons.search_rounded, size: 19, color: AppColors.textMuted),
              filled: true,
              fillColor: AppColors.surface,
              contentPadding: const EdgeInsets.symmetric(vertical: 11),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(12),
                borderSide: const BorderSide(color: AppColors.border),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(12),
                borderSide: const BorderSide(color: AppColors.border),
              ),
            ),
          ),
          const SizedBox(height: 10),

          // Filter pills
          SizedBox(
            height: 36,
            child: ListView(
              scrollDirection: Axis.horizontal,
              physics: const ClampingScrollPhysics(),
              children: [
                for (final chip in [
                  ['ALL', 'All (${territoryMembers.length})'],
                  ['ACTIVE', 'Active'],
                  ['ANNUAL', 'Annual'],
                  ['MONTHLY', 'Monthly'],
                  ['EXPIRED', 'Expired'],
                ])
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: InkWell(
                      onTap: () => setState(() => _memberPlanFilter = chip[0]),
                      borderRadius: BorderRadius.circular(20),
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 14),
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: _memberPlanFilter == chip[0]
                              ? AppColors.primary
                              : const Color(0xFFF1F5F9),
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: Text(
                          chip[1],
                          style: TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w700,
                            color: _memberPlanFilter == chip[0]
                                ? Colors.white
                                : AppColors.textBody,
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 12),

          if (filtered.isEmpty)
            Container(
              padding: const EdgeInsets.all(32),
              decoration: BoxDecoration(
                color: AppColors.surface,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: AppColors.border),
              ),
              child: const Column(
                children: [
                  Icon(Icons.card_membership_outlined, size: 40, color: AppColors.textLight),
                  SizedBox(height: 8),
                  Text(
                    'No Membership Accounts',
                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
                  ),
                  SizedBox(height: 4),
                  Text(
                    'Territory members enrolled in Atomy plans will appear here.',
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 12.5, color: AppColors.textMuted),
                  ),
                ],
              ),
            )
          else
            Container(
              clipBehavior: Clip.antiAlias,
              decoration: BoxDecoration(
                color: AppColors.surface,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppColors.border),
              ),
              child: SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                physics: const ClampingScrollPhysics(),
                child: SizedBox(
                  width: 745,
                  child: Column(
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
                        decoration: const BoxDecoration(
                          color: Color(0xFFF8FAFC),
                          border: Border(bottom: BorderSide(color: AppColors.border)),
                        ),
                        child: const Row(
                          children: [
                            SizedBox(
                              width: 170,
                              child: Text('MEMBER', style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: AppColors.textMuted)),
                            ),
                            SizedBox(
                              width: 190,
                              child: Text('CONTACT', style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: AppColors.textMuted)),
                            ),
                            SizedBox(
                              width: 95,
                              child: Text('PLAN', style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: AppColors.textMuted)),
                            ),
                            SizedBox(
                              width: 90,
                              child: Text('STATUS', style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: AppColors.textMuted)),
                            ),
                            SizedBox(
                              width: 100,
                              child: Text('EXPIRY', style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: AppColors.textMuted)),
                            ),
                            SizedBox(
                              width: 75,
                              child: Text('ACTION', textAlign: TextAlign.right, style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: AppColors.textMuted)),
                            ),
                          ],
                        ),
                      ),
                      ...filtered.map((m) {
                        final name = '${m['customerName'] ?? m['fullName'] ?? m['name'] ?? 'Atomy Member'}';
                        final email = '${m['email'] ?? m['customerEmail'] ?? '—'}';
                        final phone = '${m['phone'] ?? m['customerPhone'] ?? '—'}';
                        final mPin = '${m['pincode'] ?? m['pin'] ?? pin}';
                        final plan = '${m['plan'] ?? 'ANNUAL'}'.toUpperCase();
                        final status = '${m['status'] ?? 'ACTIVE'}'.toUpperCase();
                        final isActive = status == 'ACTIVE';
                        final expiry = '${m['expiryDate'] ?? ''}'.split('T').first;

                        return InkWell(
                          onTap: () => setState(() => _selectedMember = m),
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                            decoration: const BoxDecoration(
                              border: Border(bottom: BorderSide(color: Color(0xFFF1F5F9))),
                            ),
                            child: Row(
                              children: [
                                SizedBox(
                                  width: 170,
                                  child: Padding(
                                    padding: const EdgeInsets.only(right: 8),
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          name,
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: const TextStyle(
                                            fontSize: 13.5,
                                            fontWeight: FontWeight.w800,
                                            color: AppColors.textDark,
                                          ),
                                        ),
                                        const SizedBox(height: 1),
                                        Text(
                                          'PIN ${mPin.isEmpty ? '—' : mPin}',
                                          style: const TextStyle(fontSize: 11.5, color: AppColors.textMuted),
                                        ),
                                      ],
                                    ),
                                  ),
                                ),
                                SizedBox(
                                  width: 190,
                                  child: Padding(
                                    padding: const EdgeInsets.only(right: 8),
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          email,
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: const TextStyle(fontSize: 11.5, color: AppColors.textMuted),
                                        ),
                                        const SizedBox(height: 1),
                                        Text(
                                          phone,
                                          style: const TextStyle(fontSize: 11.5, color: AppColors.textMuted),
                                        ),
                                      ],
                                    ),
                                  ),
                                ),
                                SizedBox(
                                  width: 95,
                                  child: Align(
                                    alignment: Alignment.centerLeft,
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                      decoration: BoxDecoration(
                                        color: AppColors.primaryLight,
                                        borderRadius: BorderRadius.circular(8),
                                      ),
                                      child: Text(
                                        plan,
                                        style: const TextStyle(
                                          fontSize: 10.5,
                                          fontWeight: FontWeight.w800,
                                          color: AppColors.primary,
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                                SizedBox(
                                  width: 90,
                                  child: Align(
                                    alignment: Alignment.centerLeft,
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                      decoration: BoxDecoration(
                                        color: isActive ? AppColors.emeraldBg : AppColors.roseBg,
                                        borderRadius: BorderRadius.circular(8),
                                      ),
                                      child: Text(
                                        status,
                                        style: TextStyle(
                                          fontSize: 10.5,
                                          fontWeight: FontWeight.w800,
                                          color: isActive ? AppColors.emeraldDark : AppColors.rose,
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                                SizedBox(
                                  width: 100,
                                  child: Text(
                                    expiry.isEmpty ? '—' : expiry,
                                    style: const TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w700,
                                      color: AppColors.textDark,
                                    ),
                                  ),
                                ),
                                SizedBox(
                                  width: 75,
                                  child: Align(
                                    alignment: Alignment.centerRight,
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                                      decoration: BoxDecoration(
                                        color: AppColors.primaryLight,
                                        borderRadius: BorderRadius.circular(8),
                                      ),
                                      child: const Text(
                                        'View',
                                        style: TextStyle(
                                          fontSize: 11.5,
                                          fontWeight: FontWeight.w800,
                                          color: AppColors.primary,
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        );
                      }),
                    ],
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _memberKpiCard(
    String title,
    String value,
    String sub, {
    required Color bg,
    required Color border,
    required Color titleColor,
    required Color valueColor,
  }) {
    IconData icon = Icons.groups_rounded;
    final t = title.toLowerCase();
    if (t.contains('active')) {
      icon = Icons.verified_rounded;
    } else if (t.contains('annual')) {
      icon = Icons.workspace_premium_rounded;
    } else if (t.contains('monthly')) {
      icon = Icons.calendar_month_rounded;
    }
    return PremiumKpiCard(
      label: title.toUpperCase(),
      value: value,
      subtitle: sub,
      icon: icon,
      accent: titleColor,
      valueColor: valueColor,
    );
  }

  Widget _memberDetailCell(String label, String value) => Container(
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(
          color: AppColors.background,
          borderRadius: BorderRadius.circular(10),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              label,
              style: const TextStyle(
                fontSize: 10.5,
                fontWeight: FontWeight.w700,
                color: AppColors.textMuted,
              ),
            ),
            const SizedBox(height: 2),
            Text(
              value,
              style: const TextStyle(
                fontSize: 13.5,
                fontWeight: FontWeight.w800,
                color: AppColors.textDark,
              ),
            ),
          ],
        ),
      );

  Widget _buildNoticesView() {
    if (widget.notices.isEmpty) {
      return RefreshIndicator(
        onRefresh: () async => widget.onRefresh(),
        child: ListView(
          children: const [
            SizedBox(height: 120),
            Center(
              child: Text('No notices published.', style: TextStyle(color: AppColors.textMuted)),
            ),
          ],
        ),
      );
    }
    return RefreshIndicator(
      onRefresh: () async => widget.onRefresh(),
      child: ListView.builder(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 105),
        itemCount: widget.notices.length,
        itemBuilder: (_, idx) {
          final n = widget.notices[idx];
          final cat = '${n['category'] ?? 'COMPANY'}'.toUpperCase();
          final isPinned = n['pinned'] == true;
          final dateStr = '${n['updatedAt'] ?? n['createdAt'] ?? ''}'.split('T').first;
          final img = '${n['imageUrl'] ?? ''}'.trim();
          return Container(
            margin: const EdgeInsets.only(bottom: 10),
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: AppColors.surface,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: isPinned ? AppColors.amber : AppColors.amberBorder),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(
                        color: AppColors.amberBg,
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        cat,
                        style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: AppColors.amber),
                      ),
                    ),
                    if (isPinned) ...[
                      const SizedBox(width: 6),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
                        decoration: BoxDecoration(
                          color: AppColors.primaryLight,
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: const Text(
                          'PINNED',
                          style: TextStyle(fontSize: 9.5, fontWeight: FontWeight.w800, color: AppColors.primary),
                        ),
                      ),
                    ],
                    const Spacer(),
                    if (dateStr.isNotEmpty)
                      Text(dateStr, style: const TextStyle(fontSize: 11, color: AppColors.textMuted)),
                  ],
                ),
                const SizedBox(height: 8),
                Text('${n['title'] ?? 'Central Notice'}', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14.5)),
                if (n['message'] != null && '${n['message']}'.trim().isNotEmpty) ...[
                  const SizedBox(height: 6),
                  Text('${n['message']}', style: const TextStyle(fontSize: 13, color: AppColors.textBody, height: 1.35)),
                ],
                if (img.startsWith('http')) ...[
                  const SizedBox(height: 10),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(10),
                    child: Image.network(img, height: 150, width: double.infinity, fit: BoxFit.cover),
                  ),
                ],
              ],
            ),
          );
        },
      ),
    );
  }

  Widget _buildTicketsView() {
    if (widget.tickets.isEmpty) {
      return const Center(child: Text('No support tickets right now.', style: TextStyle(color: AppColors.textMuted)));
    }
    return ListView.builder(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 105),
      itemCount: widget.tickets.length,
      itemBuilder: (_, idx) {
        final t = widget.tickets[idx];
        return Container(
          margin: const EdgeInsets.only(bottom: 10),
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: AppColors.border),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Text('${t['subject'] ?? t['category'] ?? 'Support Ticket'}', style: const TextStyle(fontWeight: FontWeight.w800)),
                  ),
                  Text('${t['status'] ?? 'OPEN'}', style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: AppColors.primary)),
                ],
              ),
              if (t['message'] != null) ...[
                const SizedBox(height: 4),
                Text('${t['message']}', style: const TextStyle(fontSize: 12.5, color: AppColors.textBody)),
              ],
            ],
          ),
        );
      },
    );
  }

  Widget _buildSettingsView() {
    final p = widget.profile;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 105),
      children: [
        _SettingRow('Business Name', '${p['businessName'] ?? '-'}'),
        _SettingRow('FICD ID', '${p['ficdId'] ?? p['distributorId'] ?? '-'}'),
        _SettingRow('Contact Person', '${p['contactPerson'] ?? '-'}'),
        _SettingRow('Phone', '${p['phone'] ?? '-'}'),
        _SettingRow('Territory PIN', '${p['primaryPincode'] ?? '-'}'),
        _SettingRow('Hub Address', '${p['hubAddress'] ?? '-'}'),
        _SettingRow('Courier Partner', '${p['defaultCourierPartner'] ?? 'Blue Dart Express'}'),
        _SettingRow('Dispatch SLA', '${p['dispatchSla'] ?? 'Within 24-48 Hours'}'),
        const SizedBox(height: 16),
        SizedBox(
          height: 48,
          child: OutlinedButton.icon(
            onPressed: widget.onLogout,
            icon: const Icon(Icons.logout_rounded, color: AppColors.rose),
            label: const Text('Sign Out', style: TextStyle(color: AppColors.rose, fontWeight: FontWeight.w700)),
            style: OutlinedButton.styleFrom(
              side: const BorderSide(color: AppColors.roseBorder),
              backgroundColor: AppColors.roseBg,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
            ),
          ),
        ),
      ],
    );
  }
}

class _SettingRow extends StatelessWidget {
  final String label;
  final String value;
  const _SettingRow(this.label, this.value);

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.border),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: AppColors.textMuted)),
          const SizedBox(width: 12),
          Flexible(
            child: Text(
              value,
              textAlign: TextAlign.right,
              style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700, color: AppColors.textDark),
            ),
          ),
        ],
      ),
    );
  }
}

class _MenuItemDef {
  final String id;
  final String label;
  final IconData icon;
  final String? badge;
  final Color? badgeBg;
  final Color? badgeColor;
  final VoidCallback onTap;

  const _MenuItemDef({
    required this.id,
    required this.label,
    required this.icon,
    this.badge,
    this.badgeBg,
    this.badgeColor,
    required this.onTap,
  });
}

class MenuSidebarPanel extends StatelessWidget {
  final Map<String, dynamic> profile;
  final List<Map<String, dynamic>> orders;
  final List<Map<String, dynamic>> inventory;
  final List<Map<String, dynamic>> customers;
  final List<Map<String, dynamic>> memberships;
  final List<Map<String, dynamic>> tickets;
  final List<Map<String, dynamic>> notices;
  final VoidCallback onClose;
  final ValueChanged<int> onSwitchTab;
  final ValueChanged<String> onOpenSubPage;

  const MenuSidebarPanel({
    super.key,
    required this.profile,
    required this.orders,
    required this.inventory,
    required this.customers,
    required this.memberships,
    required this.tickets,
    required this.notices,
    required this.onClose,
    required this.onSwitchTab,
    required this.onOpenSubPage,
  });

  @override
  Widget build(BuildContext context) {
    final hubName = '${profile['businessName'] ?? profile['contactPerson'] ?? 'Atomy Regional Hub'}';
    final pin = '${profile['primaryPincode'] ?? profile['pincode'] ?? 'Territory'}';
    final lowStockCount = inventory.where((item) {
      final qty = num.tryParse('${item['stockQuantity'] ?? 0}') ?? 0;
      final threshold = num.tryParse('${item['lowStockThreshold'] ?? 10}') ?? 10;
      return qty <= threshold;
    }).length;
    final openTickets = tickets.where((t) {
      final s = '${t['status'] ?? ''}'.toUpperCase();
      return s != 'RESOLVED' && s != 'CLOSED';
    }).length;

    final items = <_MenuItemDef>[
      _MenuItemDef(
        id: 'home',
        label: 'Overview',
        icon: Icons.grid_view_rounded,
        onTap: () => onSwitchTab(2),
      ),
      _MenuItemDef(
        id: 'orders',
        label: 'Customer Orders',
        icon: Icons.shopping_cart_outlined,
        badge: orders.isNotEmpty ? '${orders.length}' : null,
        onTap: () => onSwitchTab(0),
      ),
      _MenuItemDef(
        id: 'inventory',
        label: 'Inventory',
        icon: Icons.inventory_2_outlined,
        badge: lowStockCount > 0 ? '$lowStockCount Low' : '${inventory.length} SKUs',
        badgeBg: lowStockCount > 0 ? AppColors.amberBg : AppColors.primaryLight,
        badgeColor: lowStockCount > 0 ? AppColors.amber : AppColors.primary,
        onTap: () => onOpenSubPage('inventory'),
      ),
      _MenuItemDef(
        id: 'customers',
        label: 'Customer Details',
        icon: Icons.people_outline_rounded,
        badge: customers.isNotEmpty ? '${customers.length}' : null,
        onTap: () => onOpenSubPage('customers'),
      ),
      _MenuItemDef(
        id: 'memberships',
        label: 'Membership Accounts',
        icon: Icons.card_membership_rounded,
        badge: memberships.isNotEmpty ? '${memberships.length}' : null,
        onTap: () => onOpenSubPage('memberships'),
      ),
      _MenuItemDef(
        id: 'finance',
        label: 'Finance & Settlements',
        icon: Icons.account_balance_wallet_outlined,
        onTap: () => onOpenSubPage('finance'),
      ),
      _MenuItemDef(
        id: 'refer',
        label: 'Refer & Network',
        icon: Icons.account_tree_outlined,
        onTap: () => onSwitchTab(3),
      ),
      _MenuItemDef(
        id: 'notices',
        label: 'Notice & Announcements',
        icon: Icons.campaign_outlined,
        badge: notices.isNotEmpty ? '${notices.length}' : null,
        onTap: () => onOpenSubPage('notices'),
      ),
      _MenuItemDef(
        id: 'support',
        label: 'Customer Support',
        icon: Icons.headset_mic_outlined,
        badge: openTickets > 0 ? '$openTickets' : null,
        onTap: () => onOpenSubPage('support'),
      ),
      _MenuItemDef(
        id: 'settings',
        label: 'Hub Settings',
        icon: Icons.settings_outlined,
        onTap: () => onOpenSubPage('settings'),
      ),
    ];

    return Container(
      clipBehavior: Clip.antiAlias,
      decoration: const BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.horizontal(right: Radius.circular(22)),
        boxShadow: [
          BoxShadow(
            color: Color(0x330F172A),
            blurRadius: 24,
            offset: Offset(6, 0),
          ),
        ],
      ),
      child: Column(
        children: [
          // Navy header extends seamlessly to the very top edge (behind status bar)
          Container(
            width: double.infinity,
            padding: EdgeInsets.fromLTRB(
              16,
              MediaQuery.of(context).padding.top + 14,
              14,
              16,
            ),
            color: AppColors.primary,
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'FORGE INDIA CONNECT',
                        style: TextStyle(
                          color: Colors.white70,
                          fontSize: 9.5,
                          fontWeight: FontWeight.w800,
                          letterSpacing: 0.9,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '$hubName • PIN $pin',
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 15,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                        decoration: BoxDecoration(
                          color: AppColors.emerald,
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: const Text(
                          'Active Duty (Primary)',
                          style: TextStyle(
                            color: Colors.white,
                            fontSize: 10,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                InkWell(
                  onTap: onClose,
                  borderRadius: BorderRadius.circular(16),
                  child: Container(
                    padding: const EdgeInsets.all(5),
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.16),
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(Icons.close_rounded, color: Colors.white, size: 18),
                  ),
                ),
              ],
            ),
          ),
          // Flat seamless menu rows with subtle hairline dividers (no item boxes)
          Expanded(
            child: ListView.separated(
              padding: const EdgeInsets.fromLTRB(0, 6, 0, 96),
              itemCount: items.length,
              separatorBuilder: (_, _) => const Divider(
                height: 1,
                thickness: 1,
                indent: 58,
                endIndent: 14,
                color: Color(0xFFF1F5F9),
              ),
              itemBuilder: (_, idx) {
                final item = items[idx];
                return ListTile(
                  contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
                  onTap: item.onTap,
                  leading: Container(
                    width: 34,
                    height: 34,
                    decoration: BoxDecoration(
                      color: AppColors.primaryLight,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Icon(item.icon, color: AppColors.primary, size: 18),
                  ),
                  title: Text(
                    item.label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w700,
                      color: AppColors.textDark,
                    ),
                  ),
                  trailing: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (item.badge != null)
                        Container(
                          margin: const EdgeInsets.only(right: 6),
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2.5),
                          decoration: BoxDecoration(
                            color: item.badgeBg ?? AppColors.primaryLight,
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Text(
                            item.badge!,
                            style: TextStyle(
                              fontSize: 10.5,
                              fontWeight: FontWeight.w800,
                              color: item.badgeColor ?? AppColors.primary,
                            ),
                          ),
                        ),
                      const Icon(Icons.chevron_right_rounded, size: 18, color: AppColors.textLight),
                    ],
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

class _CustomerInfoRow extends StatelessWidget {
  final IconData icon;
  final Color? iconColor;
  final String label;
  final String value;

  const _CustomerInfoRow({
    required this.icon,
    this.iconColor,
    required this.label,
    required this.value,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.only(top: 2),
            child: Icon(icon, size: 16, color: iconColor ?? AppColors.primary),
          ),
          const SizedBox(width: 9),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label,
                  style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700, color: AppColors.textMuted),
                ),
                const SizedBox(height: 1),
                Text(
                  value,
                  style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: AppColors.textDark),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _CustomerStatBox extends StatelessWidget {
  final String label;
  final String value;

  const _CustomerStatBox({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
      decoration: BoxDecoration(
        color: AppColors.background,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.border),
      ),
      child: Column(
        children: [
          FittedBox(
            fit: BoxFit.scaleDown,
            child: Text(
              value,
              maxLines: 1,
              style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w900, color: AppColors.primary),
            ),
          ),
          const SizedBox(height: 2),
          Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700, color: AppColors.textMuted),
          ),
        ],
      ),
    );
  }
}
