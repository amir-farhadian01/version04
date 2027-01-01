import 'dart:async';
import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'session_client.dart';
import 'session_store.dart';

abstract interface class KycVerificationApi {
  Future<Map<String, dynamic>> getKycLevel1();
  Future<Map<String, dynamic>> getKycLevel2();
  Future<Map<String, dynamic>> startKycEmailVerification();
  Future<Map<String, dynamic>> confirmKycEmailVerification(String token);
  Future<Map<String, dynamic>> startKycPhoneVerification();
  Future<Map<String, dynamic>> confirmKycPhoneVerification(String code);
  Future<String> uploadKycDocumentBytes(String fileName, List<int> bytes);
  Future<Map<String, dynamic>> submitKycLevel2(Map<String, dynamic> body);
  Future<Map<String, dynamic>> resubmitKycLevel2(Map<String, dynamic> body);
}

abstract interface class OrderJourneyApi {
  Future<Map<String, dynamic>> getOrderDetail(String orderId);
  Future<List<Map<String, dynamic>>> getOrderCandidates(String orderId);

  /// [price] and [currency] are what the customer saw; the server refuses when they changed.
  Future<void> selectOrderProvider(
    String orderId,
    String attemptId, {
    num? price,
    String? currency,
  });
}

/// Sending a new request: the services, their questions and the draft.
abstract interface class OrderRequestApi {
  Future<List<Map<String, dynamic>>> getCategories({bool tree});
  Future<List<Map<String, dynamic>>> getCatalogServices(String categoryId);
  Future<Map<String, dynamic>> getCatalogSchema(String serviceCatalogId);
  Future<Map<String, dynamic>> getCatalogSummary(String serviceCatalogId);
  Future<Map<String, dynamic>> getCatalogPackage(String packageId);
  Future<List<Map<String, dynamic>>> getAddresses();
  Future<Map<String, dynamic>> createDraftOrder(Map<String, dynamic> body);
  Future<Map<String, dynamic>> submitDraftOrder(
    String orderId,
    Map<String, dynamic> body,
  );
  Future<String> uploadImageBytes(String fileName, List<int> bytes);

  /// What a new request from a finished or cancelled order starts with.
  Future<Map<String, dynamic>> getRebooking(String orderId);

  /// The id of a draft that belongs to that earlier order.
  Future<String> createRebookingDraft(String orderId);
}

/// Another time for a confirmed booking; the other side has to accept it.
abstract interface class BookingTimeApi {
  Future<void> proposeTime(String orderId, DateTime startAt);

  /// [answer] is `accept`, `decline` or `withdraw`.
  Future<void> answerTimeProposal(
    String orderId,
    String proposalId,
    String answer,
  );
}

/// What the customer decides after a business was found.
abstract interface class OrderDecisionApi implements BookingTimeApi {
  /// [price] and [currency] are what the customer saw; the server refuses when they changed.
  Future<void> confirmBooking(
    String orderId,
    String packageId, {
    num? price,
    String? currency,
  });

  /// Refuses the business that was found and looks for another one.
  Future<void> refuseMatch(String orderId, String packageId);
  Future<void> cancelOrder(String orderId, String reason);
  Future<Map<String, dynamic>> getOrderContracts(String orderId);
  Future<void> approveContract(String orderId, String versionId);
  Future<void> rejectContract(String orderId, String versionId, String note);
}

/// What the business does with the contract of a booking.
abstract interface class BusinessContractApi {
  Future<Map<String, dynamic>> getOrderContracts(String orderId);

  /// Saves the text as a draft, which the customer does not see, and returns its id.
  Future<String> saveContractDraft(
    String orderId, {
    required String title,
    required String terms,
    num? amount,
    required String currency,
  });
  Future<void> sendContract(String orderId, String versionId);
}

/// Invitations and bookings of one business.
abstract interface class BusinessBookingsApi
    implements BookingTimeApi, BusinessContractApi {
  Future<Map<String, dynamic>> getWorkspaceInbox(
    String workspaceId,
    List<String> statuses, {
    int page = 1,
  });
  Future<Map<String, dynamic>> getProviderOrders(
    List<String> statuses, {
    int page = 1,
  });

  /// One order can bring several invitations, one per package.
  Future<void> acceptInvitation(String workspaceId, String attemptId);
  Future<void> declineInvitation(
    String workspaceId,
    String attemptId,
    String reason,
  );
  Future<void> startJob(String orderId);
  Future<void> completeJob(String orderId);
  Future<void> cancelOrder(String orderId, String reason);
}

/// Centralized API service for the Flutter app.
class ApiService
    implements
        KycVerificationApi,
        OrderJourneyApi,
        OrderRequestApi,
        OrderDecisionApi,
        BusinessBookingsApi {
  static const List<String> activeOrderStatuses = <String>[
    'draft',
    'submitted',
    'matching',
    'matched',
    'contracted',
    'paid',
    'in_progress',
    'disputed',
  ];

  static const List<String> completedOrderStatuses = <String>[
    'completed',
    'closed',
  ];

  /// Override for deployed web/device builds with:
  /// `--dart-define=API_BASE_URL=https://api.example.com/api`.
  /// The default keeps the existing local web/desktop development behavior.
  static const String baseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://localhost:8080/api',
  );

  static Uri uriFor(String path) => Uri.parse('$baseUrl$path');

  /// Uploaded pictures come back as a path on the server, such as `/uploads/a.png`.
  static String mediaUrl(String url) =>
      url.startsWith('/') ? Uri.parse(baseUrl).resolve(url).toString() : url;

  static String draftSubmitPath(String orderId) =>
      '/orders/draft/$orderId/submit';

  static String myOrdersPath(List<String> statuses) {
    return Uri(
      path: '/orders/me',
      queryParameters: <String, dynamic>{'status[]': statuses},
    ).toString();
  }

  static CustomerDashboardData parseCustomerDashboard(
    Map<String, dynamic> activeResponse,
    Map<String, dynamic> completedResponse,
  ) {
    void validateOrderList(Map<String, dynamic> response) {
      final total = response['total'];
      final items = response['items'];
      if (total is! num ||
          !total.isFinite ||
          total < 0 ||
          total % 1 != 0 ||
          items is! List<dynamic> ||
          items.any((row) => row is! Map<String, dynamic>)) {
        throw const FormatException('orders/me: malformed order-list response');
      }
    }

    validateOrderList(activeResponse);
    validateOrderList(completedResponse);
    final activeItems = activeResponse['items'];
    final activeTotal = activeResponse['total'];
    final completedTotal = completedResponse['total'];
    return CustomerDashboardData(
      // The customer order API exposes these two counts. Spend and rating do
      // not have a customer-level endpoint, so leave them null instead of
      // presenting fabricated zero values.
      stats: <String, dynamic>{
        'activeOrders': (activeTotal as num).toInt(),
        'completedOrders': (completedTotal as num).toInt(),
        'totalSpent': null,
        'avgRating': null,
      },
      activeItems: (activeItems as List<dynamic>).cast<Map<String, dynamic>>(),
    );
  }

  /// Strict validation of the GET /notifications contract: a bare JSON array
  /// where every entry carries the required notification fields (id, title,
  /// message, type, read, createdAt, category; link optional). A malformed
  /// 200 must surface as an error, never as a fake empty list.
  static List<Map<String, dynamic>> parseNotifications(List<dynamic> payload) {
    final parsed = <Map<String, dynamic>>[];
    for (final row in payload) {
      if (row is! Map<String, dynamic>) {
        throw const FormatException('notifications: entry is not an object');
      }
      final id = row['id'];
      final title = row['title'];
      final message = row['message'];
      final type = row['type'];
      final read = row['read'];
      final createdAt = row['createdAt'];
      final category = row['category'];
      final link = row['link'];
      if (id is! String ||
          id.isEmpty ||
          title is! String ||
          message is! String ||
          type is! String ||
          read is! bool ||
          createdAt is! String ||
          category is! String ||
          (link != null && link is! String)) {
        throw const FormatException(
          'notifications: malformed notification entry',
        );
      }
      parsed.add(row);
    }
    return parsed;
  }

  /// Notification-only GET. `GET /notifications` answers with a bare JSON
  /// array, which the generic Map-based [get]/_handleResponse cannot parse;
  /// this method reads the raw list and maps failures to [ApiException].
  Future<List<dynamic>> getNotifications() async {
    final uri = uriFor('/notifications');
    final response = await _send(
      '/notifications',
      (client) => client.get(uri, headers: _headers),
    );
    if (response.statusCode >= 200 && response.statusCode < 300) {
      final body = response.body.isNotEmpty ? jsonDecode(response.body) : null;
      if (body is List<dynamic>) return body;
      throw const FormatException('notifications: expected a JSON array');
    }
    throw ApiException(
      statusCode: response.statusCode,
      message: 'Request failed',
    );
  }

  static Map<String, dynamic> draftOrderBody({
    required String serviceCatalogId,
    required String entryPoint,
    required String description,
    String? packageId,
    Map<String, dynamic>? prefill,
  }) {
    return <String, dynamic>{
      'serviceCatalogId': serviceCatalogId,
      'entryPoint': entryPoint,
      'prefill': <String, dynamic>{
        'packageId': ?packageId,
        ...?prefill,
        'description': description,
      },
    };
  }

  static final ApiService _instance = ApiService._();
  factory ApiService() => _instance;
  ApiService._();

  String? _accessToken;

  // ─── Session ─────────────────────────────────────────────────────────────
  // An access token lives for 15 minutes. After that the refresh token, which
  // the server sends as a cookie, brings a new one without asking to sign in.

  static const SessionStore _sessionStore = SessionStore();
  static final RegExp _refreshCookie = RegExp(
    r'(?:^|[,;]\s*)refreshToken=([^;,]*)',
  );

  /// A wrong password or an ended session: renewing would not help here.
  static const Set<String> _noRenewal = <String>{
    '/auth/login',
    '/auth/register',
    '/auth/google',
    '/auth/apple',
    '/auth/refresh',
    '/auth/logout',
    '/auth/forgot-password',
    '/auth/reset-password',
  };

  Future<bool>? _renewal;

  /// No connection or a busy server: the session may still be good, so this is
  /// not a 401 and nobody is signed out for it.
  static final ApiException _renewalUnknown = ApiException(
    statusCode: 503,
    message: 'Could not connect. Please try again.',
  );

  void setToken(String? token) {
    _accessToken = token;
  }

  /// Forgets the session on this device.
  Future<void> clearSession() async {
    _accessToken = null;
    await _sessionStore.write(null);
  }

  Future<void> _keepRefreshCookie(http.Response response) async {
    final cookie = response.headers['set-cookie'];
    if (cookie == null) return;
    final token = _refreshCookie.firstMatch(cookie)?.group(1);
    if (token != null) await _sessionStore.write(token.isEmpty ? null : token);
  }

  /// Runs [call], and once more with a new token when the old one has expired.
  Future<http.Response> _send(
    String path,
    Future<http.Response> Function(http.Client client) call,
  ) async {
    final client = createSessionClient();
    try {
      final used = _accessToken;
      var response = await call(client);
      if (response.statusCode == 401 &&
          used != null &&
          !_noRenewal.contains(path) &&
          await _renew(used)) {
        response = await call(client);
      }
      await _keepRefreshCookie(response);
      return response;
    } finally {
      client.close();
    }
  }

  /// A sent file can not be sent again, so [file] makes a new one for each try.
  Future<http.Response> _sendFile(
    String path,
    Future<http.MultipartFile> Function() file,
  ) {
    return _send(path, (client) async {
      final request = http.MultipartRequest('POST', uriFor(path));
      if (_accessToken != null) {
        request.headers['Authorization'] = 'Bearer $_accessToken';
      }
      request.files.add(await file());
      return http.Response.fromStream(await client.send(request));
    });
  }

  /// Calls that run into the expired token together wait for one renewal,
  /// because the server accepts each refresh token only once.
  Future<bool> _renew(String expired) {
    if (_accessToken != expired) {
      return Future<bool>.value(_accessToken != null);
    }
    return _renewal ??= _requestNewToken(
      expired,
    ).whenComplete(() => _renewal = null);
  }

  Future<bool> _requestNewToken(String expired) async {
    final refreshToken = await _sessionStore.read();
    if (!kIsWeb && refreshToken == null) return false;
    final client = createSessionClient();
    try {
      final response = await client
          .post(
            uriFor('/auth/refresh'),
            headers: <String, String>{
              'Content-Type': 'application/json',
              if (refreshToken != null) 'Cookie': 'refreshToken=$refreshToken',
            },
          )
          .timeout(const Duration(seconds: 15));
      // Signed out, or somebody else signed in, while this was on its way.
      if (_accessToken != expired) return false;
      if (response.statusCode == 401 || response.statusCode == 403) {
        await _sessionStore.write(null);
        return false;
      }
      if (response.statusCode != 200) throw _renewalUnknown;
      final body = jsonDecode(response.body);
      final token = body is Map<String, dynamic> ? body['accessToken'] : null;
      if (token is! String || token.isEmpty) throw _renewalUnknown;
      _accessToken = token;
      await _keepRefreshCookie(response);
      return true;
    } on ApiException {
      rethrow;
    } catch (_) {
      throw _renewalUnknown;
    } finally {
      client.close();
    }
  }

  /// Ends the session on the server, also when the access token has expired.
  Future<void> endSession() async {
    final refreshToken = await _sessionStore.read();
    await _send(
      '/auth/logout',
      (client) => client
          .post(
            uriFor('/auth/logout'),
            headers: <String, String>{
              ..._headers,
              if (refreshToken != null) 'Cookie': 'refreshToken=$refreshToken',
            },
          )
          .timeout(const Duration(seconds: 10)),
    );
  }

  String? getToken() => _accessToken;

  Map<String, String> get _headers {
    final h = <String, String>{'Content-Type': 'application/json'};
    if (_accessToken != null) {
      h['Authorization'] = 'Bearer $_accessToken';
    }
    return h;
  }

  Future<Map<String, dynamic>> get(String path) async {
    final uri = uriFor(path);
    final response = await _send(
      path,
      (client) => client.get(uri, headers: _headers),
    );
    return _handleResponse(response);
  }

  Future<Map<String, dynamic>> post(
    String path, {
    Map<String, dynamic>? body,
  }) async {
    final uri = uriFor(path);
    final response = await _send(
      path,
      (client) => client.post(
        uri,
        headers: _headers,
        body: body != null ? jsonEncode(body) : null,
      ),
    );
    return _handleResponse(response);
  }

  Future<Map<String, dynamic>> put(
    String path, {
    Map<String, dynamic>? body,
  }) async {
    final uri = uriFor(path);
    final response = await _send(
      path,
      (client) => client.put(
        uri,
        headers: _headers,
        body: body != null ? jsonEncode(body) : null,
      ),
    );
    return _handleResponse(response);
  }

  /// Get the user's saved location from their profile.
  Future<String> getMyLocation() async {
    final result = await get('/places/my-location');
    return result['location'] as String? ?? '';
  }

  /// Save the user's current location to their profile.
  Future<void> saveMyLocation(String location) async {
    await put('/places/my-location', body: {'location': location});
  }

  /// Reverse-geocode lat/lng to get a short location string (e.g. "Toronto, ON").
  /// Returns a map with: city, state, shortLocation, formattedAddress.
  Future<Map<String, dynamic>> getCurrentLocation(
    double lat,
    double lng,
  ) async {
    return await get('/places/current-location?lat=$lat&lng=$lng');
  }

  Map<String, dynamic> _handleResponse(http.Response response) {
    final body = response.body.isNotEmpty
        ? jsonDecode(response.body) as Map<String, dynamic>
        : <String, dynamic>{};
    if (response.statusCode >= 200 && response.statusCode < 300) {
      return body;
    }
    final message = body['error'] ?? body['message'];
    throw ApiException(
      statusCode: response.statusCode,
      message: message is String ? message : 'Request failed',
      body: body,
    );
  }

  /// Upload a file (image) to the server via multipart POST.
  /// Returns the URL of the uploaded file.
  Future<String> uploadFile(String filePath) async {
    final response = await _sendFile(
      '/upload',
      () => http.MultipartFile.fromPath('file', filePath),
    );
    final body = response.body.isNotEmpty
        ? jsonDecode(response.body) as Map<String, dynamic>
        : <String, dynamic>{};
    if (response.statusCode >= 200 && response.statusCode < 300) {
      return body['url'] as String? ?? body['path'] as String? ?? '';
    }
    throw ApiException(
      statusCode: response.statusCode,
      message: body['error'] as String? ?? 'Upload failed',
    );
  }

  /// Uploads a sensitive KYC document to private storage and returns an opaque reference.
  Future<String> uploadKycDocument(String filePath) async {
    final response = await _sendFile(
      '/kyc/v2/documents',
      () => http.MultipartFile.fromPath('file', filePath),
    );
    final body = response.body.isNotEmpty
        ? jsonDecode(response.body) as Map<String, dynamic>
        : <String, dynamic>{};
    if (response.statusCode >= 200 && response.statusCode < 300) {
      return body['reference'] as String? ?? '';
    }
    throw ApiException(
      statusCode: response.statusCode,
      message: body['error'] as String? ?? 'KYC upload failed',
    );
  }

  @override
  Future<String> uploadKycDocumentBytes(
    String fileName,
    List<int> bytes,
  ) async {
    final response = await _sendFile(
      '/kyc/v2/documents',
      () async => http.MultipartFile.fromBytes(
        'file',
        bytes,
        filename: fileName,
        contentType: kycDocumentContentTypeForFileName(fileName),
      ),
    );
    final body = response.body.isNotEmpty
        ? jsonDecode(response.body) as Map<String, dynamic>
        : <String, dynamic>{};
    if (response.statusCode >= 200 && response.statusCode < 300) {
      return body['reference'] as String? ?? '';
    }
    throw ApiException(
      statusCode: response.statusCode,
      message: body['error'] as String? ?? 'KYC upload failed',
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // USER ADDRESSES
  // ═══════════════════════════════════════════════════════════════════════════

  @override
  Future<List<Map<String, dynamic>>> getAddresses() async {
    final result = await get('/user-addresses');
    return (result['items'] as List<dynamic>?)?.cast<Map<String, dynamic>>() ??
        [];
  }

  Future<Map<String, dynamic>> createAddress(Map<String, dynamic> body) async {
    return await post('/user-addresses', body: body);
  }

  Future<Map<String, dynamic>> updateAddress(
    String id,
    Map<String, dynamic> body,
  ) async {
    return await put('/user-addresses/$id', body: body);
  }

  Future<void> deleteAddress(String id) async {
    await _delete('/user-addresses/$id');
  }

  Future<Map<String, dynamic>> setDefaultAddress(String id) async {
    return await put('/user-addresses/$id/default');
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // USER CARS
  // ═══════════════════════════════════════════════════════════════════════════

  Future<List<Map<String, dynamic>>> getCars() async {
    final result = await get('/user-cars');
    return (result['items'] as List<dynamic>?)?.cast<Map<String, dynamic>>() ??
        [];
  }

  Future<Map<String, dynamic>> createCar(Map<String, dynamic> body) async {
    return await post('/user-cars', body: body);
  }

  Future<Map<String, dynamic>> updateCar(
    String id,
    Map<String, dynamic> body,
  ) async {
    return await put('/user-cars/$id', body: body);
  }

  Future<void> deleteCar(String id) async {
    await _delete('/user-cars/$id');
  }

  Future<Map<String, dynamic>> setDefaultCar(String id) async {
    return await put('/user-cars/$id/default');
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // SOCIAL FEED
  // ═══════════════════════════════════════════════════════════════════════════

  Future<Map<String, dynamic>> getFeedPosts({
    int page = 1,
    String? categoryId,
    double? lat,
    double? lng,
  }) async {
    final params = <String, String>{'page': page.toString()};
    if (categoryId != null) params['categoryId'] = categoryId;
    if (lat != null) params['lat'] = lat.toString();
    if (lng != null) params['lng'] = lng.toString();
    final query = params.entries.map((e) => '${e.key}=${e.value}').join('&');
    return await get('/social/posts/feed?$query');
  }

  /// Get feed with location + interests filtering (uses GET /api/feed).
  /// [interests] is a list of category IDs from user's onboarding preferences.
  Future<Map<String, dynamic>> getFeed({
    int page = 1,
    double? lat,
    double? lng,
    List<String>? interests,
    String? city,
  }) async {
    final params = <String, String>{'page': page.toString(), 'pageSize': '20'};
    if (lat != null) params['lat'] = lat.toString();
    if (lng != null) params['lng'] = lng.toString();
    if (city != null && city.isNotEmpty) params['city'] = city;
    if (interests != null && interests.isNotEmpty) {
      params['interest'] =
          interests.first; // API accepts one interest at a time
    }
    final query = params.entries
        .map((e) => '${e.key}=${Uri.encodeComponent(e.value)}')
        .join('&');
    return await get('/feed?$query');
  }

  Future<Map<String, dynamic>> createPost(Map<String, dynamic> body) async {
    return await post('/social/posts', body: body);
  }

  Future<Map<String, dynamic>> toggleLike(String postId) async {
    return await post('/social/posts/$postId/like');
  }

  Future<Map<String, dynamic>> toggleSave(String postId) async {
    return await post('/social/posts/$postId/save');
  }

  Future<List<Map<String, dynamic>>> getComments(String postId) async {
    final result = await get('/social/posts/$postId/comments');
    return (result['data'] as List<dynamic>?)?.cast<Map<String, dynamic>>() ??
        (result['items'] as List<dynamic>?)?.cast<Map<String, dynamic>>() ??
        [];
  }

  Future<Map<String, dynamic>> addComment(
    String postId,
    String text, {
    String? parentId,
  }) async {
    final body = <String, dynamic>{'text': text};
    if (parentId != null) body['parentId'] = parentId;
    return await post('/social/posts/$postId/comments', body: body);
  }

  Future<List<Map<String, dynamic>>> getReplies(
    String postId,
    String commentId,
  ) async {
    final result = await get(
      '/social/posts/$postId/comments/$commentId/replies',
    );
    return (result['data'] as List<dynamic>?)?.cast<Map<String, dynamic>>() ??
        [];
  }

  Future<Map<String, dynamic>> toggleCommentLike(
    String postId,
    String commentId,
  ) async {
    return await post('/social/posts/$postId/comments/$commentId/like');
  }

  Future<Map<String, dynamic>> getStories() async {
    return await get('/social/stories/feed');
  }

  Future<Map<String, dynamic>> createStory(
    String mediaUrl,
    String mediaType,
  ) async {
    return await post(
      '/social/stories',
      body: {'mediaUrl': mediaUrl, 'mediaType': mediaType},
    );
  }

  /// Toggle follow/unfollow for a user. Returns { following: true/false }.
  Future<Map<String, dynamic>> toggleFollow(String userId) async {
    return await post('/social/users/$userId/follow');
  }

  /// Legacy alias for toggleFollow.
  Future<Map<String, dynamic>> followUser(String userId) async {
    return await toggleFollow(userId);
  }

  /// Get follow status for a specific user. Returns { following: true/false }.
  Future<bool> getFollowStatus(String userId) async {
    final result = await get('/follow/status/$userId');
    return (result['following'] as bool?) ?? false;
  }

  Future<List<Map<String, dynamic>>> getFollowers(String userId) async {
    final result = await get('/follow/$userId/followers');
    return (result['data'] as List<dynamic>?)?.cast<Map<String, dynamic>>() ??
        (result['items'] as List<dynamic>?)?.cast<Map<String, dynamic>>() ??
        [];
  }

  Future<List<Map<String, dynamic>>> getFollowing(String userId) async {
    final result = await get('/follow/$userId/following');
    return (result['data'] as List<dynamic>?)?.cast<Map<String, dynamic>>() ??
        (result['items'] as List<dynamic>?)?.cast<Map<String, dynamic>>() ??
        [];
  }

  /// Get follower/following counts for a user.
  /// Returns { followers: number, following: number }.
  Future<Map<String, int>> getFollowCounts(String userId) async {
    final results = await Future.wait([
      getFollowers(userId),
      getFollowing(userId),
    ]);
    final followers = results[0];
    final following = results[1];
    return {'followers': followers.length, 'following': following.length};
  }

  Future<Map<String, dynamic>> getMyPosts() async {
    return await get('/social/posts/my');
  }

  Future<Map<String, dynamic>> getSavedPosts() async {
    return await get('/social/posts/saved');
  }

  Future<Map<String, dynamic>> getPost(String postId) async {
    return await get('/social/posts/$postId');
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // HOME SCREEN
  // ═══════════════════════════════════════════════════════════════════════════

  Future<Map<String, dynamic>> getHomeBanner() async {
    return await get('/home/banner');
  }

  Future<List<Map<String, dynamic>>> getHomeNews({String? category}) async {
    final path = category != null
        ? '/home/news?category=$category'
        : '/home/news';
    final result = await get(path);
    return (result['data'] as List<dynamic>?)?.cast<Map<String, dynamic>>() ??
        (result['items'] as List<dynamic>?)?.cast<Map<String, dynamic>>() ??
        [];
  }

  Future<Map<String, dynamic>> getWeather() async {
    return await get('/home/weather');
  }

  Future<List<Map<String, dynamic>>> getActiveAlerts() async {
    final result = await get('/home/alerts');
    return (result['data'] as List<dynamic>?)?.cast<Map<String, dynamic>>() ??
        (result['items'] as List<dynamic>?)?.cast<Map<String, dynamic>>() ??
        [];
  }

  Future<List<Map<String, dynamic>>> getUtilityLinks(String category) async {
    final result = await get(
      '/home/utility-links?category=$category&pageSize=50',
    );
    return (result['data'] as List<dynamic>?)?.cast<Map<String, dynamic>>() ??
        [];
  }

  Future<void> trackUtilityClick(String linkId) async {
    await post('/home/utility-links/$linkId/click', body: {});
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // PROFILE / KYC
  // ═══════════════════════════════════════════════════════════════════════════

  Future<Map<String, dynamic>> getBusinessKycStatus() async {
    return await get('/kyc/status');
  }

  Future<Map<String, dynamic>> upgradeToBusiness(
    Map<String, dynamic> body,
  ) async {
    return await post('/users/me/become-provider', body: body);
  }

  Future<Map<String, dynamic>> getTrustScore() async {
    return await get('/users/me/trust-score');
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // ORDERS / CUSTOMER DASHBOARD
  // ═══════════════════════════════════════════════════════════════════════════

  Future<CustomerDashboardData> getCustomerDashboard() async {
    final responses = await Future.wait(<Future<Map<String, dynamic>>>[
      get(myOrdersPath(activeOrderStatuses)),
      get(myOrdersPath(completedOrderStatuses)),
    ]);
    return parseCustomerDashboard(responses[0], responses[1]);
  }

  Future<Map<String, dynamic>> getActiveOrders() async {
    return await get(myOrdersPath(activeOrderStatuses));
  }

  Future<Map<String, dynamic>> getCompletedOrders() async {
    return await get(
      myOrdersPath(const [...completedOrderStatuses, 'cancelled']),
    );
  }

  @override
  Future<Map<String, dynamic>> getOrderDetail(String orderId) async {
    return await get('/orders/$orderId');
  }

  @override
  Future<List<Map<String, dynamic>>> getOrderCandidates(String orderId) async {
    final response = await get('/orders/$orderId/candidates');
    final candidates = response['candidates'];
    if (candidates is! List) {
      throw const FormatException('Expected a list of order candidates');
    }
    return candidates.cast<Map<String, dynamic>>();
  }

  @override
  Future<void> selectOrderProvider(
    String orderId,
    String attemptId, {
    num? price,
    String? currency,
  }) async {
    await post(
      '/orders/$orderId/select-provider',
      body: {'attemptId': attemptId, 'price': ?price, 'currency': ?currency},
    );
  }

  /// Create a draft order — Phase 1 (Intent Capture)
  /// Body: { serviceCatalogId, entryPoint, prefill: { description?, ... } }
  @override
  Future<Map<String, dynamic>> createDraftOrder(
    Map<String, dynamic> body,
  ) async {
    return await post('/orders/draft', body: body);
  }

  /// Submit a draft order — Phase 2 (triggers matching engine)
  @override
  Future<Map<String, dynamic>> submitDraftOrder(
    String orderId,
    Map<String, dynamic> body,
  ) async {
    return await post(draftSubmitPath(orderId), body: body);
  }

  @override
  Future<List<Map<String, dynamic>>> getCatalogServices(
    String categoryId,
  ) async {
    final result = await get('/service-catalog/by-category/$categoryId?deep=1');
    return (result['items'] as List<dynamic>).cast<Map<String, dynamic>>();
  }

  @override
  Future<Map<String, dynamic>> getCatalogSchema(String serviceCatalogId) =>
      get('/service-catalog/$serviceCatalogId/schema');

  /// Name and lowest ready package price of a service.
  @override
  Future<Map<String, dynamic>> getCatalogSummary(String serviceCatalogId) =>
      get('/service-catalog/$serviceCatalogId');

  @override
  Future<Map<String, dynamic>> getCatalogPackage(String packageId) async {
    final result = await get('/service-catalog/package/$packageId');
    return result['data'] as Map<String, dynamic>;
  }

  @override
  Future<void> confirmBooking(
    String orderId,
    String packageId, {
    num? price,
    String? currency,
  }) => post(
    '/orders/$orderId/confirm-booking',
    body: <String, dynamic>{
      'packageId': packageId,
      'price': ?price,
      'currency': ?currency,
    },
  );

  @override
  Future<Map<String, dynamic>> getRebooking(String orderId) =>
      get('/orders/$orderId/rebooking');

  @override
  Future<String> createRebookingDraft(String orderId) async {
    final response = await post(
      '/orders/$orderId/reorder',
      body: <String, dynamic>{},
    );
    return (response['data'] as Map)['id'] as String;
  }

  @override
  Future<void> proposeTime(String orderId, DateTime startAt) => post(
    '/orders/$orderId/time-proposals',
    body: <String, dynamic>{'startAt': startAt.toUtc().toIso8601String()},
  );

  @override
  Future<void> answerTimeProposal(
    String orderId,
    String proposalId,
    String answer,
  ) => post('/orders/$orderId/time-proposals/$proposalId/$answer');

  @override
  Future<void> refuseMatch(String orderId, String packageId) => post(
    '/orders/$orderId/refuse-match',
    body: <String, dynamic>{'packageId': packageId},
  );

  @override
  Future<void> cancelOrder(String orderId, String reason) => post(
    '/orders/$orderId/cancel',
    body: <String, dynamic>{'reason': reason},
  );

  @override
  Future<Map<String, dynamic>> getOrderContracts(String orderId) =>
      get('/orders/$orderId/contracts');

  @override
  Future<String> saveContractDraft(
    String orderId, {
    required String title,
    required String terms,
    num? amount,
    required String currency,
  }) async {
    final response = await post(
      '/orders/$orderId/contracts/draft',
      body: {
        'title': title,
        'termsMarkdown': terms,
        'amount': amount,
        'currency': currency,
      },
    );
    return (response['version'] as Map)['id'] as String;
  }

  @override
  Future<void> sendContract(String orderId, String versionId) =>
      post('/orders/$orderId/contracts/$versionId/send');

  @override
  Future<void> approveContract(String orderId, String versionId) =>
      post('/orders/$orderId/contracts/$versionId/approve');

  @override
  Future<void> rejectContract(String orderId, String versionId, String note) =>
      post(
        '/orders/$orderId/contracts/$versionId/reject',
        body: <String, dynamic>{'note': note, 'requestEdit': false},
      );

  static String _listPath(String path, List<String> statuses, int page) => Uri(
    path: path,
    queryParameters: <String, dynamic>{
      'status': statuses,
      'page': '$page',
      'pageSize': '100',
    },
  ).toString();

  @override
  Future<Map<String, dynamic>> getWorkspaceInbox(
    String workspaceId,
    List<String> statuses, {
    int page = 1,
  }) => get(_listPath('/workspaces/$workspaceId/inbox', statuses, page));

  @override
  Future<Map<String, dynamic>> getProviderOrders(
    List<String> statuses, {
    int page = 1,
  }) => get(_listPath('/orders/provider/me', statuses, page));

  @override
  Future<void> acceptInvitation(String workspaceId, String attemptId) =>
      post('/workspaces/$workspaceId/inbox/$attemptId/accept');

  @override
  Future<void> declineInvitation(
    String workspaceId,
    String attemptId,
    String reason,
  ) => post(
    '/workspaces/$workspaceId/inbox/$attemptId/decline',
    body: <String, dynamic>{'reason': reason},
  );

  @override
  Future<void> startJob(String orderId) => post('/orders/$orderId/start-job');

  @override
  Future<void> completeJob(String orderId) => post('/orders/$orderId/complete');

  /// Get eligible providers preview for a draft order
  Future<Map<String, dynamic>> getMatchedProviders(String orderId) async {
    return await get('/orders/$orderId/matched-providers');
  }

  /// Walk-in booking — Mode 5 (skip matching)
  /// Body: { providerId, serviceCatalogId, packageId?, description, addressId, urgency? }
  Future<Map<String, dynamic>> createWalkInOrder(
    Map<String, dynamic> body,
  ) async {
    return await post('/orders/walk-in', body: body);
  }

  Future<Map<String, dynamic>> getInbox() async {
    return await get('/chat/inbox');
  }

  Future<Map<String, dynamic>> getChatMessages(String chatId) async {
    return await get('/orders/$chatId/chat/messages');
  }

  Future<Map<String, dynamic>> sendMessage(String chatId, String text) async {
    return await post('/orders/$chatId/chat/messages', body: {'text': text});
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // BUSINESS PAGE (PUBLIC)
  // ═══════════════════════════════════════════════════════════════════════════

  Future<Map<String, dynamic>> getBusinessProfile(String businessId) async {
    return await get('/business-page/$businessId');
  }

  Future<List<Map<String, dynamic>>> getBusinessServices(
    String businessId,
  ) async {
    final result = await get('/business-page/$businessId/services');
    return (result['data'] as List<dynamic>?)?.cast<Map<String, dynamic>>() ??
        (result['items'] as List<dynamic>?)?.cast<Map<String, dynamic>>() ??
        [];
  }

  Future<List<Map<String, dynamic>>> getBusinessReviews(
    String businessId,
  ) async {
    final result = await get('/business-page/$businessId/reviews');
    return (result['data'] as List<dynamic>?)?.cast<Map<String, dynamic>>() ??
        (result['items'] as List<dynamic>?)?.cast<Map<String, dynamic>>() ??
        [];
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // EXPLORER (SEARCH / CATEGORIES)
  // ═══════════════════════════════════════════════════════════════════════════

  Future<Map<String, dynamic>> searchServices(String query) async {
    return await get('/services/search?q=$query');
  }

  Future<List<Map<String, dynamic>>> getServicesByCategory(
    String categoryId,
  ) async {
    final result = await get('/services?categoryId=$categoryId');
    return (result['data'] as List<dynamic>?)?.cast<Map<String, dynamic>>() ??
        (result['items'] as List<dynamic>?)?.cast<Map<String, dynamic>>() ??
        [];
  }

  /// Category endpoints return a bare JSON list; generic object endpoints retain
  /// their existing transport contract.
  static List<Map<String, dynamic>> parseCategoryRows(Object? decoded) {
    final rows = decoded is List
        ? decoded
        : decoded is Map<String, dynamic>
        ? decoded['data'] ?? decoded['items']
        : null;
    if (rows is! List) {
      throw const FormatException('Expected a category list');
    }
    return rows.map((row) {
      if (row is! Map<String, dynamic>) {
        throw const FormatException('Expected a category object');
      }
      return row;
    }).toList();
  }

  @override
  Future<List<Map<String, dynamic>>> getCategories({bool tree = false}) async {
    final response = await _send(
      '/categories',
      (client) => client.get(
        uriFor(tree ? '/categories/tree' : '/categories'),
        headers: _headers,
      ),
    );
    if (response.statusCode < 200 || response.statusCode >= 300) {
      _handleResponse(response); // preserve existing API error/status handling
    }
    return parseCategoryRows(jsonDecode(response.body));
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // NEWS / EVENTS
  // ═══════════════════════════════════════════════════════════════════════════

  Future<List<Map<String, dynamic>>> getNews() async {
    final result = await get('/news');
    return (result['data'] as List<dynamic>?)?.cast<Map<String, dynamic>>() ??
        (result['items'] as List<dynamic>?)?.cast<Map<String, dynamic>>() ??
        [];
  }

  Future<List<Map<String, dynamic>>> getEvents() async {
    final result = await get('/events');
    return (result['data'] as List<dynamic>?)?.cast<Map<String, dynamic>>() ??
        (result['items'] as List<dynamic>?)?.cast<Map<String, dynamic>>() ??
        [];
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // INTERNAL HELPERS
  // ═══════════════════════════════════════════════════════════════════════════

  Future<Map<String, dynamic>> _delete(String path) async {
    final uri = uriFor(path);
    final response = await _send(
      path,
      (client) => client.delete(uri, headers: _headers),
    );
    return _handleResponse(response);
  }

  Future<Map<String, dynamic>> _patch(
    String path, {
    Map<String, dynamic>? body,
  }) async {
    final uri = uriFor(path);
    final response = await _send(
      path,
      (client) => client.patch(
        uri,
        headers: _headers,
        body: body != null ? jsonEncode(body) : null,
      ),
    );
    return _handleResponse(response);
  }

  /// Validate a username for availability.
  /// Returns { available: bool, suggestion?: string }
  Future<Map<String, dynamic>> validateUsername(String username) async {
    return await get(
      '/users/validate-username?username=${Uri.encodeQueryComponent(username)}',
    );
  }

  /// Update the current user's username.
  /// Returns { success: bool, newUsername: string, oldUsername?: string }
  Future<Map<String, dynamic>> updateUsername(String username) async {
    return await _patch('/users/username', body: {'username': username});
  }

  /// Upload image bytes directly.
  @override
  Future<String> uploadImageBytes(String fileName, List<int> bytes) async {
    final response = await _sendFile(
      '/upload',
      () async =>
          http.MultipartFile.fromBytes('file', bytes, filename: fileName),
    );
    final body = response.body.isNotEmpty
        ? jsonDecode(response.body) as Map<String, dynamic>
        : <String, dynamic>{};
    if (response.statusCode >= 200 && response.statusCode < 300) {
      return body['url'] as String? ?? body['path'] as String? ?? '';
    }
    throw ApiException(
      statusCode: response.statusCode,
      message: body['error'] as String? ?? 'Upload failed',
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // BUSINESS WORKSPACE (dashboard overview) — business-only additions.
  // The existing shared get/post/put response handling, headers, chat and
  // category methods are intentionally untouched.
  // ═══════════════════════════════════════════════════════════════════════════

  /// GET /workspaces/me — the server responds with a BARE JSON ARRAY of the
  /// workspaces the signed-in user is authorized for (listMyWorkspaces), so
  /// this method decodes and parses the raw body itself instead of using the
  /// map-based `get` handler.
  Future<List<Map<String, dynamic>>> getMyWorkspacesForBusiness() async {
    final uri = uriFor('/workspaces/me');
    final response = await _send(
      '/workspaces/me',
      (client) => client.get(uri, headers: _headers),
    );
    final decoded = response.body.isNotEmpty ? jsonDecode(response.body) : null;
    if (response.statusCode >= 200 && response.statusCode < 300) {
      return parseBusinessWorkspaces(decoded);
    }
    throw ApiException(
      statusCode: response.statusCode,
      message: decoded is Map<String, dynamic>
          ? decoded['error'] as String? ?? 'Request failed'
          : 'Request failed',
    );
  }

  /// GET /workspaces/:id/dashboard/overview — authorized business overview
  /// map. The server asserts workspace membership and preserves denials;
  /// 401/403 surface as [ApiException].
  Future<Map<String, dynamic>> getWorkspaceDashboardOverview(
    String workspaceId,
  ) {
    return get('/workspaces/$workspaceId/dashboard/overview');
  }

  @override
  Future<Map<String, dynamic>> getKycLevel1() => get('/kyc/v2/level1/me');

  @override
  Future<Map<String, dynamic>> getKycLevel2() => get('/kyc/v2/level2/me');

  @override
  Future<Map<String, dynamic>> startKycEmailVerification() =>
      post('/kyc/v2/level1/verify-email/start');

  @override
  Future<Map<String, dynamic>> confirmKycEmailVerification(String token) =>
      post('/kyc/v2/level1/verify-email/confirm', body: {'token': token});

  @override
  Future<Map<String, dynamic>> startKycPhoneVerification() =>
      post('/kyc/v2/level1/verify-phone/start');

  @override
  Future<Map<String, dynamic>> confirmKycPhoneVerification(String code) =>
      post('/kyc/v2/level1/verify-phone/confirm', body: {'code': code});

  @override
  Future<Map<String, dynamic>> submitKycLevel2(Map<String, dynamic> body) =>
      post('/kyc/v2/level2/submit', body: body);

  @override
  Future<Map<String, dynamic>> resubmitKycLevel2(Map<String, dynamic> body) =>
      post('/kyc/v2/level2/resubmit', body: body);

  static http.MediaType kycDocumentContentTypeForFileName(String fileName) {
    final extension = fileName.contains('.')
        ? fileName.substring(fileName.lastIndexOf('.') + 1).toLowerCase()
        : '';
    return switch (extension) {
      'jpg' || 'jpeg' => http.MediaType('image', 'jpeg'),
      'png' => http.MediaType('image', 'png'),
      'webp' => http.MediaType('image', 'webp'),
      'pdf' => http.MediaType('application', 'pdf'),
      _ => throw ArgumentError.value(
        fileName,
        'fileName',
        'KYC documents must be JPEG, PNG, WebP, or PDF files.',
      ),
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // BUSINESS WORKSPACE contract parsing (business-overview only)
  // ═══════════════════════════════════════════════════════════════════════════

  /// Parses the GET /workspaces/me body, which the server returns as a BARE
  /// JSON ARRAY of authorized workspaces. A non-array payload (e.g. an error
  /// map arriving with a 2xx status), null, or any malformed entry is
  /// rejected with [FormatException] so a malformed 200 can never render as
  /// an invented zero/no-workspace state. A legitimate empty array stays
  /// valid (the server explicitly authorized zero workspaces).
  static List<Map<String, dynamic>> parseBusinessWorkspaces(Object? decoded) {
    if (decoded is! List<dynamic>) {
      throw const FormatException('workspaces/me: expected a bare JSON array');
    }
    return decoded.map((entry) {
      if (entry is! Map<String, dynamic>) {
        throw const FormatException('workspaces/me: malformed entry');
      }
      final id = entry['id'];
      if (id is! String || id.isEmpty) {
        throw const FormatException('workspaces/me: entry without id');
      }
      return entry;
    }).toList();
  }

  /// Parses the GET /workspaces/:id/dashboard/overview map. Required count
  /// and list fields are contract-guaranteed: a missing, null or malformed
  /// value is rejected with [FormatException] so a malformed 200 can never
  /// render as fabricated zero stats or empty lists. Legitimate `0` counts
  /// and `[]` lists stay valid; the optional CAD revenue stays null when the
  /// server omits it so the UI renders an honest '—', never an invented
  /// currency or amount.
  static BusinessOverviewData parseBusinessOverview(Map<String, dynamic> body) {
    int countOf(String field) {
      final value = body[field];
      if (value is! num || !value.isFinite || value < 0 || value % 1 != 0) {
        throw FormatException('overview: missing or malformed $field');
      }
      return value.toInt();
    }

    List<Map<String, dynamic>> listOf(String field) {
      final value = body[field];
      if (value is! List<dynamic>) {
        throw FormatException('overview: missing or malformed $field');
      }
      for (final entry in value) {
        if (entry is! Map<String, dynamic>) {
          throw FormatException('overview: malformed entry in $field');
        }
      }
      return value.cast<Map<String, dynamic>>().toList();
    }

    final revenue = body['revenueThisMonth'];
    return BusinessOverviewData(
      activeOrders: countOf('activeOrders'),
      pendingQuotes: countOf('pendingQuotes'),
      todayAppointments: countOf('todayAppointments'),
      // The server sends dollars.
      revenueThisMonthMinor: revenue is num ? (revenue * 100).round() : null,
      upcomingAppointments: listOf('upcomingAppointments'),
      recentOrders: listOf('recentOrders'),
      staff: listOf('staff'),
    );
  }
}

class ApiException implements Exception {
  final int statusCode;
  final String message;

  /// The whole answer, for example `errors` per field or a saved `order`.
  final Map<String, dynamic> body;

  ApiException({
    required this.statusCode,
    required this.message,
    this.body = const <String, dynamic>{},
  });

  @override
  String toString() => 'ApiException($statusCode): $message';
}

class CustomerDashboardData {
  final Map<String, dynamic> stats;
  final List<Map<String, dynamic>> activeItems;

  const CustomerDashboardData({required this.stats, required this.activeItems});
}

/// Parsed GET /workspaces/:id/dashboard/overview payload.
///
/// Only server-provided values are kept. [revenueThisMonthMinor] is CAD minor
/// units (the server explicitly filters revenue to CAD); it is null when the
/// server omits it so the UI never renders an invented currency or amount.
class BusinessOverviewData {
  final int activeOrders;
  final int pendingQuotes;
  final int todayAppointments;
  final int? revenueThisMonthMinor;
  final List<Map<String, dynamic>> upcomingAppointments;
  final List<Map<String, dynamic>> recentOrders;
  final List<Map<String, dynamic>> staff;

  const BusinessOverviewData({
    required this.activeOrders,
    required this.pendingQuotes,
    required this.todayAppointments,
    required this.revenueThisMonthMinor,
    required this.upcomingAppointments,
    required this.recentOrders,
    required this.staff,
  });
}
