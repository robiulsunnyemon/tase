class ProductImage {
  const ProductImage({required this.url, required this.altText});

  final String url;
  final String altText;

  factory ProductImage.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const ProductImage(url: '', altText: '');
    return ProductImage(
      url: json['url'] as String? ?? '',
      altText: json['altText'] as String? ?? '',
    );
  }
}
