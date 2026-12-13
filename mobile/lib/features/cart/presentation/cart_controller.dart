import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../catalog/domain/product.dart';
import '../data/cart_repository_impl.dart';
import '../domain/cart.dart';

final cartProvider = NotifierProvider<CartController, Cart?>(CartController.new);

class CartController extends Notifier<Cart?> {
  @override
  Cart? build() => null;

  Future<void> add(Product product) async {
    final variant = product.firstAvailable;
    if (variant == null) return;
    final repository = ref.read(cartRepositoryProvider);
    final current = state;
    final cart = current == null
        ? await repository.create(variant.id)
        : await repository.addLine(current.id, variant.id);
    state = cart;
  }
}
