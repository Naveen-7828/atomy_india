import 'dart:ui' show PointerDeviceKind;
import 'package:flutter/services.dart';
import 'dart:async';
import 'package:material_ui/material_ui.dart';
import 'package:video_player/video_player.dart';
import 'screens/home_tab.dart';
import 'screens/login_screen.dart';
import 'screens/menu_hub_screen.dart';
import 'screens/menu_tab.dart';
import 'screens/network_tree_intro.dart';
import 'screens/orders_tab.dart';
import 'screens/purchase_portal_screen.dart';
import 'screens/refer_tab.dart';
import 'screens/standby_lockout_view.dart';
import 'services/distributor_api.dart';
import 'services/notification_service.dart';
import 'theme/app_theme.dart';
import 'widgets/curved_bottom_nav.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setEnabledSystemUIMode(
    SystemUiMode.manual,
    overlays: [SystemUiOverlay.top],
  );
  final introController = VideoPlayerController.asset('assets/intro_video.mp4');
  final sessionFuture = DistributorApi.loadSession();
  try {
    await introController.initialize().timeout(const Duration(milliseconds: 1200));
  } catch (_) {}
  final initialSession = await sessionFuture;
  runApp(
    AtomyDistributorApp(
      initialSession: initialSession,
      preloadedIntroController: introController,
    ),
  );
}

class AtomyDistributorApp extends StatelessWidget {
  final Map<String, dynamic>? initialSession;
  final VideoPlayerController? preloadedIntroController;

  const AtomyDistributorApp({
    super.key,
    this.initialSession,
    this.preloadedIntroController,
  });

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'FIC Partner App',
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
      home: _AppGate(
        initialSession: initialSession,
        preloadedIntroController: preloadedIntroController,
      ),
    );
  }
}

class _AppGate extends StatefulWidget {
  final Map<String, dynamic>? initialSession;
  final VideoPlayerController? preloadedIntroController;

  const _AppGate({
    this.initialSession,
    this.preloadedIntroController,
  });

  @override
  State<_AppGate> createState() => _AppGateState();
}

class _AppGateState extends State<_AppGate> {
  late Map<String, dynamic>? _session = widget.initialSession;
  bool _introDone = false;
  bool _canMountShell = false;

  @override
  void initState() {
    super.initState();
    // Delay heavy dashboard tab construction by 350ms so the intro video starts at full 60fps
    Future.delayed(const Duration(milliseconds: 350), () {
      if (mounted) setState(() => _canMountShell = true);
    });
  }

  @override
  Widget build(BuildContext context) {
    final Widget mainContent = !_canMountShell
        ? const ColoredBox(color: Color(0xFF071416))
        : (_session == null
            ? DistributorLoginScreen(
                onLoginSuccess: (s) => setState(() => _session = s),
              )
            : DistributorShell(
                session: _session!,
                onLogout: () async {
                  await DistributorApi.clearSession();
                  if (mounted) setState(() => _session = null);
                },
              ));

    if (_introDone) {
      return mainContent;
    }

    return Stack(
      children: [
        mainContent,
        Positioned.fill(
          child: NetworkTreeIntro(
            preloadedController: widget.preloadedIntroController,
            onComplete: () {
              if (mounted) {
                setState(() {
                  _canMountShell = true;
                  _introDone = true;
                });
              }
            },
          ),
        ),
      ],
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

class _DistributorShellState extends State<DistributorShell> with WidgetsBindingObserver {
  AppSection _activeSection = AppSection.ficPartner;
  int _partnerTabIndex = 2; // 0: Orders, 1: Menu sub-page, 2: Home (center), 3: Refer, 4: Hub
  bool _menuDrawerOpen = false;
  bool _headerVisible = true;
  bool _inReviewVideoTab = false;
  String? _activeMenuSubPage;
  String? _focusOrderId;
  bool _loading = false;
  bool _hasLoadedOnce = false;
  bool _syncing = false;
  Timer? _pollTimer;
  Map<String, dynamic> _hubTeam = {};
  bool _showCommandBanner = true;
  bool _resumingDuty = false;
  Map<String, dynamic>? _topAlert;
  Timer? _topAlertTimer;
  DateTime? _lastBackPress;

  void _dismissTopAlert() {
    _topAlertTimer?.cancel();
    NotificationService.instance.stopInAppRing();
    if (mounted && _topAlert != null) {
      setState(() => _topAlert = null);
    }
  }

  void _showTopAlert({
    required String keyId,
    required String title,
    required String message,
    required Color color,
    required IconData icon,
    required String actionLabel,
    required VoidCallback onAction,
  }) {
    _topAlertTimer?.cancel();
    if (!mounted) return;
    setState(() {
      _topAlert = {
        'keyId': keyId,
        'title': title,
        'message': message,
        'color': color,
        'icon': icon,
        'actionLabel': actionLabel,
        'onAction': onAction,
      };
    });
    _topAlertTimer = Timer(const Duration(seconds: 8), () {
      if (mounted && _topAlert?['keyId'] == keyId) {
        setState(() => _topAlert = null);
      }
    });
  }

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
    WidgetsBinding.instance.addObserver(this);
    NotificationService.instance.init();
    _profile = Map<String, dynamic>.from(widget.session);
    _loadDashboard();
    _pollTimer = Timer.periodic(
      const Duration(seconds: 15),
      (_) => _loadDashboard(silent: true),
    );
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    _topAlertTimer?.cancel();
    NotificationService.instance.stopInAppRing();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _loadDashboard(silent: true);
    }
  }

  Future<void> _loadDashboard({bool silent = false}) async {
    final id = _distributorId;
    if (id.isEmpty || _syncing) return;
    _syncing = true;
    if (!silent) {
      setState(() => _loading = true);
    }
    var failures = 0;
    String? lastError;

    final prevOrderIds = _orders
        .map((o) => '${o['orderId'] ?? o['orderNumber'] ?? o['id'] ?? ''}'.trim())
        .where((s) => s.isNotEmpty)
        .toSet();
    final prevNoticeIds = _notices
        .map((n) => '${n['id'] ?? ''}'.trim())
        .where((s) => s.isNotEmpty)
        .toSet();
    final prevTicketIds = _tickets
        .map((t) => '${t['ticketId'] ?? t['id'] ?? ''}'.trim())
        .where((s) => s.isNotEmpty)
        .toSet();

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
        DistributorApi.fetchHubTeam(id)
            .catchError((e) => captureError(e, <String, dynamic>{})),
      ]);
      if (mounted) {
        final fetchedProfile = results[0] as Map<String, dynamic>;
        final newOrders = results[2] as List<Map<String, dynamic>>;
        final newTickets = results[6] as List<Map<String, dynamic>>;
        final newNotices = results[7] as List<Map<String, dynamic>>;
        final fetchedTeam = results[8] as Map<String, dynamic>;

        final arrivedOrders = _hasLoadedOnce
            ? newOrders.where((o) {
                final oid = '${o['orderId'] ?? o['orderNumber'] ?? o['id'] ?? ''}'.trim();
                return oid.isNotEmpty && !prevOrderIds.contains(oid);
              }).toList()
            : <Map<String, dynamic>>[];

        final arrivedTickets = _hasLoadedOnce
            ? newTickets.where((t) {
                final tid = '${t['ticketId'] ?? t['id'] ?? ''}'.trim();
                return tid.isNotEmpty && !prevTicketIds.contains(tid);
              }).toList()
            : <Map<String, dynamic>>[];

        final arrivedNotices = _hasLoadedOnce
            ? newNotices.where((n) {
                final nid = '${n['id'] ?? ''}'.trim();
                return nid.isNotEmpty && !prevNoticeIds.contains(nid);
              }).toList()
            : <Map<String, dynamic>>[];

        setState(() {
          if (fetchedProfile.isNotEmpty) {
            _profile = {..._profile, ...fetchedProfile};
          }
          _stats = results[1] as Map<String, dynamic>;
          _orders = newOrders;
          _inventory = results[3] as List<Map<String, dynamic>>;
          _customers = results[4] as List<Map<String, dynamic>>;
          _memberships = results[5] as List<Map<String, dynamic>>;
          _tickets = results[6] as List<Map<String, dynamic>>;
          _notices = newNotices;
          if (fetchedTeam.isNotEmpty) {
            _hubTeam = fetchedTeam;
          }
          _hasLoadedOnce = true;
        });

        if (arrivedOrders.isNotEmpty) {
          final orderMsg = arrivedOrders.length == 1
              ? 'New customer order #${arrivedOrders.first['orderId'] ?? arrivedOrders.first['id'] ?? ''} received!'
              : '${arrivedOrders.length} new customer orders received!';
          NotificationService.instance.notifyNewOrder('New Hub Order Received', orderMsg);
          _showTopAlert(
            keyId: 'order_${DateTime.now().millisecondsSinceEpoch}',
            title: 'New Hub Order',
            message: orderMsg,
            color: AppColors.primary,
            icon: Icons.shopping_bag_rounded,
            actionLabel: 'View',
            onAction: () {
              setState(() {
                _activeSection = AppSection.ficPartner;
                _partnerTabIndex = 0;
              });
            },
          );
        } else if (arrivedTickets.isNotEmpty) {
          final ticketMsg = arrivedTickets.length == 1
              ? 'New support ticket: ${arrivedTickets.first['subject'] ?? arrivedTickets.first['title'] ?? 'Customer Inquiry'}'
              : '${arrivedTickets.length} new support tickets received!';
          NotificationService.instance.notifyNewTicket('New Support Ticket', ticketMsg);
          _showTopAlert(
            keyId: 'ticket_${DateTime.now().millisecondsSinceEpoch}',
            title: 'Support Escalation',
            message: ticketMsg,
            color: const Color(0xFF0284C7),
            icon: Icons.support_agent_rounded,
            actionLabel: 'View',
            onAction: () {
              setState(() {
                _activeSection = AppSection.ficPartner;
                _activeMenuSubPage = 'support';
                _partnerTabIndex = 1;
              });
            },
          );
        } else if (arrivedNotices.isNotEmpty) {
          final noticeMsg = 'New Admin Notice: ${arrivedNotices.first['title'] ?? 'Update'}';
          NotificationService.instance.notifyNewNotice('Admin Notice', noticeMsg);
          _showTopAlert(
            keyId: 'notice_${DateTime.now().millisecondsSinceEpoch}',
            title: 'Admin Notice',
            message: noticeMsg,
            color: const Color(0xFFB45309),
            icon: Icons.campaign_rounded,
            actionLabel: 'Read',
            onAction: () {
              setState(() {
                _activeSection = AppSection.ficPartner;
                _activeMenuSubPage = 'notices';
                _partnerTabIndex = 1;
              });
            },
          );
        }

        if (!silent && failures == 8 && lastError != null) {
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
      _syncing = false;
      if (mounted && !silent) setState(() => _loading = false);
    }
  }

  Future<void> _handleDirectResumeDuty() async {
    final id = _distributorId;
    if (id.isEmpty || _resumingDuty) return;
    setState(() => _resumingDuty = true);
    try {
      await DistributorApi.updateHubLeaveStatus(id, {
        'onLeave': false,
        'status': 'ACTIVE',
        'leaveReason': null,
      });
      await _loadDashboard(silent: true);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            backgroundColor: Color(0xFF16A34A),
            content: Text('Welcome back! Active duty resumed and full controls restored.'),
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed to resume duty: ${e.toString().replaceFirst('Exception: ', '')}')),
        );
      }
    } finally {
      if (mounted) setState(() => _resumingDuty = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final role = '${_profile['distributorRole'] ?? _profile['role'] ?? ''}'.toUpperCase();
    final isSubDistributor = role == 'SUB_DISTRIBUTOR';
    final primaryManager = _hubTeam['primaryManager'] is Map
        ? Map<String, dynamic>.from(_hubTeam['primaryManager'] as Map)
        : null;
    final isPrimaryOnLeave = primaryManager != null
        ? (primaryManager['onLeave'] == true)
        : (_profile['isSubstituteActive'] == true ||
            '${_profile['status'] ?? ''}'.toUpperCase() == 'ACTIVE');
    final isSubstituteInCommand = isSubDistributor && isPrimaryOnLeave;
    final isSubstituteStandby = isSubDistributor && !isPrimaryOnLeave;
    final isPrimaryMyselfOnLeave = !isSubDistributor &&
        (_profile['onLeave'] == true ||
            '${_profile['status'] ?? ''}'.toUpperCase() == 'ON_LEAVE');
    final primaryName =
        '${primaryManager?['contactPerson'] ?? _profile['primaryManagerName'] ?? 'Primary Manager'}';
    final delegateName =
        '${_profile['substituteManagerName'] ?? _profile['delegatedToName'] ?? 'Co-Manager'}';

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
        onProfileUpdated: () => _loadDashboard(silent: true),
        onLogout: widget.onLogout,
      ),
    ];

    final isPurchaseSection = _activeSection == AppSection.purchase;
    final isVideoFullscreen = isPurchaseSection && _inReviewVideoTab;
    final isHome = !isPurchaseSection && _partnerTabIndex == 2;
    final showHeader = !isVideoFullscreen && (isHome || _headerVisible);

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (didPop) return;
        if (_menuDrawerOpen) {
          setState(() => _menuDrawerOpen = false);
          return;
        }
        if (_activeSection == AppSection.purchase) {
          setState(() {
            _activeSection = AppSection.ficPartner;
            _inReviewVideoTab = false;
            _headerVisible = true;
          });
          return;
        }
        if (_partnerTabIndex != 2) {
          setState(() {
            _partnerTabIndex = 2;
            _headerVisible = true;
          });
          return;
        }
        final now = DateTime.now();
        if (_lastBackPress == null ||
            now.difference(_lastBackPress!) > const Duration(seconds: 2)) {
          _lastBackPress = now;
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              duration: Duration(seconds: 2),
              content: Text('Press back again to exit'),
            ),
          );
          return;
        }
        SystemNavigator.pop();
      },
      child: AnnotatedRegion<SystemUiOverlayStyle>(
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
                    height: showHeader ? 68 : 0,
                    color: AppColors.primary,
                    child: SingleChildScrollView(
                      physics: const NeverScrollableScrollPhysics(),
                      child: SizedBox(
                        height: 68,
                        child: Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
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
                                    width: 36,
                                    height: 36,
                                    padding: const EdgeInsets.all(1.5),
                                    decoration: BoxDecoration(
                                      color: Colors.white,
                                      shape: BoxShape.circle,
                                      boxShadow: [
                                        BoxShadow(
                                          color: Colors.black.withValues(alpha: 0.14),
                                          blurRadius: 4,
                                          offset: const Offset(0, 1),
                                        ),
                                      ],
                                    ),
                                    child: ClipOval(
                                      child: Image.asset('assets/logo.png', fit: BoxFit.cover),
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
                                  onTap: () {
                                    if (isSubstituteStandby || isPrimaryMyselfOnLeave) {
                                      ScaffoldMessenger.of(context).showSnackBar(
                                        const SnackBar(
                                          content: Text(
                                            'Purchase Stock is locked while in Standby / On-Leave mode.',
                                          ),
                                        ),
                                      );
                                      return;
                                    }
                                    setState(() {
                                      _activeSection = AppSection.purchase;
                                      _menuDrawerOpen = false;
                                      _headerVisible = true;
                                    });
                                  },
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
                if (isSubstituteInCommand && _showCommandBanner && !isVideoFullscreen)
                  CommandModeBanner(
                    primaryName: primaryName,
                    onDismiss: () => setState(() => _showCommandBanner = false),
                  ),
                if (isPrimaryMyselfOnLeave && !isVideoFullscreen)
                  PrimaryOnLeaveBanner(
                    delegateName: delegateName,
                    resuming: _resumingDuty,
                    onResumeDuty: _handleDirectResumeDuty,
                  ),
                Expanded(
                  child: NotificationListener<ScrollNotification>(
                    onNotification: _handleBodyScroll,
                    child: (isSubstituteStandby && _partnerTabIndex != 4)
                        ? StandbyLockoutView(
                            profile: _profile,
                            primaryManager: primaryManager,
                            refreshing: _loading,
                            onOpenSettings: () => setState(() {
                              _activeSection = AppSection.ficPartner;
                              _partnerTabIndex = 4;
                              _menuDrawerOpen = false;
                              _headerVisible = true;
                            }),
                            onRefresh: () {
                              _loadDashboard();
                              ScaffoldMessenger.of(context).showSnackBar(
                                const SnackBar(
                                  content: Text('Checking Primary Distributor live status...'),
                                ),
                              );
                            },
                          )
                        : isPurchaseSection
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
                    pendingOrdersCount: isSubstituteStandby ? 0 : pendingCount,
                    onTap: (i) {
                      if (isSubstituteStandby && i != 4) {
                        setState(() {
                          _menuDrawerOpen = false;
                          _partnerTabIndex = i;
                          _headerVisible = true;
                        });
                        return;
                      }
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
          if (_menuDrawerOpen && !isPurchaseSection && !isSubstituteStandby)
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
          if (_topAlert != null)
            Positioned(
              top: MediaQuery.of(context).padding.top + 8,
              left: 12,
              right: 12,
              child: Dismissible(
                key: ValueKey('${_topAlert!['keyId']}'),
                direction: DismissDirection.up,
                onDismissed: (_) => _dismissTopAlert(),
                child: Material(
                  color: Colors.transparent,
                  child: Container(
                    padding: const EdgeInsets.fromLTRB(12, 10, 8, 10),
                    decoration: BoxDecoration(
                      color: _topAlert!['color'] as Color,
                      borderRadius: BorderRadius.circular(14),
                      boxShadow: [
                        BoxShadow(
                          color: Colors.black.withValues(alpha: 0.24),
                          blurRadius: 16,
                          offset: const Offset(0, 6),
                        ),
                      ],
                    ),
                    child: Row(
                      children: [
                        Icon(
                          _topAlert!['icon'] as IconData,
                          color: Colors.white,
                          size: 22,
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                '${_topAlert!['title']}',
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 12,
                                  fontWeight: FontWeight.w900,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                '${_topAlert!['message']}',
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  color: Colors.white.withValues(alpha: 0.92),
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ],
                          ),
                        ),
                        TextButton(
                          onPressed: () {
                            final cb = _topAlert!['onAction'] as VoidCallback;
                            _dismissTopAlert();
                            cb();
                          },
                          style: TextButton.styleFrom(
                            foregroundColor: const Color(0xFFFDE68A),
                            padding: const EdgeInsets.symmetric(horizontal: 8),
                            minimumSize: Size.zero,
                          ),
                          child: Text(
                            '${_topAlert!['actionLabel']}',
                            style: const TextStyle(fontWeight: FontWeight.w800),
                          ),
                        ),
                        IconButton(
                          onPressed: _dismissTopAlert,
                          icon: const Icon(Icons.close, color: Colors.white70, size: 17),
                          padding: EdgeInsets.zero,
                          constraints: const BoxConstraints(minWidth: 28, minHeight: 28),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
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
        height: 48,
        padding: const EdgeInsets.symmetric(horizontal: 10),
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: backgroundColor,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: borderColor,
            width: active ? 2 : 1,
          ),
        ),
        child: FittedBox(
          fit: BoxFit.scaleDown,
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              if (leading != null)
                leading!
              else if (icon != null)
                Icon(
                  icon,
                  size: 20,
                  color: foregroundColor,
                ),
              const SizedBox(width: 9),
              Text(
                label,
                style: TextStyle(
                  fontSize: 15.5,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 0.2,
                  color: foregroundColor,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}


