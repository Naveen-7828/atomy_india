import 'dart:convert';
import 'package:flutter/foundation.dart' show debugPrint, kDebugMode, kIsWeb;
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

class DistributorApi {
  static const String envApiBase = String.fromEnvironment('API_BASE', defaultValue: '');
  static const String cloudApiBase = 'https://atomy-india-368j.onrender.com/api';
  static const String localWebApiBase = 'http://localhost:8085/api';
  static const String localEmulatorApiBase = 'http://10.0.2.2:8085/api';
  static const String sessionKey = 'atomy_distributor_flutter_session';
  static bool _preferCloudFallback = false;

  static String get localApiBase =>
      envApiBase.isNotEmpty ? envApiBase : (kIsWeb ? localWebApiBase : localEmulatorApiBase);

  static String get baseUrl {
    if (envApiBase.isNotEmpty && !_preferCloudFallback) {
      return envApiBase;
    }
    if (kIsWeb) {
      final host = Uri.base.host;
      if (host == 'localhost' || host == '127.0.0.1') {
        return _preferCloudFallback ? cloudApiBase : localWebApiBase;
      }
      return cloudApiBase;
    }
    if (kDebugMode && !_preferCloudFallback) {
      return localEmulatorApiBase;
    }
    return cloudApiBase;
  }

  static Future<void> saveSession(Map<String, dynamic> session) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(sessionKey, jsonEncode(session));
  }

  static Future<Map<String, dynamic>?> loadSession() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(sessionKey);
    if (raw == null || raw.isEmpty) return null;
    try {
      final decoded = jsonDecode(raw);
      return decoded is Map<String, dynamic> ? decoded : null;
    } catch (_) {
      return null;
    }
  }

  static Future<void> clearSession() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(sessionKey);
  }

  static Map<String, String> _headers() => const {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      };

  static dynamic _decodeBody(http.Response res) {
    if (res.body.isEmpty) return <String, dynamic>{};
    try {
      return jsonDecode(res.body);
    } catch (_) {
      return <String, dynamic>{'message': res.body};
    }
  }

  static Future<dynamic> _request(
    String method,
    String path, {
    Map<String, dynamic>? body,
    Duration? timeoutOverride,
  }) async {
    final primary = baseUrl;
    final isLocalPrimary = primary == envApiBase || primary == localWebApiBase || primary == localEmulatorApiBase;
    Future<http.Response> send(String root, Duration timeout) {
      final uri = Uri.parse('$root$path');
      debugPrint('[DistributorApi] $method $uri');
      switch (method) {
        case 'POST':
          return http
              .post(uri, headers: _headers(), body: jsonEncode(body ?? {}))
              .timeout(timeout);
        case 'PUT':
          return http
              .put(uri, headers: _headers(), body: jsonEncode(body ?? {}))
              .timeout(timeout);
        case 'DELETE':
          return http
              .delete(uri, headers: _headers())
              .timeout(timeout);
        default:
          return http
              .get(uri, headers: _headers())
              .timeout(timeout);
      }
    }

    http.Response res;
    try {
      res = await send(
        primary,
        timeoutOverride ?? (isLocalPrimary ? const Duration(seconds: 10) : const Duration(seconds: 60)),
      );
    } catch (e) {
      debugPrint('[DistributorApi] First attempt failed for $path ($primary): $e');
      if (isLocalPrimary && timeoutOverride == null) {
        debugPrint('[DistributorApi] Local 8085 unavailable, switching to Render');
        _preferCloudFallback = true;
        res = await send(cloudApiBase, const Duration(seconds: 60));
      } else if (method == 'GET') {
        debugPrint('[DistributorApi] Retrying GET $path after transient error...');
        res = await send(primary, const Duration(seconds: 60));
      } else {
        rethrow;
      }
    }
    if (res.statusCode == 404 && !isLocalPrimary && kIsWeb) {
      res = await send(localWebApiBase, const Duration(seconds: 10));
    }

    debugPrint('[DistributorApi] <- ${res.statusCode} $path (${res.body.length} bytes)');
    final data = _decodeBody(res);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      final msg = data is Map
          ? (data['error'] ?? data['message'] ?? 'Request failed (${res.statusCode})').toString()
          : 'Request failed (${res.statusCode})';
      throw Exception(msg);
    }
    return data;
  }

  static Future<dynamic> getJson(String path) => _request('GET', path);

  static Future<dynamic> postJson(
    String path,
    Map<String, dynamic> payload, {
    Duration? timeout,
  }) =>
      _request('POST', path, body: payload, timeoutOverride: timeout);

  static Future<dynamic> putJson(String path, Map<String, dynamic> payload) =>
      _request('PUT', path, body: payload);

  static Future<Map<String, dynamic>> loginDistributor({
    required String identifier,
    required String password,
  }) async {
    final raw = await postJson('/admin/auth/login', {
      'username': identifier.trim(),
      'password': password,
    });

    if (raw is! Map<String, dynamic>) {
      throw Exception('Invalid authentication response');
    }

    if (raw['role'] != 'DISTRIBUTOR_ADMIN') {
      throw Exception(
        'Super Admin accounts cannot sign in here. This Partner App is exclusively for Regional Distributors and Substitute Distributors.',
      );
    }

    return {
      ...raw,
      'distributorId': raw['distributorId'] ?? raw['id'],
      'loginTimestamp': DateTime.now().millisecondsSinceEpoch,
    };
  }

  static Future<Map<String, dynamic>> fetchStats(String distributorId) async {
    final data = await getJson(
      '/distributor/stats?distributorId=${Uri.encodeQueryComponent(distributorId)}',
    );
    return data is Map<String, dynamic> ? data : <String, dynamic>{};
  }

  static Future<Map<String, dynamic>> fetchProfile(
    String distributorId, {
    String email = '',
  }) async {
    final params = <String, String>{};
    if (distributorId.isNotEmpty) params['distributorId'] = distributorId;
    if (email.isNotEmpty) params['email'] = email;
    final qs = Uri(queryParameters: params).query;
    final data = await getJson('/distributor/profile?$qs');
    return data is Map<String, dynamic> ? data : <String, dynamic>{};
  }

  static Future<List<Map<String, dynamic>>> fetchOrders(
    String distributorId, {
    String status = 'ALL',
  }) async {
    final params = <String, String>{'distributorId': distributorId};
    if (status.isNotEmpty && status != 'ALL') params['status'] = status;
    final qs = Uri(queryParameters: params).query;
    final data = await getJson('/distributor/orders?$qs');
    if (data is List) {
      return data.whereType<Map<String, dynamic>>().toList();
    }
    return [];
  }

  static Future<dynamic> updateOrderStatus(
    String orderId,
    String distributorId,
    String status, {
    Map<String, dynamic>? extraData,
  }) async {
    return putJson(
      '/distributor/orders/${Uri.encodeComponent(orderId)}/status?distributorId=${Uri.encodeQueryComponent(distributorId)}',
      {'status': status, ...?extraData},
    );
  }

  static Future<dynamic> sendPickupOtp(String orderId, String distributorId) async {
    return postJson(
      '/distributor/orders/${Uri.encodeComponent(orderId)}/send-pickup-otp?distributorId=${Uri.encodeQueryComponent(distributorId)}',
      {},
    );
  }

  static Future<dynamic> verifyPickupOtp(
    String orderId,
    String otp,
    String distributorId,
  ) async {
    return postJson(
      '/distributor/orders/${Uri.encodeComponent(orderId)}/verify-pickup-otp?distributorId=${Uri.encodeQueryComponent(distributorId)}',
      {'otp': otp.trim()},
    );
  }

  static Future<dynamic> updatePaymentStatus(
    String orderId,
    String distributorId, {
    String paymentStatus = 'PAID',
  }) async {
    return putJson(
      '/distributor/orders/${Uri.encodeComponent(orderId)}/payment-status?distributorId=${Uri.encodeQueryComponent(distributorId)}',
      {'paymentStatus': paymentStatus},
    );
  }

  static Future<dynamic> updateOrderTracking(
    String orderId,
    String distributorId,
    Map<String, dynamic> trackingPayload,
  ) async {
    return putJson(
      '/distributor/orders/${Uri.encodeComponent(orderId)}/tracking?distributorId=${Uri.encodeQueryComponent(distributorId)}',
      trackingPayload,
    );
  }

  static Future<dynamic> updatePickupStatus(
    String orderId,
    String distributorId,
    String pickupStatus,
  ) async {
    return putJson(
      '/distributor/orders/${Uri.encodeComponent(orderId)}/pickup-status?distributorId=${Uri.encodeQueryComponent(distributorId)}',
      {'pickupStatus': pickupStatus},
    );
  }

  static Future<dynamic> processRefund(
    String orderId,
    String distributorId, {
    String reason = 'Processed by Regional Hub Partner',
  }) async {
    return postJson(
      '/distributor/orders/${Uri.encodeComponent(orderId)}/refund?distributorId=${Uri.encodeQueryComponent(distributorId)}',
      {'reason': reason},
    );
  }

  static Future<dynamic> processReplacement(
    String orderId,
    String distributorId, {
    String reason = 'Transit replacement dispatched by Hub',
  }) async {
    return postJson(
      '/distributor/orders/${Uri.encodeComponent(orderId)}/replacement?distributorId=${Uri.encodeQueryComponent(distributorId)}',
      {'reason': reason},
    );
  }

  static Future<List<Map<String, dynamic>>> fetchInventory(String distributorId) async {
    try {
      final data = await getJson(
        '/distributor/inventory?distributorId=${Uri.encodeQueryComponent(distributorId)}',
      );
      if (data is List) {
        return data.whereType<Map<String, dynamic>>().toList();
      }
      return [];
    } catch (e) {
      if (e.toString().toLowerCase().contains('standby')) return [];
      rethrow;
    }
  }

  static Future<List<Map<String, dynamic>>> fetchCustomers(String distributorId) async {
    final data = await getJson(
      '/distributor/customers?distributorId=${Uri.encodeQueryComponent(distributorId)}',
    );
    if (data is List) {
      return data.whereType<Map<String, dynamic>>().toList();
    }
    return [];
  }

  static Future<List<Map<String, dynamic>>> fetchTickets(String distributorId) async {
    try {
      final data = await getJson(
        '/distributor/tickets?distributorId=${Uri.encodeQueryComponent(distributorId)}',
      );
      if (data is List) {
        return data.whereType<Map<String, dynamic>>().toList();
      }
    } catch (_) {}
    return [];
  }

  static Future<List<Map<String, dynamic>>> fetchNotices() async {
    try {
      final data = await getJson('/notices/published?audience=DISTRIBUTOR');
      if (data is List) {
        return data.whereType<Map<String, dynamic>>().toList();
      }
    } catch (_) {}
    return [];
  }

  static Future<Map<String, dynamic>> fetchReferralTree(String distributorId) async {
    final data = await getJson(
      '/distributor/${Uri.encodeComponent(distributorId)}/referral-tree',
    );
    return data is Map<String, dynamic> ? data : <String, dynamic>{};
  }

  static Future<List<Map<String, dynamic>>> fetchWarehouseCatalog() async {
    final data = await getJson('/distributor/warehouse-catalog');
    if (data is List) {
      return data.whereType<Map<String, dynamic>>().toList();
    }
    return [];
  }

  static Future<Map<String, dynamic>> fetchProductDetail(String productId) async {
    try {
      final data = await getJson('/products/${Uri.encodeComponent(productId)}');
      return data is Map<String, dynamic> ? data : <String, dynamic>{};
    } catch (_) {
      return <String, dynamic>{};
    }
  }

  static Future<List<Map<String, dynamic>>> fetchWarehousePurchases(
    String distributorId,
  ) async {
    final qs = distributorId.isNotEmpty
        ? '?distributorId=${Uri.encodeQueryComponent(distributorId)}'
        : '';
    final data = await getJson('/distributor/warehouse-purchases$qs');
    if (data is List) {
      return data.whereType<Map<String, dynamic>>().toList();
    }
    return [];
  }

  static Future<Map<String, dynamic>> purchaseWarehouseStock({
    required String distributorId,
    required List<Map<String, dynamic>> items,
    String paymentMethod = 'ONLINE_UPI',
    String paymentReference = '',
  }) async {
    final data = await postJson('/distributor/warehouse-purchase', {
      'distributorId': distributorId,
      'items': items,
      'paymentMethod': paymentMethod,
      'paymentReference': paymentReference,
    });
    return data is Map<String, dynamic> ? data : <String, dynamic>{};
  }

  static Future<Map<String, Map<String, dynamic>>> fetchReviewsSummary() async {
    try {
      final data = await getJson('/customer/reviews/summary');
      final map = <String, Map<String, dynamic>>{};
      if (data is List) {
        for (final item in data.whereType<Map<String, dynamic>>()) {
          final pid = '${item['productId'] ?? item['id'] ?? ''}'.trim();
          if (pid.isNotEmpty) map[pid] = item;
        }
      } else if (data is Map<String, dynamic>) {
        for (final entry in data.entries) {
          if (entry.value is Map<String, dynamic>) {
            map[entry.key] = entry.value as Map<String, dynamic>;
          }
        }
      }
      return map;
    } catch (_) {
      return {};
    }
  }

  static Future<List<Map<String, dynamic>>> fetchProductReviews(String productId) async {
    try {
      final data = await getJson(
        '/customer/reviews?productId=${Uri.encodeQueryComponent(productId)}',
      );
      if (data is List) {
        return data.whereType<Map<String, dynamic>>().toList();
      }
    } catch (_) {}
    return [];
  }

  static Future<List<Map<String, dynamic>>> fetchMemberships() async {
    try {
      final data = await getJson('/admin/membership/members');
      if (data is List) {
        return data.whereType<Map<String, dynamic>>().toList();
      }
      if (data is Map<String, dynamic> && data['members'] is List) {
        return (data['members'] as List).whereType<Map<String, dynamic>>().toList();
      }
    } catch (_) {}
    return [];
  }

  static String resolveMediaUrl(String url) {
    final trimmed = url.trim();
    if (trimmed.isEmpty) return '';
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed;
    }
    final root = baseUrl.endsWith('/api')
        ? baseUrl.substring(0, baseUrl.length - 4)
        : baseUrl;
    return trimmed.startsWith('/') ? '$root$trimmed' : '$root/$trimmed';
  }

  static Future<List<Map<String, dynamic>>> fetchReviewVideos({
    String? productId,
    String? category,
    String? query,
  }) async {
    final params = <String, String>{};
    if (productId != null && productId.trim().isNotEmpty) {
      params['productId'] = productId.trim();
    }
    if (category != null && category.trim().isNotEmpty && category != 'ALL') {
      params['category'] = category.trim();
    }
    if (query != null && query.trim().isNotEmpty) {
      params['q'] = query.trim();
    }
    final qs = params.isNotEmpty ? '?${Uri(queryParameters: params).query}' : '';
    final data = await getJson('/review-videos$qs');
    if (data is List) {
      return data.whereType<Map<String, dynamic>>().toList();
    }
    return [];
  }

  static Future<Map<String, dynamic>> uploadReviewVideo({
    required String filePath,
    required String title,
    String description = '',
    String productId = '',
    String productName = '',
    String productImage = '',
    String category = 'Atomy',
    String authorId = '',
    String authorName = 'FIC Partner',
    String authorRole = 'DISTRIBUTOR',
  }) async {
    Future<http.Response> send(String root, Duration timeout) async {
      final uri = Uri.parse('$root/review-videos/upload');
      final req = http.MultipartRequest('POST', uri);
      req.fields['title'] = title.trim();
      req.fields['description'] = description.trim();
      req.fields['productId'] = productId.trim();
      req.fields['productName'] = productName.trim();
      req.fields['productImage'] = productImage.trim();
      req.fields['category'] = category.trim().isEmpty ? 'Atomy' : category.trim();
      req.fields['authorId'] = authorId.trim();
      req.fields['authorName'] = authorName.trim().isEmpty ? 'FIC Partner' : authorName.trim();
      req.fields['authorRole'] = authorRole.trim().isEmpty ? 'DISTRIBUTOR' : authorRole.trim().toUpperCase();
      req.files.add(await http.MultipartFile.fromPath('file', filePath));
      final streamed = await req.send().timeout(timeout);
      return http.Response.fromStream(streamed);
    }

    final primary = baseUrl;
    final isLocalPrimary = primary == envApiBase || primary == localWebApiBase || primary == localEmulatorApiBase;
    http.Response res;
    try {
      res = await send(primary, const Duration(seconds: 90));
    } catch (e) {
      if (isLocalPrimary) {
        _preferCloudFallback = true;
        res = await send(cloudApiBase, const Duration(seconds: 90));
      } else {
        rethrow;
      }
    }
    final data = _decodeBody(res);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      final msg = data is Map
          ? (data['error'] ?? data['message'] ?? 'Upload failed (${res.statusCode})').toString()
          : 'Upload failed (${res.statusCode})';
      throw Exception(msg);
    }
    return data is Map<String, dynamic> ? data : <String, dynamic>{};
  }

  static Future<Map<String, dynamic>> likeReviewVideo(String id, {bool increment = true}) async {
    final data = await postJson('/review-videos/${Uri.encodeComponent(id)}/like?increment=$increment', {});
    return data is Map<String, dynamic> ? data : <String, dynamic>{};
  }

  static Future<Map<String, dynamic>> translateReviewVideo(String id, {bool force = false}) async {
    final data = await postJson(
      '/review-videos/${Uri.encodeComponent(id)}/translate?force=$force',
      {},
      timeout: const Duration(seconds: 90),
    );
    return data is Map<String, dynamic> ? data : <String, dynamic>{};
  }

  static Future<Map<String, dynamic>> dubReviewVideo(String id, String lang, {bool force = false}) async {
    final data = await postJson(
      '/review-videos/${Uri.encodeComponent(id)}/dub?lang=${Uri.encodeQueryComponent(lang)}&force=$force',
      {},
      timeout: const Duration(seconds: 90),
    );
    return data is Map<String, dynamic> ? data : <String, dynamic>{};
  }

  static Future<void> deleteReviewVideo(String id) async {
    await _request('DELETE', '/review-videos/${Uri.encodeComponent(id)}');
  }

  static Future<Map<String, dynamic>> updateDistributorSettings(
    String distributorId,
    Map<String, dynamic> payload,
  ) async {
    final data = await putJson(
      '/distributor/settings?distributorId=${Uri.encodeQueryComponent(distributorId)}',
      payload,
    );
    return data is Map<String, dynamic> ? data : <String, dynamic>{};
  }

  static Future<Map<String, dynamic>> fetchHubTeam(String distributorId) async {
    final data = await getJson(
      '/distributor/team?distributorId=${Uri.encodeQueryComponent(distributorId)}',
    );
    return data is Map<String, dynamic> ? data : <String, dynamic>{};
  }

  static Future<Map<String, dynamic>> updateHubLeaveStatus(
    String distributorId,
    Map<String, dynamic> payload,
  ) async {
    final data = await putJson(
      '/distributor/leave-status?distributorId=${Uri.encodeQueryComponent(distributorId)}',
      payload,
    );
    return data is Map<String, dynamic> ? data : <String, dynamic>{};
  }

  static Future<Map<String, dynamic>> inviteHubSubstitute(
    String distributorId,
    Map<String, dynamic> payload,
  ) async {
    final data = await postJson(
      '/distributor/invite-substitute?distributorId=${Uri.encodeQueryComponent(distributorId)}',
      payload,
    );
    return data is Map<String, dynamic> ? data : <String, dynamic>{};
  }
}
