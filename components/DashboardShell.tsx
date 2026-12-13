import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, FontSizes, FontWeights, Radii, Shadows, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/AuthContext';

type NavItem = {
  key: string;
  label: string;
  subtitle: string;
  icon: string;
  href:
    | '/(tabs)/discover'
    | '/(tabs)/listings'
    | '/(tabs)/favorites'
    | '/(tabs)/messages'
    | '/(tabs)/profile';
  matchSegment: string;
};

const NAV_ITEMS: NavItem[] = [
  {
    key: 'discover',
    label: 'Discover',
    subtitle: 'Smart roommate matches',
    icon: '🔍',
    href: '/(tabs)/discover',
    matchSegment: 'discover',
  },
  {
    key: 'listings',
    label: 'Rooms',
    subtitle: 'Browse available spaces',
    icon: '🏠',
    href: '/(tabs)/listings',
    matchSegment: 'listings',
  },
  {
    key: 'favorites',
    label: 'Favorites',
    subtitle: 'Saved rooms & picks',
    icon: '❤️',
    href: '/(tabs)/favorites',
    matchSegment: 'favorites',
  },
  {
    key: 'messages',
    label: 'Messages',
    subtitle: 'Room conversations',
    icon: '💬',
    href: '/(tabs)/messages',
    matchSegment: 'messages',
  },
  {
    key: 'profile',
    label: 'Profile',
    subtitle: 'Account & preferences',
    icon: '👤',
    href: '/(tabs)/profile',
    matchSegment: 'profile',
  },
];

const SIDEBAR_WIDTH = 272;

function getUserInitials(fullName?: string, email?: string): string {
  const source = fullName?.trim();
  if (source) {
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return source.slice(0, 2).toUpperCase();
  }
  if (email) {
    return email.slice(0, 2).toUpperCase();
  }
  return '';
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { user, signOut } = useAuth();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const isWeb = Platform.OS === 'web';
  const isWideWeb = isWeb && width >= 768;

  const activeItem = useMemo(
    () =>
      NAV_ITEMS.find((item) => pathname.includes(item.matchSegment)) ??
      NAV_ITEMS[0],
    [pathname]
  );

  const initials = getUserInitials(
    typeof user?.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name
      : undefined,
    user?.email
  );

  const closeSidebar = () => setSidebarOpen(false);

  const handleNavigate = (href: NavItem['href']) => {
    setSidebarOpen(false);
    router.replace(href);
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    try {
      setLoggingOut(true);
      setSidebarOpen(false);
      await signOut();
      router.replace('/(auth)/welcome');
    } catch {
      Alert.alert('Logout failed', 'Please try again.');
    } finally {
      setLoggingOut(false);
    }
  };

  const webEdgeHoverProps = isWeb
    ? ({
        onMouseEnter: () => setSidebarOpen(true),
      } as Record<string, unknown>)
    : {};

  const webSidebarHoverProps = isWeb
    ? ({
        onMouseLeave: () => setSidebarOpen(false),
      } as Record<string, unknown>)
    : {};

  const renderSidebarPanel = () => (
    <View
      style={[
        styles.sidebar,
        {
          paddingTop: Math.max(insets.top + 12, 20),
          paddingBottom: Math.max(insets.bottom + 16, 20),
        },
      ]}
      {...webSidebarHoverProps}
    >
      <View style={styles.sidebarHeader}>
        <View style={styles.sidebarBrandRow}>
          <View style={styles.sidebarLogo}>
            <Text style={styles.sidebarLogoEmoji}>🏠</Text>
          </View>
          <View>
            <Text style={styles.sidebarTitle}>NestMind</Text>
            <Text style={styles.sidebarTagline}>Roommate Dashboard</Text>
          </View>
        </View>

        <TouchableOpacity
          accessibilityLabel="Close navigation menu"
          style={styles.closeButton}
          onPress={closeSidebar}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          activeOpacity={0.7}
        >
          <Text style={styles.closeButtonText}>✕</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.navSectionLabel}>NAVIGATION</Text>

      <View style={styles.navList}>
        {NAV_ITEMS.map((item) => {
          const isActive = activeItem.key === item.key;
          return (
            <TouchableOpacity
              key={item.key}
              style={[styles.navItem, isActive && styles.navItemActive]}
              onPress={() => handleNavigate(item.href)}
              activeOpacity={0.78}
            >
              <View
                style={[styles.navIconBox, isActive && styles.navIconBoxActive]}
              >
                <Text style={styles.navIcon}>{item.icon}</Text>
              </View>
              <View style={styles.navTextGroup}>
                <Text
                  style={[styles.navLabel, isActive && styles.navLabelActive]}
                >
                  {item.label}
                </Text>
                <Text style={styles.navSubtitle} numberOfLines={1}>
                  {item.subtitle}
                </Text>
              </View>
              {isActive ? <View style={styles.activeIndicator} /> : null}
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.sidebarFooter}>
        <TouchableOpacity
          style={styles.footerCta}
          onPress={() => {
            setSidebarOpen(false);
            router.push('/rooms/add-room');
          }}
          activeOpacity={0.85}
        >
          <Text style={styles.footerCtaText}>+ Post a Room</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleLogout}
          disabled={loggingOut}
          activeOpacity={0.8}
        >
          <Text style={styles.logoutButtonText}>
            {loggingOut ? 'Logging out...' : 'Log out'}
          </Text>
        </TouchableOpacity>
        <Text style={styles.sidebarHint}>
          {isWeb
            ? 'Auto-hides when cursor leaves'
            : 'Tap outside or ✕ to close'}
        </Text>
      </View>
    </View>
  );

  return (
    <View style={styles.root}>
      {/* Top Professional Header */}
      <View
        style={[
          styles.topBar,
          { paddingTop: Math.max(insets.top, isWeb ? 12 : 10) },
        ]}
      >
        <View style={styles.topBarLeft}>
          <TouchableOpacity
            accessibilityLabel="Toggle navigation menu"
            style={styles.menuButton}
            onPress={() => setSidebarOpen((prev) => !prev)}
            activeOpacity={0.75}
          >
            <View style={styles.hamburgerLine} />
            <View style={[styles.hamburgerLine, styles.hamburgerLineShort]} />
            <View style={styles.hamburgerLine} />
          </TouchableOpacity>

          <View style={styles.brandGroup}>
            <View style={styles.brandIconBadge}>
              <Text style={styles.brandIconText}>🏠</Text>
            </View>
            <View>
              <Text style={styles.brandName}>NestMind</Text>
              <Text style={styles.activePageLabel}>{activeItem.label}</Text>
            </View>
          </View>
        </View>

        <View style={styles.topBarRight}>
          {isWideWeb ? (
            <TouchableOpacity
              style={styles.quickActionButton}
              onPress={() => router.push('/rooms/add-room')}
              activeOpacity={0.8}
            >
              <Text style={styles.quickActionText}>+ List Room</Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            accessibilityLabel="Open profile"
            style={[
              styles.profileButton,
              activeItem.key === 'profile' && styles.profileButtonActive,
            ]}
            onPress={() => handleNavigate('/(tabs)/profile')}
            activeOpacity={0.8}
          >
            {initials ? (
              <Text style={styles.profileInitials}>{initials}</Text>
            ) : (
              <Text style={styles.profileEmoji}>👤</Text>
            )}
            <View style={styles.onlineDot} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Main Content Area */}
      <View style={styles.contentArea}>{children}</View>

      {/* Web-only invisible left-edge hover trigger for auto-showing sidebar */}
      {isWeb && !sidebarOpen ? (
        <View style={styles.webHoverTrigger} {...webEdgeHoverProps} />
      ) : null}

      {/* Web Sidebar Overlay */}
      {isWeb && sidebarOpen ? (
        <View style={styles.webOverlay}>
          <Pressable style={styles.backdropPressable} onPress={closeSidebar} />
          {renderSidebarPanel()}
        </View>
      ) : null}

      {/* Mobile Native Modal Drawer (handles backdrop, ✕, and Android back button) */}
      {!isWeb ? (
        <Modal
          visible={sidebarOpen}
          transparent
          animationType="fade"
          statusBarTranslucent
          onRequestClose={closeSidebar}
        >
          <View style={styles.mobileModalRoot}>
            <Pressable
              style={styles.backdropPressable}
              onPress={closeSidebar}
            />
            {renderSidebarPanel()}
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0B1120',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingBottom: 12,
    backgroundColor: '#0F172A',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.14)',
    zIndex: 10,
  },
  topBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  menuButton: {
    width: 40,
    height: 40,
    borderRadius: Radii.md,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.18)',
    justifyContent: 'center',
    alignItems: 'flex-start',
    paddingHorizontal: 10,
    gap: 4,
  },
  hamburgerLine: {
    width: 18,
    height: 2,
    borderRadius: 2,
    backgroundColor: Colors.textPrimary,
  },
  hamburgerLineShort: {
    width: 12,
    backgroundColor: Colors.primaryLight,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(99, 102, 241, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  brandIconText: {
    fontSize: 17,
  },
  brandName: {
    color: Colors.textPrimary,
    fontSize: FontSizes.md,
    fontWeight: FontWeights.bold,
    letterSpacing: 0.2,
  },
  activePageLabel: {
    color: Colors.primaryLight,
    fontSize: FontSizes.xs,
    fontWeight: FontWeights.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  topBarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  quickActionButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.md,
  },
  quickActionText: {
    color: Colors.white,
    fontSize: FontSizes.sm,
    fontWeight: FontWeights.semibold,
  },
  profileButton: {
    width: 40,
    height: 40,
    borderRadius: Radii.full,
    backgroundColor: '#1E293B',
    borderWidth: 1.5,
    borderColor: 'rgba(165, 180, 252, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  profileButtonActive: {
    borderColor: Colors.primary,
    backgroundColor: 'rgba(99, 102, 241, 0.22)',
  },
  profileInitials: {
    color: Colors.textPrimary,
    fontSize: FontSizes.sm,
    fontWeight: FontWeights.bold,
  },
  profileEmoji: {
    fontSize: 18,
  },
  onlineDot: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: Colors.success,
    borderWidth: 2,
    borderColor: '#0F172A',
  },
  contentArea: {
    flex: 1,
    backgroundColor: '#0B1120',
  },
  webHoverTrigger: {
    position: 'absolute',
    top: 64,
    left: 0,
    bottom: 0,
    width: 14,
    zIndex: 25,
  },
  webOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(2, 6, 23, 0.62)',
    zIndex: 35,
  },
  mobileModalRoot: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.62)',
  },
  backdropPressable: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  sidebar: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: SIDEBAR_WIDTH,
    backgroundColor: '#0F172A',
    borderRightWidth: 1,
    borderRightColor: 'rgba(148, 163, 184, 0.16)',
    paddingHorizontal: Spacing.md,
    zIndex: 40,
    ...Shadows.lg,
  },
  sidebarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.12)',
    marginBottom: Spacing.md,
  },
  sidebarBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sidebarLogo: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sidebarLogoEmoji: {
    fontSize: 20,
  },
  sidebarTitle: {
    color: Colors.textPrimary,
    fontSize: FontSizes.md,
    fontWeight: FontWeights.bold,
  },
  sidebarTagline: {
    color: Colors.textSecondary,
    fontSize: FontSizes.xs,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: Radii.sm,
    backgroundColor: '#1E293B',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButtonText: {
    color: Colors.textPrimary,
    fontSize: 16,
    fontWeight: FontWeights.bold,
  },
  navSectionLabel: {
    color: Colors.textMuted,
    fontSize: FontSizes.xs,
    fontWeight: FontWeights.bold,
    letterSpacing: 1.1,
    marginBottom: Spacing.sm,
    paddingHorizontal: 6,
  },
  navList: {
    flex: 1,
    gap: 6,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: Radii.md,
    gap: 12,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  navItemActive: {
    backgroundColor: 'rgba(99, 102, 241, 0.14)',
    borderColor: 'rgba(99, 102, 241, 0.35)',
  },
  navIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#1E293B',
    justifyContent: 'center',
    alignItems: 'center',
  },
  navIconBoxActive: {
    backgroundColor: Colors.primary,
  },
  navIcon: {
    fontSize: 17,
  },
  navTextGroup: {
    flex: 1,
  },
  navLabel: {
    color: Colors.textPrimary,
    fontSize: FontSizes.base,
    fontWeight: FontWeights.semibold,
  },
  navLabelActive: {
    color: Colors.white,
  },
  navSubtitle: {
    color: Colors.textMuted,
    fontSize: FontSizes.xs,
    marginTop: 1,
  },
  activeIndicator: {
    width: 4,
    height: 22,
    borderRadius: 4,
    backgroundColor: Colors.primaryLight,
  },
  sidebarFooter: {
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.12)',
    gap: 10,
  },
  footerCta: {
    backgroundColor: Colors.primary,
    paddingVertical: 12,
    borderRadius: Radii.md,
    alignItems: 'center',
  },
  footerCtaText: {
    color: Colors.white,
    fontSize: FontSizes.sm,
    fontWeight: FontWeights.bold,
  },
  logoutButton: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    paddingVertical: 11,
    borderRadius: Radii.md,
    alignItems: 'center',
  },
  logoutButtonText: {
    color: '#F87171',
    fontSize: FontSizes.sm,
    fontWeight: FontWeights.bold,
  },
  sidebarHint: {
    color: Colors.textMuted,
    fontSize: FontSizes.xs,
    textAlign: 'center',
  },
});
