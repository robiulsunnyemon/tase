import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/widgets/price_text.dart';
import '../../../core/widgets/shop_message.dart';
import '../../../core/widgets/shop_photo.dart';
import 'cart_controller.dart';

class CartPage extends ConsumerWidget {
  const CartPage({super.key});

  Future<void> _checkout(BuildContext context, String url) async {
    if (url.isEmpty) return;
    final opened = await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
    if (!opened && context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Could not open checkout.')),
      );
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final cart = ref.watch(cartProvider);
    if (cart == null || cart.lines.isEmpty) {
      return const ShopMessage(
        title: 'Your cart is empty',
        body: 'Add a product from Home, then come back here to check out.',
      );
    }
    return Column(
      children: [
        Expanded(
          child: ListView(
            padding: const EdgeInsets.symmetric(vertical: 8),
            children: cart.lines
                .map(
                  (line) => ListTile(
                    leading: ClipRRect(
                      borderRadius: BorderRadius.circular(8),
                      child: SizedBox(
                        width: 56,
                        height: 56,
                        child: ShopPhoto(url: line.image.url, alt: line.title),
                      ),
                    ),
                    title: Text(line.title),
                    subtitle: Text('${line.variantTitle} · Qty ${line.quantity}'),
                    trailing: PriceText(line.price.label, style: Theme.of(context).textTheme.bodyMedium),
                  ),
                )
                .toList(),
          ),
        ),
        Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              PriceText('Total ${cart.total.label}'),
              const SizedBox(height: 16),
              FilledButton(
                onPressed: cart.checkoutUrl.isEmpty ? null : () => _checkout(context, cart.checkoutUrl),
                child: const Text('Checkout'),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
