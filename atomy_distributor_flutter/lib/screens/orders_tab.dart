import 'dart:convert';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';
import '../services/distributor_api.dart';
import '../theme/app_theme.dart';
import '../widgets/premium_kpi_card.dart';

const List<Map<String, String>> _courierStages = [
  {'value': 'PLACED', 'label': 'PLACED'},
  {'value': 'PROCESSING', 'label': 'PROCESSING'},
  {'value': 'SHIPPED', 'label': 'SHIPPED'},
  {'value': 'OUT_FOR_DELIVERY', 'label': 'OUT FOR DELIVERY'},
  {'value': 'DELIVERED', 'label': 'DELIVERED'},
  {'value': 'CANCELLED', 'label': 'CANCELLED'},
];

const List<Map<String, String>> _pickupStages = [
  {'value': 'PLACED', 'label': 'PLACED'},
  {'value': 'PROCESSING', 'label': 'PREPARING'},
  {'value': 'READY_FOR_PICKUP', 'label': 'READY FOR PICKUP'},
  {'value': 'DELIVERED', 'label': 'DELIVERED (OTP)'},
  {'value': 'CANCELLED', 'label': 'CANCELLED'},
];

class _OrderSla {
  final bool isDelayed;
  final bool isDone;
  final bool isCancelled;
  final String targetDateStr;
  final String label;

  const _OrderSla({
    this.isDelayed = false,
    this.isDone = false,
    this.isCancelled = false,
    this.targetDateStr = '',
    this.label = 'On Schedule',
  });
}

class _StatusPalette {
  final Color bg;
  final Color border;
  final Color text;

  const _StatusPalette(this.bg, this.border, this.text);
}

class OrdersTab extends StatefulWidget {
  final String distributorId;
  final Map<String, dynamic> distributor;
  final List<Map<String, dynamic>> orders;
  final String? focusOrderId;
  final VoidCallback? onClearFocusOrder;
  final VoidCallback onRefresh;

  const OrdersTab({
    super.key,
    required this.distributorId,
    this.distributor = const {},
    required this.orders,
    this.focusOrderId,
    this.onClearFocusOrder,
    required this.onRefresh,
  });

  @override
  State<OrdersTab> createState() => _OrdersTabState();
}

class _OrdersTabState extends State<OrdersTab> {
  String _filter = 'ALL'; // ALL, PENDING, PICKUP, COURIER, DELIVERED
  String _search = '';
  String _periodFilter = 'ALL'; // ALL, TODAY, YESTERDAY, WEEK, MONTH, 30DAYS
  DateTime? _selectedDate;
  String _timeFilter = 'ALL'; // ALL, MORNING, AFTERNOON, EVENING, NIGHT
  Map<String, dynamic>? _selectedOrder;
  String? _busyId;
  final _searchController = TextEditingController();
  final _hScrollController = ScrollController();
  final _vScrollController = ScrollController();

  bool get _hasAdvancedFilter =>
      _periodFilter != 'ALL' || _selectedDate != null || _timeFilter != 'ALL';

  bool _matchesDateTimeFilters(Map<String, dynamic> o) {
    if (!_hasAdvancedFilter) return true;
    final dt = _parseDate(o['createdAt']);
    if (dt == null) return false;
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final orderDay = DateTime(dt.year, dt.month, dt.day);

    if (_selectedDate != null) {
      final target = DateTime(_selectedDate!.year, _selectedDate!.month, _selectedDate!.day);
      if (orderDay != target) return false;
    } else if (_periodFilter != 'ALL') {
      switch (_periodFilter) {
        case 'TODAY':
          if (orderDay != today) return false;
          break;
        case 'YESTERDAY':
          if (orderDay != today.subtract(const Duration(days: 1))) return false;
          break;
        case 'WEEK':
          if (orderDay.isBefore(today.subtract(const Duration(days: 6)))) return false;
          break;
        case 'MONTH':
          if (dt.year != now.year || dt.month != now.month) return false;
          break;
        case '30DAYS':
          if (orderDay.isBefore(today.subtract(const Duration(days: 29)))) return false;
          break;
      }
    }

    if (_timeFilter != 'ALL') {
      final h = dt.hour;
      switch (_timeFilter) {
        case 'MORNING':
          if (h < 6 || h >= 12) return false;
          break;
        case 'AFTERNOON':
          if (h < 12 || h >= 17) return false;
          break;
        case 'EVENING':
          if (h < 17 || h >= 21) return false;
          break;
        case 'NIGHT':
          if (h >= 6 && h < 21) return false;
          break;
      }
    }
    return true;
  }

  String _periodLabel(String id) {
    switch (id) {
      case 'TODAY':
        return 'Today';
      case 'YESTERDAY':
        return 'Yesterday';
      case 'WEEK':
        return 'Last 7 Days';
      case 'MONTH':
        return 'This Month';
      case '30DAYS':
        return 'Last 30 Days';
      default:
        return 'All Time';
    }
  }

  String _timeLabel(String id) {
    switch (id) {
      case 'MORNING':
        return 'Morning (6 AM–12 PM)';
      case 'AFTERNOON':
        return 'Afternoon (12–5 PM)';
      case 'EVENING':
        return 'Evening (5–9 PM)';
      case 'NIGHT':
        return 'Night (9 PM–6 AM)';
      default:
        return 'All Day';
    }
  }

  Future<void> _showOrderFilterSheet() async {
    String period = _periodFilter;
    DateTime? date = _selectedDate;
    String time = _timeFilter;

    await showDialog<void>(
      context: context,
      barrierColor: Colors.black.withValues(alpha: 0.35),
      builder: (ctx) => Dialog(
        backgroundColor: Colors.white,
        insetPadding: const EdgeInsets.symmetric(horizontal: 24, vertical: 24),
        elevation: 14,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        child: StatefulBuilder(
          builder: (ctx, setSheetState) => ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 340),
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        const Icon(Icons.filter_alt_outlined, color: AppColors.primary, size: 18),
                        const SizedBox(width: 6),
                        const Expanded(
                          child: Text(
                            'Filter Orders',
                            style: TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.w800,
                              color: AppColors.textDark,
                            ),
                          ),
                        ),
                        TextButton(
                          style: TextButton.styleFrom(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                            minimumSize: Size.zero,
                            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                          ),
                          onPressed: () {
                            setSheetState(() {
                              period = 'ALL';
                              date = null;
                              time = 'ALL';
                            });
                          },
                          child: const Text(
                            'Reset',
                            style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                          ),
                        ),
                        IconButton(
                          visualDensity: VisualDensity.compact,
                          padding: EdgeInsets.zero,
                          constraints: const BoxConstraints(minWidth: 28, minHeight: 28),
                          onPressed: () => Navigator.of(ctx).pop(),
                          icon: const Icon(Icons.close_rounded, size: 18, color: AppColors.textMuted),
                        ),
                      ],
                    ),
                    const Divider(height: 14, color: Color(0xFFE2E8F0)),
                    const Text(
                      'PERIOD WISE',
                      style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w800,
                        color: AppColors.textMuted,
                        letterSpacing: 0.4,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: [
                        for (final id in ['ALL', 'TODAY', 'YESTERDAY', 'WEEK', 'MONTH', '30DAYS'])
                          ChoiceChip(
                            showCheckmark: false,
                            visualDensity: VisualDensity.compact,
                            materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                            label: Text(_periodLabel(id)),
                            selected: period == id && date == null,
                            selectedColor: AppColors.primary,
                            side: BorderSide(
                              color: (period == id && date == null)
                                  ? AppColors.primary
                                  : AppColors.border,
                            ),
                            labelStyle: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              color: (period == id && date == null)
                                  ? Colors.white
                                  : AppColors.textDark,
                            ),
                            onSelected: (_) {
                              setSheetState(() {
                                period = id;
                                date = null;
                              });
                            },
                          ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    const Text(
                      'DATE WISE',
                      style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w800,
                        color: AppColors.textMuted,
                        letterSpacing: 0.4,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Row(
                      children: [
                        Expanded(
                          child: OutlinedButton.icon(
                            onPressed: () async {
                              var tempDate = date ?? DateTime.now();
                              final picked = await showDialog<DateTime>(
                                context: ctx,
                                barrierColor: Colors.black.withValues(alpha: 0.35),
                                builder: (dCtx) => Dialog(
                                  backgroundColor: Colors.white,
                                  insetPadding: const EdgeInsets.symmetric(horizontal: 28, vertical: 40),
                                  elevation: 14,
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(20),
                                  ),
                                  child: ConstrainedBox(
                                    constraints: const BoxConstraints(maxWidth: 320),
                                    child: Padding(
                                      padding: const EdgeInsets.fromLTRB(10, 12, 10, 8),
                                      child: Column(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          const Padding(
                                            padding: EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                            child: Row(
                                              children: [
                                                Icon(Icons.calendar_month_rounded, size: 17, color: AppColors.primary),
                                                SizedBox(width: 6),
                                                Text(
                                                  'Select Date',
                                                  style: TextStyle(
                                                    fontSize: 14.5,
                                                    fontWeight: FontWeight.w800,
                                                    color: AppColors.textDark,
                                                  ),
                                                ),
                                              ],
                                            ),
                                          ),
                                          Theme(
                                            data: Theme.of(dCtx).copyWith(
                                              colorScheme: const ColorScheme.light(
                                                primary: AppColors.primary,
                                                onPrimary: Colors.white,
                                                surface: Colors.white,
                                                onSurface: AppColors.textDark,
                                              ),
                                            ),
                                            child: SizedBox(
                                              height: 270,
                                              child: CalendarDatePicker(
                                                initialDate: tempDate,
                                                firstDate: DateTime(2024),
                                                lastDate: DateTime.now().add(const Duration(days: 30)),
                                                onDateChanged: (d) => tempDate = d,
                                              ),
                                            ),
                                          ),
                                          Padding(
                                            padding: const EdgeInsets.symmetric(horizontal: 6),
                                            child: Row(
                                              mainAxisAlignment: MainAxisAlignment.end,
                                              children: [
                                                TextButton(
                                                  onPressed: () => Navigator.of(dCtx).pop(),
                                                  child: const Text(
                                                    'Cancel',
                                                    style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700),
                                                  ),
                                                ),
                                                const SizedBox(width: 4),
                                                ElevatedButton(
                                                  onPressed: () => Navigator.of(dCtx).pop(tempDate),
                                                  style: ElevatedButton.styleFrom(
                                                    backgroundColor: AppColors.primary,
                                                    foregroundColor: Colors.white,
                                                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                                                    minimumSize: Size.zero,
                                                    tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                                                    shape: RoundedRectangleBorder(
                                                      borderRadius: BorderRadius.circular(10),
                                                    ),
                                                  ),
                                                  child: const Text(
                                                    'OK',
                                                    style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800),
                                                  ),
                                                ),
                                              ],
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                ),
                              );
                              if (picked != null) {
                                setSheetState(() {
                                  date = picked;
                                  period = 'ALL';
                                });
                              }
                            },
                            icon: const Icon(Icons.calendar_today_rounded, size: 14),
                            label: Text(
                              date != null
                                  ? DateFormat('d MMM yyyy').format(date!)
                                  : 'Select Specific Date',
                              style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700),
                            ),
                            style: OutlinedButton.styleFrom(
                              foregroundColor: AppColors.primary,
                              side: const BorderSide(color: AppColors.primaryBorder),
                              padding: const EdgeInsets.symmetric(vertical: 9),
                              minimumSize: Size.zero,
                              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                            ),
                          ),
                        ),
                        if (date != null) ...[
                          const SizedBox(width: 6),
                          IconButton(
                            visualDensity: VisualDensity.compact,
                            padding: EdgeInsets.zero,
                            constraints: const BoxConstraints(minWidth: 30, minHeight: 30),
                            onPressed: () => setSheetState(() => date = null),
                            icon: const Icon(Icons.close_rounded, size: 18, color: AppColors.rose),
                            tooltip: 'Clear date',
                          ),
                        ],
                      ],
                    ),
                    const SizedBox(height: 12),
                    const Text(
                      'TIME WISE',
                      style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w800,
                        color: AppColors.textMuted,
                        letterSpacing: 0.4,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: [
                        for (final id in ['ALL', 'MORNING', 'AFTERNOON', 'EVENING', 'NIGHT'])
                          ChoiceChip(
                            showCheckmark: false,
                            visualDensity: VisualDensity.compact,
                            materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                            label: Text(_timeLabel(id)),
                            selected: time == id,
                            selectedColor: AppColors.primary,
                            side: BorderSide(
                              color: time == id ? AppColors.primary : AppColors.border,
                            ),
                            labelStyle: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              color: time == id ? Colors.white : AppColors.textDark,
                            ),
                            onSelected: (_) => setSheetState(() => time = id),
                          ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton(
                        onPressed: () {
                          setState(() {
                            _periodFilter = period;
                            _selectedDate = date;
                            _timeFilter = time;
                          });
                          Navigator.of(ctx).pop();
                        },
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.primary,
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(vertical: 11),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                        ),
                        child: const Text(
                          'Apply Filters',
                          style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800),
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
  }

  @override
  void dispose() {
    _searchController.dispose();
    _hScrollController.dispose();
    _vScrollController.dispose();
    super.dispose();
  }

  @override
  void didUpdateWidget(covariant OrdersTab oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.focusOrderId != null &&
        widget.focusOrderId != oldWidget.focusOrderId &&
        widget.focusOrderId!.isNotEmpty) {
      for (final o in widget.orders) {
        if (_orderId(o) == widget.focusOrderId) {
          _selectedOrder = o;
          break;
        }
      }
      WidgetsBinding.instance.addPostFrameCallback((_) {
        widget.onClearFocusOrder?.call();
      });
    }
    if (_selectedOrder != null) {
      final selId = _orderId(_selectedOrder!);
      for (final o in widget.orders) {
        if (_orderId(o) == selId) {
          _selectedOrder = {..._selectedOrder!, ...o};
          break;
        }
      }
    }
  }

  String _orderId(Map<String, dynamic> o) =>
      '${o['orderId'] ?? o['orderNumber'] ?? o['id'] ?? ''}';

  String _orderStatus(Map<String, dynamic> o) =>
      '${o['orderStatus'] ?? o['status'] ?? 'PLACED'}'.toUpperCase().trim();

  bool _isDelivered(Map<String, dynamic> o) {
    final st = _orderStatus(o);
    final pk = '${o['pickupStatus'] ?? ''}'.toUpperCase().trim();
    if (pk == 'COLLECTED' || pk == 'DELIVERED') return true;
    if (st == 'OUT_FOR_DELIVERY' || st.contains('OUT_FOR')) return false;
    return st == 'DELIVERED' || st == 'COLLECTED';
  }

  int _stepIndex(Map<String, dynamic> o) {
    final st = _orderStatus(o);
    final pk = '${o['pickupStatus'] ?? ''}'.toUpperCase();
    final isPickup = '${o['fulfillmentType'] ?? ''}'.toUpperCase() == 'STORE_PICKUP';
    if (st.contains('CANCEL')) return -1;
    if (_isDelivered(o)) return isPickup ? 3 : 4;
    if (!isPickup && (st == 'OUT_FOR_DELIVERY' || st.contains('OUT_FOR'))) {
      return 3;
    }
    if (st == 'SHIPPED' ||
        st == 'READY_FOR_PICKUP' ||
        pk == 'READY_FOR_PICKUP') {
      return 2;
    }
    if (st == 'PROCESSING' || st == 'PREPARING') return 1;
    return 0;
  }

  _StatusPalette _statusPalette(String status) {
    final st = status.toUpperCase();
    if (st == 'DELIVERED' || st == 'COLLECTED') {
      return const _StatusPalette(
        AppColors.emeraldBg,
        AppColors.emeraldBorder,
        AppColors.emeraldDark,
      );
    }
    if (st.contains('CANCEL') || st.contains('REFUND')) {
      return const _StatusPalette(
        AppColors.roseBg,
        AppColors.roseBorder,
        AppColors.rose,
      );
    }
    if (st.contains('SHIP') || st.contains('OUT_FOR') || st.contains('READY')) {
      return const _StatusPalette(
        AppColors.primaryLight,
        AppColors.primaryBorder,
        AppColors.primary,
      );
    }
    return const _StatusPalette(
      AppColors.amberBg,
      AppColors.amberBorder,
      AppColors.amber,
    );
  }

  DateTime? _parseDate(dynamic raw) {
    if (raw == null) return null;
    final s = '$raw'.trim();
    if (s.isEmpty) return null;
    return DateTime.tryParse(s)?.toLocal();
  }

  String _formatDateShort(dynamic raw) {
    final d = _parseDate(raw);
    if (d == null) return raw == null ? 'Recent' : '$raw'.split('T').first;
    return DateFormat('d MMM yyyy').format(d);
  }

  String _formatTimeOnly(dynamic raw) {
    final d = _parseDate(raw);
    if (d == null) return '';
    return DateFormat('hh:mm a').format(d).toLowerCase();
  }

  String _formatDateTimeIST(dynamic raw) {
    final d = _parseDate(raw);
    if (d == null) return raw == null ? 'Recent' : '$raw';
    return DateFormat('d MMM, hh:mm a').format(d);
  }

  _OrderSla _getOrderSla(Map<String, dynamic> ord) {
    final st = _orderStatus(ord);
    final base = _parseDate(ord['createdAt']) ?? DateTime.now();
    final text = '${ord['shippingAddress'] ?? ''} ${ord['city'] ?? ''} ${ord['state'] ?? ''}'
        .toLowerCase();
    final isRemote = RegExp(
      r'forest|mountain|hills?|ghat|ooty|nilgiris|kodaikanal|yercaud|munnar|wayanad|shimla|manali|ladakh',
    ).hasMatch(text);
    final target = base.add(Duration(hours: isRemote ? 72 : 48));
    final targetDateStr =
        '${DateFormat('d MMM yyyy').format(target)}, ${DateFormat('hh:mm a').format(target).toLowerCase()}';

    if (_isDelivered(ord)) {
      return _OrderSla(isDone: true, targetDateStr: targetDateStr, label: 'Delivered');
    }
    if (st.contains('CANCEL')) {
      return _OrderSla(isCancelled: true, targetDateStr: targetDateStr, label: 'Cancelled');
    }
    final now = DateTime.now();
    final diff = now.difference(target);
    if (diff.inMilliseconds > 0) {
      final overHours = diff.inHours < 1 ? 1 : diff.inHours;
      final overLabel =
          overHours < 48 ? '${overHours}h' : '${overHours ~/ 24}d ${overHours % 24}h';
      return _OrderSla(
        isDelayed: true,
        targetDateStr: targetDateStr,
        label: 'Overdue ($overLabel)',
      );
    }
    final rem = target.difference(now);
    final remHours = rem.inHours;
    final remMins = rem.inMinutes % 60;
    return _OrderSla(
      targetDateStr: targetDateStr,
      label: rem.inMinutes < 1 ? 'Due now' : '${remHours}h ${remMins}m left',
    );
  }

  List<Map<String, dynamic>> _parseCheckpoints(Map<String, dynamic> ord) {
    final tracking = ord['tracking'] is Map<String, dynamic>
        ? ord['tracking'] as Map<String, dynamic>
        : <String, dynamic>{};
    if (tracking['events'] is List && (tracking['events'] as List).isNotEmpty) {
      return (tracking['events'] as List).whereType<Map<String, dynamic>>().toList();
    }
    if (tracking['checkpoints'] is List && (tracking['checkpoints'] as List).isNotEmpty) {
      return (tracking['checkpoints'] as List).whereType<Map<String, dynamic>>().toList();
    }
    if (tracking['checkpointsJson'] is String &&
        (tracking['checkpointsJson'] as String).isNotEmpty) {
      try {
        final decoded = jsonDecode(tracking['checkpointsJson'] as String);
        if (decoded is List) {
          return decoded.whereType<Map<String, dynamic>>().toList();
        }
      } catch (_) {}
    }
    if (ord['trackingHistory'] is List && (ord['trackingHistory'] as List).isNotEmpty) {
      return (ord['trackingHistory'] as List).whereType<Map<String, dynamic>>().toList();
    }
    return [];
  }

  String? _buildDirectionsUrl(Map<String, dynamic> ord) {
    final rawStreet = ord['shippingAddress'] is String
        ? (ord['shippingAddress'] as String).trim()
        : ord['shippingAddress'] is Map
            ? '${ord['shippingAddress']['address'] ?? ord['shippingAddress']['street'] ?? ''}'
                .trim()
            : '';
    final city = '${ord['city'] ?? widget.distributor['city'] ?? ''}'.trim();
    final state = '${ord['state'] ?? widget.distributor['state'] ?? ''}'.trim();
    final pin = '${ord['pincode'] ?? widget.distributor['primaryPincode'] ?? ''}'.trim();
    final destParts = [
      if (rawStreet.length >= 3) rawStreet,
      if (city.isNotEmpty) city,
      if (state.isNotEmpty) state,
      if (pin.isNotEmpty) pin,
      'India',
    ];
    if (destParts.length <= 1) return null;
    final destQuery = destParts.join(', ');
    final hubAddr = '${widget.distributor['hubAddress'] ?? ''}'.trim();
    final originParts = [
      if (hubAddr.isNotEmpty) hubAddr,
      if (city.isNotEmpty) city,
      if (state.isNotEmpty) state,
      if (pin.isNotEmpty) pin,
      'India',
    ];
    final origin = Uri.encodeQueryComponent(originParts.join(', '));
    final dest = Uri.encodeQueryComponent(destQuery);
    return 'https://www.google.com/maps/dir/?api=1&origin=$origin&destination=$dest&travelmode=driving';
  }

  Future<void> _openMaps(Map<String, dynamic> ord) async {
    final url = _buildDirectionsUrl(ord);
    if (url == null) return;
    final uri = Uri.parse(url);
    final ok = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (!ok && mounted) {
      _toast('Unable to open Google Maps');
    }
  }

  void _toast(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
  }

  Future<void> _updateStatus(Map<String, dynamic> order, String nextStatus) async {
    final id = _orderId(order);
    if (id.isEmpty) return;
    setState(() => _busyId = id);
    try {
      await DistributorApi.updateOrderStatus(id, widget.distributorId, nextStatus);
      if (mounted) {
        setState(() {
          if (_selectedOrder != null && _orderId(_selectedOrder!) == id) {
            _selectedOrder = {..._selectedOrder!, 'orderStatus': nextStatus};
          }
        });
        _toast('Order #$id updated to $nextStatus');
      }
      widget.onRefresh();
    } catch (e) {
      _toast(e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busyId = null);
    }
  }

  Future<void> _markPickupReady(String id) async {
    setState(() => _busyId = id);
    try {
      await DistributorApi.updatePickupStatus(id, widget.distributorId, 'READY_FOR_PICKUP');
      if (mounted) {
        setState(() {
          if (_selectedOrder != null && _orderId(_selectedOrder!) == id) {
            _selectedOrder = {
              ..._selectedOrder!,
              'pickupStatus': 'READY_FOR_PICKUP',
              'orderStatus': 'READY_FOR_PICKUP',
            };
          }
        });
        _toast('Order #$id marked Ready for Pickup');
      }
      widget.onRefresh();
    } catch (e) {
      _toast(e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busyId = null);
    }
  }

  Future<void> _markCashPaid(String id) async {
    setState(() => _busyId = id);
    try {
      await DistributorApi.updatePaymentStatus(id, widget.distributorId, paymentStatus: 'PAID');
      if (mounted) {
        setState(() {
          if (_selectedOrder != null && _orderId(_selectedOrder!) == id) {
            _selectedOrder = {..._selectedOrder!, 'paymentStatus': 'PAID'};
          }
        });
        _toast('Cash payment confirmed (PAID) for #$id!');
      }
      widget.onRefresh();
    } catch (e) {
      _toast(e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busyId = null);
    }
  }

  Future<void> _quickRefund(String id) async {
    setState(() => _busyId = id);
    try {
      await DistributorApi.processRefund(id, widget.distributorId);
      if (mounted) {
        setState(() {
          if (_selectedOrder != null && _orderId(_selectedOrder!) == id) {
            _selectedOrder = {
              ..._selectedOrder!,
              'orderStatus': 'CANCELLED',
              'paymentStatus': 'REFUNDED',
            };
          }
        });
        _toast('Refund processed for #$id');
      }
      widget.onRefresh();
    } catch (e) {
      _toast(e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busyId = null);
    }
  }

  Future<void> _quickReplacement(String id) async {
    setState(() => _busyId = id);
    try {
      await DistributorApi.processReplacement(id, widget.distributorId);
      _toast('Replacement issued for #$id');
      widget.onRefresh();
    } catch (e) {
      _toast(e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busyId = null);
    }
  }

  Future<void> _showOtpModal(Map<String, dynamic> ord) async {
    final id = _orderId(ord);
    final pinCtrl = TextEditingController();
    var verifying = false;
    var sending = false;
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Padding(
          padding: EdgeInsets.fromLTRB(
            18,
            18,
            18,
            MediaQuery.of(ctx).viewInsets.bottom + 24,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Expanded(
                    child: Text(
                      'Customer Handover PIN Verification',
                      style: TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w800,
                        color: AppColors.textDark,
                      ),
                    ),
                  ),
                  IconButton(
                    onPressed: () => Navigator.of(ctx).pop(),
                    icon: const Icon(Icons.close, color: AppColors.textMuted),
                  ),
                ],
              ),
              Text(
                'Order #$id • Ask the customer for their 4-digit personal PIN to verify & mark delivered.',
                style: const TextStyle(fontSize: 12.5, color: AppColors.textMuted),
              ),
              const SizedBox(height: 14),
              TextField(
                controller: pinCtrl,
                keyboardType: TextInputType.number,
                maxLength: 6,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 22,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 8,
                ),
                decoration: InputDecoration(
                  hintText: '0000',
                  counterText: '',
                  filled: true,
                  fillColor: const Color(0xFFF8FAFC),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(14),
                    borderSide: const BorderSide(color: AppColors.border),
                  ),
                ),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: sending
                          ? null
                          : () async {
                              setModalState(() => sending = true);
                              try {
                                await DistributorApi.sendPickupOtp(id, widget.distributorId);
                                _toast('Pickup OTP sent to customer email!');
                              } catch (e) {
                                _toast(e.toString().replaceFirst('Exception: ', ''));
                              } finally {
                                if (ctx.mounted) setModalState(() => sending = false);
                              }
                            },
                      icon: const Icon(Icons.email_outlined, size: 16),
                      label: Text(sending ? 'Sending...' : 'Send OTP'),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    flex: 2,
                    child: ElevatedButton(
                      onPressed: verifying
                          ? null
                          : () async {
                              final code = pinCtrl.text.trim();
                              if (code.length < 4) {
                                _toast("Please enter the customer's 4-digit PIN.");
                                return;
                              }
                              var popped = false;
                              setModalState(() => verifying = true);
                              try {
                                await DistributorApi.verifyPickupOtp(
                                  id,
                                  code,
                                  widget.distributorId,
                                );
                                FocusManager.instance.primaryFocus?.unfocus();
                                if (ctx.mounted) {
                                  popped = true;
                                  Navigator.of(ctx).pop();
                                }
                                if (mounted) {
                                  setState(() {
                                    if (_selectedOrder != null &&
                                        _orderId(_selectedOrder!) == id) {
                                      _selectedOrder = {
                                        ..._selectedOrder!,
                                        'orderStatus': 'DELIVERED',
                                        'pickupStatus': 'COLLECTED',
                                      };
                                    }
                                  });
                                }
                                _toast('Order #$id verified & handed over!');
                                widget.onRefresh();
                              } catch (e) {
                                _toast(e.toString().replaceFirst('Exception: ', ''));
                              } finally {
                                if (!popped && ctx.mounted) {
                                  setModalState(() => verifying = false);
                                }
                              }
                            },
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.primary,
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(vertical: 13),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                      child: Text(verifying ? 'Verifying...' : 'Verify PIN & Complete'),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
    WidgetsBinding.instance.addPostFrameCallback((_) {
      pinCtrl.dispose();
    });
  }

  Future<void> _showLiveTrackingModal(Map<String, dynamic> ord) async {
    final id = _orderId(ord);
    final isPickup = '${ord['fulfillmentType'] ?? ''}'.toUpperCase() == 'STORE_PICKUP';
    final isDelivered = _isDelivered(ord);
    final isCancelled = _orderStatus(ord).contains('CANCEL');
    final tracking = ord['tracking'] is Map<String, dynamic>
        ? ord['tracking'] as Map<String, dynamic>
        : <String, dynamic>{};
    final checkpoints = _parseCheckpoints(ord);

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
      builder: (ctx) => DraggableScrollableSheet(
        expand: false,
        initialChildSize: 0.78,
        maxChildSize: 0.92,
        minChildSize: 0.45,
        builder: (ctx, scrollCtrl) => ListView(
          controller: scrollCtrl,
          padding: const EdgeInsets.fromLTRB(18, 12, 18, 28),
          children: [
            Center(
              child: Container(
                width: 40,
                height: 4,
                margin: const EdgeInsets.only(bottom: 12),
                decoration: BoxDecoration(
                  color: const Color(0xFFCBD5E1),
                  borderRadius: BorderRadius.circular(4),
                ),
              ),
            ),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text(
                  'Live Order Tracking',
                  style: TextStyle(
                    fontSize: 17,
                    fontWeight: FontWeight.w800,
                    color: AppColors.textDark,
                  ),
                ),
                IconButton(
                  onPressed: () => Navigator.of(ctx).pop(),
                  icon: const Icon(Icons.close, color: AppColors.textMuted),
                ),
              ],
            ),
            Text(
              'Order #$id',
              style: const TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w700,
                color: AppColors.textMuted,
              ),
            ),
            const SizedBox(height: 12),
            if (!isDelivered && !isCancelled)
              Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: Row(
                  children: [
                    if (!isPickup) ...[
                      Expanded(
                        child: ElevatedButton.icon(
                          onPressed: () => _openMaps(ord),
                          icon: const Icon(Icons.navigation_rounded, size: 15),
                          label: const Text(
                            'Get Directions',
                            style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                          ),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: const Color(0xFF0284C7),
                            foregroundColor: Colors.white,
                            padding: const EdgeInsets.symmetric(vertical: 10),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(10),
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                    ],
                    Expanded(
                      child: ElevatedButton.icon(
                        onPressed: () {
                          Navigator.of(ctx).pop();
                          _showOtpModal(ord);
                        },
                        icon: const Icon(Icons.key_rounded, size: 15),
                        label: const Text(
                          'Verify PIN & Deliver',
                          style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                        ),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFF16A34A),
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(vertical: 10),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(10),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            _buildVerticalStepper(ord),
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: const Color(0xFFF8FAFC),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppColors.border),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _TrackInfoLine(
                    label: 'Mode',
                    value: isPickup
                        ? 'Regional Hub Self-Pickup'
                        : '${tracking['courierPartner'] ?? ord['courierName'] ?? 'Blue Dart Express'}',
                  ),
                  _TrackInfoLine(
                    label: 'Tracking / Ref',
                    value:
                        '${tracking['trackingNumber'] ?? ord['trackingNumber'] ?? 'PICKUP-$id'}',
                  ),
                  _TrackInfoLine(
                    label: 'Location',
                    value:
                        '${tracking['currentLocation'] ?? ord['hubAddress'] ?? '${widget.distributor['city'] ?? ord['city'] ?? 'Regional'} Hub'}',
                  ),
                  _TrackInfoLine(
                    label: 'Est. Delivery',
                    value:
                        '${tracking['estimatedDelivery'] ?? ord['estimatedDelivery'] ?? 'Within 2 Days'}',
                    isLast: true,
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            const Text(
              'Live Checkpoints',
              style: TextStyle(
                fontSize: 14,
                fontWeight: FontWeight.w800,
                color: AppColors.textDark,
              ),
            ),
            const SizedBox(height: 10),
            if (checkpoints.isEmpty)
              _CheckpointRow(
                status: _orderStatus(ord),
                location:
                    '${tracking['currentLocation'] ?? 'Order active at Regional Hub'}',
                note: _formatDateTimeIST(tracking['updatedAt'] ?? ord['createdAt']),
                active: true,
              )
            else
              ...checkpoints.reversed.toList().asMap().entries.map((entry) {
                final idx = entry.key;
                final cp = entry.value;
                return _CheckpointRow(
                  status: '${cp['status'] ?? _orderStatus(ord)}',
                  time: _formatDateTimeIST(cp['timestamp']),
                  location: '${cp['location'] ?? ''}',
                  note: '${cp['note'] ?? ''}',
                  active: idx == 0,
                );
              }),
          ],
        ),
      ),
    );
  }

  Future<void> _showEditTrackingModal(Map<String, dynamic> ord) async {
    final id = _orderId(ord);
    final tracking = ord['tracking'] is Map<String, dynamic>
        ? ord['tracking'] as Map<String, dynamic>
        : <String, dynamic>{};
    final isPickup = '${ord['fulfillmentType'] ?? ''}'.toUpperCase() == 'STORE_PICKUP';

    final defaultPartner =
        '${tracking['courierPartner'] ?? ord['courierName'] ?? widget.distributor['defaultCourierPartner'] ?? 'Blue Dart Express'}';
    final distName = '${widget.distributor['businessName'] ?? ord['assignedDistributorName'] ?? ''}';
    final city = '${widget.distributor['city'] ?? ord['city'] ?? 'Regional'}';
    final pin = '${widget.distributor['primaryPincode'] ?? ord['pincode'] ?? ''}';
    final defaultLoc = tracking['currentLocation'] != null &&
            '${tracking['currentLocation']}'.isNotEmpty
        ? '${tracking['currentLocation']}'
        : '${distName.isNotEmpty ? '$distName — ' : ''}$city Logistics Hub${pin.isNotEmpty ? ' (PIN: $pin)' : ''}';

    String courier = defaultPartner;
    String status = _orderStatus(ord);
    final courierCtrl = TextEditingController(text: defaultPartner);
    final numberCtrl = TextEditingController(
      text: '${tracking['trackingNumber'] ?? ord['trackingNumber'] ?? ''}',
    );
    final locCtrl = TextEditingController(text: defaultLoc);
    final estCtrl = TextEditingController(
      text: '${tracking['estimatedDelivery'] ?? ord['estimatedDelivery'] ?? 'Within 2 Days (Nearby Hub)'}',
    );
    var saving = false;

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Padding(
          padding: EdgeInsets.fromLTRB(
            18,
            14,
            18,
            MediaQuery.of(ctx).viewInsets.bottom + 24,
          ),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      'Live Shipment Tracking',
                      style: TextStyle(
                        fontSize: 16.5,
                        fontWeight: FontWeight.w800,
                        color: AppColors.textDark,
                      ),
                    ),
                    IconButton(
                      onPressed: () => Navigator.of(ctx).pop(),
                      icon: const Icon(Icons.close, color: AppColors.textMuted),
                    ),
                  ],
                ),
                Text(
                  'Order #$id',
                  style: const TextStyle(fontSize: 12.5, color: AppColors.textMuted),
                ),
                if (!isPickup) ...[
                  const SizedBox(height: 10),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      onPressed: () => _openMaps(ord),
                      icon: const Icon(Icons.navigation_rounded, size: 15),
                      label: const Text(
                        'Get Directions to Customer (Google Maps)',
                        style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                      ),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF0284C7),
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(vertical: 10),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(10),
                        ),
                      ),
                    ),
                  ),
                ],
                const SizedBox(height: 12),
                const Text(
                  'Courier Partner',
                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 6),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: ['Blue Dart Express', 'Delhivery', 'DTDC'].map((cp) {
                    final active = courier == cp;
                    return ChoiceChip(
                      label: Text(
                        cp,
                        style: TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w700,
                          color: active ? Colors.white : AppColors.textDark,
                        ),
                      ),
                      selected: active,
                      selectedColor: AppColors.primary,
                      onSelected: (_) {
                        setModalState(() {
                          courier = cp;
                          courierCtrl.text = cp;
                        });
                      },
                    );
                  }).toList(),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: courierCtrl,
                  onChanged: (v) => courier = v,
                  decoration: _inputDeco('Blue Dart Express'),
                ),
                const SizedBox(height: 10),
                const Text(
                  'AWB / Tracking ID',
                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 5),
                TextField(
                  controller: numberCtrl,
                  decoration: _inputDeco('e.g. BD504029587IN'),
                ),
                const SizedBox(height: 10),
                const Text(
                  'Current Hub / Checkpoint Location',
                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 5),
                TextField(
                  controller: locCtrl,
                  decoration: _inputDeco('e.g. Krishnagiri Logistics Hub'),
                ),
                const SizedBox(height: 10),
                const Text(
                  'Estimated Delivery',
                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 5),
                TextField(
                  controller: estCtrl,
                  decoration: _inputDeco('Within 2 Days (Nearby Hub)'),
                ),
                const SizedBox(height: 10),
                const Text(
                  'Shipment Status',
                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 5),
                DropdownButtonFormField<String>(
                  initialValue: _courierStages.any((s) => s['value'] == status)
                      ? status
                      : 'SHIPPED',
                  decoration: _inputDeco('Status'),
                  items: _courierStages
                      .map(
                        (s) => DropdownMenuItem(
                          value: s['value'],
                          child: Text(s['label']!),
                        ),
                      )
                      .toList(),
                  onChanged: (v) {
                    if (v != null) setModalState(() => status = v);
                  },
                ),
                const SizedBox(height: 16),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: saving
                        ? null
                        : () async {
                            if (status == 'DELIVERED' && !_isDelivered(ord)) {
                              FocusManager.instance.primaryFocus?.unfocus();
                              if (ctx.mounted) Navigator.of(ctx).pop();
                              WidgetsBinding.instance.addPostFrameCallback((_) {
                                if (mounted) {
                                  _showOtpModal(ord);
                                  _toast(
                                    "Please verify the customer's 4-digit PIN to mark DELIVERED.",
                                  );
                                }
                              });
                              return;
                            }
                            var popped = false;
                            setModalState(() => saving = true);
                            final partner = courierCtrl.text.trim().isNotEmpty
                                ? courierCtrl.text.trim()
                                : 'Blue Dart Express';
                            final loc = locCtrl.text.trim();
                            final numStr = numberCtrl.text.trim();
                            final est = estCtrl.text.trim().isNotEmpty
                                ? estCtrl.text.trim()
                                : 'Within 2 Days (Nearby Hub)';
                            try {
                              await DistributorApi.updateOrderTracking(
                                id,
                                widget.distributorId,
                                {
                                  'courierPartner': partner,
                                  'courierName': partner,
                                  'trackingNumber': numStr,
                                  'initialLocation': loc,
                                  'currentLocation': loc,
                                  'estimatedDelivery': est,
                                  'currentStatus': status,
                                  'orderStatus': status,
                                },
                              );
                              FocusManager.instance.primaryFocus?.unfocus();
                              if (ctx.mounted) {
                                popped = true;
                                Navigator.of(ctx).pop();
                              }
                              if (mounted) {
                                setState(() {
                                  if (_selectedOrder != null &&
                                      _orderId(_selectedOrder!) == id) {
                                    _selectedOrder = {
                                      ..._selectedOrder!,
                                      'orderStatus': status,
                                      'tracking': {
                                        ...tracking,
                                        'courierPartner': partner,
                                        'trackingNumber': numStr,
                                        'currentLocation': loc,
                                        'estimatedDelivery': est,
                                        'currentStatus': status,
                                        'updatedAt': DateTime.now().toIso8601String(),
                                      },
                                    };
                                  }
                                });
                              }
                              _toast('Live tracking updated for #$id');
                              widget.onRefresh();
                            } catch (e) {
                              _toast(e.toString().replaceFirst('Exception: ', ''));
                            } finally {
                              if (!popped && ctx.mounted) {
                                setModalState(() => saving = false);
                              }
                            }
                          },
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.primary,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 14),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                    child: Text(
                      saving ? 'Saving...' : 'Save Live Tracking',
                      style: const TextStyle(fontWeight: FontWeight.w800),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
    WidgetsBinding.instance.addPostFrameCallback((_) {
      courierCtrl.dispose();
      numberCtrl.dispose();
      locCtrl.dispose();
      estCtrl.dispose();
    });
  }

  InputDecoration _inputDeco(String hint) => InputDecoration(
        hintText: hint,
        filled: true,
        fillColor: const Color(0xFFF8FAFC),
        contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: AppColors.border),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: AppColors.border),
        ),
      );

  @override
  Widget build(BuildContext context) {
    if (_selectedOrder != null) {
      return _buildOrderDetail(_selectedOrder!);
    }

    final orders = widget.orders;
    final needsActionCount = orders
        .where((o) => ['PLACED', 'PROCESSING'].contains(_orderStatus(o)))
        .length;
    final inTransitCount = orders
        .where((o) =>
            ['SHIPPED', 'OUT_FOR_DELIVERY', 'READY_FOR_PICKUP'].contains(_orderStatus(o)))
        .length;
    final deliveredCount = orders.where(_isDelivered).length;

    final filtered = orders.where((o) {
      final st = _orderStatus(o);
      final isPickup = '${o['fulfillmentType'] ?? ''}'.toUpperCase() == 'STORE_PICKUP';

      if (_filter == 'PICKUP' && !isPickup) return false;
      if (_filter == 'COURIER' && isPickup) return false;
      if (_filter == 'PENDING' && (_isDelivered(o) || st.contains('CANCEL'))) {
        return false;
      }
      if (_filter == 'DELIVERED' && !_isDelivered(o)) return false;

      if (!_matchesDateTimeFilters(o)) return false;

      if (_search.isNotEmpty) {
        final q = _search.toLowerCase();
        final hay =
            '${_orderId(o)} ${o['customerName'] ?? ''} ${o['customerEmail'] ?? ''} ${o['pincode'] ?? o['shippingPincode'] ?? ''}'
                .toLowerCase();
        if (!hay.contains(q)) return false;
      }
      return true;
    }).toList();

    return RefreshIndicator(
      onRefresh: () async => widget.onRefresh(),
      child: ListView(
        padding: const EdgeInsets.fromLTRB(14, 14, 14, 110),
        children: [
          // 2x2 Website KPI Cards
          Row(
            children: [
              Expanded(
                child: _OrderKpiCard(
                  title: 'Total Orders',
                  value: '${orders.length}',
                  sub: 'Territory dispatches',
                  bg: const Color(0xFFEEF2FF),
                  border: const Color(0xFFC7D2FE),
                  titleColor: AppColors.primary,
                  valueColor: AppColors.textDark,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _OrderKpiCard(
                  title: 'Needs Action',
                  value: '$needsActionCount',
                  sub: 'Placed & Packing',
                  bg: const Color(0xFFFEFCE8),
                  border: const Color(0xFFFDE047),
                  titleColor: const Color(0xFFA16207),
                  valueColor: const Color(0xFFB45309),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: _OrderKpiCard(
                  title: 'In Transit / Ready',
                  value: '$inTransitCount',
                  sub: 'Active fulfillment',
                  bg: const Color(0xFFF8FAFC),
                  border: AppColors.border,
                  titleColor: AppColors.primary,
                  valueColor: AppColors.textDark,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _OrderKpiCard(
                  title: 'Delivered',
                  value: '$deliveredCount',
                  sub: 'Completed',
                  bg: const Color(0xFFF0FDF4),
                  border: const Color(0xFFBBF7D0),
                  titleColor: const Color(0xFF15803D),
                  valueColor: const Color(0xFF15803D),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),

          // Search Bar with Filter Icon (Period / Date / Time) on right edge
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _searchController,
                  onChanged: (v) => setState(() => _search = v.trim()),
                  decoration: InputDecoration(
                    hintText: 'Search Order ID, customer name, PIN...',
                    hintStyle: const TextStyle(color: AppColors.textLight, fontSize: 13.5),
                    prefixIcon: const Icon(Icons.search_rounded, size: 19, color: AppColors.textMuted),
                    suffixIcon: _search.isNotEmpty
                        ? IconButton(
                            onPressed: () {
                              _searchController.clear();
                              setState(() => _search = '');
                            },
                            icon: const Icon(Icons.close_rounded, size: 18, color: AppColors.textLight),
                          )
                        : null,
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
              ),
              const SizedBox(width: 8),
              Stack(
                clipBehavior: Clip.none,
                children: [
                  InkWell(
                    onTap: _showOrderFilterSheet,
                    borderRadius: BorderRadius.circular(12),
                    child: Container(
                      width: 44,
                      height: 44,
                      decoration: BoxDecoration(
                        color: _hasAdvancedFilter ? AppColors.primary : AppColors.surface,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: _hasAdvancedFilter ? AppColors.primary : AppColors.border,
                        ),
                      ),
                      child: Icon(
                        Icons.tune_rounded,
                        size: 20,
                        color: _hasAdvancedFilter ? Colors.white : AppColors.primary,
                      ),
                    ),
                  ),
                  if (_hasAdvancedFilter)
                    Positioned(
                      top: -2,
                      right: -2,
                      child: Container(
                        width: 10,
                        height: 10,
                        decoration: BoxDecoration(
                          color: AppColors.rose,
                          shape: BoxShape.circle,
                          border: Border.all(color: Colors.white, width: 1.5),
                        ),
                      ),
                    ),
                ],
              ),
            ],
          ),
          if (_hasAdvancedFilter) ...[
            const SizedBox(height: 8),
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: [
                if (_periodFilter != 'ALL')
                  _activeFilterTag(
                    'Period: ${_periodLabel(_periodFilter)}',
                    () => setState(() => _periodFilter = 'ALL'),
                  ),
                if (_selectedDate != null)
                  _activeFilterTag(
                    'Date: ${DateFormat('d MMM yyyy').format(_selectedDate!)}',
                    () => setState(() => _selectedDate = null),
                  ),
                if (_timeFilter != 'ALL')
                  _activeFilterTag(
                    'Time: ${_timeLabel(_timeFilter)}',
                    () => setState(() => _timeFilter = 'ALL'),
                  ),
              ],
            ),
          ],
          const SizedBox(height: 10),

          // Filter Chips
          SizedBox(
            height: 36,
            child: ListView(
              scrollDirection: Axis.horizontal,
              physics: const ClampingScrollPhysics(),
              padding: const EdgeInsets.only(right: 12),
              children: [
                _filterPill('ALL', 'All (${orders.length})'),
                _filterPill('PENDING', 'Pending'),
                _filterPill('PICKUP', 'Store Pickup'),
                _filterPill('COURIER', 'Courier'),
                _filterPill('DELIVERED', 'Delivered'),
              ],
            ),
          ),
          const SizedBox(height: 12),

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
                  Icon(Icons.receipt_long_outlined, size: 38, color: AppColors.textLight),
                  SizedBox(height: 8),
                  Text('No Orders Found',
                      style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                  SizedBox(height: 4),
                  Text(
                    'Try switching the filter or pull down to refresh.',
                    style: TextStyle(color: AppColors.textMuted, fontSize: 12.5),
                  ),
                ],
              ),
            )
          else
            _buildOrdersTable(filtered),
        ],
      ),
    );
  }

  Widget _buildOrdersTable(List<Map<String, dynamic>> filtered) {
    return Container(
      height: 460,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.border),
      ),
      child: SingleChildScrollView(
        controller: _hScrollController,
        scrollDirection: Axis.horizontal,
        physics: const ClampingScrollPhysics(),
        child: SizedBox(
          width: 1120,
          child: Column(
            children: [
              // Sticky header row matching localhost:8081
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
                decoration: const BoxDecoration(
                  color: Color(0xFFF8FAFC),
                  border: Border(bottom: BorderSide(color: AppColors.border)),
                ),
                child: const Row(
                  children: [
                    _ThCell('ORDER ID & DATE', 205),
                    _ThCell('CUSTOMER', 150),
                    _ThCell('DELIVERY / PIN', 145),
                    _ThCell('ITEMS', 75, center: true),
                    _ThCell('TOTAL & MARGIN', 115, right: true),
                    _ThCell('PAYMENT', 155, center: true),
                    _ThCell('STATUS', 130, center: true),
                    _ThCell('ACTIONS', 115, right: true),
                  ],
                ),
              ),
              // Vertically scrollable rows (no overlapping scrollbar)
              Expanded(
                child: ListView.builder(
                  padding: EdgeInsets.zero,
                  controller: _vScrollController,
                  itemCount: filtered.length,
                  itemBuilder: (context, idx) {
                        final ord = filtered[idx];
                        final id = _orderId(ord);
                        final isPickup = '${ord['fulfillmentType'] ?? ''}'.toUpperCase() == 'STORE_PICKUP';
                        final stUpper = _orderStatus(ord);
                        final palette = _statusPalette(stUpper);
                        final itemCount = ord['items'] is List ? (ord['items'] as List).length : 1;
                        final totalAmt = num.tryParse('${ord['totalAmount'] ?? 0}') ?? 0;
                        final margin =
                            num.tryParse('${ord['distributorCommission'] ?? (totalAmt * 0.08)}') ?? 0;
                        final sla = _getOrderSla(ord);
                        final payMethod = '${ord['paymentMethod'] ?? 'ONLINE_UPI'}'.replaceAll('_', ' ');
                        final isCod = '${ord['paymentMethod'] ?? ''}'.toUpperCase() == 'CASH_ON_DELIVERY';
                        final payStatus = (isCod && !_isDelivered(ord) && !stUpper.contains('CANCEL'))
                            ? 'PENDING'
                            : '${ord['paymentStatus'] ?? (isCod ? 'PENDING' : 'PAID')}'.toUpperCase();
                        final isPaid = payStatus == 'PAID';

                        return InkWell(
                          onTap: () => setState(() => _selectedOrder = ord),
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                            decoration: const BoxDecoration(
                              border: Border(bottom: BorderSide(color: AppColors.border)),
                            ),
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.center,
                              children: [
                                // ORDER ID & DATE
                                SizedBox(
                                  width: 205,
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFEEF2FF),
                                  borderRadius: BorderRadius.circular(8),
                                ),
                                child: Text(
                                  id,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w800,
                                    color: AppColors.primary,
                                  ),
                                ),
                              ),
                              const SizedBox(height: 5),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                                decoration: BoxDecoration(
                                  color: isPickup
                                      ? const Color(0xFFDCFCE7)
                                      : const Color(0xFFF1F5F9),
                                  borderRadius: BorderRadius.circular(6),
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Icon(
                                      isPickup
                                          ? Icons.storefront_outlined
                                          : Icons.local_shipping_outlined,
                                      size: 11,
                                      color: isPickup
                                          ? const Color(0xFF15803D)
                                          : const Color(0xFF475569),
                                    ),
                                    const SizedBox(width: 4),
                                    Text(
                                      isPickup ? 'STORE PICKUP' : 'HOME DELIVERY',
                                      style: TextStyle(
                                        fontSize: 9.5,
                                        fontWeight: FontWeight.w800,
                                        color: isPickup
                                            ? const Color(0xFF15803D)
                                            : const Color(0xFF475569),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(height: 5),
                              Row(
                                children: [
                                  Text(
                                    _formatDateShort(ord['createdAt']),
                                    style: const TextStyle(
                                      fontSize: 11,
                                      fontWeight: FontWeight.w700,
                                      color: AppColors.textDark,
                                    ),
                                  ),
                                  if (ord['createdAt'] != null) ...[
                                    const SizedBox(width: 6),
                                    Text(
                                      _formatTimeOnly(ord['createdAt']),
                                      style: const TextStyle(
                                        fontSize: 10.5,
                                        color: AppColors.textMuted,
                                      ),
                                    ),
                                  ],
                                ],
                              ),
                              if (sla.targetDateStr.isNotEmpty) ...[
                                const SizedBox(height: 2),
                                RichText(
                                  text: TextSpan(
                                    style: const TextStyle(
                                      fontSize: 10,
                                      color: AppColors.textMuted,
                                    ),
                                    children: [
                                      const TextSpan(text: 'Deadline: '),
                                      TextSpan(
                                        text: sla.targetDateStr,
                                        style: TextStyle(
                                          fontWeight: FontWeight.w700,
                                          color: sla.isDelayed
                                              ? AppColors.rose
                                              : AppColors.textBody,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                              const SizedBox(height: 4),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                                decoration: BoxDecoration(
                                  color: sla.isDelayed
                                      ? AppColors.roseBg
                                      : sla.isDone
                                          ? AppColors.emeraldBg
                                          : AppColors.primaryLight,
                                  borderRadius: BorderRadius.circular(10),
                                  border: Border.all(
                                    color: sla.isDelayed
                                        ? AppColors.roseBorder
                                        : sla.isDone
                                            ? AppColors.emeraldBorder
                                            : AppColors.primaryBorder,
                                  ),
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Icon(
                                      sla.isDelayed
                                          ? Icons.warning_amber_rounded
                                          : sla.isDone
                                              ? Icons.check_circle_outline
                                              : Icons.schedule_rounded,
                                      size: 11,
                                      color: sla.isDelayed
                                          ? AppColors.rose
                                          : sla.isDone
                                              ? const Color(0xFF15803D)
                                              : AppColors.primary,
                                    ),
                                    const SizedBox(width: 4),
                                    Text(
                                      sla.label,
                                      style: TextStyle(
                                        fontSize: 9.5,
                                        fontWeight: FontWeight.w800,
                                        color: sla.isDelayed
                                            ? AppColors.rose
                                            : sla.isDone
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
                        // CUSTOMER
                        SizedBox(
                          width: 150,
                          child: Padding(
                            padding: const EdgeInsets.only(right: 8),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  '${ord['customerName'] ?? 'Customer'}',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 14.5,
                                    fontWeight: FontWeight.w800,
                                    color: AppColors.textDark,
                                  ),
                                ),
                                const SizedBox(height: 3),
                                Text(
                                  '${ord['customerPhone'] ?? ord['customerEmail'] ?? '—'}',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 12.5,
                                    color: AppColors.textMuted,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                        // DELIVERY / PIN
                        SizedBox(
                          width: 145,
                          child: Padding(
                            padding: const EdgeInsets.only(right: 8),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  '${isPickup ? 'Store Pickup' : (ord['city'] ?? 'Courier')} • ${ord['pincode'] ?? ord['shippingPincode'] ?? '—'}',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 14,
                                    fontWeight: FontWeight.w800,
                                    color: AppColors.textDark,
                                  ),
                                ),
                                const SizedBox(height: 3),
                                Text(
                                  sla.label,
                                  style: TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w700,
                                    color: sla.isDelayed
                                        ? AppColors.rose
                                        : AppColors.textMuted,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                        // ITEMS
                        SizedBox(
                          width: 75,
                          child: Center(
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                              decoration: BoxDecoration(
                                color: const Color(0xFFF1F5F9),
                                borderRadius: BorderRadius.circular(10),
                              ),
                              child: Text(
                                '$itemCount item${itemCount > 1 ? 's' : ''}',
                                style: const TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.textDark,
                                ),
                              ),
                            ),
                          ),
                        ),
                        // TOTAL & MARGIN
                        SizedBox(
                          width: 115,
                          child: Padding(
                            padding: const EdgeInsets.only(right: 12),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.end,
                              children: [
                                Text(
                                  formatInr(totalAmt),
                                  style: const TextStyle(
                                    fontSize: 13.5,
                                    fontWeight: FontWeight.w800,
                                    color: AppColors.textDark,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  '+${formatInr(margin)}',
                                  style: const TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w700,
                                    color: AppColors.emeraldDark,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                        // PAYMENT
                        SizedBox(
                          width: 155,
                          child: Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 8),
                            child: Center(
                              child: Container(
                                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                                decoration: BoxDecoration(
                                  color: isPaid ? AppColors.emeraldBg : AppColors.amberBg,
                                  borderRadius: BorderRadius.circular(10),
                                  border: Border.all(
                                    color: isPaid
                                        ? AppColors.emeraldBorder
                                        : AppColors.amberBorder,
                                  ),
                                ),
                                child: Text(
                                  '${isCod ? 'COD' : payMethod} ($payStatus)',
                                  textAlign: TextAlign.center,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(
                                    fontSize: 10,
                                    fontWeight: FontWeight.w800,
                                    color: isPaid
                                        ? const Color(0xFF15803D)
                                        : const Color(0xFFB45309),
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                        // STATUS
                        SizedBox(
                          width: 130,
                          child: Center(
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                              decoration: BoxDecoration(
                                color: palette.bg,
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(color: palette.border),
                              ),
                              child: Text(
                                stUpper,
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                  fontSize: 10,
                                  fontWeight: FontWeight.w800,
                                  color: palette.text,
                                ),
                              ),
                            ),
                          ),
                        ),
                        // ACTIONS (Inspect + Live Track)
                        SizedBox(
                          width: 115,
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.end,
                            children: [
                              InkWell(
                                onTap: () => setState(() => _selectedOrder = ord),
                                borderRadius: BorderRadius.circular(8),
                                child: Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 12,
                                    vertical: 7,
                                  ),
                                  decoration: BoxDecoration(
                                    color: AppColors.primary,
                                    borderRadius: BorderRadius.circular(8),
                                    boxShadow: const [
                                      BoxShadow(
                                        color: Color(0x2808267E),
                                        blurRadius: 4,
                                        offset: Offset(0, 2),
                                      ),
                                    ],
                                  ),
                                  child: const Text(
                                    'Inspect',
                                    style: TextStyle(
                                      fontSize: 11,
                                      fontWeight: FontWeight.w800,
                                      color: Colors.white,
                                    ),
                                  ),
                                ),
                              ),
                              const SizedBox(width: 6),
                              InkWell(
                                onTap: () => _showLiveTrackingModal(ord),
                                borderRadius: BorderRadius.circular(8),
                                child: Container(
                                  padding: const EdgeInsets.all(6),
                                  decoration: BoxDecoration(
                                    color: AppColors.primary,
                                    borderRadius: BorderRadius.circular(8),
                                    boxShadow: const [
                                      BoxShadow(
                                        color: Color(0x2808267E),
                                        blurRadius: 4,
                                        offset: Offset(0, 2),
                                      ),
                                    ],
                                  ),
                                  child: const Icon(
                                    Icons.location_on_rounded,
                                    size: 16,
                                    color: Colors.white,
                                  ),
                                ),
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
                  ),
                ],
              ),
            ),
          ),
      );
  }

  // ===================== ORDER DETAIL / INSPECTION VIEW =====================
  Widget _buildOrderDetail(Map<String, dynamic> ord) {
    final id = _orderId(ord);
    final isPickup = '${ord['fulfillmentType'] ?? ''}'.toUpperCase() == 'STORE_PICKUP';
    final stUpper = _orderStatus(ord);
    final palette = _statusPalette(stUpper);
    final isDelivered = _isDelivered(ord);
    final isCancelled = stUpper.contains('CANCEL') || stUpper.contains('REFUND');
    final isBusy = _busyId == id;
    final items = ord['items'] is List
        ? (ord['items'] as List).whereType<Map<String, dynamic>>().toList()
        : <Map<String, dynamic>>[];
    final totalAmt = num.tryParse('${ord['totalAmount'] ?? 0}') ?? 0;
    final commission = num.tryParse('${ord['distributorCommission'] ?? (totalAmt * 0.08)}') ?? 0;
    final shipFee = num.tryParse('${ord['shippingFee'] ?? 0}') ?? 0;
    final merchSubtotal = (totalAmt - shipFee).clamp(0, double.infinity);
    final taxableNet = merchSubtotal / 1.18;
    final gstAmount = merchSubtotal - taxableNet;
    final sla = _getOrderSla(ord);
    final stageOptions = isPickup ? _pickupStages : _courierStages;
    final isCod = '${ord['paymentMethod'] ?? ''}'.toUpperCase() == 'CASH_ON_DELIVERY';
    final payStatus = (isCod && !isDelivered && !isCancelled)
        ? 'PENDING'
        : '${ord['paymentStatus'] ?? (isCod ? 'PENDING' : 'PAID')}'.toUpperCase();
    final fullAddress = [
      ord['shippingAddress'],
      ord['city'],
      ord['state'],
      ord['pincode'] != null ? 'PIN: ${ord['pincode']}' : null,
    ].where((e) => e != null && '$e'.trim().isNotEmpty).join(', ');

    return RefreshIndicator(
      onRefresh: () async => widget.onRefresh(),
      child: ListView(
        padding: const EdgeInsets.fromLTRB(14, 12, 14, 110),
        children: [
          // Top action bar: Back + Live Tracking
          Row(
            children: [
              InkWell(
                onTap: () => setState(() => _selectedOrder = null),
                borderRadius: BorderRadius.circular(10),
                child: Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: AppColors.primaryLight,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: AppColors.primaryBorder),
                  ),
                  child: const Icon(Icons.arrow_back_rounded, size: 18, color: AppColors.primary),
                ),
              ),
              const SizedBox(width: 10),
              const Expanded(
                child: Text(
                  'Order Inspection',
                  style: TextStyle(
                    fontSize: 16.5,
                    fontWeight: FontWeight.w800,
                    color: AppColors.textDark,
                  ),
                ),
              ),
              ElevatedButton.icon(
                onPressed: () => _showLiveTrackingModal(ord),
                icon: const Icon(Icons.my_location_rounded, size: 14),
                label: const Text(
                  'Live Tracking',
                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800),
                ),
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.primary,
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),

          // Headline Card
          _detailCard(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '#$id',
                        style: const TextStyle(
                          fontSize: 17,
                          fontWeight: FontWeight.w900,
                          color: AppColors.textDark,
                        ),
                      ),
                      const SizedBox(height: 3),
                      Text(
                        'Placed ${_formatDateShort(ord['createdAt'])} • ${isPickup ? 'Store Pickup' : 'Blue Dart Courier'}',
                        style: const TextStyle(fontSize: 12, color: AppColors.textMuted),
                      ),
                    ],
                  ),
                ),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                      decoration: BoxDecoration(
                        color: palette.bg,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: palette.border),
                      ),
                      child: Text(
                        stUpper,
                        style: TextStyle(
                          fontSize: 10.5,
                          fontWeight: FontWeight.w800,
                          color: palette.text,
                        ),
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      sla.label,
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        color: sla.isDelayed ? AppColors.rose : AppColors.textMuted,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),

          // Vertical Delivery Stepper
          _buildVerticalStepper(ord),

          // Cancellation Banner
          if (isCancelled || ord['cancelReason'] != null || ord['cancellationReason'] != null)
            Container(
              margin: const EdgeInsets.only(bottom: 12),
              padding: const EdgeInsets.all(13),
              decoration: BoxDecoration(
                color: AppColors.roseBg,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppColors.roseBorder),
              ),
              child: Row(
                children: [
                  const Icon(Icons.error_outline, color: AppColors.rose, size: 20),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Order $stUpper',
                          style: const TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w800,
                            color: AppColors.rose,
                          ),
                        ),
                        Text(
                          '${ord['cancelReason'] ?? ord['cancellationReason'] ?? 'Cancelled / Refunded'}',
                          style: const TextStyle(fontSize: 12, color: AppColors.textBody),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),

          // Store Pickup Banner
          if (isPickup && !isCancelled)
            Container(
              margin: const EdgeInsets.only(bottom: 12),
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: AppColors.emeraldBg,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppColors.emeraldBorder),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Row(
                    children: [
                      Icon(Icons.storefront_outlined, size: 18, color: AppColors.emeraldDark),
                      SizedBox(width: 7),
                      Text(
                        'Direct Hub Self-Pickup Order',
                        style: TextStyle(
                          fontSize: 13.5,
                          fontWeight: FontWeight.w800,
                          color: AppColors.emeraldDark,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 5),
                  const Text(
                    'Customer will collect at the hub counter. Mark Ready for Pickup and verify the PIN at handover.',
                    style: TextStyle(fontSize: 12, color: AppColors.textBody),
                  ),
                  if (!isDelivered) ...[
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        Expanded(
                          child: OutlinedButton(
                            onPressed: isBusy ? null : () => _markPickupReady(id),
                            child: const Text('Ready for Pickup', style: TextStyle(fontSize: 12)),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: ElevatedButton.icon(
                            onPressed: isBusy ? null : () => _showOtpModal(ord),
                            icon: const Icon(Icons.key_rounded, size: 14),
                            label: const Text(
                              'Verify Pickup OTP',
                              style: TextStyle(fontSize: 12),
                            ),
                            style: ElevatedButton.styleFrom(
                              backgroundColor: AppColors.primary,
                              foregroundColor: Colors.white,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ],
              ),
            ),

          // Customer & Delivery Details
          _detailCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Customer & Delivery Details',
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w800,
                    color: AppColors.textDark,
                  ),
                ),
                const SizedBox(height: 10),
                _infoIconRow(Icons.person_outline, '${ord['customerName'] ?? 'Customer'}', bold: true),
                if (ord['customerPhone'] != null && '${ord['customerPhone']}'.isNotEmpty)
                  _infoIconRow(Icons.call_outlined, '${ord['customerPhone']}'),
                if (ord['customerEmail'] != null && '${ord['customerEmail']}'.isNotEmpty)
                  _infoIconRow(Icons.mail_outline, '${ord['customerEmail']}'),
                _infoIconRow(
                  Icons.location_on_outlined,
                  fullAddress.isNotEmpty ? fullAddress : 'Registered Hub Territory',
                ),
                if (!isPickup && _buildDirectionsUrl(ord) != null) ...[
                  const SizedBox(height: 10),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      onPressed: () => _openMaps(ord),
                      icon: const Icon(Icons.navigation_rounded, size: 15),
                      label: const Text(
                        'Get Directions (Google Maps)',
                        style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700),
                      ),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF0284C7),
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(vertical: 10),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),

          // Order Items
          _detailCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Order Items (${items.isEmpty ? 1 : items.length})',
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w800,
                    color: AppColors.textDark,
                  ),
                ),
                const SizedBox(height: 10),
                if (items.isEmpty)
                  Text(
                    'Order Total: ${formatInr(totalAmt)}',
                    style: const TextStyle(fontSize: 13, color: AppColors.textMuted),
                  )
                else
                  ...items.asMap().entries.map((entry) {
                    final idx = entry.key;
                    final it = entry.value;
                    final qty = num.tryParse('${it['quantity'] ?? it['qty'] ?? 1}') ?? 1;
                    final price = num.tryParse('${it['unitPrice'] ?? it['price'] ?? 0}') ?? 0;
                    final pName =
                        '${it['productName'] ?? it['name'] ?? it['productId'] ?? 'Atomy Product'}';
                    final img = '${it['productImage'] ?? it['image'] ?? it['imageUrl'] ?? ''}';
                    return Container(
                      padding: EdgeInsets.only(top: idx > 0 ? 10 : 0, bottom: 10),
                      decoration: BoxDecoration(
                        border: idx > 0
                            ? const Border(top: BorderSide(color: Color(0xFFF1F5F9)))
                            : null,
                      ),
                      child: Row(
                        children: [
                          ClipRRect(
                            borderRadius: BorderRadius.circular(8),
                            child: Container(
                              width: 40,
                              height: 40,
                              color: AppColors.primaryLight,
                              child: img.startsWith('http')
                                  ? Image.network(
                                      img,
                                      fit: BoxFit.cover,
                                      errorBuilder: (_, _, _) => const Icon(
                                        Icons.inventory_2_outlined,
                                        size: 18,
                                        color: AppColors.primary,
                                      ),
                                    )
                                  : const Icon(
                                      Icons.inventory_2_outlined,
                                      size: 18,
                                      color: AppColors.primary,
                                    ),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  pName,
                                  style: const TextStyle(
                                    fontSize: 13,
                                    fontWeight: FontWeight.w700,
                                    color: AppColors.textDark,
                                  ),
                                ),
                                Text(
                                  '${it['productId'] != null ? '${it['productId']} • ' : ''}Qty $qty × ${formatInr(price)}',
                                  style: const TextStyle(
                                    fontSize: 11.5,
                                    color: AppColors.textMuted,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          Text(
                            formatInr(price * qty),
                            style: const TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w800,
                              color: AppColors.textDark,
                            ),
                          ),
                        ],
                      ),
                    );
                  }),
                const Divider(height: 16),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text('Order Total',
                        style: TextStyle(fontSize: 13, color: AppColors.textMuted)),
                    Text(
                      formatInr(totalAmt),
                      style: const TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w900,
                        color: AppColors.textDark,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text('Hub Commission',
                        style: TextStyle(fontSize: 13, color: AppColors.textMuted)),
                    Text(
                      '+ ${formatInr(commission)}',
                      style: const TextStyle(
                        fontSize: 13.5,
                        fontWeight: FontWeight.w800,
                        color: AppColors.emeraldDark,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),

          // Update Order Status Card
          _detailCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Update Order Status',
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w800,
                    color: AppColors.textDark,
                  ),
                ),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  initialValue: stageOptions.any((s) => s['value'] == stUpper)
                      ? stUpper
                      : stageOptions.first['value'],
                  decoration: _inputDeco('Order Status'),
                  items: stageOptions
                      .map(
                        (s) => DropdownMenuItem(
                          value: s['value'],
                          child: Text(
                            s['label']!,
                            style: TextStyle(
                              fontWeight: FontWeight.w700,
                              color: s['value'] == 'CANCELLED'
                                  ? AppColors.rose
                                  : AppColors.textDark,
                            ),
                          ),
                        ),
                      )
                      .toList(),
                  onChanged: isBusy
                      ? null
                      : (v) {
                          if (v == null || v == stUpper) return;
                          if (v == 'DELIVERED') {
                            _showOtpModal(ord);
                            return;
                          }
                          if (isPickup && v == 'READY_FOR_PICKUP') {
                            _markPickupReady(id);
                            return;
                          }
                          _updateStatus(ord, v);
                        },
                ),
                const SizedBox(height: 10),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    ElevatedButton.icon(
                      onPressed: isBusy ? null : () => _showEditTrackingModal(ord),
                      icon: const Icon(Icons.navigation_outlined, size: 15),
                      label: const Text(
                        'Update Logistics Tracking',
                        style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                      ),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.primary,
                        foregroundColor: Colors.white,
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                      ),
                    ),
                    if (isDelivered && isCod && payStatus != 'PAID')
                      ElevatedButton.icon(
                        onPressed: isBusy ? null : () => _markCashPaid(id),
                        icon: const Icon(Icons.payments_outlined, size: 15),
                        label: const Text(
                          'Mark Cash Paid (COD)',
                          style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                        ),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.emeraldDark,
                          foregroundColor: Colors.white,
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                        ),
                      ),
                    if (isDelivered) ...[
                      OutlinedButton(
                        onPressed: isBusy ? null : () => _quickReplacement(id),
                        child: const Text('Issue Replacement', style: TextStyle(fontSize: 12)),
                      ),
                      OutlinedButton(
                        onPressed: isBusy ? null : () => _quickRefund(id),
                        style: OutlinedButton.styleFrom(
                          foregroundColor: AppColors.rose,
                          side: const BorderSide(color: AppColors.roseBorder),
                        ),
                        child: const Text('Process Refund', style: TextStyle(fontSize: 12)),
                      ),
                    ],
                  ],
                ),
                if (!isDelivered && !isCancelled && isCod) ...[
                  const SizedBox(height: 10),
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: AppColors.amberBg,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: AppColors.amberBorder),
                    ),
                    child: const Row(
                      children: [
                        Icon(Icons.payments_outlined, size: 15, color: AppColors.amber),
                        SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            'COD Cash Collection (PENDING): Deliver / verify Pickup OTP first to mark Cash Paid.',
                            style: TextStyle(fontSize: 11.5, color: AppColors.textBody),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
                if (isBusy)
                  const Padding(
                    padding: EdgeInsets.only(top: 10),
                    child: Center(child: CircularProgressIndicator()),
                  ),
              ],
            ),
          ),

          // Official GST Tax Invoice Card
          _detailCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Official GST Tax Invoice',
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w800,
                    color: AppColors.textDark,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  'INV-$id • GSTIN 33AAACA0101A1Z5',
                  style: const TextStyle(fontSize: 11.5, color: AppColors.textMuted),
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(child: _invoiceCell('Taxable Net', formatInr(taxableNet))),
                    const SizedBox(width: 8),
                    Expanded(child: _invoiceCell('GST (18%)', formatInr(gstAmount))),
                  ],
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: _invoiceCell(
                        'Payment',
                        '${'${ord['paymentMethod'] ?? 'ONLINE UPI'}'.replaceAll('_', ' ')} ($payStatus)',
                        valueColor:
                            payStatus == 'PAID' ? AppColors.emeraldDark : AppColors.amber,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: _invoiceCell(
                        'Hub Commission',
                        formatInr(commission),
                        valueColor: AppColors.emeraldDark,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildVerticalStepper(Map<String, dynamic> ord) {
    final isPickup = '${ord['fulfillmentType'] ?? ''}'.toUpperCase() == 'STORE_PICKUP';
    final step = _stepIndex(ord);
    final stages = isPickup
        ? [
            'Order Placed',
            'Packed at Hub',
            'Ready for Pickup',
            'Collected (OTP)',
          ]
        : [
            'Order Placed',
            'Packed at Hub',
            'Shipped',
            'Out for Delivery',
            'Delivered',
          ];
    return _detailCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Delivery Progress',
            style: TextStyle(
              fontSize: 13.5,
              fontWeight: FontWeight.w800,
              color: AppColors.textDark,
            ),
          ),
          const SizedBox(height: 10),
          ...stages.asMap().entries.map((e) {
            final i = e.key;
            final label = e.value;
            final done = step >= i;
            final isLast = i == stages.length - 1;
            return Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Column(
                  children: [
                    Container(
                      width: 22,
                      height: 22,
                      decoration: BoxDecoration(
                        color: done ? AppColors.primary : const Color(0xFFE2E8F0),
                        shape: BoxShape.circle,
                      ),
                      child: Icon(
                        done ? Icons.check_rounded : Icons.circle,
                        size: done ? 14 : 6,
                        color: done ? Colors.white : const Color(0xFF94A3B8),
                      ),
                    ),
                    if (!isLast)
                      Container(
                        width: 2,
                        height: 20,
                        color: step > i ? AppColors.primary : const Color(0xFFE2E8F0),
                      ),
                  ],
                ),
                const SizedBox(width: 10),
                Padding(
                  padding: const EdgeInsets.only(top: 2),
                  child: Text(
                    label,
                    style: TextStyle(
                      fontSize: 13,
                      fontWeight: done ? FontWeight.w800 : FontWeight.w500,
                      color: done ? AppColors.textDark : AppColors.textMuted,
                    ),
                  ),
                ),
              ],
            );
          }),
        ],
      ),
    );
  }

  Widget _detailCard({required Widget child}) => Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: AppColors.surface,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AppColors.border),
        ),
        child: child,
      );

  Widget _infoIconRow(IconData icon, String text, {bool bold = false}) => Padding(
        padding: const EdgeInsets.only(bottom: 6),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icon, size: 15, color: bold ? AppColors.primary : AppColors.textMuted),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                text,
                style: TextStyle(
                  fontSize: 12.5,
                  fontWeight: bold ? FontWeight.w800 : FontWeight.w500,
                  color: bold ? AppColors.textDark : AppColors.textBody,
                ),
              ),
            ),
          ],
        ),
      );

  Widget _invoiceCell(String label, String value, {Color? valueColor}) => Container(
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(
          color: const Color(0xFFF8FAFC),
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: AppColors.border),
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
            const SizedBox(height: 3),
            Text(
              value,
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w800,
                color: valueColor ?? AppColors.textDark,
              ),
            ),
          ],
        ),
      );

  Widget _activeFilterTag(String label, VoidCallback onClear) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
        decoration: BoxDecoration(
          color: AppColors.primaryLight,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AppColors.primaryBorder),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              label,
              style: const TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w800,
                color: AppColors.primary,
              ),
            ),
            const SizedBox(width: 4),
            GestureDetector(
              onTap: onClear,
              child: const Icon(Icons.close_rounded, size: 14, color: AppColors.primary),
            ),
          ],
        ),
      );

  Widget _filterPill(String id, String label) {
    final active = _filter == id;
    return Padding(
      padding: const EdgeInsets.only(right: 8),
      child: InkWell(
        onTap: () => setState(() => _filter = id),
        borderRadius: BorderRadius.circular(20),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: active ? AppColors.primary : AppColors.surface,
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: active ? AppColors.primary : AppColors.border),
          ),
          child: Text(
            label,
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w800,
              color: active ? Colors.white : AppColors.textBody,
            ),
          ),
        ),
      ),
    );
  }
}

class _OrderKpiCard extends StatelessWidget {
  final String title;
  final String value;
  final String sub;
  final Color bg;
  final Color border;
  final Color titleColor;
  final Color valueColor;

  const _OrderKpiCard({
    required this.title,
    required this.value,
    required this.sub,
    required this.bg,
    required this.border,
    required this.titleColor,
    required this.valueColor,
  });

  @override
  Widget build(BuildContext context) {
    IconData icon = Icons.receipt_long_rounded;
    final t = title.toLowerCase();
    if (t.contains('needs action')) {
      icon = Icons.pending_actions_rounded;
    } else if (t.contains('transit')) {
      icon = Icons.local_shipping_rounded;
    } else if (t.contains('deliver')) {
      icon = Icons.check_circle_rounded;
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
}

class _ThCell extends StatelessWidget {
  final String text;
  final double width;
  final bool center;
  final bool right;

  const _ThCell(
    this.text,
    this.width, {
    this.center = false,
    this.right = false,
  });

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: width,
      child: Text(
        text,
        textAlign: center
            ? TextAlign.center
            : right
                ? TextAlign.right
                : TextAlign.left,
        style: const TextStyle(
          fontSize: 10.5,
          fontWeight: FontWeight.w800,
          letterSpacing: 0.3,
          color: AppColors.textMuted,
        ),
      ),
    );
  }
}

class _TrackInfoLine extends StatelessWidget {
  final String label;
  final String value;
  final bool isLast;

  const _TrackInfoLine({
    required this.label,
    required this.value,
    this.isLast = false,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(bottom: isLast ? 0 : 6),
      child: RichText(
        text: TextSpan(
          style: const TextStyle(fontSize: 12.5, color: AppColors.textMuted),
          children: [
            TextSpan(text: '$label: '),
            TextSpan(
              text: value,
              style: const TextStyle(
                fontWeight: FontWeight.w800,
                color: AppColors.textDark,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _CheckpointRow extends StatelessWidget {
  final String status;
  final String time;
  final String location;
  final String note;
  final bool active;

  const _CheckpointRow({
    required this.status,
    this.time = '',
    this.location = '',
    this.note = '',
    this.active = false,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 10,
            height: 10,
            margin: const EdgeInsets.only(top: 4),
            decoration: BoxDecoration(
              color: active ? AppColors.primary : const Color(0xFFCBD5E1),
              shape: BoxShape.circle,
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      status,
                      style: const TextStyle(
                        fontSize: 12.5,
                        fontWeight: FontWeight.w800,
                        color: AppColors.textDark,
                      ),
                    ),
                    if (time.isNotEmpty)
                      Text(
                        time,
                        style: const TextStyle(fontSize: 11, color: AppColors.textMuted),
                      ),
                  ],
                ),
                if (location.isNotEmpty)
                  Text(
                    location,
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: AppColors.textBody,
                    ),
                  ),
                if (note.isNotEmpty)
                  Text(
                    note,
                    style: const TextStyle(fontSize: 11.5, color: AppColors.textMuted),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
