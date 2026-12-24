import 'package:material_ui/material_ui.dart';
import '../services/distributor_api.dart';
import '../theme/app_theme.dart';

class PurchaseTab extends StatefulWidget {
  final String distributorId;
  final VoidCallback onInventoryUpdated;

  const PurchaseTab({
    super.key,
    required this.distributorId,
    required this.onInventoryUpdated,
  });

  @override
  State<PurchaseTab> createState() => _PurchaseTabState();
}

class _PurchaseTabState extends State<PurchaseTab> {
  String _subTab = 'catalog'; // 'catalog' | 'payment' | 'history'
  List<Map<String, dynamic>> _catalog = [];
  List<Map<String, dynamic>> _purchases = [];
  bool _loading = true;
  String _search = '';
  final Map<String, int> _cartQty = {};
  String _paymentMethod = 'ONLINE_UPI';
  final _upiController = TextEditingController();
  bool _paying = false;

  @override
  void initState() {
    super.initState();
    _loadAll();
  }

  @override
  void dispose() {
    _upiController.dispose();
    super.dispose();
  }

  Future<void> _loadAll() async {
    setState(() => _loading = true);
    try {
      final results = await Future.wait([
        DistributorApi.fetchWarehouseCatalog().catchError((_) => <Map<String, dynamic>>[]),
        DistributorApi.fetchWarehousePurchases(widget.distributorId)
            .catchError((_) => <Map<String, dynamic>>[]),
      ]);
      if (mounted) {
        setState(() {
          _catalog = results[0];
          _purchases = results[1];
        });
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _setQty(String pid, int next) {
    final clean = next.clamp(0, 10);
    setState(() {
      if (clean <= 0) {
        _cartQty.remove(pid);
      } else {
        _cartQty[pid] = clean;
      }
    });
  }

  List<Map<String, dynamic>> get _cartItems {
    final list = <Map<String, dynamic>>[];
    for (final entry in _cartQty.entries) {
      if (entry.value <= 0) continue;
      final prod = _catalog.cast<Map<String, dynamic>?>().firstWhere(
            (p) => '${p?['id']}' == entry.key,
            orElse: () => null,
          );
      if (prod == null) continue;
      final dp = num.tryParse('${prod['dpPrice'] ?? prod['price'] ?? 0}') ?? 0;
      list.add({
        'product': prod,
        'quantity': entry.value,
        'unitDp': dp,
        'lineTotal': dp * entry.value,
      });
    }
    return list;
  }

  num get _totalCost => _cartItems.fold<num>(
        0,
        (s, it) => s + (it['lineTotal'] as num),
      );

  int get _totalUnits => _cartItems.fold<int>(
        0,
        (s, it) => s + (it['quantity'] as int),
      );

  Future<void> _handlePurchase() async {
    final items = _cartItems;
    if (items.isEmpty || _paying) return;
    setState(() => _paying = true);
    try {
      final payload = items
          .map((it) => {
                'productId': (it['product'] as Map<String, dynamic>)['id'],
                'quantity': it['quantity'],
              })
          .toList();
      final ref = 'HPO-FLT-${DateTime.now().millisecondsSinceEpoch % 1000000}';
      await DistributorApi.purchaseWarehouseStock(
        distributorId: widget.distributorId,
        items: payload,
        paymentMethod: _paymentMethod,
        paymentReference: ref,
      );
      if (!mounted) return;
      setState(() {
        _cartQty.clear();
        _subTab = 'history';
      });
      widget.onInventoryUpdated();
      await _loadAll();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Stock purchase confirmed ($ref)')),
        );
      }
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
    if (_subTab == 'payment') {
      return _buildPaymentView();
    }

    final filtered = _catalog.where((p) {
      if (_search.isEmpty) return true;
      final q = _search.toLowerCase();
      return '${p['name'] ?? ''}'.toLowerCase().contains(q) ||
          '${p['id'] ?? ''}'.toLowerCase().contains(q);
    }).toList();

    return Stack(
      children: [
        Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
              child: Row(
                children: [
                  Expanded(
                    child: _SubTabPill(
                      label: 'Stock Deposit',
                      active: _subTab == 'catalog',
                      onTap: () => setState(() => _subTab = 'catalog'),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: _SubTabPill(
                      label: 'Challans (${_purchases.length})',
                      active: _subTab == 'history',
                      onTap: () => setState(() => _subTab = 'history'),
                    ),
                  ),
                ],
              ),
            ),
            if (_subTab == 'catalog') ...[
              Container(
                margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                decoration: BoxDecoration(
                  color: AppColors.primaryLight,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AppColors.primaryBorder),
                ),
                child: const Row(
                  children: [
                    Icon(Icons.description_outlined, size: 18, color: AppColors.primary),
                    SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'Delivery Challan & Refundable Stock Deposit (No B2B GST — GST billed once to customer)',
                        style: TextStyle(fontSize: 11.5, color: AppColors.primary, fontWeight: FontWeight.w600),
                      ),
                    ),
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
                child: TextField(
                  onChanged: (v) => setState(() => _search = v.trim()),
                  decoration: InputDecoration(
                    hintText: 'Search warehouse products...',
                    prefixIcon: const Icon(Icons.search, size: 20),
                    filled: true,
                    fillColor: AppColors.surface,
                    contentPadding: const EdgeInsets.symmetric(vertical: 10),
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
              ),
              Expanded(
                child: RefreshIndicator(
                  onRefresh: _loadAll,
                  child: _loading
                      ? const Center(child: CircularProgressIndicator())
                      : ListView.builder(
                          padding: EdgeInsets.fromLTRB(16, 4, 16, _cartItems.isNotEmpty ? 96 : 20),
                          itemCount: filtered.length,
                          itemBuilder: (context, idx) {
                            final p = filtered[idx];
                            final pid = '${p['id'] ?? idx}';
                            final name = '${p['name'] ?? 'Product'}';
                            final dp = num.tryParse('${p['dpPrice'] ?? p['price'] ?? 0}') ?? 0;
                            final mrp = num.tryParse('${p['mrp'] ?? p['price'] ?? dp}') ?? dp;
                            final img = '${p['imageUrl'] ?? p['image'] ?? ''}';
                            final qty = _cartQty[pid] ?? 0;

                            return Container(
                              margin: const EdgeInsets.only(bottom: 10),
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                color: AppColors.surface,
                                borderRadius: BorderRadius.circular(16),
                                border: Border.all(
                                  color: qty > 0 ? AppColors.primary : AppColors.border,
                                ),
                              ),
                              child: Row(
                                children: [
                                  ClipRRect(
                                    borderRadius: BorderRadius.circular(10),
                                    child: img.startsWith('http')
                                        ? Image.network(
                                            img,
                                            width: 58,
                                            height: 58,
                                            fit: BoxFit.cover,
                                            errorBuilder: (_, _, _) => _PlaceholderImg(),
                                          )
                                        : _PlaceholderImg(),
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
                                            fontSize: 13.5,
                                            fontWeight: FontWeight.w800,
                                            color: AppColors.textDark,
                                          ),
                                        ),
                                        const SizedBox(height: 3),
                                        Text(
                                          'Deposit: ${formatInr(dp, decimals: 0)} • MRP: ${formatInr(mrp, decimals: 0)}',
                                          style: const TextStyle(
                                            fontSize: 12,
                                            fontWeight: FontWeight.w700,
                                            color: AppColors.primary,
                                          ),
                                        ),
                                        const SizedBox(height: 8),
                                        if (qty == 0)
                                          OutlinedButton(
                                            onPressed: () => _setQty(pid, 1),
                                            style: OutlinedButton.styleFrom(
                                              side: const BorderSide(color: AppColors.primaryBorder),
                                              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                                              minimumSize: Size.zero,
                                              shape: RoundedRectangleBorder(
                                                borderRadius: BorderRadius.circular(10),
                                              ),
                                            ),
                                            child: const Text(
                                              '+ Select Qty (Max 10)',
                                              style: TextStyle(
                                                fontSize: 12,
                                                fontWeight: FontWeight.w700,
                                                color: AppColors.primary,
                                              ),
                                            ),
                                          )
                                        else
                                          Row(
                                            children: [
                                              _QtyBtn(
                                                icon: Icons.remove,
                                                onTap: () => _setQty(pid, qty - 1),
                                              ),
                                              Padding(
                                                padding: const EdgeInsets.symmetric(horizontal: 12),
                                                child: Text(
                                                  '$qty',
                                                  style: const TextStyle(
                                                    fontSize: 14,
                                                    fontWeight: FontWeight.w800,
                                                  ),
                                                ),
                                              ),
                                              _QtyBtn(
                                                icon: Icons.add,
                                                onTap: () => _setQty(pid, qty + 1),
                                              ),
                                              const SizedBox(width: 8),
                                              IconButton(
                                                onPressed: () => _setQty(pid, 0),
                                                icon: const Icon(Icons.delete_outline, color: AppColors.rose, size: 20),
                                                padding: EdgeInsets.zero,
                                                constraints: const BoxConstraints(),
                                              ),
                                            ],
                                          ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            );
                          },
                        ),
                ),
              ),
            ] else
              Expanded(
                child: RefreshIndicator(
                  onRefresh: _loadAll,
                  child: _purchases.isEmpty
                      ? ListView(
                          children: const [
                            SizedBox(height: 80),
                            Center(
                              child: Text(
                                'No stock deposit challans yet.',
                                style: TextStyle(color: AppColors.textMuted, fontWeight: FontWeight.w600),
                              ),
                            ),
                          ],
                        )
                      : ListView.builder(
                          padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                          itemCount: _purchases.length,
                          itemBuilder: (context, idx) {
                            final c = _purchases[idx];
                            final id = '${c['purchaseOrderId'] ?? c['id'] ?? 'Challan'}';
                            final amt = num.tryParse('${c['totalAmount'] ?? 0}') ?? 0;
                            final st = '${c['status'] ?? 'CONFIRMED'}'.toUpperCase();
                            return Container(
                              margin: const EdgeInsets.only(bottom: 10),
                              padding: const EdgeInsets.all(14),
                              decoration: BoxDecoration(
                                color: AppColors.surface,
                                borderRadius: BorderRadius.circular(14),
                                border: Border.all(color: AppColors.border),
                              ),
                              child: Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text('#$id', style: const TextStyle(fontWeight: FontWeight.w800)),
                                      Text(st, style: const TextStyle(fontSize: 12, color: AppColors.emeraldDark)),
                                    ],
                                  ),
                                  Text(
                                    formatInr(amt),
                                    style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.primary),
                                  ),
                                ],
                              ),
                            );
                          },
                        ),
                ),
              ),
          ],
        ),
        if (_subTab == 'catalog' && _cartItems.isNotEmpty)
          Positioned(
            left: 12,
            right: 12,
            bottom: 12,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              decoration: BoxDecoration(
                color: AppColors.surface,
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: AppColors.primaryBorder),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withValues(alpha: 0.14),
                    blurRadius: 16,
                    offset: const Offset(0, 4),
                  ),
                ],
              ),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          '${_cartItems.length} item(s) • $_totalUnits units',
                          style: const TextStyle(fontSize: 11.5, color: AppColors.textMuted, fontWeight: FontWeight.w600),
                        ),
                        Text(
                          formatInr(_totalCost),
                          style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: AppColors.textDark),
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    onPressed: () => setState(() => _cartQty.clear()),
                    icon: const Icon(Icons.delete_outline, color: AppColors.rose),
                  ),
                  ElevatedButton(
                    onPressed: () => setState(() => _subTab = 'payment'),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.primary,
                      foregroundColor: Colors.white,
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                    child: const Text('Proceed to Pay →', style: TextStyle(fontWeight: FontWeight.w700)),
                  ),
                ],
              ),
            ),
          ),
      ],
    );
  }

  Widget _buildPaymentView() {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Align(
          alignment: Alignment.centerLeft,
          child: TextButton.icon(
            onPressed: () => setState(() => _subTab = 'catalog'),
            icon: const Icon(Icons.arrow_back, size: 18),
            label: const Text('Back to Warehouse Catalog'),
          ),
        ),
        const SizedBox(height: 8),
        Container(
          padding: const EdgeInsets.all(16),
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
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: AppColors.border),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Stock Deposit Summary ($_totalUnits units)',
                style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: AppColors.primary),
              ),
              const SizedBox(height: 10),
              ..._cartItems.map((it) {
                final p = it['product'] as Map<String, dynamic>;
                return Padding(
                  padding: const EdgeInsets.symmetric(vertical: 4),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Expanded(child: Text('${p['name']} × ${it['quantity']}')),
                      Text(formatInr(it['lineTotal'] as num), style: const TextStyle(fontWeight: FontWeight.w700)),
                    ],
                  ),
                );
              }),
              const Divider(height: 20),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text('Refundable Deposit', style: TextStyle(fontWeight: FontWeight.w800, color: AppColors.primary)),
                  Text(formatInr(_totalCost), style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: AppColors.primary)),
                ],
              ),
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                height: 48,
                child: ElevatedButton.icon(
                  onPressed: _paying ? null : _handlePurchase,
                  icon: const Icon(Icons.lock_outline, size: 18),
                  label: Text(_paying ? 'Processing...' : 'Pay ${formatInr(_totalCost)} Deposit & Stock Hub'),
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

class _SubTabPill extends StatelessWidget {
  final String label;
  final bool active;
  final VoidCallback onTap;

  const _SubTabPill({required this.label, required this.active, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 11),
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: active ? AppColors.primary : AppColors.surface,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: active ? AppColors.primary : AppColors.border),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 13,
            fontWeight: FontWeight.w700,
            color: active ? Colors.white : AppColors.textBody,
          ),
        ),
      ),
    );
  }
}

class _QtyBtn extends StatelessWidget {
  final IconData icon;
  final VoidCallback onTap;
  const _QtyBtn({required this.icon, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(8),
      child: Container(
        width: 30,
        height: 30,
        decoration: BoxDecoration(
          color: AppColors.primaryLight,
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: AppColors.primaryBorder),
        ),
        child: Icon(icon, size: 16, color: AppColors.primary),
      ),
    );
  }
}

class _PlaceholderImg extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return Container(
      width: 58,
      height: 58,
      color: AppColors.background,
      child: const Icon(Icons.inventory_2_outlined, color: AppColors.textLight),
    );
  }
}
