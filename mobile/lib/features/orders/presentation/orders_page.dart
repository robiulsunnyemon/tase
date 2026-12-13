import 'package:flutter/material.dart';

import '../../../core/widgets/shop_message.dart';

class OrdersPage extends StatelessWidget {
  const OrdersPage({super.key});

  @override
  Widget build(BuildContext context) {
    return const ShopMessage(
      title: 'No orders in the app',
      body: 'Checkout opens on Shopify. The shop keeps the order there.',
    );
  }
}
