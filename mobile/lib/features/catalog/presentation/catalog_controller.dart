import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../domain/product.dart';

final catalogProvider = NotifierProvider<CatalogController, List<Product>>(CatalogController.new);

class CatalogController extends Notifier<List<Product>> {
  @override
  List<Product> build() => const [];

  void replace(List<Product> products) => state = products;
}
