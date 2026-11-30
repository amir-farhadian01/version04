import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:neighborly_app/screens/onboarding/location_screen.dart';

void main() {
  testWidgets('manual location never invents coordinates and clearing invalidates it', (tester) async {
    await tester.binding.setSurfaceSize(const Size(430, 1000));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final changes = <List<Object?>>[];
    await tester.pumpWidget(MaterialApp(home: Scaffold(body: LocationScreen(
      onLocationSet: (lat, lng, address) => changes.add([lat, lng, address]),
    ))));
    await tester.enterText(find.byType(TextField), 'Synthetic test address');
    await tester.pump();
    expect(changes.last, [null, null, 'Synthetic test address']);
    expect(find.text('Location set'), findsOneWidget);
    await tester.enterText(find.byType(TextField), '');
    await tester.pump();
    expect(changes.last, [null, null, '']);
    expect(find.text('Location set'), findsNothing);
  });
}
