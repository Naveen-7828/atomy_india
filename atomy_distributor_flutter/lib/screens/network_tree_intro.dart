import 'dart:async';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:material_ui/material_ui.dart';
import 'package:video_player/video_player.dart';

class NetworkTreeIntro extends StatefulWidget {
  final VideoPlayerController? preloadedController;
  final VoidCallback? onComplete;

  const NetworkTreeIntro({
    super.key,
    this.preloadedController,
    this.onComplete,
  });

  @override
  State<NetworkTreeIntro> createState() => _NetworkTreeIntroState();
}

class _NetworkTreeIntroState extends State<NetworkTreeIntro> {
  late final VideoPlayerController _controller;
  bool _initialized = false;
  bool _completed = false;
  Timer? _capTimer;

  @override
  void initState() {
    super.initState();
    _controller = widget.preloadedController ??
        VideoPlayerController.asset('assets/intro_video.mp4');
    _initAndPlay();
  }

  Future<void> _initAndPlay() async {
    try {
      if (!_controller.value.isInitialized) {
        await _controller.initialize();
      }
      if (!mounted) return;
      // Browsers block unmuted autoplay on hard refresh; unmute on mobile, mute on web if needed
      await _controller.setVolume(kIsWeb ? 0.0 : 1.0);
      await _controller.setLooping(false);

      _controller.addListener(_onVideoTick);

      if (!mounted) return;
      setState(() => _initialized = true);
      try {
        await _controller.play();
      } catch (_) {
        await _controller.setVolume(0.0);
        await _controller.play();
      }
      final durMs = _controller.value.duration.inMilliseconds;
      _capTimer = Timer(
        Duration(milliseconds: durMs > 0 ? durMs + 100 : 2100),
        _finish,
      );
    } catch (_) {
      _finish();
    }
  }

  void _onVideoTick() {
    if (_completed || !_controller.value.isInitialized) return;
    final dur = _controller.value.duration;
    final pos = _controller.value.position;
    if (dur.inMilliseconds > 0 && pos >= dur) {
      _finish();
    }
  }

  void _finish() {
    if (_completed) return;
    _completed = true;
    _capTimer?.cancel();
    if (_controller.value.isInitialized) {
      _controller.pause();
    }
    widget.onComplete?.call();
  }

  @override
  void dispose() {
    _capTimer?.cancel();
    _controller.removeListener(_onVideoTick);
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF071416),
      body: SizedBox.expand(
        child: _initialized
            ? FittedBox(
                fit: BoxFit.cover,
                clipBehavior: Clip.hardEdge,
                child: SizedBox(
                  width: _controller.value.size.width > 0
                      ? _controller.value.size.width
                      : 1080,
                  height: _controller.value.size.height > 0
                      ? _controller.value.size.height
                      : 1920,
                  child: VideoPlayer(_controller),
                ),
              )
            : const SizedBox.expand(),
      ),
    );
  }
}
