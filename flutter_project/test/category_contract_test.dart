import 'package:flutter_test/flutter_test.dart';
import 'package:neighborly_app/services/api_service.dart';

void main() {
  test('reads the backend bare category tree without losing children', () {
    final rows = ApiService.parseCategoryRows([
      {
        'id': 'parent',
        'name': 'Home',
        'children': [
          {'id': 'child'},
        ],
      },
    ]);
    expect(rows.single['id'], 'parent');
    expect((rows.single['children'] as List).single['id'], 'child');
  });
  test('preserves an empty list and supported list envelopes', () {
    expect(ApiService.parseCategoryRows([]), isEmpty);
    expect(
      ApiService.parseCategoryRows({
        'data': [
          {'id': 'a'},
        ],
      }).single['id'],
      'a',
    );
    expect(
      ApiService.parseCategoryRows({
        'items': [
          {'id': 'b'},
        ],
      }).single['id'],
      'b',
    );
  });
  test(
    'rejects malformed categories instead of inventing an empty success',
    () {
      expect(
        () => ApiService.parseCategoryRows({'error': 'broken'}),
        throwsFormatException,
      );
      expect(() => ApiService.parseCategoryRows([42]), throwsFormatException);
    },
  );
}
