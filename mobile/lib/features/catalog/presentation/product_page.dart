import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/tase_exception.dart';
import '../../../core/widgets/price_text.dart';
import '../../../core/widgets/shop_photo.dart';
import '../../cart/presentation/cart_controller.dart';
import '../domain/product.dart';

class ProductPage extends ConsumerWidget {
  const ProductPage({super.key, required this.product});

  final Product product;

  Future<void> _add(BuildContext context, WidgetRef ref) async {
    try {
      await ref.read(cartProvider.notifier).add(product);
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('${product.title} added to cart')),
      );
    } on TaseException catch (error) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error.message)));
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final variant = product.firstAvailable;
    final available = variant != null && variant.available;
    return Scaffold(
      appBar: AppBar(title: Text(product.title)),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          AspectRatio(
            aspectRatio: 1,
            child: ClipRRect(
              borderRadius: BorderRadius.circular(8),
              child: ShopPhoto(url: product.image.url, alt: product.title),
            ),
          ),
          const SizedBox(height: 16),
          Text(product.title, style: Theme.of(context).textTheme.headlineSmall),
          const SizedBox(height: 8),
          PriceText(product.price.label),
          const SizedBox(height: 16),
          Text(product.description),
          const SizedBox(height: 24),
          FilledButton(
            onPressed: available ? () => _add(context, ref) : null,
            child: Text(available ? 'Add to cart' : 'Sold out'),
          ),
        ],
      ),
    );
  }
}
