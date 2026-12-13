import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

ThemeData shopTheme({required Color brand, required String font, required bool dark}) {
  final brightness = dark ? Brightness.dark : Brightness.light;
  final onBrand = ThemeData.estimateBrightnessForColor(brand) == Brightness.dark
      ? const Color(0xFFFFFFFF)
      : const Color(0xFF1A1A1A);
  final scheme = ColorScheme.fromSeed(seedColor: brand, brightness: brightness).copyWith(
    primary: brand,
    onPrimary: onBrand,
  );
  final text = _textTheme(font, brightness);
  return ThemeData(
    useMaterial3: true,
    brightness: brightness,
    colorScheme: scheme,
    scaffoldBackgroundColor: dark ? const Color(0xFF121212) : const Color(0xFFF6F6F4),
    textTheme: text,
    appBarTheme: AppBarTheme(
      backgroundColor: brand,
      foregroundColor: onBrand,
      elevation: 0,
      titleTextStyle: text.titleLarge?.copyWith(color: onBrand, fontWeight: FontWeight.w700),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: brand,
        foregroundColor: onBrand,
        minimumSize: const Size(64, 48),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
      ),
    ),
  );
}

Color colorFromHex(String hex) {
  final cleaned = hex.replaceFirst('#', '');
  if (cleaned.length != 6) return const Color(0xFF111111);
  final value = int.tryParse(cleaned, radix: 16);
  if (value == null) return const Color(0xFF111111);
  return Color(0xFF000000 | value);
}

TextTheme _textTheme(String font, Brightness brightness) {
  final base = ThemeData(brightness: brightness).textTheme;
  switch (font) {
    case 'Manrope':
      return GoogleFonts.manropeTextTheme(base);
    case 'Outfit':
      return GoogleFonts.outfitTextTheme(base);
    case 'Poppins':
      return GoogleFonts.poppinsTextTheme(base);
    case 'Nunito':
      return GoogleFonts.nunitoTextTheme(base);
    case 'Playfair Display':
      return GoogleFonts.playfairDisplayTextTheme(base);
    default:
      return GoogleFonts.interTextTheme(base);
  }
}
