@TestOn('browser')
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:neighborly_app/services/api_service.dart';

const _enabled = String.fromEnvironment('RUN_LIVE_ORDER_API') == '1';
const _orderId = String.fromEnvironment('LIVE_ORDER_ID');
const _ownerLogin = String.fromEnvironment('LIVE_OWNER_LOGIN');
const _otherLogin = String.fromEnvironment('LIVE_OTHER_LOGIN');
const _password = String.fromEnvironment('LIVE_ORDER_PASSWORD');

bool get _isolatedLoopbackTarget {
  final target = Uri.tryParse(ApiService.baseUrl);
  return target != null &&
      target.scheme == 'http' &&
      target.host == '127.0.0.1' &&
      target.port != 80;
}

Future<String> _login(ApiService api, String login) async {
  final response = await api.post(
    '/auth/login',
    body: <String, dynamic>{'login': login, 'password': _password},
  );
  final token = response['accessToken'];
  if (token is! String || token.isEmpty) {
    throw StateError('Synthetic login did not return an access token');
  }
  return token;
}

void main() {
  final shouldRun =
      _enabled &&
      _isolatedLoopbackTarget &&
      _orderId.isNotEmpty &&
      _ownerLogin.isNotEmpty &&
      _otherLogin.isNotEmpty &&
      _password.isNotEmpty;

  test(
    'Flutter web client preserves owner selection and non-owner denial against a disposable API',
    () async {
      final api = ApiService();
      final ownerToken = await _login(api, _ownerLogin);
      api.setToken(ownerToken);
      final before = await api.getOrderDetail(_orderId);
      expect(before['status'], 'matching');
      final candidates = await api.getOrderCandidates(_orderId);
      expect(candidates, isNotEmpty);
      final attemptId = candidates.single['attemptId'];
      expect(attemptId, isA<String>());

      api.setToken(await _login(api, _otherLogin));
      await expectLater(
        api.selectOrderProvider(_orderId, attemptId as String),
        throwsA(isA<ApiException>().having((error) => error.statusCode, 'statusCode', 403)),
      );
      api.setToken(ownerToken);
      expect((await api.getOrderDetail(_orderId))['status'], 'matching');

      await api.selectOrderProvider(_orderId, attemptId);
      expect((await api.getOrderDetail(_orderId))['status'], 'contracted');
    },
    skip: shouldRun
        ? false
        : 'Requires explicit disposable loopback API target and synthetic fixture defines.',
  );
}
