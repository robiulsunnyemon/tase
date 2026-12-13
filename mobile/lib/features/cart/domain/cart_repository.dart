import 'cart.dart';

abstract class CartRepository {
  Future<Cart> create(String merchandiseId);

  Future<Cart> addLine(String cartId, String merchandiseId);
}
