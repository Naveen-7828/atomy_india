import 'package:flutter/gestures.dart';
import 'package:material_ui/material_ui.dart';
import '../services/distributor_api.dart';
import '../theme/app_theme.dart';
import '../widgets/premium_kpi_card.dart';

class ReferTab extends StatefulWidget {
  final String distributorId;
  final Map<String, dynamic> session;

  const ReferTab({
    super.key,
    required this.distributorId,
    required this.session,
  });

  @override
  State<ReferTab> createState() => _ReferTabState();
}

class _ReferTabState extends State<ReferTab> with SingleTickerProviderStateMixin {
  Map<String, dynamic>? _tree;
  bool _loading = true;
  final bool _showDemoBranches = true;
  String? _error;
  String? _focusedId;
  double? _manualZoom;
  Map<String, dynamic>? _inspectHub;
  String _inspectPos = '';
  String _detailPeriod = 'ALL';
  DateTime _lastWheelStep = DateTime.fromMillisecondsSinceEpoch(0);
  Offset _dragStartPos = Offset.zero;
  double _dragAccumDy = 0;
  final TransformationController _mapController = TransformationController();
  late final AnimationController _camAnimController;
  Animation<Matrix4>? _camAnim;

  @override
  void initState() {
    super.initState();
    _camAnimController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 340),
    )..addListener(() {
        if (_camAnim != null) {
          _mapController.value = _camAnim!.value;
        }
      });
    _loadTree();
  }

  @override
  void dispose() {
    _camAnimController.dispose();
    _mapController.dispose();
    super.dispose();
  }

  Future<void> _loadTree() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final data = await DistributorApi.fetchReferralTree(widget.distributorId);
      if (mounted) {
        setState(() => _tree = data);
        WidgetsBinding.instance.addPostFrameCallback((_) => _animateToFocused(instant: true));
      }
    } catch (e) {
      if (mounted) setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _animateToFocused({bool instant = false}) {
    if (!mounted || _tree == null) return;
    final rootRaw = (_tree?['root'] is Map<String, dynamic>)
        ? _tree!['root'] as Map<String, dynamic>
        : _tree ?? widget.session;
    final root = _showDemoBranches ? _attachDemoBranches(rootRaw) : rootRaw;
    final path = (_focusedId != null ? _findPath(root, _focusedId!) : null) ?? [root];

    final screenW = MediaQuery.of(context).size.width - 36;
    final fitZoom = (screenW / 550).clamp(0.54, 0.90);
    final z = _manualZoom ?? fitZoom;

    double offsetX = 0;
    for (var i = 0; i < path.length - 1; i++) {
      final parent = path[i];
      final child = path[i + 1];
      final isLeft = '${(parent['left'] as Map?)?['distributorId'] ?? ''}' ==
          '${child['distributorId'] ?? ''}';
      offsetX += isLeft ? -115.0 : 115.0;
    }

    const canvasCenterX = 550.0;
    final targetCenterX = canvasCenterX + offsetX;
    final levelY = (path.length - 1) * 165.0;
    final tx = (screenW / 2) - (targetCenterX * z);
    final ty = 12.0 - (levelY * z);

    final targetMatrix = Matrix4.identity()
      ..translateByDouble(tx, ty, 0.0, 1.0)
      ..scaleByDouble(z, z, 1.0, 1.0);

    if (instant) {
      _mapController.value = targetMatrix;
    } else {
      _camAnim = Matrix4Tween(
        begin: _mapController.value,
        end: targetMatrix,
      ).animate(CurvedAnimation(parent: _camAnimController, curve: Curves.easeOutCubic));
      _camAnimController.forward(from: 0);
    }
  }

  Map<String, dynamic> _cloneMap(Map<String, dynamic> src) {
    final copy = Map<String, dynamic>.from(src);
    if (copy['left'] is Map<String, dynamic>) {
      copy['left'] = _cloneMap(copy['left'] as Map<String, dynamic>);
    }
    if (copy['right'] is Map<String, dynamic>) {
      copy['right'] = _cloneMap(copy['right'] as Map<String, dynamic>);
    }
    return copy;
  }

  Map<String, dynamic> _makeDemoNode(
    String id,
    String biz,
    String person,
    String pin,
    String city,
    String pos,
    num sales,
    num stock,
    int orders,
  ) {
    return {
      'distributorId': id,
      'ficdId': id,
      'businessName': biz,
      'contactPerson': person,
      'primaryPincode': pin,
      'city': city,
      'treePosition': pos,
      'totalSales': sales,
      'totalStockPurchased': stock,
      'ordersCount': orders,
      'stockOrdersCount': 1,
      'personalPv': (sales * 2).round(),
      'leftLegPv': (sales * 0.6).round(),
      'rightLegPv': (sales * 0.4).round(),
      'dealershipRank': 'Agent',
      'status': 'ACTIVE',
      'left': null,
      'right': null,
    };
  }

  void _buildBinaryFromList(Map<String, dynamic> anchor, List<Map<String, dynamic>> list) {
    if (anchor['left'] != null && anchor['right'] != null) return;
    final queue = <Map<String, dynamic>>[anchor];
    var idx = 0;
    while (queue.isNotEmpty && idx < list.length) {
      final curr = queue.removeAt(0);
      if (curr['left'] == null && idx < list.length) {
        final n = list[idx++];
        n['treePosition'] = 'LEFT';
        curr['left'] = n;
        queue.add(n);
      } else if (curr['left'] is Map<String, dynamic>) {
        queue.add(curr['left'] as Map<String, dynamic>);
      }
      if (curr['right'] == null && idx < list.length) {
        final n = list[idx++];
        n['treePosition'] = 'RIGHT';
        curr['right'] = n;
        queue.add(n);
      } else if (curr['right'] is Map<String, dynamic>) {
        queue.add(curr['right'] as Map<String, dynamic>);
      }
    }
  }

  int _recalcCounts(Map<String, dynamic>? n) {
    if (n == null) return 0;
    final left = n['left'] is Map<String, dynamic> ? n['left'] as Map<String, dynamic> : null;
    final right = n['right'] is Map<String, dynamic> ? n['right'] as Map<String, dynamic> : null;
    final c = (left != null ? 1 + _recalcCounts(left) : 0) +
        (right != null ? 1 + _recalcCounts(right) : 0);
    n['downlineCount'] = c;
    return c;
  }

  Map<String, dynamic> _attachDemoBranches(Map<String, dynamic> rootNode) {
    final cloned = _cloneMap(rootNode);
    final leftSamples = [
      _makeDemoNode('DEMO-L1', 'Dharmapuri East Hub', 'Karthik R', '635203', 'Dharmapuri', 'LEFT', 42500, 185000, 6),
      _makeDemoNode('DEMO-L2', 'Palacode Hub', 'Suresh V', '636808', 'Palacode', 'RIGHT', 28900, 120000, 4),
      _makeDemoNode('DEMO-L3', 'Hosur Town Hub', 'Prakash M', '635109', 'Hosur', 'LEFT', 51200, 210000, 8),
      _makeDemoNode('DEMO-L4', 'Pennagaram Hub', 'Ramesh K', '636810', 'Pennagaram', 'RIGHT', 19800, 85000, 3),
      _makeDemoNode('DEMO-L5', 'Harur Atomy Hub', 'Vignesh S', '636903', 'Harur', 'LEFT', 34100, 145000, 5),
      _makeDemoNode('DEMO-L6', 'Pochampalli Hub', 'Anand P', '635206', 'Pochampalli', 'RIGHT', 22400, 95000, 4),
      _makeDemoNode('DEMO-L7', 'Bargur Atomy Hub', 'Deepak T', '635104', 'Bargur', 'LEFT', 27600, 110000, 4),
      _makeDemoNode('DEMO-L8', 'Uthangarai Hub', 'Sathish N', '635207', 'Uthangarai', 'RIGHT', 18500, 75000, 2),
      _makeDemoNode('DEMO-L9', 'Denkanikottai Hub', 'Manoj G', '635107', 'Denkanikottai', 'LEFT', 31000, 130000, 5),
      _makeDemoNode('DEMO-L10', 'Shoolagiri Hub', 'Kiran B', '635117', 'Shoolagiri', 'RIGHT', 24300, 98000, 3),
    ];
    final rightSamples = [
      _makeDemoNode('DEMO-R1', 'Vaniyambadi Hub', 'Arun S', '635751', 'Vaniyambadi', 'LEFT', 38400, 160000, 6),
      _makeDemoNode('DEMO-R2', 'Ambur Atomy Hub', 'Senthil R', '635653', 'Ambur', 'RIGHT', 29500, 125000, 5),
      _makeDemoNode('DEMO-R3', 'Jolarpettai Hub', 'Naveen Raj', '635654', 'Jolarpettai', 'LEFT', 21200, 90000, 3),
      _makeDemoNode('DEMO-R4', 'Natrampalli Hub', 'Murugan K', '635655', 'Natrampalli', 'RIGHT', 16900, 72000, 2),
      _makeDemoNode('DEMO-R5', 'Gudiyatham Hub', 'Balaji S', '635656', 'Gudiyatham', 'LEFT', 33200, 140000, 5),
      _makeDemoNode('DEMO-R6', 'Pernambut Hub', 'Saravanan D', '635657', 'Pernambut', 'RIGHT', 18400, 80000, 3),
      _makeDemoNode('DEMO-R7', 'Katpadi Atomy Hub', 'Lokesh M', '635658', 'Katpadi', 'LEFT', 44100, 195000, 7),
      _makeDemoNode('DEMO-R8', 'Vellore Fort Hub', 'Harish V', '635659', 'Vellore', 'RIGHT', 36700, 155000, 6),
      _makeDemoNode('DEMO-R9', 'Ranipet Atomy Hub', 'Dinesh B', '635660', 'Ranipet', 'LEFT', 24800, 105000, 4),
      _makeDemoNode('DEMO-R10', 'Arcot Atomy Hub', 'Yogesh P', '635661', 'Arcot', 'RIGHT', 19300, 82000, 3),
    ];

    if (cloned['left'] is Map<String, dynamic>) {
      final l = cloned['left'] as Map<String, dynamic>;
      if (l['left'] == null && l['right'] == null) {
        _buildBinaryFromList(l, leftSamples);
      }
    }
    if (cloned['right'] is Map<String, dynamic>) {
      final r = cloned['right'] as Map<String, dynamic>;
      if (r['left'] == null && r['right'] == null) {
        _buildBinaryFromList(r, rightSamples);
      }
    }
    _recalcCounts(cloned);
    return cloned;
  }

  List<Map<String, dynamic>>? _findPath(Map<String, dynamic>? node, String targetId) {
    if (node == null) return null;
    if ('${node['distributorId'] ?? ''}' == targetId) return [node];
    final leftPath = _findPath(
      node['left'] is Map<String, dynamic> ? node['left'] as Map<String, dynamic> : null,
      targetId,
    );
    if (leftPath != null) return [node, ...leftPath];
    final rightPath = _findPath(
      node['right'] is Map<String, dynamic> ? node['right'] as Map<String, dynamic> : null,
      targetId,
    );
    if (rightPath != null) return [node, ...rightPath];
    return null;
  }

  List<Map<String, dynamic>> _flattenNodes(Map<String, dynamic>? node) {
    if (node == null) return [];
    final list = <Map<String, dynamic>>[node];
    if (node['left'] is Map<String, dynamic>) {
      list.addAll(_flattenNodes(node['left'] as Map<String, dynamic>));
    }
    if (node['right'] is Map<String, dynamic>) {
      list.addAll(_flattenNodes(node['right'] as Map<String, dynamic>));
    }
    return list;
  }

  void _stepTreeByGesture(
    List<Map<String, dynamic>> path,
    Map<String, dynamic> focused,
    double localDx,
    double viewportW,
    bool stepDown,
  ) {
    final now = DateTime.now();
    if (now.difference(_lastWheelStep).inMilliseconds < 320) return;

    if (stepDown) {
      final isLeftHalf = localDx < viewportW / 2;
      final sideNode = (isLeftHalf ? focused['left'] : focused['right']) as Map<String, dynamic>?;
      final hasChildren = sideNode != null && (sideNode['left'] != null || sideNode['right'] != null);
      if (hasChildren) {
        _lastWheelStep = now;
        setState(() => _focusedId = '${sideNode['distributorId']}');
        WidgetsBinding.instance.addPostFrameCallback((_) => _animateToFocused());
      }
    } else if (path.length > 1) {
      _lastWheelStep = now;
      final parentId = '${path[path.length - 2]['distributorId'] ?? ''}';
      setState(() => _focusedId = parentId == '${path.first['distributorId']}' ? null : parentId);
      WidgetsBinding.instance.addPostFrameCallback((_) => _animateToFocused());
    }
  }

  void _openSearchDialog(Map<String, dynamic> root) {
    final allNodes = _flattenNodes(root);
    String q = '';
    showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) {
          final matches = allNodes.where((n) {
            if (q.isEmpty) return true;
            final low = q.toLowerCase();
            return '${n['businessName'] ?? ''}'.toLowerCase().contains(low) ||
                '${n['distributorId'] ?? ''}'.toLowerCase().contains(low) ||
                '${n['ficdId'] ?? ''}'.toLowerCase().contains(low) ||
                '${n['primaryPincode'] ?? ''}'.toLowerCase().contains(low);
          }).toList();

          return AlertDialog(
            title: const Text('Search Hub in Network', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
            content: SizedBox(
              width: 320,
              height: 300,
              child: Column(
                children: [
                  TextField(
                    autofocus: true,
                    onChanged: (v) => setDialogState(() => q = v.trim()),
                    decoration: InputDecoration(
                      hintText: 'Name, FICD ID, or PIN...',
                      prefixIcon: const Icon(Icons.search, size: 19),
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                      contentPadding: const EdgeInsets.symmetric(vertical: 8),
                    ),
                  ),
                  const SizedBox(height: 10),
                  Expanded(
                    child: ListView.builder(
                      itemCount: matches.length,
                      itemBuilder: (_, idx) {
                        final n = matches[idx];
                        return ListTile(
                          dense: true,
                          title: Text('${n['businessName'] ?? 'Hub'}', style: const TextStyle(fontWeight: FontWeight.w700)),
                          subtitle: Text('${n['ficdId'] ?? n['distributorId']} • PIN ${n['primaryPincode'] ?? '-'}'),
                          onTap: () {
                            Navigator.of(ctx).pop();
                            setState(() => _focusedId = '${n['distributorId'] ?? ''}');
                          },
                        );
                      },
                    ),
                  ),
                ],
              ),
            ),
            actions: [
              TextButton(onPressed: () => Navigator.of(ctx).pop(), child: const Text('Close')),
            ],
          );
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(_error!, textAlign: TextAlign.center, style: const TextStyle(color: AppColors.rose)),
              const SizedBox(height: 12),
              ElevatedButton(onPressed: _loadTree, child: const Text('Retry')),
            ],
          ),
        ),
      );
    }

    if (_inspectHub != null) {
      return _buildInspectPage(_inspectHub!, _inspectPos);
    }

    final rootRaw = (_tree?['root'] is Map<String, dynamic>)
        ? _tree!['root'] as Map<String, dynamic>
        : _tree ?? widget.session;
    final root = _showDemoBranches ? _attachDemoBranches(rootRaw) : rootRaw;

    final path = (_focusedId != null ? _findPath(root, _focusedId!) : null) ?? [root];
    final focused = path.last;

    final personalPv = root['personalPv'] ?? 0;
    final leftLegPv = root['leftLegPv'] ?? 0;
    final rightLegPv = root['rightLegPv'] ?? 0;
    final totalGroupPv = root['totalGroupPv'] ?? 0;

    return RefreshIndicator(
      onRefresh: _loadTree,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(12, 12, 12, 110),
        children: [
          // Top PV KPI Cards
          Row(
            children: [
              Expanded(
                child: PremiumKpiCard(
                  label: 'PERSONAL PV',
                  value: '$personalPv',
                  subtitle: 'Self volume',
                  icon: Icons.person_outline_rounded,
                  accent: AppColors.primary,
                  valueColor: AppColors.primary,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: PremiumKpiCard(
                  label: 'TOTAL GROUP PV',
                  value: '$totalGroupPv',
                  subtitle: 'Left + Right legs',
                  icon: Icons.groups_rounded,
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
                  label: 'LEFT LEG PV',
                  value: '$leftLegPv',
                  subtitle: 'Left branch',
                  icon: Icons.call_split_rounded,
                  accent: const Color(0xFF2563EB),
                  valueColor: const Color(0xFF2563EB),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: PremiumKpiCard(
                  label: 'RIGHT LEG PV',
                  value: '$rightLegPv',
                  subtitle: 'Right branch',
                  icon: Icons.trending_up_rounded,
                  accent: const Color(0xFF059669),
                  valueColor: const Color(0xFF059669),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),

          // Top Toolbar Card matching Website
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              color: AppColors.surface,
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: AppColors.border),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.04),
                  blurRadius: 10,
                  offset: const Offset(0, 3),
                ),
              ],
            ),
            child: Row(
              children: [
                InkWell(
                  onTap: () {
                    setState(() {
                      _focusedId = null;
                      _manualZoom = null;
                    });
                    WidgetsBinding.instance.addPostFrameCallback((_) => _animateToFocused());
                  },
                  borderRadius: BorderRadius.circular(20),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                    decoration: BoxDecoration(
                      color: AppColors.primary,
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: Text(
                      path.length <= 1 ? 'You (Root)' : '← You (Root)',
                      style: const TextStyle(color: Colors.white, fontSize: 12.5, fontWeight: FontWeight.w800),
                    ),
                  ),
                ),
                const Spacer(),
                InkWell(
                  onTap: () => _openSearchDialog(root),
                  borderRadius: BorderRadius.circular(14),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                    decoration: BoxDecoration(
                      color: AppColors.primary,
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: const Row(
                      children: [
                        Icon(Icons.search, color: Colors.white, size: 16),
                        SizedBox(width: 5),
                        Text('Search', style: TextStyle(color: Colors.white, fontSize: 12.5, fontWeight: FontWeight.w800)),
                      ],
                    ),
                  ),
                ),
                const SizedBox(width: 6),
                _ZoomBtn(
                  icon: Icons.zoom_out_rounded,
                  onTap: () {
                    setState(() => _manualZoom = ((_manualZoom ?? 0.56) - 0.08).clamp(0.40, 1.15));
                    WidgetsBinding.instance.addPostFrameCallback((_) => _animateToFocused());
                  },
                ),
                const SizedBox(width: 6),
                _ZoomBtn(
                  icon: Icons.zoom_in_rounded,
                  onTap: () {
                    setState(() => _manualZoom = ((_manualZoom ?? 0.56) + 0.08).clamp(0.40, 1.15));
                    WidgetsBinding.instance.addPostFrameCallback((_) => _animateToFocused());
                  },
                ),
              ],
            ),
          ),

          // Breadcrumb Trail when drilled down into Left/Right branches
          if (path.length > 1) ...[
            const SizedBox(height: 8),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: List.generate(path.length, (i) {
                  final node = path[i];
                  final isLast = i == path.length - 1;
                  return Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      InkWell(
                        onTap: () => setState(() {
                          _focusedId = i == 0 ? null : '${node['distributorId']}';
                        }),
                        borderRadius: BorderRadius.circular(12),
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                          decoration: BoxDecoration(
                            color: isLast ? AppColors.primary : AppColors.surface,
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: isLast ? AppColors.primary : AppColors.border),
                          ),
                          child: Text(
                            i == 0 ? 'Root' : '${node['businessName'] ?? 'Branch'}',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              color: isLast ? Colors.white : AppColors.textBody,
                            ),
                          ),
                        ),
                      ),
                      if (!isLast)
                        const Padding(
                          padding: EdgeInsets.symmetric(horizontal: 4),
                          child: Icon(Icons.chevron_right_rounded, size: 16, color: AppColors.textMuted),
                        ),
                    ],
                  );
                }),
              ),
            ),
          ],

          const SizedBox(height: 10),

          // Full Growing Tree Map Viewport (Parent levels stay visible + smooth camera pan)
          LayoutBuilder(
            builder: (context, constraints) {
              final vpW = constraints.maxWidth;

              return Listener(
                onPointerDown: (event) {
                  _dragStartPos = event.localPosition;
                  _dragAccumDy = 0;
                },
                onPointerMove: (event) {
                  _dragAccumDy += event.delta.dy;
                  if (_dragAccumDy < -40) {
                    _dragAccumDy = 0;
                    _stepTreeByGesture(
                      path,
                      focused,
                      _dragStartPos.dx,
                      vpW,
                      true,
                    );
                    _dragStartPos = event.localPosition;
                  } else if (_dragAccumDy > 40) {
                    _dragAccumDy = 0;
                    _stepTreeByGesture(
                      path,
                      focused,
                      _dragStartPos.dx,
                      vpW,
                      false,
                    );
                    _dragStartPos = event.localPosition;
                  }
                },
                onPointerSignal: (event) {
                  if (event is PointerScrollEvent) {
                    _stepTreeByGesture(
                      path,
                      focused,
                      event.localPosition.dx,
                      vpW,
                      event.scrollDelta.dy > 0,
                    );
                  }
                },
                child: Container(
                  height: 490,
                  decoration: BoxDecoration(
                    color: const Color(0xFFF1F5F9),
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(color: AppColors.border),
                  ),
                  child: Stack(
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(18),
                        child: InteractiveViewer(
                          transformationController: _mapController,
                          constrained: false,
                          boundaryMargin: const EdgeInsets.all(160),
                          minScale: 0.45,
                          maxScale: 1.30,
                          child: SizedBox(
                            width: 1100,
                            child: Padding(
                              padding: const EdgeInsets.symmetric(vertical: 14),
                              child: Center(
                                child: _buildPathTree(path, 0),
                              ),
                            ),
                          ),
                        ),
                      ),
                      if (path.length > 1)
                        Positioned(
                          top: 10,
                          left: 10,
                          child: InkWell(
                            onTap: () {
                              final parentId = '${path[path.length - 2]['distributorId'] ?? ''}';
                              setState(() {
                                _focusedId = parentId == '${path.first['distributorId']}' ? null : parentId;
                              });
                              WidgetsBinding.instance.addPostFrameCallback((_) => _animateToFocused());
                            },
                            borderRadius: BorderRadius.circular(16),
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                              decoration: BoxDecoration(
                                color: Colors.white.withValues(alpha: 0.94),
                                borderRadius: BorderRadius.circular(16),
                                border: Border.all(color: AppColors.primaryBorder),
                                boxShadow: [
                                  BoxShadow(
                                    color: Colors.black.withValues(alpha: 0.08),
                                    blurRadius: 6,
                                  ),
                                ],
                              ),
                              child: const Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(Icons.arrow_upward_rounded, size: 14, color: AppColors.primary),
                                  SizedBox(width: 4),
                                  Text(
                                    'Back 1 Level',
                                    style: TextStyle(
                                      fontSize: 11.5,
                                      fontWeight: FontWeight.w800,
                                      color: AppColors.primary,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
              );
            },
          ),
        ],
      ),
    );
  }

  Widget _buildPathTree(List<Map<String, dynamic>> path, int depth) {
    final node = path[depth];
    final isRoot = depth == 0;
    final leftNode = node['left'] is Map<String, dynamic> ? node['left'] as Map<String, dynamic> : null;
    final rightNode = node['right'] is Map<String, dynamic> ? node['right'] as Map<String, dynamic> : null;
    final hasNext = depth < path.length - 1;
    final nextId = hasNext ? '${path[depth + 1]['distributorId'] ?? ''}' : null;
    final isLeftActive = hasNext && '${leftNode?['distributorId'] ?? ''}' == nextId;
    final isRightActive = hasNext && '${rightNode?['distributorId'] ?? ''}' == nextId;

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        _buildFocusedParentCard(node, isRoot),
        SizedBox(
          width: 310,
          height: 26,
          child: CustomPaint(painter: _BranchConnectorPainter()),
        ),
        Row(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 6),
              child: isLeftActive
                  ? _buildPathTree(path, depth + 1)
                  : (hasNext
                      ? _buildCollapsedSiblingCard(leftNode, 'LEFT')
                      : SizedBox(width: 255, child: _buildBranchCard(leftNode, 'LEFT'))),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 6),
              child: isRightActive
                  ? _buildPathTree(path, depth + 1)
                  : (hasNext
                      ? _buildCollapsedSiblingCard(rightNode, 'RIGHT')
                      : SizedBox(width: 255, child: _buildBranchCard(rightNode, 'RIGHT'))),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildCollapsedSiblingCard(Map<String, dynamic>? child, String position) {
    final isLeft = position == 'LEFT';
    final accent = isLeft ? const Color(0xFF2563EB) : const Color(0xFF059669);
    if (child == null) {
      return Container(
        width: 195,
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: const Color(0xFFF8FAFC),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: const Color(0xFFCBD5E1)),
        ),
        child: Text(
          '$position • OPEN SLOT',
          style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: accent),
        ),
      );
    }

    final childBranches = (child['left'] != null ? 1 : 0) + (child['right'] != null ? 1 : 0);
    return InkWell(
      onTap: () {
        setState(() => _focusedId = '${child['distributorId'] ?? ''}');
        WidgetsBinding.instance.addPostFrameCallback((_) => _animateToFocused());
      },
      borderRadius: BorderRadius.circular(14),
      child: Container(
        width: 175,
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: const Color(0xFFCBD5E1), width: 1.4),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(position, style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: accent)),
                Text('PIN ${child['primaryPincode'] ?? '-'}', style: const TextStyle(fontSize: 10.5, color: AppColors.textMuted)),
              ],
            ),
            const SizedBox(height: 4),
            Text(
              '${child['businessName'] ?? 'Hub'}',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: AppColors.textDark),
            ),
            Text(
              '${child['contactPerson'] ?? ''} • $childBranches/2 branches',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 11, color: AppColors.textMuted),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildFocusedParentCard(Map<String, dynamic> node, bool isRoot) {
    final personalPv = node['personalPv'] ?? 0;
    final leftLegPv = node['leftLegPv'] ?? 0;
    final rightLegPv = node['rightLegPv'] ?? 0;

    return GestureDetector(
      onTap: () => setState(() {
        _inspectHub = node;
        _inspectPos = isRoot ? 'ROOT' : '${node['treePosition'] ?? 'BRANCH'}';
        _detailPeriod = 'ALL';
      }),
      child: Container(
        width: 280,
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        decoration: BoxDecoration(
          color: AppColors.primary,
          borderRadius: BorderRadius.circular(16),
          boxShadow: [
            BoxShadow(
              color: AppColors.primary.withValues(alpha: 0.22),
              blurRadius: 12,
              offset: const Offset(0, 5),
            ),
          ],
        ),
        child: Column(
          children: [
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
              decoration: BoxDecoration(
                color: Colors.white.withValues(alpha: 0.16),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Text(
                isRoot ? 'ROOT (YOU)' : '${node['treePosition'] ?? 'ACTIVE'} BRANCH',
                style: const TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.w800),
              ),
            ),
            const SizedBox(height: 6),
            Text(
              '${node['businessName'] ?? 'Hub'}',
              textAlign: TextAlign.center,
              style: const TextStyle(color: Colors.white, fontSize: 16.5, fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 2),
            Text(
              '${node['contactPerson'] ?? ''} • PIN ${node['primaryPincode'] ?? ''}',
              style: const TextStyle(color: Colors.white70, fontSize: 11.5),
            ),
            const SizedBox(height: 8),
            Text(
              'Personal: $personalPv PV   L Leg: $leftLegPv PV',
              style: const TextStyle(color: AppColors.accentGold, fontSize: 11.5, fontWeight: FontWeight.w800),
            ),
            Text(
              'R Leg: $rightLegPv PV',
              style: const TextStyle(color: AppColors.accentGold, fontSize: 11.5, fontWeight: FontWeight.w800),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildBranchCard(Map<String, dynamic>? child, String position) {
    final isLeft = position == 'LEFT';
    final accent = isLeft ? const Color(0xFF2563EB) : const Color(0xFF059669);
    final bgTint = isLeft ? const Color(0xFFF8FAFF) : const Color(0xFFF4FBF8);

    if (child == null) {
      return Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: bgTint,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: accent.withValues(alpha: 0.45), width: 1.5),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('$position BRANCH • OPEN', style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: accent)),
            const SizedBox(height: 8),
            Text('Open ${isLeft ? 'Left' : 'Right'} Slot', style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
            const SizedBox(height: 4),
            const Text('Available for onboarding an unassigned PIN territory partner.', style: TextStyle(fontSize: 12, color: AppColors.textMuted)),
          ],
        ),
      );
    }

    final childBranches = (child['left'] != null ? 1 : 0) + (child['right'] != null ? 1 : 0);
    final downlineCount = child['downlineCount'] ?? childBranches;
    final sales = num.tryParse('${child['totalSales'] ?? 0}') ?? 0;
    final stockPurchased = num.tryParse('${child['totalStockPurchased'] ?? 0}') ?? 0;
    final ordersCount = child['ordersCount'] ?? child['totalOrders'] ?? 0;
    final stockOrdersCount = child['stockOrdersCount'] ?? 0;
    final personalPv = child['personalPv'] ?? 0;

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: bgTint,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: accent, width: 1.5),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: accent.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  '$position BRANCH',
                  style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: accent),
                ),
              ),
              Text(
                'PIN ${child['primaryPincode'] ?? '-'}',
                style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: AppColors.textMuted),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            '${child['businessName'] ?? 'Hub'}',
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800, color: AppColors.textDark),
          ),
          Text(
            '${child['contactPerson'] ?? ''} • ${child['city'] ?? 'Regional Hub'}',
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontSize: 11.5, color: AppColors.textMuted),
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: AppColors.border),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Hub Sales ($ordersCount)', style: const TextStyle(fontSize: 10, color: AppColors.textMuted, fontWeight: FontWeight.w600)),
                      const SizedBox(height: 2),
                      Text(formatInr(sales), style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: AppColors.textDark)),
                    ],
                  ),
                ),
              ),
              const SizedBox(width: 6),
              Expanded(
                child: Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: AppColors.border),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Stock Bought ($stockOrdersCount)', style: const TextStyle(fontSize: 10, color: AppColors.textMuted, fontWeight: FontWeight.w600)),
                      const SizedBox(height: 2),
                      Text(formatInr(stockPurchased), style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: AppColors.textDark)),
                    ],
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: AppColors.borderLight),
            ),
            child: Text(
              'Personal PV: $personalPv PV',
              style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: AppColors.textDark),
            ),
          ),
          const SizedBox(height: 6),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text('Direct Branches: $childBranches/2', style: const TextStyle(fontSize: 10.5, color: AppColors.textMuted, fontWeight: FontWeight.w600)),
              Text('Total Downline: $downlineCount', style: const TextStyle(fontSize: 10.5, color: AppColors.textMuted, fontWeight: FontWeight.w600)),
            ],
          ),
          const SizedBox(height: 10),
          SizedBox(
            width: double.infinity,
            child: ElevatedButton.icon(
              onPressed: () {
                setState(() => _focusedId = '${child['distributorId'] ?? ''}');
                WidgetsBinding.instance.addPostFrameCallback((_) => _animateToFocused());
              },
              icon: const Icon(Icons.keyboard_arrow_down_rounded, size: 17),
              label: Text(
                'Explore 2 Branches ($childBranches/2)',
                style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
              ),
              style: ElevatedButton.styleFrom(
                backgroundColor: accent,
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 10),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
              ),
            ),
          ),
          const SizedBox(height: 6),
          SizedBox(
            width: double.infinity,
            child: OutlinedButton.icon(
              onPressed: () => setState(() {
                _inspectHub = child;
                _inspectPos = position;
                _detailPeriod = 'ALL';
              }),
              icon: const Icon(Icons.visibility_outlined, size: 16),
              label: const Text('Sales & Stock', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
              style: OutlinedButton.styleFrom(
                backgroundColor: Colors.white,
                side: const BorderSide(color: AppColors.border),
                foregroundColor: AppColors.textDark,
                padding: const EdgeInsets.symmetric(vertical: 9),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildInspectPage(Map<String, dynamic> hub, String branchPos) {
    final sales = num.tryParse('${hub['totalSales'] ?? 0}') ?? 0;
    final stockPurchased = num.tryParse('${hub['totalStockPurchased'] ?? 0}') ?? 0;
    final ordersCount = hub['ordersCount'] ?? hub['totalOrders'] ?? 0;
    final stockOrdersCount = hub['stockOrdersCount'] ?? 0;
    final stockUnits = hub['currentStockUnits'] ?? 0;
    final personalPv = hub['personalPv'] ?? 0;
    final leftPv = hub['leftLegPv'] ?? 0;
    final rightPv = hub['rightLegPv'] ?? 0;
    final recentOrders = hub['recentOrders'] is List
        ? (hub['recentOrders'] as List).whereType<Map<String, dynamic>>().toList()
        : <Map<String, dynamic>>[];

    final now = DateTime.now();
    final filteredOrders = recentOrders.where((o) {
      if (_detailPeriod == 'ALL') return true;
      final created = DateTime.tryParse('${o['createdAt'] ?? ''}');
      if (created == null) return true;
      if (_detailPeriod == 'TODAY') {
        return created.year == now.year && created.month == now.month && created.day == now.day;
      }
      if (_detailPeriod == 'WEEK') {
        return now.difference(created).inDays <= 7;
      }
      if (_detailPeriod == 'MONTH') {
        return created.year == now.year && created.month == now.month;
      }
      return true;
    }).toList();

    return ListView(
      padding: const EdgeInsets.fromLTRB(14, 14, 14, 110),
      children: [
        Align(
          alignment: Alignment.centerLeft,
          child: TextButton.icon(
            onPressed: () => setState(() => _inspectHub = null),
            icon: const Icon(Icons.arrow_back, size: 17, color: AppColors.primary),
            label: const Text('Back to Referral Tree', style: TextStyle(fontWeight: FontWeight.w800, color: AppColors.primary)),
          ),
        ),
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
              Text('$branchPos BRANCH', style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: AppColors.primary)),
              const SizedBox(height: 4),
              Text('${hub['businessName'] ?? 'Hub'}', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: AppColors.textDark)),
              Text(
                'Hub ID: ${hub['ficdId'] ?? hub['distributorId'] ?? '-'} • ${hub['contactPerson'] ?? ''} • PIN ${hub['primaryPincode'] ?? '-'}',
                style: const TextStyle(fontSize: 12, color: AppColors.textMuted),
              ),
              if (hub['phone'] != null) Text('Phone: ${hub['phone']}', style: const TextStyle(fontSize: 12, color: AppColors.textBody)),
              if (hub['email'] != null) Text('Email: ${hub['email']}', style: const TextStyle(fontSize: 12, color: AppColors.textBody)),
            ],
          ),
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(child: _PvStatBox(label: 'TOTAL SALES ($ordersCount)', value: formatInr(sales, decimals: 0), color: const Color(0xFF15803D))),
            const SizedBox(width: 10),
            Expanded(child: _PvStatBox(label: 'STOCK PURCHASED ($stockOrdersCount)', value: formatInr(stockPurchased, decimals: 0), color: const Color(0xFFB45309))),
          ],
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(child: _PvStatBox(label: 'PERSONAL PV', value: '$personalPv PV', color: AppColors.primary)),
            const SizedBox(width: 10),
            Expanded(child: _PvStatBox(label: 'CURRENT HUB STOCK', value: '$stockUnits units', color: AppColors.primary)),
          ],
        ),
        const SizedBox(height: 10),
        _PvStatBox(label: 'BINARY LEG PV', value: 'L: $leftPv • R: $rightPv', color: AppColors.textDark),
        const SizedBox(height: 14),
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
              const Text('Filter by Period', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800)),
              const SizedBox(height: 8),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    for (final p in const [
                      ['ALL', 'All Time'],
                      ['TODAY', 'Today'],
                      ['WEEK', 'Last 7 Days'],
                      ['MONTH', 'This Month'],
                    ])
                      Padding(
                        padding: const EdgeInsets.only(right: 8),
                        child: ChoiceChip(
                          label: Text(p[1]),
                          selected: _detailPeriod == p[0],
                          onSelected: (_) => setState(() => _detailPeriod = p[0]),
                          selectedColor: AppColors.primary,
                          labelStyle: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                            color: _detailPeriod == p[0] ? Colors.white : AppColors.textBody,
                          ),
                        ),
                      ),
                  ],
                ),
              ),
              const Divider(height: 20),
              Text('Recent Customer Sales (${filteredOrders.length})', style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800)),
              const SizedBox(height: 8),
              if (filteredOrders.isEmpty)
                const Text('No customer sales recorded for this period.', style: TextStyle(color: AppColors.textMuted))
              else
                ...filteredOrders.map((o) => Padding(
                      padding: const EdgeInsets.symmetric(vertical: 5),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text('${o['orderId'] ?? ''} • ${o['customerName'] ?? ''}', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12.5)),
                                Text('${o['orderStatus'] ?? ''}', style: const TextStyle(fontSize: 11, color: AppColors.primary, fontWeight: FontWeight.w700)),
                              ],
                            ),
                          ),
                          Text(formatInr(num.tryParse('${o['totalAmount'] ?? 0}') ?? 0), style: const TextStyle(fontWeight: FontWeight.w800)),
                        ],
                      ),
                    )),
            ],
          ),
        ),
      ],
    );
  }
}

class _BranchConnectorPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = const Color(0xFF785A46)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.5
      ..strokeCap = StrokeCap.round;

    final midX = size.width / 2;
    const leftX = 95.0;
    final rightX = size.width - 95.0;

    final leftPath = Path()
      ..moveTo(midX, 0)
      ..lineTo(midX, 8)
      ..cubicTo(midX, 20, leftX, 12, leftX, size.height);
    canvas.drawPath(leftPath, paint);

    final rightPath = Path()
      ..moveTo(midX, 0)
      ..lineTo(midX, 8)
      ..cubicTo(midX, 20, rightX, 12, rightX, size.height);
    canvas.drawPath(rightPath, paint);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class _ZoomBtn extends StatelessWidget {
  final IconData icon;
  final VoidCallback onTap;
  const _ZoomBtn({required this.icon, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        width: 36,
        height: 36,
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: AppColors.border),
        ),
        child: Icon(icon, size: 19, color: AppColors.primary),
      ),
    );
  }
}

class _PvStatBox extends StatelessWidget {
  final String label;
  final String value;
  final Color color;
  const _PvStatBox({required this.label, required this.value, required this.color});

  @override
  Widget build(BuildContext context) {
    return PremiumKpiCard(
      label: label,
      value: value,
      icon: Icons.bolt_rounded,
      accent: color,
      valueColor: color,
    );
  }
}
