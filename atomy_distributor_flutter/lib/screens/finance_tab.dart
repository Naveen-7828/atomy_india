import 'package:material_ui/material_ui.dart';
import '../theme/app_theme.dart';
import '../widgets/premium_kpi_card.dart';

class FinanceTab extends StatefulWidget {
  final Map<String, dynamic> stats;
  final List<Map<String, dynamic>> orders;
  final VoidCallback onRefresh;

  const FinanceTab({
    super.key,
    required this.stats,
    required this.orders,
    required this.onRefresh,
  });

  @override
  State<FinanceTab> createState() => _FinanceTabState();
}

class _FinanceTabState extends State<FinanceTab> {
  String _subTab = 'LEDGER'; // 'LEDGER' | 'PAYOUTS'
  String _payoutCycle = 'WEEKLY'; // 'WEEKLY' | 'MONTHLY'
  String _period = 'ALL'; // 'ALL' | 'TODAY' | 'WEEK' | 'MONTH' | 'CUSTOM'
  String _status = 'ALL'; // 'ALL' | 'PAID' | 'REFUNDED' | 'CANCELLED'
  String _searchQuery = '';
  DateTime? _customFrom;
  DateTime? _customTo;

  double get _commRate =>
      double.tryParse('${widget.stats['commissionRate'] ?? widget.stats['commissionPercent'] ?? 8.0}') ?? 8.0;

  DateTime _orderDate(Map<String, dynamic> o) {
    final raw = '${o['createdAt'] ?? o['date'] ?? o['orderDate'] ?? ''}'.trim();
    if (raw.isNotEmpty) {
      final parsed = DateTime.tryParse(raw);
      if (parsed != null) return parsed.toLocal();
    }
    final oid = '${o['orderId'] ?? o['orderNumber'] ?? ''}';
    final match = RegExp(r'^ORD-(\d{4})(\d{2})(\d{2})', caseSensitive: false).firstMatch(oid);
    if (match != null) {
      return DateTime(
        int.parse(match.group(1)!),
        int.parse(match.group(2)!),
        int.parse(match.group(3)!),
        12,
      );
    }
    return DateTime.now();
  }

  String _orderStatus(Map<String, dynamic> o) =>
      '${o['orderStatus'] ?? o['status'] ?? 'PLACED'}'.toUpperCase();

  bool _isCancelledOrRefunded(Map<String, dynamic> o) {
    final st = _orderStatus(o);
    final retSt = '${o['returnStatus'] ?? ''}'.toUpperCase();
    final paySt = '${o['paymentStatus'] ?? ''}'.toUpperCase();
    return st == 'CANCELLED' || st == 'REFUNDED' || retSt == 'REFUNDED' || paySt == 'REFUNDED';
  }

  bool _isSettled(Map<String, dynamic> o) {
    final st = _orderStatus(o);
    final pickup = '${o['pickupStatus'] ?? ''}'.toUpperCase();
    final payout = '${o['payoutStatus'] ?? ''}'.toUpperCase();
    return st == 'DELIVERED' || st == 'COLLECTED' || pickup == 'COLLECTED' || payout == 'SETTLED';
  }

  String _fmtShortDate(DateTime d) {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return '${d.day.toString().padLeft(2, '0')} ${months[d.month - 1]}';
  }

  String _fmtMonthYear(DateTime d) {
    const months = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ];
    return '${months[d.month - 1]} ${d.year}';
  }

  Future<void> _openPeriodSheet() async {
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.surface,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (ctx) {
        DateTime? tempFrom = _customFrom;
        DateTime? tempTo = _customTo;
        return StatefulBuilder(
          builder: (ctx, setModalState) => Padding(
            padding: const EdgeInsets.fromLTRB(18, 16, 18, 26),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text('Select Period', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                    if (_period != 'ALL')
                      TextButton(
                        onPressed: () {
                          setState(() {
                            _period = 'ALL';
                            _customFrom = null;
                            _customTo = null;
                          });
                          Navigator.pop(ctx);
                        },
                        child: const Text('Reset', style: TextStyle(fontWeight: FontWeight.w700)),
                      ),
                  ],
                ),
                const SizedBox(height: 6),
                ...[
                  ('TODAY', 'Today'),
                  ('WEEK', 'Last 7 Days'),
                  ('MONTH', 'Last 30 Days'),
                ].map((opt) {
                  final selected = _period == opt.$1;
                  return ListTile(
                    dense: true,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                    tileColor: selected ? AppColors.primary.withValues(alpha: 0.08) : null,
                    title: Text(
                      opt.$2,
                      style: TextStyle(
                        fontWeight: selected ? FontWeight.w800 : FontWeight.w600,
                        color: selected ? AppColors.primary : AppColors.textDark,
                      ),
                    ),
                    trailing: selected ? const Icon(Icons.check_rounded, color: AppColors.primary) : null,
                    onTap: () {
                      setState(() => _period = opt.$1);
                      Navigator.pop(ctx);
                    },
                  );
                }),
                const Divider(height: 20),
                const Text(
                  'Manual Period (From – To)',
                  style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800, color: AppColors.textMuted),
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: () async {
                          final picked = await showDatePicker(
                            context: ctx,
                            initialDate: tempFrom ?? DateTime.now(),
                            firstDate: DateTime(2023),
                            lastDate: DateTime.now().add(const Duration(days: 1)),
                          );
                          if (picked != null) setModalState(() => tempFrom = picked);
                        },
                        icon: const Icon(Icons.calendar_today_rounded, size: 15),
                        label: Text(
                          tempFrom == null ? 'From Date' : '${tempFrom!.day}/${tempFrom!.month}/${tempFrom!.year}',
                          style: const TextStyle(fontSize: 12),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: () async {
                          final picked = await showDatePicker(
                            context: ctx,
                            initialDate: tempTo ?? DateTime.now(),
                            firstDate: DateTime(2023),
                            lastDate: DateTime.now().add(const Duration(days: 1)),
                          );
                          if (picked != null) setModalState(() => tempTo = picked);
                        },
                        icon: const Icon(Icons.calendar_today_rounded, size: 15),
                        label: Text(
                          tempTo == null ? 'To Date' : '${tempTo!.day}/${tempTo!.month}/${tempTo!.year}',
                          style: const TextStyle(fontSize: 12),
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton(
                    style: FilledButton.styleFrom(backgroundColor: AppColors.primary),
                    onPressed: () {
                      setState(() {
                        _customFrom = tempFrom;
                        _customTo = tempTo;
                        if (tempFrom != null || tempTo != null) _period = 'CUSTOM';
                      });
                      Navigator.pop(ctx);
                    },
                    child: const Text('Apply Manual Period', style: TextStyle(fontWeight: FontWeight.w800)),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Future<void> _openStatusSheet() async {
    await showModalBottomSheet<void>(
      context: context,
      backgroundColor: AppColors.surface,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (ctx) => Padding(
        padding: const EdgeInsets.fromLTRB(18, 16, 18, 26),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text('Select Order Status', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                if (_status != 'ALL')
                  TextButton(
                    onPressed: () {
                      setState(() => _status = 'ALL');
                      Navigator.pop(ctx);
                    },
                    child: const Text('Reset', style: TextStyle(fontWeight: FontWeight.w700)),
                  ),
              ],
            ),
            const SizedBox(height: 6),
            ...[
              ('PAID', 'Paid / Settled'),
              ('REFUNDED', 'Refunded'),
              ('CANCELLED', 'Cancelled'),
            ].map((opt) {
              final selected = _status == opt.$1;
              return ListTile(
                dense: true,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                tileColor: selected ? AppColors.primary.withValues(alpha: 0.08) : null,
                title: Text(
                  opt.$2,
                  style: TextStyle(
                    fontWeight: selected ? FontWeight.w800 : FontWeight.w600,
                    color: selected ? AppColors.primary : AppColors.textDark,
                  ),
                ),
                trailing: selected ? const Icon(Icons.check_rounded, color: AppColors.primary) : null,
                onTap: () {
                  setState(() => _status = opt.$1);
                  Navigator.pop(ctx);
                },
              );
            }),
          ],
        ),
      ),
    );
  }

  void _showSettlementBreakdown(Map<String, dynamic> order) {
    final amt = double.tryParse('${order['totalAmount'] ?? 0}') ?? 0.0;
    final fee = double.tryParse('${order['shippingFee'] ?? 0}') ?? 0.0;
    final prodAmt = (amt - fee) < 0 ? 0.0 : (amt - fee);
    final dp = (prodAmt * 0.8 * 100).roundToDouble() / 100;
    final profit = (prodAmt - dp) < 0 ? 0.0 : (prodAmt - dp);
    final comm = ((amt * _commRate / 100) * 100).roundToDouble() / 100;
    final totalPayout = dp + profit + comm + fee;
    final ordId = '${order['orderId'] ?? order['orderNumber'] ?? order['id'] ?? ''}';
    final custName = '${order['customerName'] ?? order['customerEmail'] ?? 'Customer'}';

    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
        title: Row(
          children: [
            const Expanded(
              child: Text('Settlement Breakdown', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
            ),
            IconButton(
              onPressed: () => Navigator.pop(ctx),
              icon: const Icon(Icons.close_rounded, size: 20),
              padding: EdgeInsets.zero,
              constraints: const BoxConstraints(),
            ),
          ],
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('#$ordId • $custName', style: const TextStyle(fontSize: 12.5, color: AppColors.textMuted)),
            const SizedBox(height: 12),
            _BreakdownRow('Gross Order Amount', formatInr(amt)),
            _BreakdownRow('DP Product Cost (80%)', formatInr(dp)),
            _BreakdownRow('Retail Margin', formatInr(profit)),
            _BreakdownRow(
              'Hub Commission (${_commRate.toStringAsFixed(0)}%)',
              '+${formatInr(comm)}',
              valColor: AppColors.emeraldDark,
            ),
            _BreakdownRow('Delivery Fee', formatInr(fee)),
            const Divider(height: 18),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text('Total Central Payout', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14)),
                Text(
                  formatInr(totalPayout),
                  style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 16, color: AppColors.primary),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final now = DateTime.now();
    final startOfToday = DateTime(now.year, now.month, now.day);
    final sevenDaysAgo = startOfToday.subtract(const Duration(days: 7));
    final thirtyDaysAgo = startOfToday.subtract(const Duration(days: 30));

    double todayGrossSales = 0;
    int todayOrdersCount = 0;
    double overallGrossSales = 0;
    double totalRefundedAmount = 0;
    double centralPayoutReceived = 0;
    int settledPayoutCount = 0;
    double pendingCentralPayout = 0;
    int pendingPayoutCount = 0;

    final methodTotals = <String, double>{
      'ONLINE_UPI': 0,
      'CREDIT_DEBIT_CARD': 0,
      'NET_BANKING': 0,
      'CASH_ON_DELIVERY': 0,
    };

    for (final order in widget.orders) {
      final amt = double.tryParse('${order['totalAmount'] ?? 0}') ?? 0.0;
      final dt = _orderDate(order);
      final isToday = !dt.isBefore(startOfToday);

      if (!_isCancelledOrRefunded(order)) {
        overallGrossSales += amt;
        final fee = double.tryParse('${order['shippingFee'] ?? 0}') ?? 0.0;
        final prodAmt = (amt - fee) < 0 ? 0.0 : (amt - fee);
        final dpAmt = (prodAmt * 0.8 * 100).roundToDouble() / 100;
        final profitAmt = (prodAmt - dpAmt) < 0 ? 0.0 : (prodAmt - dpAmt);
        final orderComm = ((amt * _commRate / 100) * 100).roundToDouble() / 100;
        final orderPayout = dpAmt + profitAmt + orderComm + fee;

        if (_isSettled(order)) {
          centralPayoutReceived += orderPayout;
          settledPayoutCount += 1;
        } else {
          pendingCentralPayout += orderPayout;
          pendingPayoutCount += 1;
        }

        if (isToday) {
          todayGrossSales += amt;
          todayOrdersCount += 1;
        }

        final method = '${order['paymentMethod'] ?? 'ONLINE_UPI'}'.toUpperCase();
        if (methodTotals.containsKey(method)) {
          methodTotals[method] = methodTotals[method]! + amt;
        } else {
          methodTotals['ONLINE_UPI'] = methodTotals['ONLINE_UPI']! + amt;
        }
      } else {
        totalRefundedAmount += amt;
      }
    }

    final netRealized = (overallGrossSales - totalRefundedAmount) < 0 ? 0.0 : (overallGrossSales - totalRefundedAmount);
    final commissionEarned = (netRealized * _commRate) / 100;

    // Weekly / Monthly Payout Groups
    final payoutGroups = <String, _PayoutGroup>{};
    for (final order in widget.orders) {
      if (_isCancelledOrRefunded(order)) continue;
      final d = _orderDate(order);
      late String key;
      late String label;
      late DateTime sortDt;

      if (_payoutCycle == 'MONTHLY') {
        key = '${d.year}-${d.month.toString().padLeft(2, '0')}';
        label = _fmtMonthYear(d);
        sortDt = DateTime(d.year, d.month, 1);
      } else {
        final diffToMonday = d.weekday - DateTime.monday;
        final weekStart = DateTime(d.year, d.month, d.day - diffToMonday);
        final weekEnd = weekStart.add(const Duration(days: 6));
        key = '${weekStart.year}-${weekStart.month.toString().padLeft(2, '0')}-${weekStart.day.toString().padLeft(2, '0')}';
        label = '${_fmtShortDate(weekStart)} – ${_fmtShortDate(weekEnd)} ${weekEnd.year}';
        sortDt = weekStart;
      }

      final grp = payoutGroups.putIfAbsent(key, () => _PayoutGroup(key: key, label: label, sortDt: sortDt));
      final fee = double.tryParse('${order['shippingFee'] ?? 0}') ?? 0.0;
      final grossAmt = double.tryParse('${order['totalAmount'] ?? 0}') ?? 0.0;
      final prodAmt = (grossAmt - fee) < 0 ? 0.0 : (grossAmt - fee);
      final dpAmt = (prodAmt * 0.8 * 100).roundToDouble() / 100;
      final profitAmt = (prodAmt - dpAmt) < 0 ? 0.0 : (prodAmt - dpAmt);
      final commAmt = ((grossAmt * _commRate / 100) * 100).roundToDouble() / 100;

      grp.ordersCount += 1;
      if (_isSettled(order)) grp.settledCount += 1;
      grp.dpTotal += dpAmt;
      grp.profitTotal += profitAmt;
      grp.commissionTotal += commAmt;
      grp.deliveryFeeTotal += fee;
      grp.totalPayout += dpAmt + profitAmt + commAmt + fee;
    }
    final payoutPeriods = payoutGroups.values.toList()..sort((a, b) => b.sortDt.compareTo(a.sortDt));

    // Filtered Ledger Orders
    final filteredLedger = widget.orders.where((order) {
      final dt = _orderDate(order);
      if (_period == 'TODAY' && dt.isBefore(startOfToday)) return false;
      if (_period == 'WEEK' && dt.isBefore(sevenDaysAgo)) return false;
      if (_period == 'MONTH' && dt.isBefore(thirtyDaysAgo)) return false;
      if (_period == 'CUSTOM') {
        if (_customFrom != null && dt.isBefore(_customFrom!)) return false;
        if (_customTo != null) {
          final endOfTo = DateTime(_customTo!.year, _customTo!.month, _customTo!.day, 23, 59, 59);
          if (dt.isAfter(endOfTo)) return false;
        }
      }

      final isRef = _isCancelledOrRefunded(order);
      final st = _orderStatus(order);
      if (_status == 'PAID' && isRef) return false;
      if (_status == 'REFUNDED' && !isRef) return false;
      if (_status == 'CANCELLED' && st != 'CANCELLED') return false;

      if (_searchQuery.trim().isNotEmpty) {
        final q = _searchQuery.trim().toLowerCase();
        final hay = '${order['orderId'] ?? order['orderNumber'] ?? ''} ${order['customerName'] ?? ''} ${order['customerEmail'] ?? ''} ${order['customerPhone'] ?? ''} ${order['pincode'] ?? ''}'.toLowerCase();
        if (!hay.contains(q)) return false;
      }
      return true;
    }).toList();

    final periodDisplay = _period == 'ALL'
        ? 'Period'
        : _period == 'TODAY'
            ? 'Today'
            : _period == 'WEEK'
                ? 'Last 7 Days'
                : _period == 'MONTH'
                    ? 'Last 30 Days'
                    : 'Custom Range';
    final statusDisplay = _status == 'ALL'
        ? 'Status'
        : _status == 'PAID'
            ? 'Paid / Settled'
            : _status == 'REFUNDED'
                ? 'Refunded'
                : 'Cancelled';

    return Column(
      children: [
        // Top Sub-Tabs Bar matching website
        Container(
          padding: const EdgeInsets.fromLTRB(14, 10, 14, 10),
          decoration: const BoxDecoration(
            color: AppColors.surface,
            border: Border(bottom: BorderSide(color: AppColors.border)),
          ),
          child: Row(
            children: [
              Expanded(
                child: _TopSubTab(
                  icon: Icons.description_outlined,
                  label: 'Ledger & Audit',
                  active: _subTab == 'LEDGER',
                  onTap: () => setState(() => _subTab = 'LEDGER'),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _TopSubTab(
                  icon: Icons.account_balance_wallet_outlined,
                  label: 'Payouts',
                  badgeCount: pendingPayoutCount,
                  active: _subTab == 'PAYOUTS',
                  onTap: () => setState(() => _subTab = 'PAYOUTS'),
                ),
              ),
            ],
          ),
        ),
        Expanded(
          child: RefreshIndicator(
            onRefresh: () async => widget.onRefresh(),
            child: ListView(
              padding: const EdgeInsets.fromLTRB(14, 14, 14, 110),
              children: [
                // 6 Website KPI Cards
                GridView.count(
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  crossAxisCount: 2,
                  mainAxisSpacing: 10,
                  crossAxisSpacing: 10,
                  childAspectRatio: 1.48,
                  children: [
                    PremiumKpiCard(
                      label: "TODAY'S SALE",
                      value: formatInr(todayGrossSales),
                      subtitle: '$todayOrdersCount order(s) today',
                      icon: Icons.today_rounded,
                      accent: const Color(0xFF2563EB),
                      valueColor: AppColors.textDark,
                    ),
                    PremiumKpiCard(
                      label: 'TERRITORY ORDERS',
                      value: '${widget.orders.length}',
                      subtitle: 'Hub territory',
                      icon: Icons.receipt_long_rounded,
                      accent: const Color(0xFF7C3AED),
                      valueColor: AppColors.textDark,
                    ),
                    PremiumKpiCard(
                      label: 'OVERALL SALE (GROSS)',
                      value: formatInr(overallGrossSales),
                      subtitle: 'Cumulative volume',
                      icon: Icons.currency_rupee_rounded,
                      accent: const Color(0xFF059669),
                      valueColor: AppColors.textDark,
                    ),
                    PremiumKpiCard(
                      label: 'CENTRAL PAYOUT RECEIVED',
                      value: formatInr(centralPayoutReceived),
                      subtitle: '$settledPayoutCount settled',
                      icon: Icons.account_balance_rounded,
                      accent: const Color(0xFF10B981),
                      valueColor: const Color(0xFF059669),
                    ),
                    PremiumKpiCard(
                      label: 'PARTNER COMMISSION (${_commRate.toStringAsFixed(0)}%)',
                      value: formatInr(commissionEarned),
                      subtitle: 'On net realized sales',
                      icon: Icons.workspace_premium_rounded,
                      accent: const Color(0xFFD97706),
                      valueColor: const Color(0xFF059669),
                    ),
                    PremiumKpiCard(
                      label: 'PENDING CENTRAL PAYOUT',
                      value: formatInr(pendingCentralPayout),
                      subtitle: '$pendingPayoutCount in pipeline',
                      icon: Icons.schedule_rounded,
                      accent: const Color(0xFF4F46E5),
                      valueColor: const Color(0xFF4F46E5),
                    ),
                  ],
                ),
                const SizedBox(height: 14),

                if (_subTab == 'PAYOUTS') ...[
                  Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: AppColors.surface,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: AppColors.border),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text(
                          'Central Payout Cycles',
                          style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800, color: AppColors.textDark),
                        ),
                        Container(
                          padding: const EdgeInsets.all(3),
                          decoration: BoxDecoration(
                            color: AppColors.background,
                            borderRadius: BorderRadius.circular(10),
                            border: Border.all(color: AppColors.border),
                          ),
                          child: Row(
                            children: ['WEEKLY', 'MONTHLY'].map((c) {
                              final active = _payoutCycle == c;
                              return InkWell(
                                onTap: () => setState(() => _payoutCycle = c),
                                borderRadius: BorderRadius.circular(8),
                                child: Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                                  decoration: BoxDecoration(
                                    color: active ? AppColors.primary : Colors.transparent,
                                    borderRadius: BorderRadius.circular(8),
                                  ),
                                  child: Text(
                                    c == 'WEEKLY' ? 'Weekly' : 'Monthly',
                                    style: TextStyle(
                                      fontSize: 11.5,
                                      fontWeight: FontWeight.w700,
                                      color: active ? Colors.white : AppColors.textMuted,
                                    ),
                                  ),
                                ),
                              );
                            }).toList(),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 10),
                  if (payoutPeriods.isEmpty)
                    Container(
                      padding: const EdgeInsets.all(28),
                      decoration: BoxDecoration(
                        color: AppColors.surface,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: AppColors.border),
                      ),
                      child: const Column(
                        children: [
                          Icon(Icons.account_balance_wallet_outlined, size: 34, color: AppColors.textLight),
                          SizedBox(height: 8),
                          Text('No payout periods recorded yet.', style: TextStyle(color: AppColors.textMuted)),
                        ],
                      ),
                    )
                  else
                    ...payoutPeriods.map((p) => Container(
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
                                      p.label,
                                      style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: AppColors.textDark),
                                    ),
                                  ),
                                  Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                    decoration: BoxDecoration(
                                      color: AppColors.emeraldBg,
                                      borderRadius: BorderRadius.circular(10),
                                    ),
                                    child: Text(
                                      '${p.settledCount}/${p.ordersCount} settled',
                                      style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: AppColors.emeraldDark),
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 10),
                              Row(
                                children: [
                                  Expanded(child: _PayoutMetric('DP Cost (80%)', formatInr(p.dpTotal))),
                                  Expanded(child: _PayoutMetric('Retail Profit', formatInr(p.profitTotal))),
                                ],
                              ),
                              const SizedBox(height: 6),
                              Row(
                                children: [
                                  Expanded(
                                    child: _PayoutMetric(
                                      'Commission (${_commRate.toStringAsFixed(0)}%)',
                                      '+${formatInr(p.commissionTotal)}',
                                      valColor: AppColors.emeraldDark,
                                    ),
                                  ),
                                  Expanded(child: _PayoutMetric('Delivery Fee', formatInr(p.deliveryFeeTotal))),
                                ],
                              ),
                              const Divider(height: 16),
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  const Text('Total Central Payout', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: AppColors.textMuted)),
                                  Text(formatInr(p.totalPayout), style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: AppColors.primary)),
                                ],
                              ),
                            ],
                          ),
                        )),
                ] else ...[
                  // Payment Channel Settlement Card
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
                        const Text(
                          'Payment Channel Settlement',
                          style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: AppColors.textDark),
                        ),
                        const SizedBox(height: 10),
                        GridView.count(
                          shrinkWrap: true,
                          physics: const NeverScrollableScrollPhysics(),
                          crossAxisCount: 2,
                          mainAxisSpacing: 8,
                          crossAxisSpacing: 8,
                          childAspectRatio: 2.6,
                          children: [
                            _ChannelTile('UPI / QR', formatInr(methodTotals['ONLINE_UPI']!), const Color(0xFF2563EB)),
                            _ChannelTile('Cards', formatInr(methodTotals['CREDIT_DEBIT_CARD']!), const Color(0xFF7C3AED)),
                            _ChannelTile('Net Banking', formatInr(methodTotals['NET_BANKING']!), const Color(0xFF059669)),
                            _ChannelTile('COD / Hub', formatInr(methodTotals['CASH_ON_DELIVERY']!), const Color(0xFFD97706)),
                          ],
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),

                  // Period & Status Dropdown Buttons
                  Row(
                    children: [
                      Expanded(
                        child: InkWell(
                          onTap: _openPeriodSheet,
                          borderRadius: BorderRadius.circular(12),
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
                            decoration: BoxDecoration(
                              color: AppColors.surface,
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(color: _period != 'ALL' ? AppColors.primary : AppColors.border),
                            ),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Expanded(
                                  child: Text(
                                    periodDisplay,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      fontSize: 12.5,
                                      fontWeight: FontWeight.w700,
                                      color: _period != 'ALL' ? AppColors.primary : AppColors.textDark,
                                    ),
                                  ),
                                ),
                                const Icon(Icons.keyboard_arrow_down_rounded, size: 18, color: AppColors.primary),
                              ],
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: InkWell(
                          onTap: _openStatusSheet,
                          borderRadius: BorderRadius.circular(12),
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
                            decoration: BoxDecoration(
                              color: AppColors.surface,
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(color: _status != 'ALL' ? AppColors.primary : AppColors.border),
                            ),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Expanded(
                                  child: Text(
                                    statusDisplay,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      fontSize: 12.5,
                                      fontWeight: FontWeight.w700,
                                      color: _status != 'ALL' ? AppColors.primary : AppColors.textDark,
                                    ),
                                  ),
                                ),
                                const Icon(Icons.keyboard_arrow_down_rounded, size: 18, color: AppColors.primary),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),

                  // Search Bar
                  TextField(
                    onChanged: (v) => setState(() => _searchQuery = v),
                    decoration: InputDecoration(
                      hintText: 'Search Order ID, customer, phone, or PIN...',
                      hintStyle: const TextStyle(fontSize: 12.5, color: AppColors.textLight),
                      prefixIcon: const Icon(Icons.search_rounded, size: 19, color: AppColors.textMuted),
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

                  // Transaction Ledger Table matching website
                  Container(
                    decoration: BoxDecoration(
                      color: AppColors.surface,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: AppColors.border),
                    ),
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(16),
                      child: SingleChildScrollView(
                        scrollDirection: Axis.horizontal,
                        child: ConstrainedBox(
                          constraints: BoxConstraints(minWidth: MediaQuery.of(context).size.width - 28),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Container(
                                color: const Color(0xFFF8FAFC),
                                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                                child: const Row(
                                  children: [
                                    SizedBox(
                                      width: 140,
                                      child: Text('ORDER ID', style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: AppColors.textMuted)),
                                    ),
                                    SizedBox(
                                      width: 125,
                                      child: Text('CUSTOMER', style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: AppColors.textMuted)),
                                    ),
                                    SizedBox(
                                      width: 90,
                                      child: Text('AMOUNT', textAlign: TextAlign.right, style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: AppColors.textMuted)),
                                    ),
                                    SizedBox(
                                      width: 95,
                                      child: Text('COMMISSION', textAlign: TextAlign.right, style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: AppColors.textMuted)),
                                    ),
                                    SizedBox(
                                      width: 115,
                                      child: Text('STATUS', textAlign: TextAlign.center, style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: AppColors.textMuted)),
                                    ),
                                  ],
                                ),
                              ),
                              const Divider(height: 1, color: AppColors.border),
                              if (filteredLedger.isEmpty)
                                const Padding(
                                  padding: EdgeInsets.all(24),
                                  child: Text('No transactions match your filters.', style: TextStyle(color: AppColors.textMuted)),
                                )
                              else
                                ...filteredLedger.map((ord) {
                                  final st = _orderStatus(ord);
                                  final isCancelled = _isCancelledOrRefunded(ord);
                                  final amt = double.tryParse('${ord['totalAmount'] ?? 0}') ?? 0.0;
                                  final comm = isCancelled ? 0.0 : ((amt * _commRate / 100) * 100).roundToDouble() / 100;
                                  final ordId = '${ord['orderId'] ?? ord['orderNumber'] ?? ord['id'] ?? ''}';
                                  final dateStr = '${ord['createdAt'] ?? ''}'.split('T').first;
                                  final custName = '${ord['customerName'] ?? ord['customerEmail'] ?? 'Customer'}';

                                  return InkWell(
                                    onTap: () => _showSettlementBreakdown(ord),
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
                                      decoration: const BoxDecoration(
                                        border: Border(bottom: BorderSide(color: AppColors.border)),
                                      ),
                                      child: Row(
                                        children: [
                                          SizedBox(
                                            width: 140,
                                            child: Column(
                                              crossAxisAlignment: CrossAxisAlignment.start,
                                              children: [
                                                Text('#$ordId', maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800, color: AppColors.textDark)),
                                                Text(dateStr.isEmpty ? 'Recent' : dateStr, style: const TextStyle(fontSize: 10.5, color: AppColors.textMuted)),
                                              ],
                                            ),
                                          ),
                                          SizedBox(
                                            width: 125,
                                            child: Text(custName, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: AppColors.textDark)),
                                          ),
                                          SizedBox(
                                            width: 90,
                                            child: Text(formatInr(amt), textAlign: TextAlign.right, style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800, color: AppColors.textDark)),
                                          ),
                                          SizedBox(
                                            width: 95,
                                            child: Text(
                                              isCancelled ? '₹0.00' : '+${formatInr(comm)}',
                                              textAlign: TextAlign.right,
                                              style: TextStyle(
                                                fontSize: 12.5,
                                                fontWeight: FontWeight.w800,
                                                color: isCancelled ? AppColors.rose : AppColors.emeraldDark,
                                              ),
                                            ),
                                          ),
                                          SizedBox(
                                            width: 115,
                                            child: Center(
                                              child: Container(
                                                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                                decoration: BoxDecoration(
                                                  color: isCancelled ? AppColors.roseBg : AppColors.emeraldBg,
                                                  borderRadius: BorderRadius.circular(10),
                                                ),
                                                child: Text(
                                                  st,
                                                  maxLines: 1,
                                                  overflow: TextOverflow.ellipsis,
                                                  style: TextStyle(
                                                    fontSize: 10,
                                                    fontWeight: FontWeight.w800,
                                                    color: isCancelled ? AppColors.rose : AppColors.emeraldDark,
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
                  ),
                ],
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _PayoutGroup {
  final String key;
  final String label;
  final DateTime sortDt;
  int ordersCount = 0;
  int settledCount = 0;
  double dpTotal = 0;
  double profitTotal = 0;
  double commissionTotal = 0;
  double deliveryFeeTotal = 0;
  double totalPayout = 0;

  _PayoutGroup({required this.key, required this.label, required this.sortDt});
}

class _TopSubTab extends StatelessWidget {
  final IconData icon;
  final String label;
  final int badgeCount;
  final bool active;
  final VoidCallback onTap;

  const _TopSubTab({
    required this.icon,
    required this.label,
    this.badgeCount = 0,
    required this.active,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 10),
        decoration: BoxDecoration(
          color: active ? AppColors.primary : AppColors.background,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: active ? AppColors.primary : AppColors.border),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, size: 15, color: active ? Colors.white : AppColors.textDark),
            const SizedBox(width: 6),
            Text(
              label,
              style: TextStyle(
                fontSize: 12.5,
                fontWeight: FontWeight.w800,
                color: active ? Colors.white : AppColors.textDark,
              ),
            ),
            if (badgeCount > 0) ...[
              const SizedBox(width: 6),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
                decoration: BoxDecoration(
                  color: active ? Colors.white : AppColors.primary,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Text(
                  '$badgeCount',
                  style: TextStyle(
                    fontSize: 10.5,
                    fontWeight: FontWeight.w800,
                    color: active ? AppColors.primary : Colors.white,
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _ChannelTile extends StatelessWidget {
  final String label;
  final String value;
  final Color color;

  const _ChannelTile(this.label, this.value, this.color);

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.06),
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: color.withValues(alpha: 0.2)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(label, style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: color)),
          Text(value, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: AppColors.textDark)),
        ],
      ),
    );
  }
}

class _PayoutMetric extends StatelessWidget {
  final String label;
  final String value;
  final Color? valColor;

  const _PayoutMetric(this.label, this.value, {this.valColor});

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: const TextStyle(fontSize: 11, color: AppColors.textMuted)),
        const SizedBox(height: 2),
        Text(value, style: TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: valColor ?? AppColors.textDark)),
      ],
    );
  }
}

class _BreakdownRow extends StatelessWidget {
  final String label;
  final String value;
  final Color? valColor;

  const _BreakdownRow(this.label, this.value, {this.valColor});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: const TextStyle(fontSize: 12.5, color: AppColors.textMuted)),
          Text(value, style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: valColor ?? AppColors.textDark)),
        ],
      ),
    );
  }
}
