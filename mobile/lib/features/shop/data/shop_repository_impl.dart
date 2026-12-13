import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/tase_client.dart';
import '../domain/shop.dart';
import '../domain/shop_repository.dart';

final shopRepositoryProvider = Provider<ShopRepository>(
  (ref) => ShopRepositoryImpl(ref.watch(taseClientProvider)),
);

class ShopRepositoryImpl implements ShopRepository {
  ShopRepositoryImpl(this._client);

  final TaseClient _client;

  @override
  Future<Bootstrap> bootstrap() async {
    final json = await _client.get('/api/mobile/v1/bootstrap');
    return Bootstrap.fromJson(json);
  }

  @override
  Future<void> unlock(String password) => _client.unlock(password);

  @override
  bool get hasSession => _client.unlockToken != null;

  @override
  void clearSession() => _client.unlockToken = null;
}
