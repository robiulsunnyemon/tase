/// Baked into each Android build. The emulator default reaches a computer.
/// A hosted build passes the public API address with --dart-define=API_BASE.
const apiBase = String.fromEnvironment(
  'API_BASE',
  defaultValue: 'http://10.0.2.2:8787',
);

/// Set when an app file is built for one shop.
const shopDomain = String.fromEnvironment('SHOP_DOMAIN');
