import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:provider/provider.dart';
import 'l10n/order_localizations.dart';
import 'theme/app_theme.dart';
import 'services/auth_service.dart';
import 'providers/cache_provider.dart';
import 'screens/auth_screen.dart';
import 'screens/home_screen.dart';
import 'screens/activity_screen.dart';
import 'screens/profile_screen.dart';
import 'screens/business_profile_screen.dart';
import 'screens/dashboard_screen.dart';
import 'features/feed/feed_screen.dart';
import 'screens/home/home_screen.dart' as home_new;
import 'screens/customer/dashboard_screen.dart';
import 'screens/customer/orders_screen.dart';
import 'screens/customer/order_detail_screen.dart';
import 'screens/customer/messages_screen.dart';
import 'screens/customer/contract_chat_screen.dart';
import 'screens/customer/new_order_screen.dart';
import 'screens/business/business_bookings_screen.dart';
import 'screens/business/business_page_screen.dart';
import 'screens/profile/upgrade_to_business_screen.dart';
import 'screens/profile/kyc_verification_screen.dart';
import 'features/story/story_screen.dart';
import 'features/story/create_story_screen.dart';
import 'features/comments/comments_screen.dart';
import 'screens/post_detail_screen.dart';
import 'screens/onboarding/onboarding_screen.dart';
import 'features/post/create_post_screen.dart';
import 'widgets/responsive_scaffold.dart';
import 'widgets/flutter_app_scaffold.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  var startupRoute = '/auth';
  final auth = AuthService();
  try {
    if (await auth.tryRestoreSession()) {
      final user = await auth.getUserData();
      startupRoute = user?['onboardingCompletedAt'] != null
          ? '/home'
          : '/onboarding';
    }
  } catch (_) {
    // A local-storage failure leaves the existing sign-in route available.
  }
  runApp(
    MultiProvider(
      providers: [
        ChangeNotifierProvider(create: (_) => ThemeProvider()),
        ChangeNotifierProvider(create: (_) => CacheProvider()),
      ],
      child: NeighborHubApp(initialRoute: startupRoute),
    ),
  );
}

class NeighborHubApp extends StatelessWidget {
  final String initialRoute;

  const NeighborHubApp({super.key, this.initialRoute = '/auth'});

  @override
  Widget build(BuildContext context) {
    final themeProvider = context.watch<ThemeProvider>();
    return MaterialApp(
      title: 'NeighborHub',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.lightTheme,
      darkTheme: AppTheme.darkTheme,
      themeMode: themeProvider.themeMode,
      supportedLocales: OrderLocalizations.supportedLocales,
      localizationsDelegates: const <LocalizationsDelegate<dynamic>>[
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        OrderLocalizations.delegate,
      ],
      initialRoute: initialRoute,
      routes: {
        '/auth': (_) => const ResponsiveScaffold(child: AuthScreen()),
        '/home': (_) => const HomeScreen(),
        '/feed': (_) => const FlutterAppScaffold(
          showBottomNav: true,
          currentTab: 'explorer',
          child: FeedScreen(),
        ),
        '/activity': (_) => const ResponsiveScaffold(child: ActivityScreen()),
        '/profile': (_) => const ResponsiveScaffold(child: ProfileScreen()),
        '/biz-profile': (_) =>
            const ResponsiveScaffold(child: BusinessProfileScreen()),
        '/dashboard': (_) => const ResponsiveScaffold(
          expandOnDesktop: true,
          child: DashboardScreen(),
        ),
        '/new-home': (_) =>
            const ResponsiveScaffold(child: home_new.FlutterHomeScreen()),
        '/services': (_) => const ResponsiveScaffold(
          expandOnDesktop: true,
          child: CustomerDashboardScreen(),
        ),
        '/customer/orders': (_) => const ResponsiveScaffold(
          expandOnDesktop: true,
          child: CustomerOrdersScreen(),
        ),
        '/customer/messages': (_) => const ResponsiveScaffold(
          expandOnDesktop: true,
          child: CustomerMessagesScreen(),
        ),
        '/profile/upgrade': (_) =>
            const ResponsiveScaffold(child: UpgradeToBusinessScreen()),
        '/profile/kyc': (_) =>
            const ResponsiveScaffold(child: KycVerificationScreen()),
        '/order/new': (_) => const ResponsiveScaffold(child: NewOrderScreen()),
        '/onboarding': (_) =>
            const ResponsiveScaffold(child: OnboardingScreen()),
        '/create-post': (_) => const FlutterAppScaffold(
          title: 'Create Post',
          showBack: true,
          child: CreatePostScreen(),
        ),
        '/create-story': (context) => const CreateStoryScreen(),
      },
      onGenerateRoute: (settings) {
        if (settings.name == '/customer/order-detail') {
          final orderId = settings.arguments as String? ?? '';
          return MaterialPageRoute(
            builder: (_) => ResponsiveScaffold(
              expandOnDesktop: true,
              child: CustomerOrderDetailScreen(orderId: orderId),
            ),
          );
        }
        if (settings.name == '/customer/contract-chat') {
          final chatId = settings.arguments as String? ?? '';
          return MaterialPageRoute(
            builder: (_) => ResponsiveScaffold(
              expandOnDesktop: true,
              child: CustomerContractChatScreen(chatId: chatId),
            ),
          );
        }
        if (settings.name == '/business/bookings') {
          final args = settings.arguments;
          final workspace = args is Map ? args : const <String, dynamic>{};
          return MaterialPageRoute(
            builder: (_) => ResponsiveScaffold(
              expandOnDesktop: true,
              child: BusinessBookingsScreen(
                workspaceId: workspace['id'] as String? ?? '',
                workspaceName: workspace['name'] as String?,
              ),
            ),
          );
        }
        if (settings.name == '/business') {
          final businessId = settings.arguments as String? ?? '';
          return MaterialPageRoute(
            builder: (_) => ResponsiveScaffold(
              child: BusinessPageScreen(businessId: businessId),
            ),
          );
        }
        if (settings.name == '/story') {
          final storyId = settings.arguments as String? ?? '';
          return MaterialPageRoute(
            builder: (_) =>
                ResponsiveScaffold(child: StoryScreen(storyId: storyId)),
          );
        }
        if (settings.name == '/comments') {
          final postId = settings.arguments as String? ?? '';
          return MaterialPageRoute(
            builder: (_) =>
                ResponsiveScaffold(child: CommentsScreen(postId: postId)),
          );
        }
        if (settings.name == '/post-detail') {
          final postId = settings.arguments as String? ?? '';
          return MaterialPageRoute(
            builder: (_) =>
                ResponsiveScaffold(child: PostDetailScreen(postId: postId)),
          );
        }
        if (settings.name == '/order/new') {
          return MaterialPageRoute(
            builder: (_) => const ResponsiveScaffold(child: NewOrderScreen()),
          );
        }
        return null;
      },
    );
  }
}
