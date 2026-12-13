import 'dart:convert';

import 'package:http/http.dart' as http;

import 'models.dart';

/// Android emulator reaches the computer through 10.0.2.2.
/// A real phone needs the computer's LAN address:
/// flutter run --dart-define=API_BASE=http://192.168.0.10:8787
const apiBase = String.fromEnvironment(
  'API_BASE',
  defaultValue: 'http://10.0.2.2:8787',
);

/// Set when an app file is built for one shop.
/// An empty value keeps the original single-shop app working.
const shopDomain = String.fromEnvironment('SHOP_DOMAIN');

class TaseApi {
  TaseApi({http.Client? client}) : _client = client ?? http.Client();

  final http.Client _client;
  String? unlockToken;

  Future<void> unlock(String password) async {
    final json = await _post('/api/mobile/v1/unlock', {'password': password});
    final token = json['token'] as String? ?? '';
    unlockToken = token.isEmpty ? null : token;
  }

  Future<Bootstrap> bootstrap() async {
    final json = await _get('/api/mobile/v1/bootstrap');
    return Bootstrap.fromJson(json);
  }

  Future<List<Product>> products() async {
    final json = await _get('/api/mobile/v1/products');
    final items = json['products'] as List<dynamic>? ?? [];
    return items.map((item) => Product.fromJson(item as Map<String, dynamic>)).toList();
  }

  Future<Cart> createCart(String merchandiseId) async {
    final json = await _post('/api/mobile/v1/cart', {
      'lines': [
        {'merchandiseId': merchandiseId, 'quantity': 1},
      ],
    });
    return Cart.fromJson(json['cart'] as Map<String, dynamic>);
  }

  Future<Cart> addLine(String cartId, String merchandiseId) async {
    final json = await _post('/api/mobile/v1/cart/lines', {
      'cartId': cartId,
      'merchandiseId': merchandiseId,
      'quantity': 1,
    });
    return Cart.fromJson(json['cart'] as Map<String, dynamic>);
  }

  Uri _uri(String path) {
    final uri = Uri.parse('$apiBase$path');
    if (shopDomain.isEmpty) return uri;
    return uri.replace(queryParameters: {...uri.queryParameters, 'shop': shopDomain});
  }

  Map<String, String> get _headers {
    final headers = <String, String>{'Content-Type': 'application/json'};
    final token = unlockToken;
    if (token != null && token.isNotEmpty) headers['x-tase-unlock'] = token;
    return headers;
  }

  Future<Map<String, dynamic>> _get(String path) async {
    final response = await _client.get(_uri(path), headers: _headers);
    return _decode(response);
  }

  Future<Map<String, dynamic>> _post(String path, Map<String, dynamic> body) async {
    final response = await _client.post(
      _uri(path),
      headers: _headers,
      body: jsonEncode(body),
    );
    return _decode(response);
  }

  Map<String, dynamic> _decode(http.Response response) {
    final json = response.body.isEmpty
        ? <String, dynamic>{}
        : jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode >= 400) {
      throw TaseException(
        json['error'] as String? ?? 'Request failed (${response.statusCode})',
        frozen: json['access'] == 'frozen' || response.statusCode == 403,
        password: json['password'] == true,
      );
    }
    return json;
  }
}

class TaseException implements Exception {
  TaseException(this.message, {this.frozen = false, this.password = false});

  final String message;
  final bool frozen;
  final bool password;

  @override
  String toString() => message;
}
