import 'shop.dart';

abstract class ShopRepository {
  Future<Bootstrap> bootstrap();

  Future<void> unlock(String password);

  bool get hasSession;

  void clearSession();
}
