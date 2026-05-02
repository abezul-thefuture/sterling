import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Animated, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Community } from './types';

type CommunitiesDrawerProps = {
  mounted: boolean;
  isOpen: boolean;
  drawerWidth: number;
  drawerTranslateX: Animated.Value;
  drawerBackdropOpacity: Animated.Value;
  onClose: () => void;
  myCommunities: Community[];
  discoverCommunities: Community[];
  activeCommunityId: string | null;
  onSelectCommunity: (communityId: string) => void;
  onJoinDiscoveredCommunity: (community: Community) => void;
  onOpenExplore: () => void;
  onOpenCreateCommunity: () => void;
  homeLogo: any;
};

export function CommunitiesDrawer({
  mounted,
  isOpen,
  drawerWidth,
  drawerTranslateX,
  drawerBackdropOpacity,
  onClose,
  myCommunities,
  discoverCommunities,
  activeCommunityId,
  onSelectCommunity,
  onJoinDiscoveredCommunity,
  onOpenExplore,
  onOpenCreateCommunity,
  homeLogo,
}: CommunitiesDrawerProps) {
  if (!mounted) return null;
  return (
    <View style={styles.drawerOverlay} pointerEvents={isOpen ? 'box-none' : 'none'}>
      <Animated.View style={[styles.drawerBackdropFill, { opacity: drawerBackdropOpacity }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>
      <Animated.View
        style={[
          styles.drawerSheet,
          { width: drawerWidth, transform: [{ translateX: drawerTranslateX }] },
        ]}
      >
        <View style={styles.drawerHeadRow}>
          <LinearGradient
            colors={['rgba(59,130,246,0.55)', 'rgba(56,189,248,0.3)', 'rgba(59,130,246,0.55)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.drawerLogoGlow}
          >
            <View style={styles.drawerLogoFrame}>
              <View style={styles.drawerLogoWrap}>
                <Image source={homeLogo} style={styles.drawerLogoIcon} resizeMode="contain" />
              </View>
            </View>
          </LinearGradient>
          <Text style={styles.drawerTitle}>Communities</Text>
          <Pressable style={styles.drawerCloseBtn} onPress={onClose}>
            <Ionicons name="close" size={18} color="#334155" />
          </Pressable>
        </View>
        <LinearGradient
          colors={['rgba(37,99,235,0)', 'rgba(37,99,235,0.32)', 'rgba(37,99,235,0)']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={styles.drawerMenuGlow}
        />
        <ScrollView
          style={styles.drawerScroll}
          contentContainerStyle={styles.drawerScrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.drawerFlatSection}>
            <Pressable
              style={({ pressed }) => [
                styles.drawerPrimaryActionRow,
                pressed && styles.drawerPrimaryActionRowPressed,
              ]}
              onPress={onOpenCreateCommunity}
            >
              <Ionicons name="add" size={18} color="#334155" />
              <Text style={styles.drawerPrimaryActionText}>Start a Community</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [
                styles.drawerPrimaryActionRow,
                pressed && styles.drawerPrimaryActionRowPressed,
              ]}
              onPress={onOpenExplore}
            >
              <Ionicons name="compass-outline" size={18} color="#334155" />
              <Text style={styles.drawerPrimaryActionText}>Explore</Text>
            </Pressable>
          </View>
          <View style={styles.drawerSectionDivider} />
          <View style={styles.drawerFlatSection}>
            <Text style={styles.drawerSectionTitle}>My Communities</Text>
            {myCommunities.map((community) => (
              <Pressable
                key={community.id}
                style={[
                  styles.communityDrawerRow,
                  activeCommunityId === community.id && styles.communityDrawerRowActive,
                ]}
                onPress={() => onSelectCommunity(community.id)}
              >
                <View style={styles.communityBullet} />
                <View style={styles.communityDrawerNameWrap}>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.communityDrawerName,
                      activeCommunityId === community.id && styles.communityDrawerNameActive,
                    ]}
                  >
                    {community.name}
                  </Text>
                </View>
                <Text style={styles.communityDrawerJoined}>Joined</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.drawerSectionDivider} />
          <View style={styles.drawerFlatSection}>
            <Text style={styles.drawerSectionTitle}>Discover</Text>
            {discoverCommunities.map((community) => (
              <Pressable
                key={community.id}
                style={styles.communityDrawerRow}
                onPress={() => onJoinDiscoveredCommunity(community)}
              >
                <View style={styles.communityBulletMuted} />
                <View style={styles.communityDrawerNameWrap}>
                  <Text numberOfLines={1} style={styles.communityDrawerName}>
                    {community.name}
                  </Text>
                </View>
                <Ionicons name="add" size={17} color="#64748B" />
              </Pressable>
            ))}
          </View>
          <View style={styles.drawerSectionDivider} />
          <View style={styles.drawerFlatSection}>
            <Text style={styles.drawerSectionTitle}>Recently Visited</Text>
            {myCommunities.slice(0, 3).map((community) => (
              <View key={`recent-${community.id}`} style={styles.communityDrawerRecentRow}>
                <View style={styles.communityBulletMuted} />
                <Text numberOfLines={1} style={styles.communityDrawerRecentText}>
                  r/{community.name.replace(/\s+/g, '')}
                </Text>
              </View>
            ))}
          </View>
        </ScrollView>
      </Animated.View>

    </View>
  );
}

const styles = StyleSheet.create({
  exploreModalRoot: {
    flex: 1,
  },
  drawerOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 20,
    elevation: 20,
  },
  drawerBackdropFill: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.26)',
  },
  drawerSheet: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#FFFFFF',
    borderRightWidth: 1,
    borderColor: '#E2E8F0',
    borderTopRightRadius: 14,
    borderBottomRightRadius: 14,
    paddingTop: 8,
    shadowColor: '#020617',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 4, height: 0 },
    elevation: 8,
  },
  drawerHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 8,
  },
  drawerLogoGlow: {
    borderRadius: 999,
    padding: 2,
    shadowColor: '#3B82F6',
    shadowOpacity: 0.36,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  drawerLogoFrame: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#3B82F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerLogoWrap: {
    width: 27,
    height: 27,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#FFFFFF',
    backgroundColor: '#FFFFFF',
  },
  drawerLogoIcon: {
    width: '100%',
    height: '100%',
  },
  drawerTitle: {
    color: '#0F172A',
    fontSize: 17,
    fontWeight: '700',
    flex: 1,
  },
  drawerCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
  },
  drawerMenuGlow: {
    height: 6,
    marginHorizontal: 10,
    borderRadius: 999,
    marginTop: 2,
    marginBottom: 2,
  },
  drawerScroll: {
    flex: 1,
  },
  drawerScrollContent: {
    paddingTop: 4,
    paddingBottom: 10,
  },
  drawerFlatSection: {
    paddingHorizontal: 10,
    paddingBottom: 4,
  },
  drawerPrimaryActionRow: {
    minHeight: 42,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 2,
  },
  drawerPrimaryActionRowPressed: {
    backgroundColor: '#F8FAFC',
  },
  drawerPrimaryActionText: {
    color: '#111827',
    fontSize: 16,
    fontWeight: '600',
  },
  exploreScreen: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    paddingTop: 42,
  },
  exploreHeader: {
    height: 62,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  exploreBackBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
  },
  exploreTitle: {
    flex: 1,
    textAlign: 'center',
    color: '#0F172A',
    fontSize: 18,
    fontWeight: '700',
  },
  exploreSearchBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
  },
  exploreScroll: {
    flex: 1,
    paddingHorizontal: 14,
  },
  exploreSection: {
    marginTop: 16,
  },
  exploreSectionTitle: {
    color: '#0F172A',
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 10,
  },
  exploreCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 10,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  exploreAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#E2E8F0',
  },
  exploreMeta: {
    flex: 1,
    minWidth: 0,
  },
  exploreCommunityName: {
    color: '#0F172A',
    fontSize: 20,
    fontWeight: '700',
  },
  exploreVisitors: {
    color: '#64748B',
    fontSize: 15,
    fontWeight: '500',
    marginTop: 2,
  },
  exploreDesc: {
    color: '#334155',
    fontSize: 14,
    marginTop: 4,
    lineHeight: 20,
  },
  exploreJoinBtn: {
    minWidth: 72,
    paddingHorizontal: 14,
    height: 40,
    borderRadius: 999,
    backgroundColor: '#0A4FB4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  exploreJoinText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  drawerSectionTitle: {
    color: '#111827',
    fontSize: 15,
    fontWeight: '700',
    marginTop: 8,
    marginBottom: 5,
    paddingHorizontal: 4,
  },
  drawerSectionDivider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginVertical: 8,
  },
  communityDrawerRow: {
    minHeight: 40,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  communityDrawerRowActive: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  communityBullet: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#334155',
    marginHorizontal: 6,
  },
  communityBulletMuted: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#CBD5E1',
    marginHorizontal: 6,
  },
  communityDrawerNameWrap: {
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  communityDrawerName: {
    color: '#111827',
    fontSize: 15,
    fontWeight: '600',
  },
  communityDrawerNameActive: {
    color: '#0F172A',
    fontWeight: '700',
  },
  communityDrawerJoined: {
    color: '#16A34A',
    fontSize: 12,
    fontWeight: '700',
  },
  communityDrawerRecentRow: {
    minHeight: 34,
    borderRadius: 10,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  communityDrawerRecentText: {
    color: '#1F2937',
    fontSize: 14,
    fontWeight: '500',
    flex: 1,
  },
});
