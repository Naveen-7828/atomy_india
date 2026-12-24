import 'package:flutter_test/flutter_test.dart';
import 'package:atomy_distributor_flutter/main.dart';

void main() {
  testWidgets('App builds without crashing', (WidgetTester tester) async {
    await tester.pumpWidget(const AtomyDistributorApp());
    expect(find.byType(AtomyDistributorApp), findsOneWidget);
  });
}
