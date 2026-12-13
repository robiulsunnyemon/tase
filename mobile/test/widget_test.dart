import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tase/api.dart';
import 'package:tase/main.dart';
import 'package:tase/models.dart';

void main() {
  testWidgets('shows a message when the shop is not connected', (WidgetTester tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: StorePage(api: _DisconnectedApi()),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Shop is not connected'), findsOneWidget);
    expect(find.text('Tase'), findsOneWidget);
  });

  testWidgets('asks for the shop password before showing products', (WidgetTester tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: StorePage(api: _LockedApi()),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Enter the shop password'), findsOneWidget);
    expect(find.text('Lamp'), findsNothing);
  });
}

class _LockedApi extends TaseApi {
  @override
  Future<Bootstrap> bootstrap() async {
    return Bootstrap(
      name: 'Dhaka Shop',
      primaryColor: '#111111',
      logoUrl: '',
      access: 'active',
      configured: true,
      passwordRequired: true,
      passwordSet: true,
    );
  }
}

class _DisconnectedApi extends TaseApi {
  @override
  Future<Bootstrap> bootstrap() async {
    return Bootstrap(
      name: 'Tase',
      primaryColor: '#111111',
      logoUrl: '',
      access: 'active',
      configured: false,
    );
  }
}
