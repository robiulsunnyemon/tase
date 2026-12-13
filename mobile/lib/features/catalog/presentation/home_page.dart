import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/widgets/shop_message.dart';
import '../../../core/widgets/shop_photo.dart';
import '../../shop/domain/shop.dart';
import '../../shop/presentation/shop_controller.dart';
import '../domain/product.dart';
import 'catalog_controller.dart';
import 'home_banner.dart';
import 'product_card.dart';
import 'product_page.dart';

class HomePage extends ConsumerWidget {
  const HomePage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final products = ref.watch(catalogProvider);
    final shop = ref.watch(shopControllerProvider).shop;
    if (products.isEmpty) {
      return const ShopMessage(
        title: 'No products yet',
        body: 'Add a product in the Shopify admin, then open this app again.',
      );
    }
    final featured = products.take(5).toList();
    return RefreshIndicator(
      onRefresh: () => ref.read(shopControllerProvider.notifier).load(),
      child: CustomScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        slivers: [
          SliverToBoxAdapter(child: _ShopMasthead(shop: shop)),
          SliverToBoxAdapter(
            child: HomeBanner(products: featured, onOpen: (product) => _open(context, product)),
          ),
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 24, 16, 8),
              child: Text(
                'Best sellers',
                style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700),
              ),
            ),
          ),
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            sliver: SliverGrid(
              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: 2,
                mainAxisSpacing: 8,
                crossAxisSpacing: 8,
                childAspectRatio: 0.68,
              ),
              delegate: SliverChildBuilderDelegate(
                (context, index) {
                  final product = products[index];
                  return ProductCard(product: product, onOpen: () => _open(context, product));
                },
                childCount: products.length,
              ),
            ),
          ),
        ],
      ),
    );
  }

  void _open(BuildContext context, Product product) {
    Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => ProductPage(product: product)),
    );
  }
}

class _ShopMasthead extends StatelessWidget {
  const _ShopMasthead({required this.shop});

  final Bootstrap? shop;

  @override
  Widget build(BuildContext context) {
    final name = shop?.name ?? 'Tase';
    final logo = shop?.logoUrl ?? '';
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 16),
      child: Row(
        children: [
          ClipOval(
            child: SizedBox(
              width: 48,
              height: 48,
              child: logo.isEmpty
                  ? ColoredBox(
                      color: Theme.of(context).colorScheme.primaryContainer,
                      child: Icon(Icons.storefront, color: Theme.of(context).colorScheme.primary),
                    )
                  : ShopPhoto(url: logo, alt: name),
            ),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Text(
              name,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w700),
            ),
          ),
        ],
      ),
    );
  }
}
