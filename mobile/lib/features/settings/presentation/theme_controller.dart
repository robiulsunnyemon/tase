import 'package:flutter_riverpod/flutter_riverpod.dart';

final darkThemeProvider = NotifierProvider<DarkThemeController, bool>(DarkThemeController.new);

class DarkThemeController extends Notifier<bool> {
  @override
  bool build() => false;

  void setDark(bool value) => state = value;
}
