import 'package:material_ui/material_ui.dart';

class NetworkTreeIntro extends StatefulWidget {
  final VoidCallback? onComplete;

  const NetworkTreeIntro({super.key, this.onComplete});

  @override
  State<NetworkTreeIntro> createState() => _NetworkTreeIntroState();
}

class _NetworkTreeIntroState extends State<NetworkTreeIntro>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1500),
    )..addStatusListener((status) {
        if (status == AnimationStatus.completed) {
          widget.onComplete?.call();
        }
      });

    _controller.forward();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF071416),
      body: AnimatedBuilder(
        animation: _controller,
        builder: (context, child) {
          return CustomPaint(
            painter: _NetworkTreePainter(progress: _controller.value),
            size: Size.infinite,
          );
        },
      ),
    );
  }
}

class _NetworkTreePainter extends CustomPainter {
  final double progress;

  _NetworkTreePainter({required this.progress});

  double _segment(double start, double end) {
    if (progress <= start) return 0.0;
    if (progress >= end) return 1.0;
    return Curves.easeOut.transform((progress - start) / (end - start));
  }

  @override
  void paint(Canvas canvas, Size size) {
    // 1. Background Grid
    final gridPaint = Paint()
      ..color = const Color(0xFF75FFF5).withValues(alpha: 0.05)
      ..strokeWidth = 1.0;

    const double gridStep = 40.0;
    for (double x = 0; x < size.width; x += gridStep) {
      canvas.drawLine(Offset(x, 0), Offset(x, size.height), gridPaint);
    }
    for (double y = 0; y < size.height; y += gridStep) {
      canvas.drawLine(Offset(0, y), Offset(size.width, y), gridPaint);
    }

    // Coordinate scaling (960 x 540 virtual canvas)
    final double scaleX = size.width / 960.0;
    final double scaleY = size.height / 540.0;
    final double scale = scaleX < scaleY ? scaleX : scaleY;

    final double offsetX = (size.width - 960.0 * scale) / 2;
    final double offsetY = (size.height - 540.0 * scale) / 2;

    // Camera pan traveling right with the tree
    final double panOffset =
        (1.0 - Curves.easeOutCubic.transform(progress)) * 110.0;

    canvas.save();
    canvas.translate(offsetX + panOffset * scale, offsetY);
    canvas.scale(scale);

    // Glow & core paints
    final lineGlowPaint = Paint()
      ..color = const Color(0xFF75FFF5).withValues(alpha: 0.45)
      ..strokeWidth = 8.0
      ..strokeCap = StrokeCap.round
      ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 6);

    final linePaint = Paint()
      ..color = const Color(0xFF75FFF5)
      ..strokeWidth = 3.5
      ..strokeCap = StrokeCap.round;

    final nodeGlowPaint = Paint()
      ..color = const Color(0xFF75FFF5).withValues(alpha: 0.6)
      ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 10);

    final nodePaint = Paint()..color = const Color(0xFF8CFFF7);

    void drawBranch(Offset start, Offset end, double t) {
      if (t <= 0) return;
      final currentEnd = Offset.lerp(start, end, t)!;
      canvas.drawLine(start, currentEnd, lineGlowPaint);
      canvas.drawLine(start, currentEnd, linePaint);
    }

    void drawNode(Offset center, double radius, double t) {
      if (t <= 0) return;
      final curved = Curves.easeOutBack.transform(t);
      canvas.drawCircle(center, radius * curved * 1.25, nodeGlowPaint);
      canvas.drawCircle(center, radius * curved, nodePaint);
    }

    // Timing segments across 0.0 -> 1.0 (1.5 seconds)
    final tRoot = _segment(0.05, 0.28);
    final tL1 = _segment(0.26, 0.48);
    final tL2 = _segment(0.46, 0.68);
    final tL3 = _segment(0.66, 0.88);

    final n1 = _segment(0.22, 0.36);
    final n2 = _segment(0.44, 0.58);
    final n3 = _segment(0.64, 0.78);
    final n4 = _segment(0.84, 1.0);

    // Coordinates
    const pRoot = Offset(120, 270);
    const pL1 = Offset(290, 270);

    const pL2a = Offset(460, 170);
    const pL2b = Offset(460, 370);

    const pL3a = Offset(640, 110);
    const pL3b = Offset(640, 220);
    const pL3c = Offset(640, 320);
    const pL3d = Offset(640, 430);

    const l4Points = [
      Offset(800, 75),
      Offset(800, 145),
      Offset(800, 195),
      Offset(800, 250),
      Offset(800, 290),
      Offset(800, 345),
      Offset(800, 395),
      Offset(800, 465),
    ];

    // Branches
    drawBranch(pRoot, pL1, tRoot);

    drawBranch(pL1, pL2a, tL1);
    drawBranch(pL1, pL2b, tL1);

    drawBranch(pL2a, pL3a, tL2);
    drawBranch(pL2a, pL3b, tL2);
    drawBranch(pL2b, pL3c, tL2);
    drawBranch(pL2b, pL3d, tL2);

    drawBranch(pL3a, l4Points[0], tL3);
    drawBranch(pL3a, l4Points[1], tL3);
    drawBranch(pL3b, l4Points[2], tL3);
    drawBranch(pL3b, l4Points[3], tL3);
    drawBranch(pL3c, l4Points[4], tL3);
    drawBranch(pL3c, l4Points[5], tL3);
    drawBranch(pL3d, l4Points[6], tL3);
    drawBranch(pL3d, l4Points[7], tL3);

    // Nodes
    drawNode(pRoot, 14, 1.0);
    drawNode(pL1, 12, n1);

    drawNode(pL2a, 10, n2);
    drawNode(pL2b, 10, n2);

    drawNode(pL3a, 8.5, n3);
    drawNode(pL3b, 8.5, n3);
    drawNode(pL3c, 8.5, n3);
    drawNode(pL3d, 8.5, n3);

    for (final pt in l4Points) {
      drawNode(pt, 7, n4);
    }

    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant _NetworkTreePainter oldDelegate) {
    return oldDelegate.progress != progress;
  }
}
