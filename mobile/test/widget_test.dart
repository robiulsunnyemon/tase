import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tase/app/tase_app.dart';
import 'package:tase/core/domain/money.dart';
import 'package:tase/core/domain/product_image.dart';
import 'package:tase/features/catalog/data/catalog_repository_impl.dart';
import 'package:tase/features/catalog/domain/catalog_repository.dart';
import 'package:tase/features/catalog/domain/product.dart';
import 'package:tase/features/shop/data/shop_repository_impl.dart';
import 'package:tase/features/shop/domain/shop.dart';
import 'package:tase/features/shop/domain/shop_repository.dart';

void main() {
  testWidgets('shows a message when the shop is not connected', (WidgetTester tester) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          shopRepositoryProvider.overrideWithValue(
            _FixedShop(
              const Bootstrap(
                name: 'Tase',
                primaryColor: '#111111',
                logoUrl: '',
                access: 'active',
                configured: false,
              ),
            ),
          ),
        ],
        child: const TaseApp(),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Shop is not connected'), findsOneWidget);
    expect(find.text('Tase'), findsOneWidget);
    expect(find.text('Home'), findsNothing);
  });

  testWidgets('asks for the shop password before showing products', (WidgetTester tester) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          shopRepositoryProvider.overrideWithValue(
            _FixedShop(
              const Bootstrap(
                name: 'Dhaka Shop',
                primaryColor: '#111111',
                logoUrl: '',
                access: 'active',
                configured: true,
                passwordRequired: true,
                passwordSet: true,
              ),
            ),
          ),
        ],
        child: const TaseApp(),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Enter the shop password'), findsOneWidget);
    expect(find.text('Lamp'), findsNothing);
    expect(find.text('Home'), findsNothing);
  });

  testWidgets('shows the shop name, a product banner, and best sellers', (WidgetTester tester) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          shopRepositoryProvider.overrideWithValue(
            _FixedShop(
              const Bootstrap(
                name: 'DHK Shop',
                primaryColor: '#b71540',
                logoUrl: '',
                access: 'active',
                configured: true,
              ),
            ),
          ),
          catalogRepositoryProvider.overrideWithValue(_FixedCatalog([_lamp])),
        ],
        child: const TaseApp(),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('DHK Shop'), findsWidgets);
    expect(find.text('Best sellers'), findsOneWidget);
    expect(find.text('Lamp'), findsNWidgets(2));
    expect(find.text('Home'), findsOneWidget);
  });
}

const _lamp = Product(
  id: '1',
  title: 'Lamp',
  description: 'A lamp',
  image: ProductImage(url: '', altText: 'Lamp'),
  price: Money(amount: '10.00', currencyCode: 'BDT'),
  variants: [
    Variant(
      id: 'v1',
      title: 'Default',
      available: true,
      price: Money(amount: '10.00', currencyCode: 'BDT'),
      image: ProductImage(url: '', altText: 'Lamp'),
    ),
  ],
);

class _FixedCatalog implements CatalogRepository {
  _FixedCatalog(this.items);

  final List<Product> items;

  @override
  Future<List<Product>> products() async => items;
}

class _FixedShop implements ShopRepository {
  _FixedShop(this.shop);

  final Bootstrap shop;

  @override
  Future<Bootstrap> bootstrap() async => shop;

  @override
  Future<void> unlock(String password) async {}

  @override
  bool get hasSession => false;

  @override
  void clearSession() {}
}
