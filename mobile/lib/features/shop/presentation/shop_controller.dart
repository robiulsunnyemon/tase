import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/tase_exception.dart';
import '../../catalog/data/catalog_repository_impl.dart';
import '../../catalog/domain/product.dart';
import '../../catalog/presentation/catalog_controller.dart';
import '../data/shop_repository_impl.dart';
import '../domain/shop.dart';

final shopControllerProvider = NotifierProvider<ShopController, ShopState>(ShopController.new);

class ShopState {
  const ShopState({
    this.shop,
    this.loading = true,
    this.unlocked = false,
    this.checkingPassword = false,
    this.error,
    this.passwordError,
  });

  final Bootstrap? shop;
  final bool loading;
  final bool unlocked;
  final bool checkingPassword;
  final String? error;
  final String? passwordError;

  bool get isReady {
    final current = shop;
    if (loading || current == null || error != null) return false;
    if (!current.configured || current.isFrozen) return false;
    if (current.passwordRequired && !unlocked) return false;
    return true;
  }

  ShopState copyWith({
    Object? shop = _keep,
    bool? loading,
    bool? unlocked,
    bool? checkingPassword,
    Object? error = _keep,
    Object? passwordError = _keep,
  }) {
    return ShopState(
      shop: identical(shop, _keep) ? this.shop : shop as Bootstrap?,
      loading: loading ?? this.loading,
      unlocked: unlocked ?? this.unlocked,
      checkingPassword: checkingPassword ?? this.checkingPassword,
      error: identical(error, _keep) ? this.error : error as String?,
      passwordError: identical(passwordError, _keep) ? this.passwordError : passwordError as String?,
    );
  }
}

const _keep = Object();

class ShopController extends Notifier<ShopState> {
  var _started = false;

  @override
  ShopState build() {
    if (!_started) {
      _started = true;
      Future(load);
    }
    return const ShopState();
  }

  Future<void> load() async {
    state = state.copyWith(loading: true, error: null);
    try {
      final repository = ref.read(shopRepositoryProvider);
      final shop = await repository.bootstrap();
      List<Product> products = [];
      var unlocked = !shop.passwordRequired;
      if (!shop.isFrozen && shop.configured && !shop.passwordRequired) {
        products = await ref.read(catalogRepositoryProvider).products();
      } else if (!shop.isFrozen && shop.configured && shop.passwordRequired && repository.hasSession) {
        try {
          products = await ref.read(catalogRepositoryProvider).products();
          unlocked = true;
        } on TaseException catch (error) {
          if (!error.password) rethrow;
          repository.clearSession();
          unlocked = false;
        }
      }
      ref.read(catalogProvider.notifier).replace(products);
      state = state.copyWith(
        shop: shop,
        loading: false,
        unlocked: unlocked,
        checkingPassword: false,
        error: null,
      );
    } on TaseException catch (error) {
      state = state.copyWith(loading: false, checkingPassword: false, error: error.message);
    } catch (error) {
      state = state.copyWith(
        loading: false,
        checkingPassword: false,
        error: 'Could not reach the Tase server. $error',
      );
    }
  }

  Future<void> submitPassword(String password) async {
    state = state.copyWith(checkingPassword: true, passwordError: null);
    try {
      await ref.read(shopRepositoryProvider).unlock(password);
      state = state.copyWith(unlocked: true, checkingPassword: false, passwordError: null);
      await load();
    } on TaseException catch (error) {
      state = state.copyWith(checkingPassword: false, passwordError: error.message);
    }
  }
}
