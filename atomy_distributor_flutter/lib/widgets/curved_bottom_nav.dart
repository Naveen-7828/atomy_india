import 'dart:math' as math;
import 'package:material_ui/material_ui.dart';
import '../theme/app_theme.dart';

class CurvedBottomNav extends StatefulWidget {
  final int currentIndex;
  final int pendingOrdersCount;
  final ValueChanged<int> onTap;

  const CurvedBottomNav({
    super.key,
    required this.currentIndex,
    required this.pendingOrdersCount,
    required this.onTap,
  });

  @override
  State<CurvedBottomNav> createState() => _CurvedBottomNavState();
}

class _CurvedBottomNavState extends State<CurvedBottomNav>
    with TickerProviderStateMixin {
  late final AnimationController _spinCw;
  late final AnimationController _spinCcw;
  late final AnimationController _pulse;

  @override
  void initState() {
    super.initState();
    _spinCw = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 8),
    )..repeat();
    _spinCcw = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 11),
    )..repeat();
    _pulse = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1400),
    )..repeat(reverse: true);
  }

  @override
  void dispose() {
    _spinCw.dispose();
    _spinCcw.dispose();
    _pulse.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final bottomPadding = MediaQuery.of(context).padding.bottom;
    final screenWidth = MediaQuery.of(context).size.width;
    final barWidth = math.max(300.0, screenWidth - 20);
    const barHeight = 60.0;
    final isHome = widget.currentIndex == 2;

    return Container(
      height: 88 + bottomPadding,
      padding: EdgeInsets.only(bottom: bottomPadding > 0 ? bottomPadding : 8),
      alignment: Alignment.bottomCenter,
      child: SizedBox(
        width: barWidth,
        height: 84,
        child: Stack(
          clipBehavior: Clip.none,
          alignment: Alignment.bottomCenter,
          children: [
            Positioned(
              bottom: 0,
              child: CustomPaint(
                size: Size(barWidth, barHeight),
                painter: _CurvedBarPainter(showNotch: isHome),
                child: SizedBox(
                  width: barWidth,
                  height: barHeight,
                  child: Row(
                    children: [
                      Expanded(
                        child: _NavTabButton(
                          icon: Icons.receipt_long_rounded,
                          label: 'Orders',
                          active: widget.currentIndex == 0,
                          badgeCount: widget.pendingOrdersCount,
                          onTap: () => widget.onTap(0),
                        ),
                      ),
                      Expanded(
                        child: _NavTabButton(
                          icon: Icons.grid_view_rounded,
                          label: 'Menu',
                          active: widget.currentIndex == 1,
                          onTap: () => widget.onTap(1),
                        ),
                      ),
                      if (isHome)
                        const SizedBox(width: 78)
                      else
                        Expanded(
                          child: _NavTabButton(
                            icon: Icons.home_rounded,
                            label: 'Home',
                            active: false,
                            onTap: () => widget.onTap(2),
                          ),
                        ),
                      Expanded(
                        child: _NavTabButton(
                          icon: Icons.account_tree_rounded,
                          label: 'Refer',
                          active: widget.currentIndex == 3,
                          onTap: () => widget.onTap(3),
                        ),
                      ),
                      Expanded(
                        child: _NavTabButton(
                          icon: Icons.person_rounded,
                          label: 'Hub',
                          active: widget.currentIndex == 4,
                          onTap: () => widget.onTap(4),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            if (isHome)
              Positioned(
                top: 2,
                child: GestureDetector(
                  onTap: () => widget.onTap(2),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      SizedBox(
                        width: 68,
                        height: 68,
                        child: Stack(
                          alignment: Alignment.center,
                          children: [
                            AnimatedBuilder(
                              animation: Listenable.merge([_spinCw, _pulse]),
                              builder: (_, _) {
                                final scale = 0.94 + (_pulse.value * 0.13);
                                final opacity = 0.55 + (_pulse.value * 0.40);
                                return Transform.scale(
                                  scale: scale,
                                  child: Transform.rotate(
                                    angle: _spinCw.value * 2 * math.pi,
                                    child: Container(
                                      width: 62,
                                      height: 62,
                                      decoration: BoxDecoration(
                                        shape: BoxShape.circle,
                                        gradient: SweepGradient(
                                          colors: [
                                            const Color(0xFFEF4444).withValues(alpha: opacity),
                                            const Color(0xFFDC2626).withValues(alpha: 0.12),
                                            const Color(0xFFF87171).withValues(alpha: opacity),
                                            const Color(0xFFDC2626).withValues(alpha: 0.12),
                                            const Color(0xFFEF4444).withValues(alpha: opacity),
                                          ],
                                        ),
                                      ),
                                    ),
                                  ),
                                );
                              },
                            ),
                            AnimatedBuilder(
                              animation: _spinCcw,
                              builder: (_, _) {
                                return Transform.rotate(
                                  angle: -_spinCcw.value * 2 * math.pi,
                                  child: Container(
                                    width: 56,
                                    height: 56,
                                    decoration: BoxDecoration(
                                      shape: BoxShape.circle,
                                      border: Border.all(
                                        color: const Color(0xFFDC2626).withValues(alpha: 0.45),
                                        width: 1.5,
                                      ),
                                    ),
                                  ),
                                );
                              },
                            ),
                            Container(
                              width: 52,
                              height: 52,
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                color: AppColors.primary,
                                border: Border.all(color: Colors.white, width: 3),
                                boxShadow: [
                                  BoxShadow(
                                    color: Colors.black.withValues(alpha: 0.18),
                                    blurRadius: 8,
                                    offset: const Offset(0, 3),
                                  ),
                                ],
                              ),
                              child: const Icon(
                                Icons.home_rounded,
                                color: Colors.white,
                                size: 26,
                              ),
                            ),
                          ],
                        ),
                      ),
                      Transform.translate(
                        offset: const Offset(0, -4),
                        child: const Text(
                          'Home',
                          style: TextStyle(
                            fontSize: 10.5,
                            fontWeight: FontWeight.w800,
                            color: AppColors.primary,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _NavTabButton extends StatelessWidget {
  final IconData icon;
  final String label;
  final bool active;
  final int badgeCount;
  final VoidCallback onTap;

  const _NavTabButton({
    required this.icon,
    required this.label,
    required this.active,
    this.badgeCount = 0,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final color = active ? AppColors.primary : const Color(0xFF334155);
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Stack(
            clipBehavior: Clip.none,
            children: [
              Icon(icon, color: color, size: active ? 28 : 22),
              if (badgeCount > 0)
                Positioned(
                  right: -8,
                  top: -5,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 1),
                    decoration: BoxDecoration(
                      color: AppColors.rose,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: Colors.white, width: 1),
                    ),
                    child: Text(
                      badgeCount > 9 ? '9+' : '$badgeCount',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 8.5,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 2),
          Text(
            label,
            style: TextStyle(
              fontSize: 10.5,
              fontWeight: active ? FontWeight.w800 : FontWeight.w600,
              color: color,
            ),
          ),
        ],
      ),
    );
  }
}

class _CurvedBarPainter extends CustomPainter {
  final bool showNotch;

  const _CurvedBarPainter({required this.showNotch});

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final center = w / 2;
    const r = 26.0;
    const notchHalf = 42.0;
    const curveDepth = 30.0;

    final path = Path()
      ..moveTo(1, r)
      ..quadraticBezierTo(1, 1, r, 1);

    if (showNotch) {
      path
        ..lineTo(center - notchHalf - 14, 1)
        ..cubicTo(
          center - notchHalf,
          1,
          center - 28,
          curveDepth,
          center,
          curveDepth,
        )
        ..cubicTo(
          center + 28,
          curveDepth,
          center + notchHalf,
          1,
          center + notchHalf + 14,
          1,
        );
    }

    path
      ..lineTo(w - r, 1)
      ..quadraticBezierTo(w - 1, 1, w - 1, r)
      ..lineTo(w - 1, h - r)
      ..quadraticBezierTo(w - 1, h - 1, w - r, h - 1)
      ..lineTo(r, h - 1)
      ..quadraticBezierTo(1, h - 1, 1, h - r)
      ..close();

    canvas.drawShadow(path, Colors.black.withValues(alpha: 0.14), 10, false);

    final fillPaint = Paint()
      ..color = Colors.white
      ..style = PaintingStyle.fill;
    canvas.drawPath(path, fillPaint);

    final strokePaint = Paint()
      ..color = const Color(0xFFCBD5E1)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.5;
    canvas.drawPath(path, strokePaint);
  }

  @override
  bool shouldRepaint(covariant _CurvedBarPainter oldDelegate) =>
      oldDelegate.showNotch != showNotch;
}
