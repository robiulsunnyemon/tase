class Bootstrap {
  Bootstrap({
    required this.name,
    required this.primaryColor,
    required this.logoUrl,
    required this.access,
    required this.configured,
    this.passwordRequired = false,
    this.passwordSet = false,
    this.font = 'Inter',
  });

  final String name;
  final String primaryColor;
  final String logoUrl;
  final String font;
  final String access;
  final bool configured;
  final bool passwordRequired;
  final bool passwordSet;

  bool get isFrozen => access == 'frozen';

  factory Bootstrap.fromJson(Map<String, dynamic> json) {
    return Bootstrap(
      name: json['name'] as String? ?? 'Tase',
      primaryColor: json['primaryColor'] as String? ?? '#111111',
      logoUrl: json['logoUrl'] as String? ?? '',
      access: json['access'] as String? ?? 'active',
      configured: json['configured'] as bool? ?? false,
      passwordRequired: json['passwordRequired'] as bool? ?? false,
      passwordSet: json['passwordSet'] as bool? ?? false,
      font: json['font'] as String? ?? 'Inter',
    );
  }
}

class Money {
  Money({required this.amount, required this.currencyCode});

  final String amount;
  final String currencyCode;

  String get label {
    final value = double.tryParse(amount);
    if (value == null) return '$amount $currencyCode';
    return '$currencyCode ${value.toStringAsFixed(2)}';
  }

  factory Money.fromJson(Map<String, dynamic>? json) {
    return Money(
      amount: json?['amount'] as String? ?? '0',
      currencyCode: json?['currencyCode'] as String? ?? '',
    );
  }
}

class ProductImage {
  ProductImage({required this.url, required this.altText});

  final String url;
  final String altText;

  factory ProductImage.fromJson(Map<String, dynamic>? json) {
    if (json == null) return ProductImage(url: '', altText: '');
    return ProductImage(
      url: json['url'] as String? ?? '',
      altText: json['altText'] as String? ?? '',
    );
  }
}

class Variant {
  Variant({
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
  Product({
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

class CartLine {
  CartLine({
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
  Cart({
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
