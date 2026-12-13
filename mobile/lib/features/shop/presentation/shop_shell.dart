import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/widgets/loading_grid.dart';
import '../../../core/widgets/shop_message.dart';
import '../../cart/presentation/cart_controller.dart';
import '../../cart/presentation/cart_page.dart';
import '../../catalog/presentation/home_page.dart';
import '../../orders/presentation/orders_page.dart';
import '../../settings/presentation/settings_page.dart';
import 'password_gate.dart';
import 'shop_controller.dart';

final shellTabProvider = NotifierProvider<ShellTab, int>(ShellTab.new);

class ShellTab extends Notifier<int> {
  @override
  int build() => 0;

  void select(int index) => state = index;
}

class ShopShell extends ConsumerWidget {
  const ShopShell({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final shopState = ref.watch(shopControllerProvider);
    final tab = ref.watch(shellTabProvider);
    final quantity = ref.watch(cartProvider)?.totalQuantity ?? 0;
    final name = shopState.shop?.name ?? 'Tase';
    const titles = ['Home', 'Cart', 'Order', 'Settings'];
    final ready = shopState.isReady;
    return Scaffold(
      appBar: AppBar(title: Text(ready && tab != 0 ? titles[tab] : name)),
      body: ready ? _tab(tab) : _gate(ref, shopState),
      bottomNavigationBar: ready
          ? NavigationBar(
              selectedIndex: tab,
              onDestinationSelected: (index) => ref.read(shellTabProvider.notifier).select(index),
              destinations: [
                const NavigationDestination(
                  icon: Icon(Icons.home_outlined),
                  selectedIcon: Icon(Icons.home),
                  label: 'Home',
                ),
                NavigationDestination(
                  icon: Badge(
                    isLabelVisible: quantity > 0,
                    label: Text('$quantity'),
                    child: const Icon(Icons.shopping_bag_outlined),
                  ),
                  selectedIcon: const Icon(Icons.shopping_bag),
                  label: 'Cart',
                ),
                const NavigationDestination(
                  icon: Icon(Icons.receipt_long_outlined),
                  selectedIcon: Icon(Icons.receipt_long),
                  label: 'Order',
                ),
                const NavigationDestination(
                  icon: Icon(Icons.settings_outlined),
                  selectedIcon: Icon(Icons.settings),
                  label: 'Settings',
                ),
              ],
            )
          : null,
    );
  }

  Widget _tab(int tab) {
    switch (tab) {
      case 1:
        return const CartPage();
      case 2:
        return const OrdersPage();
      case 3:
        return const SettingsPage();
      default:
        return const HomePage();
    }
  }

  Widget _gate(WidgetRef ref, ShopState shopState) {
    if (shopState.loading) return const LoadingGrid();
    final shop = shopState.shop;
    if (shop != null && !shop.configured) {
      return const ShopMessage(
        title: 'Shop is not connected',
        body: 'Connect the shop in the Tase app inside Shopify admin.',
      );
    }
    if (shop?.isFrozen == true) {
      return const ShopMessage(
        title: 'This shop is paused',
        body: 'Products and checkout are turned off until the shop is active again.',
      );
    }
    if (shop?.passwordRequired == true && !shopState.unlocked) {
      if (shop?.passwordSet != true) {
        return const ShopMessage(
          title: 'This shop is locked',
          body: 'Open Tase in the Shopify admin. The shop password appears on the Access page.',
        );
      }
      return PasswordGate(
        error: shopState.passwordError,
        busy: shopState.checkingPassword,
        onSubmit: (password) => ref.read(shopControllerProvider.notifier).submitPassword(password),
      );
    }
    if (shopState.error != null) {
      return ShopMessage(
        title: 'Something went wrong',
        body: shopState.error!,
        action: TextButton(
          onPressed: () => ref.read(shopControllerProvider.notifier).load(),
          child: const Text('Try again'),
        ),
      );
    }
    return const HomePage();
  }
}
