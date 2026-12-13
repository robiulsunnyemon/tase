import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:url_launcher/url_launcher.dart';

import 'api.dart';
import 'models.dart';

void main() {
  runApp(const TaseApp());
}

class TaseApp extends StatelessWidget {
  const TaseApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Tase',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF111111)),
        scaffoldBackgroundColor: const Color(0xFFF6F6F4),
        useMaterial3: true,
      ),
      home: const StorePage(),
    );
  }
}

class StorePage extends StatefulWidget {
  const StorePage({super.key, this.api});

  final TaseApi? api;

  @override
  State<StorePage> createState() => _StorePageState();
}

class _StorePageState extends State<StorePage> {
  late final TaseApi _api;

  @override
  void initState() {
    super.initState();
    _api = widget.api ?? TaseApi();
    _load();
  }

  @override
  void dispose() {
    _passwordController.dispose();
    super.dispose();
  }
  Bootstrap? _shop;
  List<Product> _products = [];
  Cart? _cart;
  bool _loading = true;
  bool _unlocked = false;
  bool _checkingPassword = false;
  final TextEditingController _passwordController = TextEditingController();
  String? _passwordError;
  String? _error;
  int _tab = 0;
  bool _dark = false;

  bool get _shopReady {
    final shop = _shop;
    if (_loading || shop == null || _error != null) return false;
    if (!shop.configured || shop.isFrozen) return false;
    if (shop.passwordRequired && !_unlocked) return false;
    return true;
  }

  Future<void> _load() async {
    if (!_loading || _error != null) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    try {
      final shop = await _api.bootstrap();
      List<Product> products = [];
      var unlocked = !shop.passwordRequired;
      if (!shop.isFrozen && shop.configured && shop.passwordRequired && _api.unlockToken != null) {
        try {
          products = await _api.products();
          unlocked = true;
        } on TaseException catch (error) {
          if (!error.password) rethrow;
          _api.unlockToken = null;
          unlocked = false;
        }
      } else if (!shop.isFrozen && shop.configured && !shop.passwordRequired) {
        products = await _api.products();
      }
      if (!mounted) return;
      setState(() {
        _shop = shop;
        _products = products;
        _unlocked = unlocked;
        _loading = false;
      });
    } on TaseException catch (error) {
      if (!mounted) return;
      setState(() {
        _error = error.message;
        _loading = false;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not reach the Tase server. $error';
        _loading = false;
      });
    }
  }

  Future<void> _submitPassword() async {
    setState(() {
      _checkingPassword = true;
      _passwordError = null;
    });
    try {
      await _api.unlock(_passwordController.text);
      if (!mounted) return;
      setState(() {
        _unlocked = true;
        _checkingPassword = false;
      });
      await _load();
    } on TaseException catch (error) {
      if (!mounted) return;
      setState(() {
        _passwordError = error.message;
        _checkingPassword = false;
      });
    }
  }

  Future<void> _add(Product product) async {
    final variant = product.firstAvailable;
    if (variant == null) return;
    try {
      final cart = _cart == null
          ? await _api.createCart(variant.id)
          : await _api.addLine(_cart!.id, variant.id);
      if (!mounted) return;
      setState(() => _cart = cart);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('${product.title} added to cart')),
      );
    } on TaseException catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(error.message)),
      );
    }
  }

  Future<void> _checkout() async {
    final url = _cart?.checkoutUrl;
    if (url == null || url.isEmpty) return;
    final uri = Uri.parse(url);
    final opened = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (!opened && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Could not open checkout.')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final color = _colorFrom(_shop?.primaryColor ?? '#111111');
    final name = _shop?.name ?? 'Tase';
    final textTheme = _textTheme(_shop?.font ?? 'Inter');
    final onBrand = _onBrand(color);
    final titles = ['Home', 'Cart', 'Order', 'Settings'];
    return Theme(
      data: Theme.of(context).copyWith(
        colorScheme: ColorScheme.fromSeed(
          seedColor: color,
          brightness: _dark ? Brightness.dark : Brightness.light,
        ),
        scaffoldBackgroundColor: _dark ? const Color(0xFF121212) : const Color(0xFFF6F6F4),
        textTheme: textTheme,
        appBarTheme: AppBarTheme(
          backgroundColor: color,
          foregroundColor: onBrand,
          titleTextStyle: textTheme.titleLarge?.copyWith(color: onBrand, fontWeight: FontWeight.w700),
        ),
      ),
      child: Scaffold(
        appBar: AppBar(title: Text(_shopReady && _tab != 0 ? titles[_tab] : name)),
        body: _shopReady ? _tabBody() : _gate(),
        bottomNavigationBar: _shopReady
            ? NavigationBar(
                selectedIndex: _tab,
                onDestinationSelected: (index) => setState(() => _tab = index),
                destinations: [
                  const NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home), label: 'Home'),
                  NavigationDestination(
                    icon: Badge(
                      isLabelVisible: (_cart?.totalQuantity ?? 0) > 0,
                      label: Text('${_cart?.totalQuantity ?? 0}'),
                      child: const Icon(Icons.shopping_bag_outlined),
                    ),
                    selectedIcon: const Icon(Icons.shopping_bag),
                    label: 'Cart',
                  ),
                  const NavigationDestination(icon: Icon(Icons.receipt_long_outlined), selectedIcon: Icon(Icons.receipt_long), label: 'Order'),
                  const NavigationDestination(icon: Icon(Icons.settings_outlined), selectedIcon: Icon(Icons.settings), label: 'Settings'),
                ],
              )
            : null,
      ),
    );
  }

  Widget _tabBody() {
    switch (_tab) {
      case 1:
        return _cartView();
      case 2:
        return const _Message(
          title: 'No orders in the app',
          body: 'Checkout opens on Shopify. The shop keeps the order there.',
        );
      case 3:
        return _settings();
      default:
        return _home();
    }
  }

  Widget _cartView() {
    final cart = _cart;
    if (cart == null || cart.lines.isEmpty) {
      return const _Message(
        title: 'Your cart is empty',
        body: 'Add a product from Home, then come back here to check out.',
      );
    }
    return CartPage(cart: cart, onCheckout: _checkout);
  }

  Widget _settings() {
    final shopName = _shop?.name ?? 'This shop';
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
          onTap: () {
            final uri = shopDomain.isEmpty
                ? Uri.parse('$apiBase/privacy')
                : Uri.parse('$apiBase/privacy').replace(queryParameters: {'shop': shopDomain});
            launchUrl(uri, mode: LaunchMode.externalApplication);
          },
        ),
        SwitchListTile(
          secondary: const Icon(Icons.dark_mode_outlined),
          title: const Text('Dark theme'),
          subtitle: const Text('Switch the app between light and dark.'),
          value: _dark,
          onChanged: (value) => setState(() => _dark = value),
        ),
      ],
    );
  }

  Widget _gate() {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_shop != null && !_shop!.configured) {
      return const _Message(
        title: 'Shop is not connected',
        body: 'Add the Shopify domain and Headless token in server/.env, then restart the server.',
      );
    }
    if (_shop?.isFrozen == true) {
      return const _Message(
        title: 'This shop is paused',
        body: 'Products and checkout are turned off until the shop is active again.',
      );
    }
    if (_shop?.passwordRequired == true && !_unlocked) {
      if (_shop?.passwordSet != true) {
        return const _Message(
          title: 'This shop is locked',
          body: 'Open Tase in the Shopify admin. The shop password appears on the Access page.',
        );
      }
      return _PasswordGate(
        controller: _passwordController,
        error: _passwordError,
        busy: _checkingPassword,
        onSubmit: _submitPassword,
      );
    }
    if (_error != null) {
      return _Message(
        title: 'Something went wrong',
        body: _error!,
        action: TextButton(onPressed: _load, child: const Text('Try again')),
      );
    }
    return _home();
  }

  Widget _home() {
    if (_products.isEmpty) {
      return const _Message(
        title: 'No products yet',
        body: 'Add a product in the Shopify admin, then open this app again.',
      );
    }
    return RefreshIndicator(
      onRefresh: _load,
      child: GridView.builder(
        padding: const EdgeInsets.all(16),
        gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
          crossAxisCount: 2,
          mainAxisSpacing: 12,
          crossAxisSpacing: 12,
          childAspectRatio: 0.66,
        ),
        itemCount: _products.length,
        itemBuilder: (context, index) {
          final product = _products[index];
          return _ProductCard(
            product: product,
            onOpen: () {
              Navigator.of(context).push(
                MaterialPageRoute(
                  builder: (_) => ProductPage(product: product, onAdd: () => _add(product)),
                ),
              );
            },
          );
        },
      ),
    );
  }
}

class ProductPage extends StatelessWidget {
  const ProductPage({super.key, required this.product, required this.onAdd});

  final Product product;
  final VoidCallback onAdd;

  @override
  Widget build(BuildContext context) {
    final variant = product.firstAvailable;
    return Scaffold(
      appBar: AppBar(title: Text(product.title)),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          AspectRatio(
            aspectRatio: 1,
            child: _Photo(url: product.image.url, alt: product.title),
          ),
          const SizedBox(height: 16),
          Text(product.title, style: Theme.of(context).textTheme.headlineSmall),
          const SizedBox(height: 8),
          Text(product.price.label, style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 16),
          Text(product.description),
          const SizedBox(height: 24),
          FilledButton(
            onPressed: variant == null || !variant.available ? null : onAdd,
            child: Text(variant != null && variant.available ? 'Add to cart' : 'Sold out'),
          ),
        ],
      ),
    );
  }
}

class CartPage extends StatelessWidget {
  const CartPage({super.key, required this.cart, required this.onCheckout});

  final Cart cart;
  final Future<void> Function() onCheckout;

  @override
  Widget build(BuildContext context) {
    return Column(
        children: [
          Expanded(
            child: ListView(
              children: cart.lines
                  .map(
                    (line) => ListTile(
                      leading: SizedBox(
                        width: 56,
                        height: 56,
                        child: _Photo(url: line.image.url, alt: line.title),
                      ),
                      title: Text(line.title),
                      subtitle: Text('${line.variantTitle} · Qty ${line.quantity}'),
                      trailing: Text(line.price.label),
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
                Text('Total ${cart.total.label}', style: Theme.of(context).textTheme.titleMedium),
                const SizedBox(height: 12),
                FilledButton(
                  onPressed: cart.checkoutUrl.isEmpty ? null : onCheckout,
                  child: const Text('Checkout'),
                ),
              ],
            ),
          ),
        ],
    );
  }
}

class _ProductCard extends StatelessWidget {
  const _ProductCard({required this.product, required this.onOpen});

  final Product product;
  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Theme.of(context).colorScheme.surface,
      borderRadius: BorderRadius.circular(12),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onOpen,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(child: _Photo(url: product.image.url, alt: product.title)),
            Padding(
              padding: const EdgeInsets.all(10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(product.title, maxLines: 2, overflow: TextOverflow.ellipsis),
                  const SizedBox(height: 4),
                  Text(product.price.label),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Photo extends StatelessWidget {
  const _Photo({required this.url, required this.alt});

  final String url;
  final String alt;

  @override
  Widget build(BuildContext context) {
    if (url.isEmpty) {
      return const ColoredBox(
        color: Color(0xFFE7E7E2),
        child: Center(child: Icon(Icons.image_outlined)),
      );
    }
    return Image.network(
      url,
      fit: BoxFit.cover,
      width: double.infinity,
      errorBuilder: (_, _, _) => const ColoredBox(
        color: Color(0xFFE7E7E2),
        child: Center(child: Icon(Icons.broken_image_outlined)),
      ),
      semanticLabel: alt,
    );
  }
}

class _PasswordGate extends StatelessWidget {
  const _PasswordGate({
    required this.controller,
    required this.error,
    required this.busy,
    required this.onSubmit,
  });

  final TextEditingController controller;
  final String? error;
  final bool busy;
  final VoidCallback onSubmit;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 360),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text('Enter the shop password', style: Theme.of(context).textTheme.titleLarge, textAlign: TextAlign.center),
              const SizedBox(height: 8),
              const Text('Ask the shop for the password, then type it here.', textAlign: TextAlign.center),
              const SizedBox(height: 16),
              TextField(
                controller: controller,
                obscureText: true,
                decoration: InputDecoration(
                  labelText: 'Password',
                  errorText: error,
                  filled: true,
                  fillColor: Colors.white,
                ),
                onSubmitted: (_) => onSubmit(),
              ),
              const SizedBox(height: 12),
              FilledButton(
                onPressed: busy ? null : onSubmit,
                child: Text(busy ? 'Checking' : 'Enter'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Message extends StatelessWidget {
  const _Message({required this.title, required this.body, this.action});

  final String title;
  final String body;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(title, style: Theme.of(context).textTheme.titleLarge, textAlign: TextAlign.center),
            const SizedBox(height: 8),
            Text(body, textAlign: TextAlign.center),
            if (action != null) ...[const SizedBox(height: 12), action!],
          ],
        ),
      ),
    );
  }
}

Color _colorFrom(String hex) {
  final cleaned = hex.replaceFirst('#', '');
  if (cleaned.length != 6) return const Color(0xFF111111);
  final value = int.tryParse(cleaned, radix: 16);
  if (value == null) return const Color(0xFF111111);
  return Color(0xFF000000 | value);
}

Color _onBrand(Color color) {
  return ThemeData.estimateBrightnessForColor(color) == Brightness.dark
      ? const Color(0xFFFFFFFF)
      : const Color(0xFF1A1A1A);
}

TextTheme _textTheme(String font) {
  switch (font) {
    case 'Manrope':
      return GoogleFonts.manropeTextTheme();
    case 'Outfit':
      return GoogleFonts.outfitTextTheme();
    case 'Poppins':
      return GoogleFonts.poppinsTextTheme();
    case 'Nunito':
      return GoogleFonts.nunitoTextTheme();
    case 'Playfair Display':
      return GoogleFonts.playfairDisplayTextTheme();
    default:
      return GoogleFonts.interTextTheme();
  }
}
