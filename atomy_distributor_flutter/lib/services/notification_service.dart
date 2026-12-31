import 'dart:async';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/services.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:shared_preferences/shared_preferences.dart';

class NotificationService {
  NotificationService._();
  static final NotificationService instance = NotificationService._();

  static const MethodChannel _soundChannel = MethodChannel('fic_partner/alert_sound');
  static const String _channelId = 'fic_partner_alerts_v1';
  static const String _channelName = 'FIC Partner Hub Alerts';

  final FlutterLocalNotificationsPlugin _plugin = FlutterLocalNotificationsPlugin();
  bool _initialized = false;
  Timer? _repeatTimer;

  Future<void> init() async {
    if (_initialized || kIsWeb) return;
    try {
      const androidSettings = AndroidInitializationSettings('@mipmap/ic_launcher');
      const initSettings = InitializationSettings(android: androidSettings);
      await _plugin.initialize(settings: initSettings);

      final androidImpl = _plugin
          .resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>();
      await androidImpl?.requestNotificationsPermission();
      await androidImpl?.createNotificationChannel(
        const AndroidNotificationChannel(
          _channelId,
          _channelName,
          description: 'Real-time order, support ticket & admin notice alerts',
          importance: Importance.max,
          playSound: true,
          enableVibration: true,
        ),
      );
      _initialized = true;
    } catch (_) {}
  }

  Future<void> notifyNewOrder(String title, String body) async {
    final prefs = await SharedPreferences.getInstance();
    final orderRing = prefs.getBool('atomy_alert_order_ring') ?? true;
    final continuous = prefs.getBool('atomy_alert_continuous_chime') ?? true;
    await _showSystemNotification(id: 1001, title: title, body: body, playSound: orderRing);
    if (orderRing) {
      await playInAppRing(type: 'order', continuous: continuous);
    }
  }

  Future<void> notifyNewTicket(String title, String body) async {
    final prefs = await SharedPreferences.getInstance();
    final supportRing = prefs.getBool('atomy_alert_support_ring') ?? true;
    final continuous = prefs.getBool('atomy_alert_continuous_chime') ?? true;
    await _showSystemNotification(id: 1002, title: title, body: body, playSound: supportRing);
    if (supportRing) {
      await playInAppRing(type: 'support', continuous: continuous);
    }
  }

  Future<void> notifyNewNotice(String title, String body) async {
    final prefs = await SharedPreferences.getInstance();
    final orderRing = prefs.getBool('atomy_alert_order_ring') ?? true;
    await _showSystemNotification(id: 1003, title: title, body: body, playSound: orderRing);
    if (orderRing) {
      await playInAppRing(type: 'order', continuous: false);
    }
  }

  Future<void> _showSystemNotification({
    required int id,
    required String title,
    required String body,
    required bool playSound,
  }) async {
    if (kIsWeb) return;
    if (!_initialized) await init();
    try {
      final details = NotificationDetails(
        android: AndroidNotificationDetails(
          _channelId,
          _channelName,
          importance: Importance.max,
          priority: Priority.high,
          playSound: playSound,
          enableVibration: true,
        ),
      );
      await _plugin.show(
        id: id,
        title: title,
        body: body,
        notificationDetails: details,
      );
    } catch (_) {}
  }

  Future<void> playInAppRing({
    String type = 'order',
    required bool continuous,
  }) async {
    if (kIsWeb) return;
    _repeatTimer?.cancel();
    await _invokePlay(type);
    if (continuous) {
      var repeats = 0;
      _repeatTimer = Timer.periodic(const Duration(milliseconds: 2800), (t) {
        repeats++;
        if (repeats >= 3) {
          t.cancel();
          return;
        }
        _invokePlay(type);
      });
    }
  }

  Future<void> _invokePlay(String type) async {
    try {
      await _soundChannel.invokeMethod('playAlert', {'type': type});
      await HapticFeedback.heavyImpact();
    } catch (_) {
      await SystemSound.play(SystemSoundType.alert);
    }
  }

  Future<void> stopInAppRing() async {
    _repeatTimer?.cancel();
    if (kIsWeb) return;
    try {
      await _soundChannel.invokeMethod('stopAlert');
    } catch (_) {}
  }
}
