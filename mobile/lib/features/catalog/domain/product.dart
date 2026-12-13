import '../../../core/domain/money.dart';
import '../../../core/domain/product_image.dart';

class Variant {
  const Variant({
    required this.id,
    required this.title,
    required this.available,
    required this.price,
    required this.image,
  });

  final String id;
  final String title;
  final bool available;
  final Money price;
  final ProductImage image;

  factory Variant.fromJson(Map<String, dynamic> json) {
    return Variant(
      id: json['id'] as String,
      title: json['title'] as String? ?? '',
      available: json['available'] as bool? ?? false,
      price: Money.fromJson(json['price'] as Map<String, dynamic>?),
      image: ProductImage.fromJson(json['image'] as Map<String, dynamic>?),
    );
  }
}

class Product {
  const Product({
    required this.id,
    required this.title,
    required this.description,
    required this.image,
    required this.price,
    required this.variants,
  });

  final String id;
  final String title;
  final String description;
  final ProductImage image;
  final Money price;
  final List<Variant> variants;

  Variant? get firstAvailable {
    for (final variant in variants) {
      if (variant.available) return variant;
    }
    return variants.isEmpty ? null : variants.first;
  }

  factory Product.fromJson(Map<String, dynamic> json) {
    final variants = (json['variants'] as List<dynamic>? ?? [])
        .map((item) => Variant.fromJson(item as Map<String, dynamic>))
        .toList();
    return Product(
      id: json['id'] as String,
      title: json['title'] as String? ?? '',
      description: json['description'] as String? ?? '',
      image: ProductImage.fromJson(json['image'] as Map<String, dynamic>?),
      price: Money.fromJson(json['price'] as Map<String, dynamic>?),
      variants: variants,
    );
  }
}
