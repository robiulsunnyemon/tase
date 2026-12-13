import 'product.dart';

abstract class CatalogRepository {
  Future<List<Product>> products();
}
