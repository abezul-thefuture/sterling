import { useMemo } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Community } from './types';

type ExploreCommunitiesScreenProps = {
  myCommunities: Community[];
  discoverCommunities: Community[];
  onJoinDiscoveredCommunity: (community: Community) => void;
  onGoBack: () => void;
};

export function ExploreCommunitiesScreen({
  myCommunities,
  discoverCommunities,
  onJoinDiscoveredCommunity,
  onGoBack: _onGoBack,
}: ExploreCommunitiesScreenProps) {
  const exploreRows = useMemo(
    () => [
      { title: 'Recommended for you', communities: discoverCommunities.slice(0, 4) },
      { title: 'More like your communities', communities: [...myCommunities, ...discoverCommunities].slice(0, 4) },
    ],
    [discoverCommunities, myCommunities],
  );

  const formatVisitors = (memberCount: number) => {
    if (memberCount >= 1000) {
      const compact = `${(memberCount / 1000).toFixed(1)}k`;
      return `${compact} visitors per week`;
    }
    return `${memberCount} visitors per week`;
  };

  return (
    <View style={styles.exploreScreen}>
      <ScrollView
        style={styles.exploreScroll}
        showsVerticalScrollIndicator={false}
        directionalLockEnabled
        alwaysBounceHorizontal={false}
        contentInsetAdjustmentBehavior="never"
      >
        {exploreRows.map((section) => (
          <View key={section.title} style={styles.exploreSection}>
            <Text style={styles.exploreSectionTitle}>{section.title}</Text>
            {section.communities.map((community) => (
              <View key={`${section.title}-${community.id}`} style={styles.exploreCard}>
                <Image source={{ uri: community.avatarUri }} style={styles.exploreAvatar} />
                <View style={styles.exploreMeta}>
                  <Text style={styles.exploreCommunityName} numberOfLines={1}>
                    {community.name}
                  </Text>
                  <Text style={styles.exploreVisitors}>{formatVisitors(community.memberCount)}</Text>
                  <Text style={styles.exploreDesc} numberOfLines={2}>
                    {community.description}
                  </Text>
                </View>
                <Pressable style={styles.exploreJoinBtn} onPress={() => onJoinDiscoveredCommunity(community)}>
                  <Text style={styles.exploreJoinText}>Join</Text>
                </Pressable>
              </View>
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  exploreScreen: {
    flex: 1,
    backgroundColor: '#F8FAFC',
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
    marginTop: 6,
  },
  exploreJoinBtn: {
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#E0E7FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  exploreJoinText: {
    color: '#1E40AF',
    fontSize: 13,
    fontWeight: '700',
  },
});
