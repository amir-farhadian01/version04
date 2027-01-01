import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:neighborly_app/widgets/load_failed.dart';

void main() {
  testWidgets('a failed load says so and can be tried again', (tester) async {
    var tries = 0;
    await tester.pumpWidget(MaterialApp(home: LoadFailed(onRetry: () => tries++)));
    expect(find.text('This did not load.'), findsOneWidget);
    await tester.tap(find.text('Try again'));
    expect(tries, 1);
  });

  test('a time that the server did not send stays empty', () {
    expect(shortTime(null), '');
    expect(shortTime('2020-03-05T12:00:00'), '3/5');
  });
}
