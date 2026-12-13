import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/config.dart';
import '../../shop/presentation/shop_controller.dart';
import 'theme_controller.dart';

class SettingsPage extends ConsumerWidget {
  const SettingsPage({super.key});

  void _openPrivacy() {
    final uri = shopDomain.isEmpty
        ? Uri.parse('$apiBase/privacy')
        : Uri.parse('$apiBase/privacy').replace(queryParameters: {'shop': shopDomain});
    launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final shopName = ref.watch(shopControllerProvider).shop?.name ?? 'This shop';
    final dark = ref.watch(darkThemeProvider);
    return ListView(
      children: [
        ListTile(
          leading: const Icon(Icons.info_outline),
          title: const Text('About'),
          subtitle: Text('$shopName shows its products in this app. Checkout opens on Shopify.'),
        ),
        ListTile(
          leading: const Icon(Icons.privacy_tip_outlined),
          title: const Text('Privacy policy'),
          subtitle: const Text('How this app handles shop data.'),
          onTap: _openPrivacy,
        ),
        SwitchListTile(
          secondary: const Icon(Icons.dark_mode_outlined),
          title: const Text('Dark theme'),
          subtitle: const Text('Switch the app between light and dark.'),
          value: dark,
          onChanged: (value) => ref.read(darkThemeProvider.notifier).setDark(value),
        ),
      ],
    );
  }
}
