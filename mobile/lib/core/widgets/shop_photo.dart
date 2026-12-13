import 'package:flutter/material.dart';

class ShopPhoto extends StatelessWidget {
  const ShopPhoto({super.key, required this.url, required this.alt});

  final String url;
  final String alt;

  @override
  Widget build(BuildContext context) {
    if (url.isEmpty) {
      return const ColoredBox(
        color: Color(0xFFE7E7E2),
        child: Center(child: Icon(Icons.image_outlined)),
      );
    }
    return Image.network(
      url,
      fit: BoxFit.cover,
      width: double.infinity,
      height: double.infinity,
      errorBuilder: (_, _, _) => const ColoredBox(
        color: Color(0xFFE7E7E2),
        child: Center(child: Icon(Icons.broken_image_outlined)),
      ),
      semanticLabel: alt,
    );
  }
}
