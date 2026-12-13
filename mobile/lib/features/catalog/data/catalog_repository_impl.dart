import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/tase_client.dart';
import '../domain/catalog_repository.dart';
import '../domain/product.dart';

final catalogRepositoryProvider = Provider<CatalogRepository>(
  (ref) => CatalogRepositoryImpl(ref.watch(taseClientProvider)),
);

class CatalogRepositoryImpl implements CatalogRepository {
  CatalogRepositoryImpl(this._client);

  final TaseClient _client;

  @override
  Future<List<Product>> products() async {
    final json = await _client.get('/api/mobile/v1/products');
    final items = json['products'] as List<dynamic>? ?? [];
    return items.map((item) => Product.fromJson(item as Map<String, dynamic>)).toList();
  }
}
