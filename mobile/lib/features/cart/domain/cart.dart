import '../../../core/domain/money.dart';
import '../../../core/domain/product_image.dart';

class CartLine {
  const CartLine({
    required this.id,
    required this.quantity,
    required this.title,
    required this.variantTitle,
    required this.price,
    required this.image,
  });

  final String id;
  final int quantity;
  final String title;
  final String variantTitle;
  final Money price;
  final ProductImage image;

  factory CartLine.fromJson(Map<String, dynamic> json) {
    return CartLine(
      id: json['id'] as String,
      quantity: json['quantity'] as int? ?? 0,
      title: json['title'] as String? ?? '',
      variantTitle: json['variantTitle'] as String? ?? '',
      price: Money.fromJson(json['price'] as Map<String, dynamic>?),
      image: ProductImage.fromJson(json['image'] as Map<String, dynamic>?),
    );
  }
}

class Cart {
  const Cart({
    required this.id,
    required this.checkoutUrl,
    required this.totalQuantity,
    required this.total,
    required this.lines,
  });

  final String id;
  final String checkoutUrl;
  final int totalQuantity;
  final Money total;
  final List<CartLine> lines;

  factory Cart.fromJson(Map<String, dynamic> json) {
    return Cart(
      id: json['id'] as String,
      checkoutUrl: json['checkoutUrl'] as String? ?? '',
      totalQuantity: json['totalQuantity'] as int? ?? 0,
      total: Money.fromJson(json['total'] as Map<String, dynamic>?),
      lines: (json['lines'] as List<dynamic>? ?? [])
          .map((item) => CartLine.fromJson(item as Map<String, dynamic>))
          .toList(),
    );
  }
}
