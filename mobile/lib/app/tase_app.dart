import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../features/settings/presentation/theme_controller.dart';
import '../features/shop/presentation/shop_controller.dart';
import '../features/shop/presentation/shop_shell.dart';
import 'theme.dart';

class TaseApp extends ConsumerWidget {
  const TaseApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final shop = ref.watch(shopControllerProvider).shop;
    final dark = ref.watch(darkThemeProvider);
    final brand = colorFromHex(shop?.primaryColor ?? '#111111');
    return MaterialApp(
      title: 'Tase',
      debugShowCheckedModeBanner: false,
      theme: shopTheme(brand: brand, font: shop?.font ?? 'Inter', dark: dark),
      home: const ShopShell(),
    );
  }
}
