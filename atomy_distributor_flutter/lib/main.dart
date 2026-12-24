import 'dart:ui' show PointerDeviceKind;
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'screens/home_tab.dart';
import 'screens/login_screen.dart';
import 'screens/menu_hub_screen.dart';
import 'screens/menu_tab.dart';
import 'screens/orders_tab.dart';
import 'screens/purchase_portal_screen.dart';
import 'screens/refer_tab.dart';
import 'services/distributor_api.dart';
import 'theme/app_theme.dart';
import 'widgets/curved_bottom_nav.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setEnabledSystemUIMode(
    SystemUiMode.manual,
    overlays: [SystemUiOverlay.top],
  );
  runApp(const AtomyDistributorApp());
}

class AtomyDistributorApp extends StatelessWidget {
  const AtomyDistributorApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'FIC Partner',
      debugShowCheckedModeBanner: false,
      scrollBehavior: const MaterialScrollBehavior().copyWith(
        dragDevices: {
          PointerDeviceKind.touch,
          PointerDeviceKind.mouse,
          PointerDeviceKind.trackpad,
          PointerDeviceKind.stylus,
        },
      ),
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: AppColors.primary),
        scaffoldBackgroundColor: AppColors.background,
        useMaterial3: true,
        snackBarTheme: SnackBarThemeData(
          behavior: SnackBarBehavior.floating,
          backgroundColor: AppColors.primary,
          elevation: 8,
          insetPadding: const EdgeInsets.fromLTRB(16, 0, 16, 18),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
          ),
          contentTextStyle: const TextStyle(
            color: Colors.white,
            fontSize: 13,
            fontWeight: FontWeight.w700,
          ),
          actionTextColor: const Color(0xFFFDE68A),
        ),
      ),
      home: const _AppGate(),
    );
  }
}

class _AppGate extends StatefulWidget {
  const _AppGate();

  @override
  State<_AppGate> createState() => _AppGateState();
}

class _AppGateState extends State<_AppGate> {
  Map<String, dynamic>? _session;
  bool _checkingSession = true;

  @override
  void initState() {
    super.initState();
    _restore();
  }

  Future<void> _restore() async {
    final s = await DistributorApi.loadSession();
    if (mounted) {
      setState(() {
        _session = s;
        _checkingSession = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_checkingSession) {
      return const Scaffold(
        body: Center(child: CircularProgressIndicator()),
      );
    }

    if (_session == null) {
      return DistributorLoginScreen(
        onLoginSuccess: (s) => setState(() => _session = s),
      );
    }

    return DistributorShell(
      session: _session!,
      onLogout: () async {
        await DistributorApi.clearSession();
        if (mounted) setState(() => _session = null);
      },
    );
  }
}

enum AppSection { ficPartner, purchase }

class DistributorShell extends StatefulWidget {
  final Map<String, dynamic> session;
  final VoidCallback onLogout;

  const DistributorShell({
    super.key,
    required this.session,
    required this.onLogout,
  });

  @override
  State<DistributorShell> createState() => _DistributorShellState();
}

class _DistributorShellState extends State<DistributorShell> {
  AppSection _activeSection = AppSection.ficPartner;
  int _partnerTabIndex = 2; // 0: Orders, 1: Menu sub-page, 2: Home (center), 3: Refer, 4: Hub
  bool _menuDrawerOpen = false;
  bool _headerVisible = true;
  bool _inReviewVideoTab = false;
  String? _activeMenuSubPage;
  String? _focusOrderId;
  bool _loading = false;

  bool _handleBodyScroll(ScrollNotification notification) {
    final isHome = _activeSection == AppSection.ficPartner && _partnerTabIndex == 2;
    if (isHome) {
      if (!_headerVisible) setState(() => _headerVisible = true);
      return false;
    }
    if (notification.depth != 0) return false;
    if (notification.metrics.axis != Axis.vertical) return false;

    if (notification is ScrollUpdateNotification) {
      final pixels = notification.metrics.pixels;
      final delta = notification.scrollDelta ?? 0;
      if (pixels <= 8) {
        if (!_headerVisible) setState(() => _headerVisible = true);
      } else if (delta > 6 && pixels > 24 && _headerVisible) {
        setState(() => _headerVisible = false);
      } else if (delta < -6 && !_headerVisible) {
        setState(() => _headerVisible = true);
      }
    }
    return false;
  }
  Map<String, dynamic> _profile = {};
  Map<String, dynamic> _stats = {};
  List<Map<String, dynamic>> _orders = [];
  List<Map<String, dynamic>> _inventory = [];
  List<Map<String, dynamic>> _customers = [];
  List<Map<String, dynamic>> _memberships = [];
  List<Map<String, dynamic>> _tickets = [];
  List<Map<String, dynamic>> _notices = [];

  String get _distributorId =>
      '${_profile['distributorId'] ?? _profile['id'] ?? widget.session['distributorId'] ?? widget.session['id'] ?? ''}';

  @override
  void initState() {
    super.initState();
    _profile = Map<String, dynamic>.from(widget.session);
    _loadDashboard();
  }

  Future<void> _loadDashboard() async {
    final id = _distributorId;
    if (id.isEmpty) return;
    setState(() => _loading = true);
    var failures = 0;
    String? lastError;

    T captureError<T>(Object e, T fallback) {
      failures++;
      lastError = e.toString().replaceFirst('Exception: ', '');
      debugPrint('[Dashboard] load error: $lastError');
      return fallback;
    }

    try {
      final email = '${_profile['email'] ?? widget.session['email'] ?? ''}';
      final results = await Future.wait([
        DistributorApi.fetchProfile(id, email: email)
            .catchError((e) => captureError(e, <String, dynamic>{})),
        DistributorApi.fetchStats(id)
            .catchError((e) => captureError(e, <String, dynamic>{})),
        DistributorApi.fetchOrders(id)
            .catchError((e) => captureError(e, <Map<String, dynamic>>[])),
        DistributorApi.fetchInventory(id)
            .catchError((e) => captureError(e, <Map<String, dynamic>>[])),
        DistributorApi.fetchCustomers(id)
            .catchError((e) => captureError(e, <Map<String, dynamic>>[])),
        DistributorApi.fetchMemberships()
            .catchError((e) => captureError(e, <Map<String, dynamic>>[])),
        DistributorApi.fetchTickets(id)
            .catchError((e) => captureError(e, <Map<String, dynamic>>[])),
        DistributorApi.fetchNotices()
            .catchError((e) => captureError(e, <Map<String, dynamic>>[])),
      ]);
      if (mounted) {
        final fetchedProfile = results[0] as Map<String, dynamic>;
        setState(() {
          if (fetchedProfile.isNotEmpty) {
            _profile = {..._profile, ...fetchedProfile};
          }
          _stats = results[1] as Map<String, dynamic>;
          _orders = results[2] as List<Map<String, dynamic>>;
          _inventory = results[3] as List<Map<String, dynamic>>;
          _customers = results[4] as List<Map<String, dynamic>>;
          _memberships = results[5] as List<Map<String, dynamic>>;
          _tickets = results[6] as List<Map<String, dynamic>>;
          _notices = results[7] as List<Map<String, dynamic>>;
        });
        if (failures == 8 && lastError != null) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text('Could not load data from server: $lastError'),
              action: SnackBarAction(
                label: 'Retry',
                onPressed: _loadDashboard,
              ),
              duration: const Duration(seconds: 6),
            ),
          );
        }
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final pendingCount = _orders.where((o) {
      final st = '${o['orderStatus'] ?? o['status'] ?? ''}'.toUpperCase();
      final pickupSt = '${o['pickupStatus'] ?? ''}'.toUpperCase();
      final isDeliv = st == 'DELIVERED' || st == 'COLLECTED' || pickupSt == 'COLLECTED';
      return !isDeliv && !st.contains('CANCEL');
    }).length;

    final partnerScreens = [
      OrdersTab(
        distributorId: _distributorId,
        distributor: _profile,
        orders: _orders,
        focusOrderId: _focusOrderId,
        onClearFocusOrder: () => setState(() => _focusOrderId = null),
        onRefresh: _loadDashboard,
      ),
      MenuHubScreen(
        distributorId: _distributorId,
        profile: _profile,
        stats: _stats,
        orders: _orders,
        inventory: _inventory,
        customers: _customers,
        memberships: _memberships,
        tickets: _tickets,
        notices: _notices,
        initialSubPage: _activeMenuSubPage,
        onRefresh: _loadDashboard,
        onSwitchPartnerTab: (idx) => setState(() {
          if (idx == 1) {
            _menuDrawerOpen = true;
          } else {
            _partnerTabIndex = idx;
            _menuDrawerOpen = false;
          }
        }),
        onLogout: widget.onLogout,
      ),
      HomeTab(
        session: _profile,
        stats: _stats,
        orders: _orders,
        inventory: _inventory,
        notices: _notices,
        loading: _loading,
        onRefresh: _loadDashboard,
        onNavigateTab: (i) {
          // 0: Orders, 1: Menu (3/4 sidebar), 2: Home, 3: Refer, 4: Hub
          if (i == 1) {
            setState(() => _menuDrawerOpen = true);
          } else {
            setState(() {
              _partnerTabIndex = i.clamp(0, 4).toInt();
              _menuDrawerOpen = false;
            });
          }
        },
        onOpenOrder: (orderId) {
          setState(() {
            _focusOrderId = orderId;
            _partnerTabIndex = 0;
            _menuDrawerOpen = false;
          });
        },
      ),
      ReferTab(
        distributorId: _distributorId,
        session: _profile,
      ),
      MenuTab(
        session: _profile,
        inventoryCount: _inventory.length,
        customersCount: _customers.length,
        ticketsCount: _tickets.length,
        onLogout: widget.onLogout,
      ),
    ];

    final isPurchaseSection = _activeSection == AppSection.purchase;
    final isVideoFullscreen = isPurchaseSection && _inReviewVideoTab;
    final isHome = !isPurchaseSection && _partnerTabIndex == 2;
    final showHeader = !isVideoFullscreen && (isHome || _headerVisible);

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: const SystemUiOverlayStyle(
        statusBarColor: Colors.transparent,
        statusBarIconBrightness: Brightness.light,
        statusBarBrightness: Brightness.dark,
      ),
      child: Stack(
        children: [
          Scaffold(
            extendBody: !isPurchaseSection,
            resizeToAvoidBottomInset: false,
            body: Column(
              children: [
                // Fixed status bar backdrop in theme navy (black in fullscreen video)
                if (!isVideoFullscreen)
                  Container(
                    color: AppColors.primary,
                    width: double.infinity,
                    height: MediaQuery.of(context).padding.top,
                  ),
                // Collapsible header (always visible on Home; hides on scroll on other pages)
                ClipRect(
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 220),
                    curve: Curves.easeOutCubic,
                    height: showHeader ? 62 : 0,
                    color: AppColors.primary,
                    child: SingleChildScrollView(
                      physics: const NeverScrollableScrollPhysics(),
                      child: SizedBox(
                        height: 62,
                        child: Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                          child: Row(
                            children: [
                              Expanded(
                                child: _HeaderSectionButton(
                                  label: 'FIC Partner',
                                  backgroundColor: const Color(0xFF1D4ED8),
                                  foregroundColor: Colors.white,
                                  borderColor: _activeSection == AppSection.ficPartner
                                      ? Colors.white
                                      : Colors.white.withValues(alpha: 0.45),
                                  leading: Container(
                                    width: 26,
                                    height: 26,
                                    padding: const EdgeInsets.all(2.5),
                                    decoration: const BoxDecoration(
                                      color: Colors.white,
                                      shape: BoxShape.circle,
                                    ),
                                    child: ClipOval(
                                      child: Image.asset('assets/logo.png', fit: BoxFit.contain),
                                    ),
                                  ),
                                  active: _activeSection == AppSection.ficPartner,
                                  onTap: () => setState(() {
                                    _activeSection = AppSection.ficPartner;
                                    _inReviewVideoTab = false;
                                    _headerVisible = true;
                                  }),
                                ),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: _HeaderSectionButton(
                                  label: 'Purchase',
                                  icon: Icons.shopping_bag_rounded,
                                  backgroundColor: Colors.white,
                                  foregroundColor: AppColors.primary,
                                  borderColor: _activeSection == AppSection.purchase
                                      ? AppColors.accentGold
                                      : Colors.white,
                                  active: _activeSection == AppSection.purchase,
                                  onTap: () => setState(() {
                                    _activeSection = AppSection.purchase;
                                    _menuDrawerOpen = false;
                                    _headerVisible = true;
                                  }),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
                Expanded(
                  child: NotificationListener<ScrollNotification>(
                    onNotification: _handleBodyScroll,
                    child: isPurchaseSection
                        ? PurchasePortalScreen(
                            distributorId: _distributorId,
                            onInventoryUpdated: _loadDashboard,
                            onVideoModeChanged: (isVideo) {
                              if (_inReviewVideoTab != isVideo) {
                                setState(() => _inReviewVideoTab = isVideo);
                              }
                            },
                          )
                        : IndexedStack(
                            index: _partnerTabIndex,
                            children: partnerScreens,
                          ),
                  ),
                ),
              ],
            ),
            bottomNavigationBar: isPurchaseSection
                ? null
                : CurvedBottomNav(
                    currentIndex: _menuDrawerOpen ? 1 : _partnerTabIndex,
                    pendingOrdersCount: pendingCount,
                    onTap: (i) {
                      if (i == 1) {
                        setState(() => _menuDrawerOpen = !_menuDrawerOpen);
                      } else {
                        setState(() {
                          _menuDrawerOpen = false;
                          _partnerTabIndex = i;
                          _headerVisible = true;
                        });
                      }
                    },
                  ),
          ),
          // 3/4 Sidebar overlay placed ABOVE Scaffold so it overlaps the header cleanly
          if (_menuDrawerOpen && !isPurchaseSection)
            Positioned.fill(
              child: GestureDetector(
                onTap: () => setState(() => _menuDrawerOpen = false),
                child: Container(
                  color: Colors.black.withValues(alpha: 0.42),
                ),
              ),
            ),
          if (!isPurchaseSection)
            AnimatedPositioned(
              duration: const Duration(milliseconds: 240),
              curve: Curves.easeOutCubic,
              top: 0,
              bottom: 0,
              left: _menuDrawerOpen ? 0 : -MediaQuery.of(context).size.width * 0.78,
              width: MediaQuery.of(context).size.width * 0.75,
              child: Material(
                color: Colors.transparent,
                child: MenuSidebarPanel(
                  profile: _profile,
                  orders: _orders,
                  inventory: _inventory,
                  customers: _customers,
                  memberships: _memberships,
                  tickets: _tickets,
                  notices: _notices,
                  onClose: () => setState(() => _menuDrawerOpen = false),
                  onSwitchTab: (idx) => setState(() {
                    _menuDrawerOpen = false;
                    _partnerTabIndex = idx;
                    _headerVisible = true;
                  }),
                  onOpenSubPage: (sub) => setState(() {
                    _activeMenuSubPage = sub;
                    _menuDrawerOpen = false;
                    _partnerTabIndex = 1;
                    _headerVisible = true;
                  }),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _HeaderSectionButton extends StatelessWidget {
  final String label;
  final IconData? icon;
  final Widget? leading;
  final Color backgroundColor;
  final Color foregroundColor;
  final Color borderColor;
  final bool active;
  final VoidCallback onTap;

  const _HeaderSectionButton({
    required this.label,
    this.icon,
    this.leading,
    required this.backgroundColor,
    required this.foregroundColor,
    required this.borderColor,
    required this.active,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        height: 42,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: backgroundColor,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: borderColor,
            width: active ? 2 : 1,
          ),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            if (leading != null)
              leading!
            else if (icon != null)
              Icon(
                icon,
                size: 18,
                color: foregroundColor,
              ),
            const SizedBox(width: 7),
            Text(
              label,
              style: TextStyle(
                fontSize: 13.5,
                fontWeight: FontWeight.w800,
                color: foregroundColor,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
