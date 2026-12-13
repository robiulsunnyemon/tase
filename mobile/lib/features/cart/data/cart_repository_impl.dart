import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/tase_client.dart';
import '../domain/cart.dart';
import '../domain/cart_repository.dart';

final cartRepositoryProvider = Provider<CartRepository>(
  (ref) => CartRepositoryImpl(ref.watch(taseClientProvider)),
);

class CartRepositoryImpl implements CartRepository {
  CartRepositoryImpl(this._client);

  final TaseClient _client;

  @override
  Future<Cart> create(String merchandiseId) async {
    final json = await _client.post('/api/mobile/v1/cart', {
      'lines': [
        {'merchandiseId': merchandiseId, 'quantity': 1},
      ],
    });
    return Cart.fromJson(json['cart'] as Map<String, dynamic>);
  }

  @override
  Future<Cart> addLine(String cartId, String merchandiseId) async {
    final json = await _client.post('/api/mobile/v1/cart/lines', {
      'cartId': cartId,
      'merchandiseId': merchandiseId,
      'quantity': 1,
    });
    return Cart.fromJson(json['cart'] as Map<String, dynamic>);
  }
}
